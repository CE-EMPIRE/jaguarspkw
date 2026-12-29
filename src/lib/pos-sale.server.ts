import type { Sql } from "./db.ts";
import type { PosMemberSnapshot } from "./loyalty-api.ts";
import type { OrderLine, OrderRow, OrderStatus } from "./ops-api.ts";
import { applyPosAutoStampsInDb, resolveOrCreatePosMemberSnapshot } from "./member-ops.server.ts";
import { buildPosOrderNote } from "./ops-validators.ts";
import { runOnce } from "./run-once.server.ts";
import { withTransaction } from "./sql-tx.ts";
import { deductForOrder } from "./stock.server.ts";

const ORDER_ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newOrderCode() {
  let code = "SPK-";
  for (const b of crypto.getRandomValues(new Uint8Array(4))) code += ORDER_ALPHA[b % ORDER_ALPHA.length];
  return code;
}

type NewOrder = {
  userId: string | null;
  items: OrderLine[];
  total: number;
  status: OrderStatus;
  area: string | null;
  note: string | null;
  staffLabel: string | null;
};

export type SavedOrder = { order: OrderRow; low: { id: string; qty: number }[] };

/** Insert an order and take its items out of stock. Call it inside a transaction. */
export async function saveOrder(tx: Sql, o: NewOrder, stockStaff?: string | null): Promise<SavedOrder> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const [order] = await tx<OrderRow>`
      insert into orders (order_code, user_id, items_json, total, status, area, note, staff_label)
      values (${newOrderCode()}, ${o.userId}, ${JSON.stringify(o.items)}, ${o.total}, ${o.status}, ${o.area}, ${o.note}, ${o.staffLabel})
      on conflict (order_code) do nothing
      returning id, order_code, items_json, total, status, area, note, staff_label,
                created_at::text as created_at, updated_at::text as updated_at`;
    if (order) return { order, low: await deductForOrder(tx, o.items, order.order_code, stockStaff) };
  }
  throw new Error("สร้างรหัสออเดอร์ไม่สำเร็จ ลองใหม่อีกครั้ง");
}

export type PosSaleInput = {
  items: OrderLine[];
  total: number;
  area: string | null;
  baseNote: string | null;
  diffNote: string | null;
  memberCode: string | null;
  staffLabel: string;
  requestKey: string | null;
};

export type PosSaleSaved = SavedOrder & {
  memberSnapshot: PosMemberSnapshot | null;
  kratomEarned: number;
  cannabisEarned: number;
};

/** Counter sale: bill, stock and member points are saved together or not at all. */
export async function recordPosSale(sql: Sql, input: PosSaleInput): Promise<PosSaleSaved & { replayed: boolean }> {
  // Creating a walk-in card may retry on a name clash, so it stays outside the sale's transaction.
  let member: PosMemberSnapshot | null = null;
  if (input.memberCode) {
    try {
      member = await resolveOrCreatePosMemberSnapshot(sql, input.memberCode, input.staffLabel);
    } catch (e) {
      console.error("pos member lookup", e);
    }
  }
  const note = buildPosOrderNote({
    baseNote: input.baseNote,
    diffNote: input.diffNote,
    rawMemberCode: input.memberCode,
    memberSnapshot: member,
  });

  const { value, replayed } = await withTransaction(sql, (tx) =>
    runOnce<PosSaleSaved>(tx, input.requestKey, "pos-sale", async () => {
      const saved = await saveOrder(tx, {
        userId: member?.userId ?? null,
        items: input.items,
        total: input.total,
        status: "delivered",
        area: input.area,
        note,
        staffLabel: input.staffLabel,
      });
      if (!member) return { ...saved, memberSnapshot: null, kratomEarned: 0, cannabisEarned: 0 };
      const stamped = await applyPosAutoStampsInDb(tx, {
        userId: member.userId,
        items: input.items,
        actualTotal: input.total,
        orderCode: saved.order.order_code,
        staffLabel: input.staffLabel,
      });
      return {
        ...saved,
        memberSnapshot: { ...member, kratomPoints: stamped.kratomPoints, cannabisPoints: stamped.cannabisPoints },
        kratomEarned: stamped.kratomEarned,
        cannabisEarned: stamped.cannabisEarned,
      };
    }),
  );
  return { ...value, replayed };
}
