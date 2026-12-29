/** Ledger snapshot + Profit Vault snapshot + entry helpers shared by the Telegram bot (server-only). */
import type { Sql } from "./db.ts";
import { schemaReady } from "./sql-tx.ts";
import type { SummaryData, VaultCardData } from "./bot-cards.server.ts";
import { cashDiscrepancy, classifyPaymentChannel } from "./sales-totals.ts";
import { isCategoryGroup, normalizeCategory } from "./category-normalization.ts";

export const BOT_CATS = [
  { key: "ice", label: "ค่าน้ำแข็ง", icon: "🧊" },
  { key: "mixer", label: "มิกเซอร์/ไซรัป", icon: "🧪" },
  { key: "draw", label: "พนักงานเบิก", icon: "👷" },
  { key: "stock", label: "ค่าของ/สต๊อก", icon: "📦" },
  { key: "ship", label: "ค่าส่ง", icon: "🛵" },
  { key: "wage", label: "ค่าแรง", icon: "💵" },
  { key: "rent", label: "ค่าเช่า", icon: "🏠" },
  { key: "util", label: "ค่าน้ำ-ไฟ", icon: "💡" },
  { key: "mkt", label: "การตลาด", icon: "📣" },
  { key: "other", label: "อื่นๆ", icon: "➕" },
] as const;

export const SWEEP_CHANNELS = [
  { key: "bank" as const, label: "โอนเข้าธนาคาร", dest: "บัญชีเก็บกำไรหลัก", icon: "🏦" },
  { key: "cash_safe" as const, label: "เข้าเซฟเงินสด", dest: "เซฟเงินสดเจ้าของ", icon: "🔐" },
  { key: "promptpay" as const, label: "พร้อมเพย์เก็บ", dest: "พร้อมเพย์ส่วนตัว", icon: "📲" },
] as const;

/** Guess a category from free text, e.g. "ค่าน้ำแข็ง" → ice. */
export function guessCat(text: string): (typeof BOT_CATS)[number]["key"] | null {
  const t = text.toLowerCase();
  const rules: [RegExp, (typeof BOT_CATS)[number]["key"]][] = [
    [/น้ำแข็ง|กระสอบ/, "ice"],
    [/น้ำตาลสด|ติ่งฟง|ไซรัป|syrup|มิกเซอร์/, "mixer"],
    [/เบิก/, "draw"],
    [/โฆษณา|ads|แอด|การตลาด|ป้าย|ใบปลิว/, "mkt"],
    [/ของ|ขวด|ฝา|(?<![\p{L}\p{N}_])ใบ(?![\p{L}\p{N}_])|แก๊ส|ก๊าซ|น้ำดื่ม|หลอด|สติ๊กเกอร์|สติกเกอร์|ซิป|ซอง|วัตถุดิบ|สต๊อก|สต็อก|ซื้อ|ถุง|กล่อง|แพ็ค|แพ็ก/u, "stock"],
    [/ส่ง|ไรเดอร์|grab|lineman|ไลน์แมน|น้ำมัน|ค่าเดินทาง|แกร็บ/, "ship"],
    [/แรง|เงินเดือน|พนักงาน|โอที|(?<![\p{L}\p{N}_])ot(?![\p{L}\p{N}_])/u, "wage"],
    [/เช่า/, "rent"],
    [/ค่าน้ำ|ค่าไฟ|ไฟฟ้า|ประปา|เน็ต|อินเทอร์เน็ต/, "util"],
  ];
  return rules.find(([re]) => re.test(t))?.[1] ?? null;
}

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

export async function ledgerSnapshot(sql: Sql): Promise<SummaryData> {
  const [pend] = await sql<{ n: number }>`select count(*)::int as n from orders where status in ('received','delivering')`;
  const [li] = await sql<{ income: number; cashIncome: number; expense: number; slips: number }>`
    select coalesce(sum(amount) filter (where kind='income' and counts),0)::float8 as income,
           coalesce(sum(amount) filter (where kind='income' and counts and method='cash'),0)::float8 as "cashIncome",
           coalesce(sum(amount) filter (where kind='expense'),0)::float8 as expense,
           count(*) filter (where source in ('slip','telegram') and slip_ref is not null)::int as slips
    from ledger_entries where (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`;
  const catRows = await sql<{ cat: string; amount: number }>`
    select category as cat, sum(amount)::float8 as amount from ledger_entries
    where kind='expense' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date group by 1`;
  const series = await sql<{ d: string; income: number }>`
    with d as (select generate_series((now() at time zone 'Asia/Bangkok')::date - 6, (now() at time zone 'Asia/Bangkok')::date, interval '1 day')::date as d)
    select d.d::text as d,
      (coalesce((select sum(total) from orders o where o.status <> 'cancelled' and (o.created_at at time zone 'Asia/Bangkok')::date = d.d),0)
       + coalesce((select sum(amount) from ledger_entries l where l.kind='income' and l.counts and (l.created_at at time zone 'Asia/Bangkok')::date = d.d),0))::float8 as income
    from d order by d.d`;
  const todays = await sql<{ total: number; area: string | null; items_json: string }>`
    select total::float8 as total, area, items_json from orders
    where status <> 'cancelled' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`;

  // Single channel classifier for every order; cash + transfer + other === order revenue.
  let orderRevenue = 0;
  let cashOrders = 0;
  const agg = new Map<string, { name: string; qty: number; amount: number }>();
  for (const o of todays) {
    const total = num(o.total);
    orderRevenue += total;
    if (classifyPaymentChannel(o.area) === "cash") cashOrders += total;
    try {
      for (const it of JSON.parse(o.items_json) as { name?: string; qty?: number; price?: number }[]) {
        const name = String(it.name ?? "?");
        const cur = agg.get(name) ?? { name, qty: 0, amount: 0 };
        cur.qty += Number(it.qty) || 0;
        cur.amount += (Number(it.qty) || 0) * (Number(it.price) || 0);
        agg.set(name, cur);
      }
    } catch {
      /* skip malformed */
    }
  }

  // Normalize category spellings (keys vs Thai labels) before ranking top categories.
  const catAgg = new Map<string, number>();
  for (const r of catRows) {
    const label = normalizeCategory(r.cat) || r.cat;
    catAgg.set(label, (catAgg.get(label) ?? 0) + num(r.amount));
  }
  const topCats = [...catAgg.entries()]
    .map(([cat, amount]) => ({ cat, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3);

  const income = orderRevenue + num(li?.income);
  // Real cash figure, never clamped: cash > income is surfaced as a discrepancy badge.
  const cash = cashOrders + num(li?.cashIncome);
  return {
    cash,
    discrepancy: cashDiscrepancy(income, cash),
    top: [...agg.values()].sort((a, b) => b.amount - a.amount).slice(0, 4),
    income,
    expense: num(li?.expense),
    orders: todays.length,
    pending: Number(pend?.n ?? 0),
    slips: Number(li?.slips ?? 0),
    days: series.map((s) => ({ date: s.d, income: num(s.income) })),
    topCats,
  };
}

const ensuredProfitSweepsSql = new WeakSet<object>();

export async function ensureProfitSweepsTable(sql: Sql) {
  if (schemaReady(ensuredProfitSweepsSql, sql)) return;
  await sql`
    create table if not exists profit_sweeps (
      id          bigserial primary key,
      amount      numeric(12,2) not null check (amount > 0),
      channel     text not null default 'bank' check (channel in ('bank','cash_safe','promptpay')),
      destination text not null default 'บัญชีเก็บกำไรหลัก',
      note        text,
      staff_label text,
      created_at  timestamptz not null default now()
    )`;
  ensuredProfitSweepsSql.add(sql);
}

export interface OrderRevenueCogsWindow {
  fromIso?: string | null;
  toIso?: string | null;
}

export interface OrderRevenueCogsResult {
  revenue: number;
  cogs: number;
  count: number;
  /** number of items with a resolvable unit cost (stock + bundle + flower mappings) */
  trackedCostItems: number;
  daily: { date: string; revenue: number; cogs: number }[];
}

/**
 * Single SQL aggregation for order revenue and COGS (accrual), shared by the
 * vault snapshot and the staff vault summary so both compute identical numbers.
 * Unit costs resolve stock_levels plus bundle/flower component mappings exactly
 * like the storefront, and cancelled orders are always excluded.
 */
export async function aggregateOrderRevenueCogs(
  sql: Sql,
  window: OrderRevenueCogsWindow = {},
): Promise<OrderRevenueCogsResult> {
  const { BUNDLE_COMPONENTS_MAP, FLOWER_POOL_MAP } = await import("./stock.server.ts");
  const stockRows = await sql<{ item_id: string; cost: number }>`
    select item_id, cost::float8 as cost from stock_levels where cost > 0`;
  const costMap = new Map<string, number>(stockRows.map((r) => [r.item_id, num(r.cost)]));
  const unitCosts = new Map<string, number>(costMap);
  for (const [itemId, components] of Object.entries(BUNDLE_COMPONENTS_MAP)) {
    unitCosts.set(
      itemId,
      components.reduce((sum, c) => sum + (costMap.get(c.itemId) ?? 0) * c.qty, 0),
    );
  }
  for (const [itemId, flower] of Object.entries(FLOWER_POOL_MAP)) {
    unitCosts.set(
      itemId,
      (costMap.get(flower.poolId) ?? costMap.get(itemId) ?? 0) * flower.gramsPerPack,
    );
  }
  const costRows = [...unitCosts.entries()].map(([item_id, unit_cost]) => ({ item_id, unit_cost }));
  const fromIso = window.fromIso ?? null;
  const toIso = window.toIso ?? null;

  const [agg] = await sql<{ revenue: number; cogs: number; count: number; daily: unknown }>`
    with unit_cost as (
      select * from jsonb_to_recordset(${JSON.stringify(costRows)}::jsonb) as x(item_id text, unit_cost float8)
    ),
    order_cost as (
      select
        o.id,
        o.total::float8 as total,
        (o.created_at at time zone 'Asia/Bangkok')::date::text as bkk_date,
        coalesce(sum(
          (case when line->>'qty' ~ '^-?\\d+(\\.\\d+)?$' then (line->>'qty')::float8 else 0 end)
          * coalesce(uc.unit_cost, 0)
        ), 0)::float8 as order_cost
      from orders o
      left join lateral jsonb_array_elements(
        case when o.items_json ~ '^\\s*\\[' then o.items_json::jsonb else '[]'::jsonb end
      ) as line on true
      left join unit_cost uc on uc.item_id = line->>'id'
      where o.status <> 'cancelled'
        and (${fromIso}::timestamptz is null or o.created_at >= ${fromIso}::timestamptz)
        and (${toIso}::timestamptz is null or o.created_at < ${toIso}::timestamptz)
      group by o.id
    ),
    daily as (
      select bkk_date, sum(total)::float8 as revenue, sum(order_cost)::float8 as cogs
      from order_cost group by bkk_date
    )
    select
      (select coalesce(sum(total), 0)::float8 from order_cost) as revenue,
      (select coalesce(sum(order_cost), 0)::float8 from order_cost) as cogs,
      (select count(*)::int from order_cost) as count,
      coalesce(
        (select json_agg(json_build_object('date', bkk_date, 'revenue', revenue, 'cogs', cogs) order by bkk_date) from daily),
        '[]'::json
      ) as daily`;

  const dailyRows = (
    typeof agg?.daily === "string"
      ? JSON.parse(agg.daily)
      : Array.isArray(agg?.daily)
        ? agg.daily
        : []
  ) as { date: string; revenue: number; cogs: number }[];
  return {
    revenue: num(agg?.revenue),
    cogs: num(agg?.cogs),
    count: Number(agg?.count ?? 0),
    trackedCostItems: unitCosts.size,
    daily: dailyRows.map((r) => ({ date: r.date, revenue: num(r.revenue), cogs: num(r.cogs) })),
  };
}

/** Split expense rows into stock purchases (cash-flow only) vs operating expenses, using shared normalization. */
export function splitExpenseCategories(rows: { cat: string; amount: number }[]): { stock: number; ops: number } {
  let stock = 0;
  let ops = 0;
  for (const r of rows) {
    if (isCategoryGroup(r.cat, "stock")) stock += num(r.amount);
    else ops += num(r.amount);
  }
  return { stock, ops };
}

/**
 * Expense totals by category for the profit formulas. A boiled pot's cost already reaches profit
 * through the cost of each bottle sold, so its ledger entry counts as a stock purchase here.
 */
const PROFIT_CATEGORY_SQL = `case when category = 'มิกเซอร์/ไซรัป' and note like 'ต้นทุนหม้อ POT-%' then 'stock' else category end`;

export function expenseTotals(sql: Sql, from: string | null = null, to: string | null = null) {
  return sql.query<{ cat: string; amount: number }>(
    `select ${PROFIT_CATEGORY_SQL} as cat, sum(amount)::float8 as amount from ledger_entries
     where kind = 'expense'
       and ($1::timestamptz is null or created_at >= $1::timestamptz)
       and ($2::timestamptz is null or created_at < $2::timestamptz)
     group by 1`,
    [from, to],
  );
}

export function expenseTotalsLast7Days(sql: Sql) {
  return sql.query<{ d: string; cat: string; amount: number }>(
    `select (created_at at time zone 'Asia/Bangkok')::date::text as d, ${PROFIT_CATEGORY_SQL} as cat, sum(amount)::float8 as amount
     from ledger_entries
     where kind = 'expense'
       and (created_at at time zone 'Asia/Bangkok')::date >= (now() at time zone 'Asia/Bangkok')::date - 6
     group by 1, 2`,
  );
}

/** Snapshot of cumulative Profit Vault (net profit, total swept into safe/bank, unswept available, 7-day sweep vs profit). */
export async function vaultSnapshot(sql: Sql): Promise<VaultCardData> {
  await ensureProfitSweepsTable(sql);

  // All-time order revenue + COGS in SQL (single source of truth with staffVaultSummary).
  const orderAgg = await aggregateOrderRevenueCogs(sql);
  const dailyOrderNet = new Map<string, number>(
    orderAgg.daily.map((r) => [r.date, r.revenue - r.cogs]),
  );

  const [allLedgerInc, allExpenseCats] = await Promise.all([
    sql<{ inc: number }>`
      select coalesce(sum(amount) filter (where kind = 'income' and counts), 0)::float8 as inc
      from ledger_entries`,
    expenseTotals(sql),
  ]);
  const allLedger = splitExpenseCategories(allExpenseCats);
  const otherIncome = num(allLedgerInc[0]?.inc);

  // Accrual net profit: revenue - COGS(sold) - opex. Stock cash purchases are
  // reported separately and never double-deducted here.
  const netProfit = Math.round(orderAgg.revenue + otherIncome - orderAgg.cogs - allLedger.ops);
  const stockPurchases = Math.round(allLedger.stock);

  const [sweepTotals] = await sql<{ total: number; bank: number; cash_safe: number; promptpay: number; today: number }>`
    select
      coalesce(sum(amount), 0)::float8 as total,
      coalesce(sum(amount) filter (where channel = 'bank'), 0)::float8 as bank,
      coalesce(sum(amount) filter (where channel = 'cash_safe'), 0)::float8 as cash_safe,
      coalesce(sum(amount) filter (where channel = 'promptpay'), 0)::float8 as promptpay,
      coalesce(sum(amount) filter (where (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date), 0)::float8 as today
    from profit_sweeps`;

  const recent = await sql<{ amount: number; destination: string; channel: string; staff_label: string | null }>`
    select amount::float8 as amount, destination, channel, staff_label
    from profit_sweeps order by created_at desc limit 4`;

  const [last7, sevenDayExpenseCats] = await Promise.all([
    sql<{ d: string; l_inc: number; swept: number }>`
      with d as (
        select generate_series((now() at time zone 'Asia/Bangkok')::date - 6, (now() at time zone 'Asia/Bangkok')::date, interval '1 day')::date as d
      )
      select
        d.d::text as d,
        coalesce((select sum(amount) from ledger_entries l where l.kind = 'income' and l.counts and (l.created_at at time zone 'Asia/Bangkok')::date = d.d), 0)::float8 as l_inc,
        coalesce((select sum(amount) from profit_sweeps p where (p.created_at at time zone 'Asia/Bangkok')::date = d.d), 0)::float8 as swept
      from d order by d.d`,
    expenseTotalsLast7Days(sql),
  ]);
  const opsByDay = new Map<string, number>();
  for (const r of sevenDayExpenseCats) {
    if (isCategoryGroup(r.cat, "stock")) continue;
    opsByDay.set(r.d, (opsByDay.get(r.d) ?? 0) + num(r.amount));
  }

  const sweptTotal = Math.round(num(sweepTotals?.total));
  return {
    netProfit,
    stockPurchases,
    sweptTotal,
    unsweptAvailable: netProfit - sweptTotal,
    sweptToday: Math.round(num(sweepTotals?.today)),
    channels: {
      bank: Math.round(num(sweepTotals?.bank)),
      cash_safe: Math.round(num(sweepTotals?.cash_safe)),
      promptpay: Math.round(num(sweepTotals?.promptpay)),
    },
    recent: recent.map((r) => ({
      amount: Math.round(num(r.amount)),
      destination: r.destination,
      channel: r.channel,
      by: r.staff_label,
    })),
    days: last7.map((r) => ({
      date: r.d,
      netProfit: Math.round((dailyOrderNet.get(r.d) ?? 0) + num(r.l_inc) - (opsByDay.get(r.d) ?? 0)),
      swept: Math.round(num(r.swept)),
    })),
  };
}

export async function addSweepEntry(
  sql: Sql,
  s: { amount: number; channel: "bank" | "cash_safe" | "promptpay"; destination: string; note: string | null; staff: string },
) {
  await ensureProfitSweepsTable(sql);
  const [row] = await sql<{ id: number }>`
    insert into profit_sweeps (amount, channel, destination, note, staff_label)
    values (${s.amount}, ${s.channel}, ${s.destination}, ${s.note}, ${s.staff})
    returning id::int as id`;
  return { id: row.id };
}

export type EntryInput = {
  kind: "income" | "expense";
  amount: number;
  category: string;
  note: string | null;
  slipRef: string | null;
  staff: string;
  pocket?: "counter_cash" | "working_capital" | "advance";
  pocketAmount?: number | null;
  pocket2?: "counter_cash" | "working_capital" | "advance" | null;
};

export async function addEntry(sql: Sql, e: EntryInput) {
  const isSlip = !!e.slipRef;
  const { ensureBatchAndWithdrawalTables, resolveExpensePockets } = await import("./batch.server.ts");
  await ensureBatchAndWithdrawalTables(sql);
  const pocketRes =
    e.kind === "expense"
      ? await resolveExpensePockets(sql, e.amount, {
          pocket: e.pocket ?? "counter_cash",
          pocketAmount: e.pocketAmount,
          pocket2: e.pocket2,
          autoSplit: e.pocket2 == null,
        })
      : { pocket: "counter_cash" as const, pocketAmount: null, pocket2: null, pocket2Amount: 0, label: "" };

  try {
    const r = await sql<{ id: number }>`
      insert into ledger_entries (kind, amount, category, method, note, source, slip_ref, staff_label, pocket, pocket_amount, pocket2, pocket2_amount)
      values (${e.kind}, ${e.amount}, ${normalizeCategory(e.category)}, ${isSlip ? "transfer" : "cash"}, ${e.note}, 'telegram', ${e.slipRef}, ${e.staff},
              ${pocketRes.pocket}, ${pocketRes.pocketAmount}, ${pocketRes.pocket2}, ${pocketRes.pocket2Amount})
      returning id::int as id`;
    return { id: r[0].id, duplicate: false, pocketLabel: pocketRes.label };
  } catch (err) {
    if (e.slipRef && /ledger_slip_ref_uidx|unique|duplicate/i.test(String(err instanceof Error ? err.message : err))) return { id: 0, duplicate: true, pocketLabel: "" };
    throw err;
  }
}

export async function todayTotals(sql: Sql) {
  const s = await ledgerSnapshot(sql);
  return { income: s.income, expense: s.expense };
}
