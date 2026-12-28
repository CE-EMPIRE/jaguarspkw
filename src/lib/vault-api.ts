import { createServerFn } from "@tanstack/react-start";
import { getSql, type Sql } from "./db.ts";
import { parsePositiveIntId } from "./ops-validators.ts";

export type VaultRange = "today" | "7d" | "30d" | "all";
export type SweepChannel = "bank" | "cash_safe" | "promptpay";

export const SWEEP_DESTINATIONS = [
  "บัญชีเก็บกำไรหลัก",
  "เซฟเงินสดเจ้าของ",
  "บัญชีสำรองทุนหมุนเวียน",
  "พร้อมเพย์ส่วนตัว",
] as const;

export interface ProfitSweepItem {
  id: number;
  amount: number;
  channel: SweepChannel;
  destination: string;
  note: string | null;
  staffLabel: string | null;
  deductWorkingCapital?: boolean;
  at: string;
}

export interface VaultSummaryData {
  range: VaultRange;
  // All-time cumulative profit & vault state (so owner always knows REAL total saved & unswept balance)
  allTime: {
    revenue: number;
    cogs: number;
    /** stock cash purchases — cash-flow only, never double-deducted from netProfit */
    stockPurchases: number;
    expenses: number;
    netProfit: number;
    sweptTotal: number;
    safeManualAdjust?: number;
    unsweptAvailable: number; // Net profit earned minus already swept into vault
    byDestination: { destination: string; amount: number; count: number }[];
    byChannel: { bank: number; cash_safe: number; promptpay: number };
  };
  // Selected period breakdown (today / 7d / 30d / all)
  period: {
    revenue: number;
    orderCount: number;
    cogs: number;
    stockPurchases: number;
    grossProfit: number;
    expenses: number;
    netProfit: number;
    sweptInPeriod: number;
    unsweptInPeriod: number;
    trackedCostItems: number;
  };
  days: { date: string; netProfit: number; swept: number }[];
  sweeps: ProfitSweepItem[];
}

const ensuredSweepSql = new WeakSet<object>();
const bkkVaultDateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function vaultWindowStartIso(days: number): string {
  const bkkToday = bkkVaultDateFmt.format(new Date());
  const todayStartMs = Date.parse(`${bkkToday}T00:00:00+07:00`);
  return new Date(todayStartMs - (days - 1) * 86_400_000).toISOString();
}

async function ensureSweepTable(sql: Sql) {
  const key = sql as unknown as object;
  if (ensuredSweepSql.has(key)) return;
  await sql`
    create table if not exists profit_sweeps (
      id                     bigserial primary key,
      amount                 numeric(12,2) not null check (amount > 0),
      channel                text not null default 'bank' check (channel in ('bank','cash_safe','promptpay')),
      destination            text not null default 'บัญชีเก็บกำไรหลัก',
      note                   text,
      staff_label            text,
      deduct_working_capital boolean not null default false,
      created_at             timestamptz not null default now()
    )`;
  await sql`alter table profit_sweeps add column if not exists deduct_working_capital boolean not null default false`.catch(() => {});
  await sql`create index if not exists profit_sweeps_created_idx on profit_sweeps (created_at desc)`;
  ensuredSweepSql.add(key);
}

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const staffVaultSummary = createServerFn({ method: "POST" })
  .validator((i: { token: string; range?: VaultRange; preset?: string | null; from?: string | null; to?: string | null }) => ({
    token: String(i?.token ?? ""),
    range: (["today", "7d", "30d", "all"].includes(String(i?.range)) ? i.range : "30d") as VaultRange,
    preset: i?.preset ? String(i.preset) : null,
    from: i?.from ? String(i.from) : null,
    to: i?.to ? String(i.to) : null,
  }))
  .handler(async ({ data }): Promise<VaultSummaryData> => {
    const { assertStaff } = await import("./staff.server.ts");
    await assertStaff(data.token);
    const { resolveRange } = await import("./date-range.ts");
    const { ensureBatchAndWithdrawalTables } = await import("./batch.server.ts");
    const { aggregateOrderRevenueCogs, splitExpenseCategories } = await import("./ledger.server.ts");
    const { isCategoryGroup } = await import("./category-normalization.ts");
    const sql = await getSql();
    await Promise.all([ensureSweepTable(sql), ensureBatchAndWithdrawalTables(sql)]);

    let startIso: string | null = null;
    let endIso: string | null = null;
    if (data.preset && data.range !== "all") {
      const r = resolveRange({ preset: data.preset, from: data.from, to: data.to });
      startIso = r.fromIso;
      endIso = r.toIso;
    } else if (data.range !== "all") {
      startIso = vaultWindowStartIso(data.range === "today" ? 1 : data.range === "7d" ? 7 : 30);
    }

    const incSql = (from: string | null, to: string | null) =>
      from
        ? sql<{ inc: number }>`
            select coalesce(sum(amount) filter (where kind = 'income' and counts), 0)::float8 as inc
            from ledger_entries
            where created_at >= ${from}::timestamptz
              and (${to}::timestamptz is null or created_at < ${to}::timestamptz)`
        : sql<{ inc: number }>`
            select coalesce(sum(amount) filter (where kind = 'income' and counts), 0)::float8 as inc
            from ledger_entries`;
    const expenseCatsSql = (from: string | null, to: string | null) =>
      from
        ? sql<{ cat: string; amount: number }>`
            select category as cat, sum(amount)::float8 as amount from ledger_entries
            where kind = 'expense'
              and created_at >= ${from}::timestamptz
              and (${to}::timestamptz is null or created_at < ${to}::timestamptz)
            group by 1`
        : sql<{ cat: string; amount: number }>`
            select category as cat, sum(amount)::float8 as amount from ledger_entries
            where kind = 'expense' group by 1`;

    const [
      allOrdersAgg,
      periodOrdersAgg,
      [allLedgerInc],
      allExpenseCats,
      periodLedgerIncRows,
      periodExpenseCats,
      [sweepTotals],
      [safeAdjRow],
      periodSweptRows,
      byDestination,
      sweepsRows,
      last7,
      sevenDayExpenseCats,
    ] = await Promise.all([
      aggregateOrderRevenueCogs(sql),
      startIso
        ? aggregateOrderRevenueCogs(sql, { fromIso: startIso, toIso: endIso })
        : Promise.resolve(null),
      incSql(null, null),
      expenseCatsSql(null, null),
      startIso ? incSql(startIso, endIso) : Promise.resolve(null),
      startIso ? expenseCatsSql(startIso, endIso) : Promise.resolve(null),
      sql<{ total: number; bank: number; cash_safe: number; promptpay: number }>`
        select
          coalesce(sum(amount), 0)::float8 as total,
          coalesce(sum(amount) filter (where channel = 'bank'), 0)::float8 as bank,
          coalesce(sum(amount) filter (where channel = 'cash_safe'), 0)::float8 as cash_safe,
          coalesce(sum(amount) filter (where channel = 'promptpay'), 0)::float8 as promptpay
        from profit_sweeps`,
      sql<{ adj: number }>`
        select coalesce(sum(delta), 0)::float8 as adj
        from pocket_adjustments
        where pocket = 'safe'`,
      startIso
        ? sql<{ total: number }>`
            select coalesce(sum(amount), 0)::float8 as total
            from profit_sweeps
            where created_at >= ${startIso}::timestamptz
              and (${endIso}::timestamptz is null or created_at < ${endIso}::timestamptz)`
        : Promise.resolve(null),
      sql<{ destination: string; amount: number; count: number }>`
        select destination, sum(amount)::float8 as amount, count(*)::int as count
        from profit_sweeps
        group by destination
        order by amount desc`,
      startIso
        ? sql<{
            id: number;
            amount: number;
            channel: SweepChannel;
            destination: string;
            note: string | null;
            staff_label: string | null;
            deduct_working_capital: boolean;
            at: string;
          }>`
            select id::int as id, amount::float8 as amount, channel, destination, note, staff_label,
                   coalesce(deduct_working_capital, false) as deduct_working_capital, created_at::text as at
            from profit_sweeps
            where created_at >= ${startIso}::timestamptz
              and (${endIso}::timestamptz is null or created_at < ${endIso}::timestamptz)
            order by created_at desc limit 60`
        : sql<{
            id: number;
            amount: number;
            channel: SweepChannel;
            destination: string;
            note: string | null;
            staff_label: string | null;
            deduct_working_capital: boolean;
            at: string;
          }>`
            select id::int as id, amount::float8 as amount, channel, destination, note, staff_label,
                   coalesce(deduct_working_capital, false) as deduct_working_capital, created_at::text as at
            from profit_sweeps
            order by created_at desc limit 60`,
      sql<{ d: string; l_inc: number; swept: number }>`
        with d as (
          select generate_series(
            (now() at time zone 'Asia/Bangkok')::date - 6,
            (now() at time zone 'Asia/Bangkok')::date,
            interval '1 day'
          )::date as d
        )
        select
          d.d::text as d,
          coalesce((select sum(amount) from ledger_entries l where l.kind = 'income' and l.counts and (l.created_at at time zone 'Asia/Bangkok')::date = d.d), 0)::float8 as l_inc,
          coalesce((select sum(amount) from profit_sweeps p where (p.created_at at time zone 'Asia/Bangkok')::date = d.d), 0)::float8 as swept
        from d order by d.d`,
      sql<{ d: string; cat: string; amount: number }>`
        select (created_at at time zone 'Asia/Bangkok')::date::text as d, category as cat, sum(amount)::float8 as amount
        from ledger_entries
        where kind = 'expense'
          and (created_at at time zone 'Asia/Bangkok')::date >= (now() at time zone 'Asia/Bangkok')::date - 6
        group by 1, 2`,
    ]);

    // Period = all-time when no explicit window (range "all").
    const periodAgg = periodOrdersAgg ?? allOrdersAgg;
    const allSplit = splitExpenseCategories(allExpenseCats);
    const periodSplit = periodExpenseCats ? splitExpenseCategories(periodExpenseCats) : allSplit;
    const periodInc = periodLedgerIncRows ? num(periodLedgerIncRows[0]?.inc) : num(allLedgerInc?.inc);

    // Accrual formulas (single source of truth, shared with vaultSnapshot):
    //   netProfit = revenue - COGS(sold) - opex ; stock cash purchases stay in cash flow only.
    const allRevenue = allOrdersAgg.revenue + num(allLedgerInc?.inc);
    const allNetProfit = allRevenue - allOrdersAgg.cogs - allSplit.ops;
    const periodRevenue = periodAgg.revenue + periodInc;
    const periodGrossProfit = periodRevenue - periodAgg.cogs;
    const periodNetProfit = periodGrossProfit - periodSplit.ops;

    const dailyOrderNet = new Map<string, number>(
      allOrdersAgg.daily.map((r) => [r.date, r.revenue - r.cogs]),
    );
    const opsByDay = new Map<string, number>();
    for (const r of sevenDayExpenseCats) {
      if (isCategoryGroup(r.cat, "stock")) continue;
      opsByDay.set(r.d, (opsByDay.get(r.d) ?? 0) + num(r.amount));
    }

    const safeManualAdjust = Math.round(num(safeAdjRow?.adj));
    const effectiveSweptTotal = Math.max(0, Math.round(num(sweepTotals?.total) + safeManualAdjust));
    const periodSwept = periodSweptRows ? num(periodSweptRows[0]?.total) : num(sweepTotals?.total);

    const days = last7.map((row) => {
      const ordNet = dailyOrderNet.get(row.d) ?? 0;
      return {
        date: row.d,
        netProfit: Math.round(ordNet + num(row.l_inc) - (opsByDay.get(row.d) ?? 0)),
        swept: Math.round(num(row.swept)),
      };
    });

    return {
      range: data.range,
      allTime: {
        revenue: Math.round(allRevenue),
        cogs: Math.round(allOrdersAgg.cogs),
        stockPurchases: Math.round(allSplit.stock),
        expenses: Math.round(allSplit.ops),
        netProfit: Math.round(allNetProfit),
        sweptTotal: effectiveSweptTotal,
        safeManualAdjust,
        unsweptAvailable: Math.round(allNetProfit - num(sweepTotals?.total)),
        byDestination: byDestination.map((d) => ({
          destination: d.destination,
          amount: Math.round(num(d.amount)),
          count: d.count,
        })),
        byChannel: {
          bank: Math.round(num(sweepTotals?.bank)),
          cash_safe: Math.max(0, Math.round(num(sweepTotals?.cash_safe) + safeManualAdjust)),
          promptpay: Math.round(num(sweepTotals?.promptpay)),
        },
      },
      period: {
        revenue: Math.round(periodRevenue),
        orderCount: periodAgg.count,
        cogs: Math.round(periodAgg.cogs),
        stockPurchases: Math.round(periodSplit.stock),
        grossProfit: Math.round(periodGrossProfit),
        expenses: Math.round(periodSplit.ops),
        netProfit: Math.round(periodNetProfit),
        sweptInPeriod: Math.round(periodSwept),
        unsweptInPeriod: Math.round(periodNetProfit - periodSwept),
        trackedCostItems: periodAgg.trackedCostItems,
      },
      days,
      sweeps: sweepsRows.map((s) => ({
        id: s.id,
        amount: Math.round(num(s.amount)),
        channel: s.channel,
        destination: s.destination,
        note: s.note,
        staffLabel: s.staff_label,
        deductWorkingCapital: Boolean(s.deduct_working_capital),
        at: s.at,
      })),
    };
  });

export const staffAddProfitSweep = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      amount: number;
      channel?: SweepChannel;
      destination?: string;
      note?: string;
      staffLabel?: string;
      deductWorkingCapital?: boolean;
    }) => {
      const amount = Math.round(Number(i?.amount) * 100) / 100;
      if (!(amount > 0 && amount <= 50_000_000)) throw new Error("จำนวนเงินโอนเก็บต้องมากกว่า 0 บาท");
      const ch: SweepChannel =
        i?.channel === "cash_safe" || i?.channel === "promptpay" ? i.channel : "bank";
      const destination = String(i?.destination ?? "").trim().slice(0, 50) || "บัญชีเก็บกำไรหลัก";
      return {
        token: String(i?.token ?? ""),
        amount,
        channel: ch,
        destination,
        note: String(i?.note ?? "").trim().slice(0, 140) || null,
        staffLabel: String(i?.staffLabel ?? "").trim().slice(0, 40) || null,
        deductWorkingCapital: Boolean(i?.deductWorkingCapital && ch !== "cash_safe" && destination !== "บัญชีสำรองทุนหมุนเวียน"),
      };
    },
  )
  .handler(async ({ data }) => {
    const { assertOwner } = await import("./staff.server.ts");
    await assertOwner(data.token);
    const sql = await getSql();
    await ensureSweepTable(sql);
    const [row] = await sql<{ id: number }>`
      insert into profit_sweeps (amount, channel, destination, note, staff_label, deduct_working_capital)
      values (${data.amount}, ${data.channel}, ${data.destination}, ${data.note}, ${data.staffLabel}, ${data.deductWorkingCapital})
      returning id::int as id`;
    if (process.env.TELEGRAM_BOT_TOKEN?.trim() || process.env.FB_PAGE_ACCESS_TOKEN?.trim()) {
      const { runInBackground } = await import("./bg-task.server.ts");
      runInBackground("vault-sweep-notify", async () => {
        const { notifyStaffCard, refreshLiveBoards, esc, MAIN_KB } = await import("./telegram.server.ts");
        const { vaultSnapshot } = await import("./ledger.server.ts");
        const cards = await import("./bot-cards.server.ts");
        const v = await vaultSnapshot(sql);
        const by = data.staffLabel || "Owner";
        const badge = { amount: data.amount, destination: data.destination, by };
        const cap = `🔐 <b>ตัดยอดโอนเก็บกำไร +฿${Math.round(data.amount).toLocaleString("en-US")}</b> → ${esc(data.destination)}\n🏦 สะสมในเซฟ <b>฿${v.sweptTotal.toLocaleString("en-US")}</b> · รอตัดโอน <b>฿${v.unsweptAvailable.toLocaleString("en-US")}</b>`;
        await notifyStaffCard(() => cards.vaultCard(v, badge), cap, MAIN_KB, () => cards.vaultGif(v, badge));
        await refreshLiveBoards();
      });
    }
    return { id: row.id };
  });

export const staffUpdateProfitSweep = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      id: number;
      amount: number;
      channel?: SweepChannel;
      destination?: string;
      note?: string | null;
    }) => {
      const id = parsePositiveIntId(i?.id);
      const amount = Math.round(Number(i?.amount) * 100) / 100;
      if (!(amount > 0 && amount <= 50_000_000)) throw new Error("จำนวนเงินไม่ถูกต้อง");
      const ch: SweepChannel =
        i?.channel === "cash_safe" || i?.channel === "promptpay" ? i.channel : "bank";
      const destination = String(i?.destination ?? "").trim().slice(0, 50) || "บัญชีเก็บกำไรหลัก";
      return {
        token: String(i?.token ?? ""),
        id,
        amount,
        channel: ch,
        destination,
        note: i?.note == null ? null : String(i.note).trim().slice(0, 140) || null,
      };
    },
  )
  .handler(async ({ data }) => {
    const { assertOwner } = await import("./staff.server.ts");
    await assertOwner(data.token);
    const sql = await getSql();
    await ensureSweepTable(sql);
    await sql`
      update profit_sweeps set
        amount = ${data.amount},
        channel = ${data.channel},
        destination = ${data.destination},
        note = ${data.note}
      where id = ${data.id}`;
    return { ok: true };
  });

export const staffDeleteProfitSweep = createServerFn({ method: "POST" })
  .validator((i: { token: string; id: number }) => ({
    token: String(i?.token ?? ""),
    id: parsePositiveIntId(i?.id),
  }))
  .handler(async ({ data }) => {
    const { assertOwner } = await import("./staff.server.ts");
    await assertOwner(data.token);
    const sql = await getSql();
    await ensureSweepTable(sql);
    await sql`delete from profit_sweeps where id = ${data.id}`;
    return { ok: true };
  });
