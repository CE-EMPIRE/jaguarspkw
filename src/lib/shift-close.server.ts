import type { Sql } from "./db.ts";
import type { OrderLine, OrderStatus, ShiftCashMovement, ShiftCloseRecord, ShiftSummary } from "./ops-api.ts";
import { ensureBatchAndWithdrawalTables, getFinanceConfig, openShiftSinceIso } from "./batch.server.ts";
import { isCategoryGroup } from "./category-normalization.ts";
import { runOnce } from "./run-once.server.ts";
import { resolveProductUnitMeta } from "./sales-analysis.ts";
import { classifyPaymentChannel, expectedShiftCash } from "./sales-totals.ts";
import { schemaReady, withTransaction } from "./sql-tx.ts";

export type ShiftCloseRow = {
  id: number;
  staff_label: string | null;
  opening_float?: number;
  cash_sales_in?: number;
  cash_expenses_out?: number;
  counter_withdrawals_out?: number;
  cash_expected: number;
  cash_counted: number;
  cash_diff: number;
  safe_transfer_amount?: number;
  next_opening_float?: number;
  float_configured?: boolean;
  profit_sweep_id?: number | null;
  qr_total: number;
  delivery_total: number;
  grand_total: number;
  order_count: number;
  stamp_count: number;
  redeem_count: number;
  note: string | null;
  created_at: string;
};

export function toShiftCloseRecord(r: ShiftCloseRow): ShiftCloseRecord {
  const floatConfigured = Boolean(r.float_configured);
  const safeTransferAmount = Math.max(0, Math.round(Number(r.safe_transfer_amount ?? 0)));
  const nextOpeningFloat = floatConfigured
    ? Math.max(0, Math.round(Number(r.next_opening_float ?? 0)))
    : Math.max(0, Math.round(Number(r.cash_counted ?? 0) - safeTransferAmount));
  return {
    id: r.id,
    staffLabel: r.staff_label,
    openingFloat: Number(r.opening_float ?? 0),
    cashSalesIn: Number(r.cash_sales_in ?? r.cash_expected ?? 0),
    cashExpensesOut: Number(r.cash_expenses_out ?? 0),
    counterWithdrawalsOut: Number(r.counter_withdrawals_out ?? 0),
    cashExpected: r.cash_expected,
    cashCounted: r.cash_counted,
    cashDiff: r.cash_diff,
    safeTransferAmount,
    nextOpeningFloat,
    floatConfigured,
    profitSweepId: r.profit_sweep_id != null ? Number(r.profit_sweep_id) : null,
    qrTotal: r.qr_total,
    deliveryTotal: r.delivery_total,
    grandTotal: r.grand_total,
    orderCount: r.order_count,
    stampCount: r.stamp_count,
    redeemCount: r.redeem_count,
    note: r.note,
    createdAt: r.created_at,
  };
}

const ensuredShiftColsSql = new WeakSet<object>();

export async function ensureShiftCloseCols(sql: Sql): Promise<void> {
  if (schemaReady(ensuredShiftColsSql, sql)) return;
  await sql`alter table shift_closes add column if not exists opening_float integer not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists cash_sales_in integer not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists cash_expenses_out integer not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists counter_withdrawals_out integer not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists safe_transfer_amount numeric(12,2) not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists next_opening_float numeric(12,2) not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists float_configured boolean not null default false`.catch(() => {});
  await sql`alter table shift_closes add column if not exists profit_sweep_id bigint`.catch(() => {});
  ensuredShiftColsSql.add(sql);
}

type ShiftPrevCloseSeed = {
  created_at: string;
  cash_counted: number;
  safe_transfer_amount: number;
  next_opening_float: number;
  float_configured: boolean;
};

export async function computeShiftWindow(sql: Sql, preloadedLastClose?: ShiftPrevCloseSeed | null): Promise<Omit<ShiftSummary, "recentCloses">> {
  await Promise.all([ensureShiftCloseCols(sql), ensureBatchAndWithdrawalTables(sql)]);

  const lastClosePromise = preloadedLastClose !== undefined
    ? Promise.resolve(preloadedLastClose ? [preloadedLastClose] : [])
    : sql<ShiftPrevCloseSeed>`
        select created_at::text as created_at,
               coalesce(cash_counted, 0)::float8 as cash_counted,
               coalesce(safe_transfer_amount, 0)::float8 as safe_transfer_amount,
               coalesce(next_opening_float, 0)::float8 as next_opening_float,
               coalesce(float_configured, false) as float_configured
        from shift_closes
        order by created_at desc, id desc
        limit 1`;

  const [financeCfg, lastClose] = await Promise.all([getFinanceConfig(sql), lastClosePromise]);

  const hasPrevClose = Boolean(lastClose[0]);
  const sinceAt = lastClose[0]?.created_at ?? (await openShiftSinceIso(sql));
  const prevCloseFloat = lastClose[0]
    ? lastClose[0].float_configured
      ? Math.max(0, Math.round(Number(lastClose[0].next_opening_float)))
      : Math.max(0, Math.round(Number(lastClose[0].cash_counted) - Number(lastClose[0].safe_transfer_amount ?? 0)))
    : 0;

  const [orderRows, [stampRow], [drawerRow], expenseRows, cashMoveRows] = await Promise.all([
    sql<{ order_code: string; items_json: string; total: number; status: OrderStatus; area: string | null; at: string }>`
      select order_code, items_json, total, status, area, created_at::text as at
      from orders
      where (${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
         or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz)
      order by created_at desc`,
    sql<{ stamps: string; redeems: string }>`
      select
        coalesce(sum(case when action = 'stamp' then delta else 0 end), 0)::text as stamps,
        coalesce(sum(case when action = 'redeem' then 1 else 0 end), 0)::text as redeems
      from stamp_events
      where (${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
         or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz)`,
    sql<{
      adj_counter: number;
      cash_led_in: number;
    }>`
      select
        coalesce((
          select sum(delta) from pocket_adjustments
          where pocket = 'counter_cash'
            and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
                 or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))
        ), 0)::float8 as adj_counter,
        coalesce((
          select sum(amount) from ledger_entries
          where kind = 'income' and counts and method = 'cash'
            and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
                 or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))
        ), 0)::float8 as cash_led_in`,
    sql<{
      amount: number;
      category: string;
      pocket: string | null;
      pocket_amount: number | null;
      pocket2: string | null;
      pocket2_amount: number | null;
    }>`
      select amount::float8 as amount, category, pocket, pocket_amount::float8 as pocket_amount,
             pocket2, pocket2_amount::float8 as pocket2_amount
      from ledger_entries
      where kind = 'expense'
        and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
             or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))`,
    sql<{ kind: string; label: string; amount: number; at: string }>`
      select 'income' as kind, coalesce(note, category) as label, amount::float8 as amount, created_at::text as at
      from ledger_entries
      where kind = 'income' and counts and method = 'cash'
        and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
             or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))
      union all
      select
        case when category in ('พนักงานเบิก', 'draw') then 'withdrawal' else 'expense' end as kind,
        concat(category, case when note is not null then concat(' · ', note) else '' end) as label,
        -((case when coalesce(pocket, 'counter_cash') = 'counter_cash' then coalesce(pocket_amount, amount) else 0 end) +
          (case when pocket2 = 'counter_cash' then coalesce(pocket2_amount, 0) else 0 end))::float8 as amount,
        created_at::text as at
      from ledger_entries
      where kind = 'expense'
        and (coalesce(pocket, 'counter_cash') = 'counter_cash' or pocket2 = 'counter_cash')
        and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
             or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))
      union all
      select 'adjust' as kind, coalesce(note, 'ปรับเงินทอนหน้าเก๊ะ') as label, delta::float8 as amount, created_at::text as at
      from pocket_adjustments
      where pocket = 'counter_cash'
        and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
             or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))
      order by at desc
      limit 30`,
  ]);

  let posCashSales = 0;
  let qrTotal = 0;
  let deliveryTotal = 0;
  let orderCount = 0;
  let cancelledCount = 0;
  const unitSummary = { bottles: 0, grams: 0, packs: 0, pieces: 0 };
  const itemAgg = new Map<
    string,
    { id: string; cat: string; name: string; qty: number; displayQty: number; unitLabel: string; revenue: number }
  >();
  const cashOrderMoves: ShiftCashMovement[] = [];

  for (const o of orderRows) {
    if (o.status === "cancelled") {
      cancelledCount++;
      continue;
    }
    orderCount++;
    // Single shared channel classifier — same result as Dashboard and Ledger.
    const channel = classifyPaymentChannel(o.area);
    if (channel === "cash") {
      posCashSales += o.total;
      cashOrderMoves.push({
        kind: "sale",
        label: `ขายสด บิล ${o.order_code}`,
        amount: Math.round(o.total),
        at: o.at,
      });
    } else if (channel === "transfer") {
      qrTotal += o.total;
    } else {
      deliveryTotal += o.total;
    }

    try {
      const items = JSON.parse(o.items_json) as OrderLine[];
      if (Array.isArray(items)) {
        for (const it of items) {
          const lineQty = Math.max(0, Number(it.qty) || 0);
          if (lineQty <= 0) continue;
          const meta = resolveProductUnitMeta(it.id ?? "", it.name ?? "");
          const displayQty = meta.unitKind === "gram" ? lineQty * meta.packGrams : lineQty;
          if (meta.unitKind === "bottle") unitSummary.bottles += lineQty;
          else if (meta.unitKind === "gram") unitSummary.grams += displayQty;
          else if (meta.unitKind === "pack") unitSummary.packs += lineQty;
          else {
            unitSummary.pieces += lineQty;
            if (meta.comboBottles > 0) unitSummary.bottles += lineQty * meta.comboBottles;
          }

          const aggKey = (it.id || it.name).trim().toLowerCase();
          const cur = itemAgg.get(aggKey) ?? {
            id: (it.id || "").trim().toLowerCase(),
            cat: meta.cat,
            name: it.name,
            qty: 0,
            displayQty: 0,
            unitLabel: meta.unitLabel,
            revenue: 0,
          };
          cur.qty += lineQty;
          cur.displayQty += displayQty;
          cur.revenue += (Number(it.price) || 0) * lineQty;
          itemAgg.set(aggKey, cur);
        }
      }
    } catch {
      // ignore malformed JSON
    }
  }

  // Staff withdrawals (พนักงานเบิก / draw) are split from other cash expenses via
  // shared category normalization, so both stored spellings reconcile identically.
  let cashExpOut = 0;
  let withdrawOut = 0;
  for (const r of expenseRows) {
    const counterAmount =
      ((r.pocket ?? "counter_cash") === "counter_cash" ? (r.pocket_amount ?? r.amount) : 0) +
      (r.pocket2 === "counter_cash" ? (r.pocket2_amount ?? 0) : 0);
    if (isCategoryGroup(r.category, "draw")) withdrawOut += counterAmount;
    else cashExpOut += counterAmount;
  }

  const netFloat = Math.round(prevCloseFloat + (drawerRow?.adj_counter ?? 0));
  // Raw opening float and expected cash: negative values stay visible, never clamped away.
  const openingFloat = netFloat;
  const cashSalesIn = Math.round(posCashSales + (drawerRow?.cash_led_in ?? 0));
  const cashExpensesOut = Math.round(cashExpOut);
  const counterWithdrawalsOut = Math.round(withdrawOut);
  // Exact Cash Drawer Formula: opening + cashSales + manualCashIn - cashExpenses - withdrawals
  const cashExpected = Math.round(
    expectedShiftCash({
      openingFloat: netFloat,
      cashSales: posCashSales,
      manualCashIn: drawerRow?.cash_led_in ?? 0,
      cashExpenses: cashExpOut,
      withdrawals: withdrawOut,
    }),
  );

  const topItems = Array.from(itemAgg.values())
    .sort((a, b) => b.displayQty - a.displayQty || b.revenue - a.revenue)
    .slice(0, 8);

  const cashMovements: ShiftCashMovement[] = [
    ...cashOrderMoves,
    ...cashMoveRows
      .filter((m) => Math.round(m.amount) !== 0)
      .map<ShiftCashMovement>((m) => ({
        kind: m.kind as ShiftCashMovement["kind"],
        label: m.label,
        amount: Math.round(m.amount),
        at: m.at,
      })),
  ]
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, 30);

  return {
    sinceAt,
    openingFloat,
    cashSalesIn,
    cashExpensesOut,
    counterWithdrawalsOut,
    cashExpected,
    qrTotal,
    deliveryTotal,
    grandTotal: posCashSales + qrTotal + deliveryTotal,
    orderCount,
    cancelledCount,
    stampCount: Number(stampRow?.stamps ?? 0),
    redeemCount: Number(stampRow?.redeems ?? 0),
    unitSummary,
    topItems,
    cashMovements,
    defaultOpeningFloat: financeCfg.defaultOpeningFloat,
  };
}

export type CloseShiftInput = {
  cashCounted: number;
  safeTransferAmount: number;
  openingFloatOverride: number | null;
  staffLabel: string;
  note: string | null;
  requestKey: string | null;
  seenSinceAt: string | null;
};

/** Close the shift and book the cash sent to the safe, together or not at all. */
export async function closeShiftInDb(
  sql: Sql,
  input: CloseShiftInput,
): Promise<{ record: ShiftCloseRecord; replayed: boolean }> {
  await Promise.all([ensureShiftCloseCols(sql), ensureBatchAndWithdrawalTables(sql)]);
  const { value, replayed } = await withTransaction(sql, (tx) =>
    runOnce(tx, input.requestKey, "shift-close", async () => {
      // One close at a time, and no sale or cash entry can land while the totals are being read.
      await tx`lock table shift_closes in share row exclusive mode`;
      await tx`lock table orders, ledger_entries, pocket_adjustments, stamp_events in share mode`;
      if (input.seenSinceAt) {
        const newer = await tx`
          select 1 from shift_closes where created_at > ${input.seenSinceAt}::timestamptz limit 1`;
        if (newer[0]) throw new Error("กะนี้ถูกปิดไปแล้วจากอีกหน้าจอ กรุณาอัปเดตยอดล่าสุดก่อนปิดกะใหม่");
      }
      const cur = await computeShiftWindow(tx);
      const openingFloat = input.openingFloatOverride ?? cur.openingFloat;
      const cashExpected = openingFloat + cur.cashSalesIn - (cur.cashExpensesOut + cur.counterWithdrawalsOut);
      const safeTransferAmount = Math.min(input.cashCounted, Math.max(0, input.safeTransferAmount));
      const nextOpeningFloat = input.cashCounted - safeTransferAmount;

      const [row] = await tx<ShiftCloseRow>`
        insert into shift_closes (
          staff_label, opening_float, cash_sales_in, cash_expenses_out, counter_withdrawals_out,
          cash_expected, cash_counted, cash_diff,
          safe_transfer_amount, next_opening_float, float_configured,
          qr_total, delivery_total, grand_total, order_count, stamp_count, redeem_count, note, created_at
        )
        values (
          ${input.staffLabel}, ${openingFloat}, ${cur.cashSalesIn}, ${cur.cashExpensesOut}, ${cur.counterWithdrawalsOut},
          ${cashExpected}, ${input.cashCounted}, ${input.cashCounted - cashExpected},
          ${safeTransferAmount}, ${nextOpeningFloat}, true,
          ${cur.qrTotal}, ${cur.deliveryTotal}, ${cur.grandTotal}, ${cur.orderCount},
          ${cur.stampCount}, ${cur.redeemCount}, ${input.note}, clock_timestamp()
        )
        returning id, staff_label, opening_float, cash_sales_in, cash_expenses_out, counter_withdrawals_out,
                  cash_expected, cash_counted, cash_diff,
                  safe_transfer_amount::float8 as safe_transfer_amount,
                  next_opening_float::float8 as next_opening_float, float_configured,
                  profit_sweep_id::int as profit_sweep_id,
                  qr_total, delivery_total, grand_total, order_count, stamp_count, redeem_count,
                  note, created_at::text as created_at`;
      const record = toShiftCloseRecord(row);

      if (safeTransferAmount > 0) {
        const sweepNote = `ตัดยอดเข้าเซฟจากปิดกะ #${record.id} (นับจริง ฿${input.cashCounted.toLocaleString("th-TH")} · เหลือทอนกะถัดไป ฿${nextOpeningFloat.toLocaleString("th-TH")})`.slice(0, 140);
        const [sweep] = await tx<{ id: number }>`
          insert into profit_sweeps (amount, channel, destination, note, staff_label, deduct_working_capital)
          values (${safeTransferAmount}, 'cash_safe', 'เซฟเงินสดเจ้าของ (ปิดกะ)', ${sweepNote}, ${input.staffLabel}, false)
          returning id::int as id`;
        await tx`update shift_closes set profit_sweep_id = ${sweep.id} where id = ${record.id}`;
        record.profitSweepId = sweep.id;
      }
      return record;
    }),
  );
  return { record: value, replayed };
}
