import { createServerFn } from "@tanstack/react-start";
import { getSql } from "./db.ts";
import { parseRequestKey, saveOnce } from "./run-once.server.ts";
import type { StockMove, StockRow } from "./stock.server.ts";
import { MAX_ORDER_MONEY, parseOptionalStockBound, parseStrictFiniteInt } from "./ops-validators.ts";

export type { StockMove, StockRow };
export type PublicStock = Record<string, { qty: number; low: number }>;
export type StockOverview = {
  items: StockRow[];
  moves: StockMove[];
  value: number;
  telegram: { configured: boolean; linked: number };
};

/** Public: quantities for tracked items so cards can show "เหลือ N" (converts shared gram pools into available packs). */
export const getPublicStock = createServerFn({ method: "GET" }).handler(async (): Promise<PublicStock> => {
  const sql = await getSql();
  const { ensureFullCatalogStockLinked, toPublicPackStock } = await import("./stock.server.ts");
  await ensureFullCatalogStockLinked(sql);
  const [rows, deletedRows] = await Promise.all([
    sql<{ item_id: string; qty: number; low_threshold: number }>`select item_id, qty, low_threshold from stock_levels`,
    sql<{ id: string }>`select id from menu_items_custom where coalesce(is_deleted, false) = true`.catch(
      () => [] as { id: string }[],
    ),
  ]);
  return toPublicPackStock(rows, new Set(deletedRows.map((d) => d.id)));
});

export const staffStockOverview = createServerFn({ method: "POST" })
  .validator((i: { token: string }) => ({ token: String(i?.token ?? "") }))
  .handler(async ({ data }): Promise<StockOverview> => {
    const { assertStaff } = await import("./staff.server.ts");
    await assertStaff(data.token);
    const { computeTotalStockCostValue, listStock, recentMoves } = await import("./stock.server.ts");
    const { telegramConfigured } = await import("./telegram.server.ts");
    const sql = await getSql();
    const [items, moves, linked] = await Promise.all([
      listStock(sql),
      recentMoves(60, sql),
      sql<{ n: number }>`select count(*)::int as n from telegram_chats`,
    ]);
    return {
      items,
      moves,
      value: computeTotalStockCostValue(items),
      telegram: { configured: telegramConfigured(), linked: linked[0]?.n ?? 0 },
    };
  });

export const staffMoveStock = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      itemId: string;
      kind: "receive" | "adjust" | "waste";
      amount: number;
      cost?: number;
      low?: number;
      note?: string;
      staffLabel?: string;
      requestKey?: string;
    }) => {
      const kind = i?.kind;
      if (kind !== "receive" && kind !== "adjust" && kind !== "waste") throw new Error("ประเภทไม่ถูกต้อง");
      const amount = parseStrictFiniteInt(i?.amount);
      if (amount === null || Math.abs(amount) > 100000) throw new Error("จำนวนไม่ถูกต้อง");
      if (kind === "receive" && amount < 1) throw new Error("จำนวนรับเข้าต้องมากกว่า 0");
      if (kind === "adjust" && amount < 0) throw new Error("จำนวนนับใหม่ต้องไม่ติดลบ");
      if (kind === "waste" && amount < 1) throw new Error("จำนวนตัดเสียต้องมากกว่า 0");
      return {
        token: String(i?.token ?? ""),
        itemId: String(i?.itemId ?? "").trim().slice(0, 32),
        kind,
        amount,
        cost: parseOptionalStockBound(i?.cost),
        low: parseOptionalStockBound(i?.low),
        note: String(i?.note ?? "").trim().slice(0, 100) || null,
        staff: String(i?.staffLabel ?? "").trim().slice(0, 40) || null,
        requestKey: parseRequestKey(i?.requestKey),
      };
    },
  )
  .handler(async ({ data }) => {
    const { assertStaff } = await import("./staff.server.ts");
    await assertStaff(data.token);
    const { moveStock, findStockName } = await import("./stock.server.ts");
    const sql = await getSql();
    if (!(await findStockName(sql, data.itemId))) throw new Error("ไม่พบสินค้า");
    const { value: r, replayed } = await saveOnce(sql, data.requestKey, "stock-move", (tx) =>
      moveStock(tx, {
        itemId: data.itemId,
        kind: data.kind,
        amount: data.kind === "waste" ? -data.amount : data.amount,
        mode: data.kind === "adjust" ? "set" : "delta",
        staff: data.staff,
        note: data.note,
        cost: data.cost,
        low: data.low,
      }),
    );
    if (replayed) return r;
    const { invalidatePublicCaches, runInBackground } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    if (process.env.TELEGRAM_BOT_TOKEN?.trim()) {
      runInBackground("stock-move-live-board", async () => {
        const { refreshLiveBoards } = await import("./telegram.server.ts");
        await refreshLiveBoards();
      });
    }
    return r;
  });

/** Batch Physical Stock Check: apply multiple counted quantities in one transaction-like pass. */
export const staffBatchAuditStock = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      counts: { itemId: string; qty: number }[];
      note?: string;
      staffLabel?: string;
    }) => {
      const raw = Array.isArray(i?.counts) ? i.counts : [];
      if (raw.length === 0 || raw.length > 100) throw new Error("ไม่มีรายการที่จะบันทึก");
      const counts = raw.map((c) => {
        const qty = parseStrictFiniteInt(c?.qty);
        if (qty === null || qty < 0 || qty > MAX_ORDER_MONEY) throw new Error("จำนวนนับไม่ถูกต้อง");
        return { itemId: String(c?.itemId ?? "").trim().slice(0, 32), qty };
      });
      return {
        token: String(i?.token ?? ""),
        counts,
        note: String(i?.note ?? "").trim().slice(0, 100) || "เช็กสต๊อกหน้าร้าน",
        staff: String(i?.staffLabel ?? "").trim().slice(0, 40) || null,
      };
    },
  )
  .handler(async ({ data }) => {
    const { assertStaff } = await import("./staff.server.ts");
    await assertStaff(data.token);
    const { listStock, moveStock } = await import("./stock.server.ts");
    const sql = await getSql();
    const current = new Map((await listStock(sql)).map((r) => [r.id, r]));
    let updated = 0;
    for (const entry of data.counts) {
      const row = current.get(entry.itemId);
      if (!row) continue;
      if (row.tracked && row.qty === entry.qty) continue;
      await moveStock(sql, {
        itemId: entry.itemId,
        kind: "adjust",
        amount: entry.qty,
        mode: "set",
        staff: data.staff,
        note: data.note,
      });
      updated++;
    }
    if (updated > 0) {
      const { invalidatePublicCaches, runInBackground } = await import("./bg-task.server.ts");
      invalidatePublicCaches();
      if (process.env.TELEGRAM_BOT_TOKEN?.trim()) {
        runInBackground("stock-batch-live-board", async () => {
          const { refreshLiveBoards } = await import("./telegram.server.ts");
          await refreshLiveBoards();
        });
      }
    }
    return { updated };
  });
