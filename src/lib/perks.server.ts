import type { Sql } from "./db.ts";
import { withActor } from "./audit.server.ts";
import { schemaReady, withTransaction } from "./sql-tx.ts";
import { runOnce } from "./run-once.server.ts";
import { BUNDLE_COMPONENTS_MAP, ensureFullCatalogStockLinked, listStock, moveStock, resolvePoolSpec } from "./stock.server.ts";

export type PerkKind = "giveaway" | "freebie" | "quota" | "staff_buy";

export type RecordPerkDbInput = {
  kind: PerkKind;
  itemId: string;
  qty: number;
  employeeName: string;
  recipient?: string | null;
  note?: string | null;
  payMethod?: "cash" | "qr" | "deduct" | null;
  customUnitCost?: number | null;
  customTotalCost?: number | null;
  customPaidAmount?: number | null;
  staffLabel?: string | null;
};

export type PosQuotaCartLine = {
  id: string;
  name: string;
  qty: number;
  price: number;
};

export type RecordPosQuotaCartInput = {
  items: PosQuotaCartLine[];
  employeeName: string;
  paidAmount: number;
  payMethod?: "cash" | "qr" | "deduct" | null;
  note?: string | null;
  staffLabel?: string | null;
};

const ensuredSqlInstances = new WeakSet<object>();

export async function ensurePerksSchema(sql: Sql): Promise<void> {
  if (schemaReady(ensuredSqlInstances, sql)) return;
  await sql`
    create table if not exists staff_perks (
      id            bigserial primary key,
      kind          text not null check (kind in ('giveaway','freebie','quota','staff_buy')),
      item_id       text not null,
      item_name     text not null,
      cat           text not null default 'bottle',
      qty           integer not null check (qty > 0),
      unit_cost     numeric(10,2) not null default 0,
      total_cost    numeric(12,2) not null default 0,
      employee_name text not null,
      recipient     text,
      note          text,
      order_code    text,
      pay_method    text check (pay_method is null or pay_method in ('cash','qr','deduct')),
      paid_amount   numeric(12,2) not null default 0,
      branch        text not null default 'main',
      ledger_id     bigint,
      staff_label   text,
      created_at    timestamptz not null default now()
    )`;
  await sql`create index if not exists staff_perks_time_idx on staff_perks (created_at desc)`;
  await sql`create index if not exists staff_perks_kind_idx on staff_perks (kind, created_at desc)`;
  await sql`create index if not exists staff_perks_emp_idx on staff_perks (employee_name, created_at desc)`;
  await sql`alter table stock_moves drop constraint if exists stock_moves_kind_check`;
  await sql`
    alter table stock_moves add constraint stock_moves_kind_check
    check (kind in ('receive','sale','adjust','waste','restore','giveaway','freebie','quota','staff_buy'))`;
  ensuredSqlInstances.add(sql);
}

export async function recordStaffPerkInDb(sql: Sql, input: RecordPerkDbInput) {
  await ensurePerksSchema(sql);
  await ensureFullCatalogStockLinked(sql);
  return withTransaction(sql, (tx) => recordStaffPerkInDbTx(tx, input));
}

async function recordStaffPerkInDbTx(
  sql: Sql,
  data: RecordPerkDbInput,
): Promise<{ id: number; unitCost: number; totalCost: number; paidAmount: number; ledgerId: number | null }> {
  await ensurePerksSchema(sql);

  const stock = await listStock(sql);
  const item = stock.find((s) => s.id === data.itemId);
  if (!item) throw new Error("ไม่พบสินค้าในคลัง");

  let unitCost = Math.max(0, Math.round(item.packCost * 100) / 100);
  let totalCost = Math.round(unitCost * data.qty * 100) / 100;

  if (data.customTotalCost != null && Number.isFinite(data.customTotalCost) && data.customTotalCost >= 0) {
    totalCost = Math.round(data.customTotalCost * 100) / 100;
    unitCost = Math.round((totalCost / Math.max(1, data.qty)) * 100) / 100;
  } else if (data.customUnitCost != null && Number.isFinite(data.customUnitCost) && data.customUnitCost >= 0) {
    unitCost = Math.round(data.customUnitCost * 100) / 100;
    totalCost = Math.round(unitCost * data.qty * 100) / 100;
  }

  const paidAmount =
    data.kind === "staff_buy"
      ? data.customPaidAmount != null && Number.isFinite(data.customPaidAmount) && data.customPaidAmount >= 0
        ? Math.round(data.customPaidAmount * 100) / 100
        : totalCost
      : data.kind === "quota"
        ? data.customPaidAmount != null && Number.isFinite(data.customPaidAmount) && data.customPaidAmount >= 0
          ? Math.round(data.customPaidAmount * 100) / 100
          : 0
        : 0;

  const effectivePayMethod: "cash" | "qr" | "deduct" | null =
    data.kind === "staff_buy"
      ? data.payMethod === "qr" || data.payMethod === "deduct"
        ? data.payMethod
        : "cash"
      : data.kind === "quota"
        ? paidAmount > 0
          ? data.payMethod === "qr" || data.payMethod === "deduct"
            ? data.payMethod
            : "cash"
          : data.payMethod === "deduct"
            ? "deduct"
            : null
        : null;

  const moveNote = `${data.kind} · ${data.employeeName}${data.recipient ? ` → ${data.recipient}` : ""}${data.note ? ` (${data.note})` : ""}`;
  const bundle = BUNDLE_COMPONENTS_MAP[item.id];
  if (bundle) {
    for (const comp of bundle) {
      await moveStock(sql, {
        itemId: comp.itemId,
        kind: data.kind,
        amount: -(data.qty * comp.qty),
        staff: data.staffLabel ?? data.employeeName,
        note: `${moveNote} [${item.name}]`,
      });
    }
  } else {
    const deductUnits = data.qty * Math.max(1, item.packGrams);
    await moveStock(sql, {
      itemId: item.id,
      kind: data.kind,
      amount: -deductUnits,
      staff: data.staffLabel ?? data.employeeName,
      note: moveNote,
    });
  }

  let ledgerId: number | null = null;
  if (
    (data.kind === "staff_buy" || data.kind === "quota") &&
    paidAmount > 0 &&
    (effectivePayMethod === "cash" || effectivePayMethod === "qr")
  ) {
    const category = data.kind === "quota" ? "โควต้าพนักงาน" : "พนงซื้อราคาทุน";
    const ledgerNote =
      data.kind === "quota"
        ? `${data.employeeName} ใช้โควต้า ${item.name} ×${data.qty} (จ่าย ฿${Math.round(paidAmount)})`
        : `${data.employeeName} ซื้อ ${item.name} ×${data.qty} (฿${Math.round(paidAmount)})`;
    const [lr] = await sql<{ id: number }>`
      insert into ledger_entries (kind, amount, category, method, note, source, counts, staff_label)
      values ('income', ${paidAmount}, ${category}, ${effectivePayMethod === "qr" ? "qr" : "cash"},
              ${ledgerNote}, 'manual', true, ${data.staffLabel ?? data.employeeName})
      returning id::int as id`;
    ledgerId = lr?.id ?? null;
  }

  const [pr] = await sql<{ id: number }>`
    insert into staff_perks (kind, item_id, item_name, cat, qty, unit_cost, total_cost, employee_name, recipient, note, pay_method, paid_amount, ledger_id, staff_label)
    values (${data.kind}, ${item.id}, ${item.name}, ${item.cat}, ${data.qty}, ${unitCost}, ${totalCost},
            ${data.employeeName}, ${data.recipient ?? null}, ${data.note ?? null}, ${effectivePayMethod}, ${paidAmount},
            ${ledgerId}, ${data.staffLabel ?? data.employeeName})
    returning id::int as id`;

  return { id: pr.id, unitCost, totalCost, paidAmount, ledgerId };
}

/**
 * Records a multi-item POS cart checkout under "ใช้โควต้าพนักงาน" (`kind = 'quota'`)
 * where the staff member chooses any total Baht amount to pay (`paidAmount >= 0`).
 * Deducts inventory for every line, allocates `paidAmount` proportionally across lines
 * without rounding drift, and logs cash/QR payments into `ledger_entries`.
 */
async function recordPosQuotaCartTx(
  sql: Sql,
  input: RecordPosQuotaCartInput,
): Promise<{
  ids: number[];
  totalCost: number;
  paidAmount: number;
  payMethod: "cash" | "qr" | "deduct" | null;
  itemCount: number;
}> {
  await ensurePerksSchema(sql);
  const stock = await listStock(sql);
  const stockMap = new Map(stock.map((s) => [s.id, s]));

  // Expand untracked counter combos into tracked SKUs so inventory deduction is 100% accurate
  const expanded: { id: string; name: string; qty: number; price: number }[] = [];
  for (const raw of input.items) {
    const qty = Math.max(0, Math.floor(Number(raw.qty) || 0));
    if (!raw.id || qty <= 0) continue;
    if (stockMap.has(raw.id)) {
      expanded.push({ id: raw.id, name: raw.name, qty, price: Math.max(0, Number(raw.price) || 0) });
    } else if (raw.id === "combo-150") {
      expanded.push(
        { id: "red", name: "สูตรแดง 1L (คอมโบ 150)", qty, price: 50 },
        { id: "superboof", name: "ซุปเปอร์บูฟ 3G (คอมโบ 150)", qty, price: 100 },
      );
    } else if (raw.id === "combo-120") {
      expanded.push(
        { id: "silver", name: "สูตรเงิน 1L (ดูโอ้ 120)", qty, price: 50 },
        { id: "king", name: "คิง 1G (ดูโอ้ 120)", qty, price: 50 },
      );
    }
  }

  // Merge duplicate item IDs after combo expansion
  const mergedMap = new Map<string, { id: string; name: string; qty: number; price: number }>();
  for (const l of expanded) {
    const cur = mergedMap.get(l.id);
    if (cur) cur.qty += l.qty;
    else mergedMap.set(l.id, { ...l });
  }
  const lines = Array.from(mergedMap.values()).filter((l) => stockMap.has(l.id));
  if (lines.length === 0) {
    throw new Error("ไม่มีรายการสินค้าในบิลโควต้า");
  }

  const targetPaid = Math.max(0, Math.round((Number(input.paidAmount) || 0) * 100) / 100);
  const effectiveMethod: "cash" | "qr" | "deduct" | null =
    targetPaid > 0
      ? input.payMethod === "qr" || input.payMethod === "deduct"
        ? input.payMethod
        : "cash"
      : input.payMethod === "deduct"
        ? "deduct"
        : null;

  const weights = lines.map((l) => {
    const st = stockMap.get(l.id)!;
    const w = Math.max(0, st.packCost * l.qty);
    return w > 0 ? w : Math.max(1, l.price * l.qty || l.qty);
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;

  let allocatedPaid = 0;
  let sumCost = 0;
  let sumQty = 0;
  const ids: number[] = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx]!;
    const isLast = idx === lines.length - 1;
    const linePaid =
      targetPaid <= 0
        ? 0
        : isLast
          ? Math.max(0, Math.round((targetPaid - allocatedPaid) * 100) / 100)
          : Math.max(0, Math.round(((targetPaid * weights[idx]!) / totalWeight) * 100) / 100);
    allocatedPaid = Math.round((allocatedPaid + linePaid) * 100) / 100;

    const res = await recordStaffPerkInDbTx(sql, {
      kind: "quota",
      itemId: line.id,
      qty: line.qty,
      employeeName: input.employeeName,
      note: input.note ?? null,
      payMethod: effectiveMethod,
      customPaidAmount: linePaid,
      staffLabel: input.staffLabel ?? input.employeeName,
    });
    ids.push(res.id);
    sumCost = Math.round((sumCost + res.totalCost) * 100) / 100;
    sumQty += line.qty;
  }

  return {
    ids,
    totalCost: sumCost,
    paidAmount: targetPaid,
    payMethod: effectiveMethod,
    itemCount: sumQty,
  };
}

/** Staff quota bill from the counter: every line, its stock and its payment are saved once, together. */
export async function recordPosQuotaCartInDb(
  sql: Sql,
  input: RecordPosQuotaCartInput & { requestKey?: string | null },
) {
  await ensurePerksSchema(sql);
  await ensureFullCatalogStockLinked(sql);
  const { value } = await withTransaction(sql, (tx) =>
    runOnce(tx, input.requestKey ?? null, "staff-quota", () => recordPosQuotaCartTx(tx, input)),
  );
  return value;
}

/** Remove a staff perk, return its stock and remove its payment. Deleting it again does nothing. */
export async function deletePerkInDb(sql: Sql, id: number, actor: string): Promise<void> {
  await ensurePerksSchema(sql);
  await withActor(sql, actor, async (tx) => {
    const [row] = await tx<{ item_id: string; qty: number; ledger_id: number | null }>`
      delete from staff_perks where id = ${id}
      returning item_id, qty::int as qty, ledger_id::int as ledger_id`;
    if (!row) return;
    const pool = resolvePoolSpec(row.item_id);
    const parts = BUNDLE_COMPONENTS_MAP[row.item_id] ?? [{ itemId: row.item_id, qty: pool.factor }];
    for (const part of parts) {
      await moveStock(tx, {
        itemId: part.itemId,
        kind: "restore",
        amount: row.qty * part.qty,
        staff: actor.slice(0, 40),
        note: `ลบรายการสิทธิพิเศษ #${id}`,
      });
    }
    if (row.ledger_id) await tx`delete from ledger_entries where id = ${row.ledger_id}`;
  });
}
