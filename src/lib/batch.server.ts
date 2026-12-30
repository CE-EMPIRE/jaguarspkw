/** Server-only helpers for boil batches (หม้อต้ม/มิกเซอร์) & staff withdrawals (เมนูพนักงานเบิก / ชื่อ x). */
import type { Sql } from "./db.ts";
import { schemaReady, withTransaction } from "./sql-tx.ts";
import { withActor } from "./audit.server.ts";
import { moveStock } from "./stock.server.ts";
import { classifyPaymentChannel, expectedShiftCash } from "./sales-totals.ts";
import {
  ADVANCE_PAYERS,
  FLAVOR_META,
  MIXER_PRESETS,
  computePocketSplit,
  pocketMeta,
  type AdjustablePocket,
  type AdvancePayerSummary,
  type BatchOverviewData,
  type BoilBatchItem,
  type EmployeeWithdrawalSummary,
  type ExpensePocket,
  type FinanceConfigData,
  type FlavorKey,
  type ManagedPocket,
  type MixerPresetKey,
  type PocketAdjustmentLogItem,
  type PocketBalances,
  type StaffWithdrawalItem,
  type WorkingCapitalAuditData,
  type WorkingCapitalFlowItem,
} from "./batch-constants.ts";

export type ExpensePocketInput = {
  pocket?: ExpensePocket;
  pocketAmount?: number | null;
  pocket2?: ExpensePocket | null;
  pocket2Amount?: number | null;
  autoSplit?: boolean;
};

const ensuredBatchSql = new WeakSet<object>();

const bkkIsoFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function bangkokTodayStartIso(): string {
  const bkkToday = bkkIsoFmt.format(new Date());
  return new Date(Date.parse(`${bkkToday}T00:00:00+07:00`)).toISOString();
}

/**
 * Start of the open shift while no shift has ever been closed: the first
 * recorded activity, NOT today's midnight. The shop runs 24h, so restarting at
 * 00:00 silently dropped the previous evening's cash from the drawer total.
 * Once a close exists, callers use its created_at instead.
 */
export async function openShiftSinceIso(sql: Sql): Promise<string> {
  const [row] = await sql<{ ms: number | null }>`
    select floor(extract(epoch from min(t)) * 1000)::float8 as ms
    from (
      select min(created_at) as t from orders
      union all select min(created_at) from ledger_entries
      union all select min(created_at) from pocket_adjustments
      union all select min(created_at) from stamp_events
    ) first_activity`;
  return row?.ms != null ? new Date(Number(row.ms)).toISOString() : bangkokTodayStartIso();
}

export async function ensureBatchAndWithdrawalTables(sql: Sql) {
  if (schemaReady(ensuredBatchSql, sql)) return;
  await sql`
    create table if not exists boil_batches (
      id               bigserial primary key,
      batch_code       text not null,
      flavor           text not null check (flavor in ('red','silver','kai')),
      palm_sugar_qty   numeric(8,2) not null default 0,
      dingfong_qty     numeric(8,2) not null default 0,
      syrup_flavor     text not null default 'red' check (syrup_flavor in ('red','silver','kai')),
      syrup_qty        numeric(8,2) not null default 0,
      syrup_unit_cost  numeric(10,2) not null default 60,
      ice_sack_qty     numeric(8,2) not null default 0,
      leaf_other_cost  numeric(10,2) not null default 0,
      total_cost       numeric(12,2) not null,
      bottles_yield    integer not null check (bottles_yield > 0),
      cost_per_bottle  numeric(10,2) not null,
      boil_minutes     integer not null check (boil_minutes > 0),
      added_to_stock   boolean not null default true,
      logged_expense   boolean not null default false,
      note             text,
      staff_label      text,
      created_at       timestamptz not null default now()
    )`;
  await sql`create index if not exists boil_batches_time_idx on boil_batches (created_at desc)`;
  await sql`
    create table if not exists staff_withdrawals (
      id            bigserial primary key,
      employee_name text not null,
      amount        numeric(12,2) not null check (amount > 0),
      note          text,
      ledger_id     bigint,
      staff_label   text,
      created_at    timestamptz not null default now()
    )`;
  await sql`create index if not exists staff_withdrawals_time_idx on staff_withdrawals (created_at desc)`;
  await sql`alter table ledger_entries add column if not exists pocket text not null default 'counter_cash'`;
  await sql`alter table ledger_entries add column if not exists pocket_amount numeric(12,2)`;
  await sql`alter table ledger_entries add column if not exists pocket2 text`;
  await sql`alter table ledger_entries add column if not exists pocket2_amount numeric(12,2) not null default 0`;
  await sql`alter table ledger_entries add column if not exists advance_cleared boolean not null default false`;
  await sql`alter table ledger_entries add column if not exists advanced_by text`;
  await sql`
    create table if not exists pocket_adjustments (
      id          bigserial primary key,
      pocket      text not null check (pocket in ('counter_cash','working_capital','advance','safe')),
      delta       numeric(12,2) not null,
      note        text,
      staff_label text,
      created_at  timestamptz not null default now()
    )`;
  await sql`alter table pocket_adjustments drop constraint if exists pocket_adjustments_pocket_check`.catch(() => {});
  await sql`
    alter table pocket_adjustments
      add constraint pocket_adjustments_pocket_check
      check (pocket in ('counter_cash','working_capital','advance','safe'))
  `.catch(() => {});
  await sql`create index if not exists pocket_adjustments_time_idx on pocket_adjustments (created_at desc)`;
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
  await sql`
    create table if not exists accounting_config (
      key        text primary key,
      value      text not null,
      updated_at timestamptz not null default now()
    )`;
  await sql`
    insert into accounting_config (key, value)
    values
      ('working_capital_transfer_since', now()::text),
      ('default_opening_float', '200'),
      ('working_capital_target', '3000'),
      ('staff_can_manage_finance', 'true')
    on conflict (key) do nothing`;
  await sql`alter table shift_closes add column if not exists safe_transfer_amount numeric(12,2) not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists next_opening_float numeric(12,2) not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists float_configured boolean not null default false`.catch(() => {});
  await sql`alter table shift_closes add column if not exists profit_sweep_id bigint`.catch(() => {});
  ensuredBatchSql.add(sql);
}

/** Timestamp from which customer transfer/QR payments automatically feed Working Capital ("ตั้งแต่นี้เป็นต้นไป"). */
export async function getWorkingCapitalTransferSince(sql: Sql): Promise<string> {
  await ensureBatchAndWithdrawalTables(sql);
  const [cfg] = await sql<{ value: string }>`
    select value from accounting_config where key = 'working_capital_transfer_since'`;
  if (cfg?.value && !Number.isNaN(Date.parse(cfg.value))) {
    return new Date(cfg.value).toISOString();
  }
  const nowIso = new Date().toISOString();
  await sql`
    insert into accounting_config (key, value, updated_at)
    values ('working_capital_transfer_since', ${nowIso}, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
  return nowIso;
}

export async function setWorkingCapitalTransferSince(sql: Sql, isoOrDate: string): Promise<string> {
  await ensureBatchAndWithdrawalTables(sql);
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate.trim())
    ? new Date(`${isoOrDate.trim()}T00:00:00+07:00`)
    : new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) throw new Error("รูปแบบวันเวลาเริ่มนับไม่ถูกต้อง");
  const iso = parsed.toISOString();
  await sql`
    insert into accounting_config (key, value, updated_at)
    values ('working_capital_transfer_since', ${iso}, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
  return iso;
}

export async function getFinanceConfig(sql: Sql): Promise<FinanceConfigData> {
  await ensureBatchAndWithdrawalTables(sql);
  const rows = await sql<{ key: string; value: string }>`
    select key, value from accounting_config
    where key in ('default_opening_float', 'working_capital_target', 'staff_can_manage_finance', 'working_capital_transfer_since')`;
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const rawFloat = Number(map.get("default_opening_float") ?? 200);
  const rawTarget = Number(map.get("working_capital_target") ?? 3000);
  const rawStaffFlag = (map.get("staff_can_manage_finance") ?? "true").trim().toLowerCase();
  const rawSince = map.get("working_capital_transfer_since") ?? "";
  const transferSince =
    rawSince && !Number.isNaN(Date.parse(rawSince))
      ? new Date(rawSince).toISOString()
      : await getWorkingCapitalTransferSince(sql);
  return {
    defaultOpeningFloat: Number.isFinite(rawFloat) && rawFloat >= 0 ? Math.round(rawFloat) : 200,
    reserveTarget: Number.isFinite(rawTarget) && rawTarget >= 0 ? Math.round(rawTarget) : 3000,
    staffCanManageFinance: rawStaffFlag !== "false" && rawStaffFlag !== "0",
    transferSince,
  };
}

export async function saveFinanceConfig(
  sql: Sql,
  input: {
    defaultOpeningFloat?: number;
    reserveTarget?: number;
    staffCanManageFinance?: boolean;
    transferSince?: string;
  },
): Promise<FinanceConfigData> {
  await ensureBatchAndWithdrawalTables(sql);
  if (input.defaultOpeningFloat !== undefined && Number.isFinite(input.defaultOpeningFloat)) {
    const val = String(Math.max(0, Math.min(5_000_000, Math.round(input.defaultOpeningFloat))));
    await sql`
      insert into accounting_config (key, value, updated_at)
      values ('default_opening_float', ${val}, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
  }
  if (input.reserveTarget !== undefined && Number.isFinite(input.reserveTarget)) {
    const val = String(Math.max(0, Math.min(50_000_000, Math.round(input.reserveTarget))));
    await sql`
      insert into accounting_config (key, value, updated_at)
      values ('working_capital_target', ${val}, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
  }
  if (input.staffCanManageFinance !== undefined) {
    const val = input.staffCanManageFinance ? "true" : "false";
    await sql`
      insert into accounting_config (key, value, updated_at)
      values ('staff_can_manage_finance', ${val}, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
  }
  if (input.transferSince && input.transferSince.trim()) {
    await setWorkingCapitalTransferSince(sql, input.transferSince.trim());
  }
  return getFinanceConfig(sql);
}

/** Live balances across Cashier Drawer, Working Capital Reserve, Safe, and Advance Reimbursements. */
export async function getPocketBalances(sql: Sql): Promise<PocketBalances> {
  await ensureBatchAndWithdrawalTables(sql);
  const config = await getFinanceConfig(sql);
  const transferSince = config.transferSince;

  const [lastShift] = await sql<{
    created_at: string;
    cash_counted: number;
    safe_transfer_amount: number;
    next_opening_float: number;
    float_configured: boolean;
  }>`
    select created_at::text as created_at,
           coalesce(cash_counted, 0)::float8 as cash_counted,
           coalesce(safe_transfer_amount, 0)::float8 as safe_transfer_amount,
           coalesce(next_opening_float, 0)::float8 as next_opening_float,
           coalesce(float_configured, false) as float_configured
    from shift_closes
    order by created_at desc, id desc
    limit 1`;

  const hasShift = Boolean(lastShift);
  const shiftSince = lastShift?.created_at ?? (await openShiftSinceIso(sql));
  // Must match computeShiftWindow in ops-api.ts: when the float was not configured,
  // the next opening float is counted cash minus the safe transfer (not counted cash alone).
  const prevShiftFloat = lastShift
    ? lastShift.float_configured
      ? Math.max(0, Math.round(lastShift.next_opening_float))
      : Math.max(0, Math.round(lastShift.cash_counted - (lastShift.safe_transfer_amount ?? 0)))
    : 0;
  const lastSafeTransfer = Math.max(0, Math.round(lastShift?.safe_transfer_amount ?? 0));

  const shiftMs = Date.parse(shiftSince);
  const parsedTransferMs = Date.parse(transferSince);
  const transferMs = Number.isFinite(parsedTransferMs) ? parsedTransferMs : shiftMs;
  const ordersSince = new Date(Math.min(shiftMs, transferMs)).toISOString();
  const bkkDayFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const bkkToday = bkkDayFmt.format(new Date());

  const [[row], payerRows, recentRows, orderRows] = await Promise.all([
    sql<{
      cash_led: number;
      adj_counter: number;
      spent_counter: number;
      adj_work: number;
      sweep_work: number;
      sweep_deduct: number;
      transfer_led: number;
      transfer_led_today: number;
      spent_work: number;
      adv_pending: number;
      adv_today: number;
      adv_cleared: number;
      safe_swept: number;
      safe_cash_swept: number;
      safe_bank_swept: number;
      adj_safe: number;
    }>`
      with bkk as (
        select (now() at time zone 'Asia/Bangkok')::date as today
      ),
      exp as (
        select
          coalesce(sum(
            case when (
              (${hasShift}::boolean and l.created_at > ${shiftSince}::timestamptz)
              or (not ${hasShift}::boolean and l.created_at >= ${shiftSince}::timestamptz)
            ) then
              (case when coalesce(l.pocket, 'counter_cash') = 'counter_cash' then coalesce(l.pocket_amount, l.amount) else 0 end) +
              (case when l.pocket2 = 'counter_cash' then coalesce(l.pocket2_amount, 0) else 0 end)
            else 0 end
          ), 0)::float8 as spent_counter,
          coalesce(sum(
            (case when l.pocket = 'working_capital' then coalesce(l.pocket_amount, l.amount) else 0 end) +
            (case when l.pocket2 = 'working_capital' then coalesce(l.pocket2_amount, 0) else 0 end)
          ), 0)::float8 as spent_work,
          coalesce(sum(
            case when not coalesce(l.advance_cleared, false) then
              (case when l.pocket = 'advance' then coalesce(l.pocket_amount, l.amount) else 0 end) +
              (case when l.pocket2 = 'advance' then coalesce(l.pocket2_amount, 0) else 0 end)
            else 0 end
          ), 0)::float8 as adv_pending,
          coalesce(sum(
            case when (l.created_at at time zone 'Asia/Bangkok')::date = (select today from bkk) then
              (case when l.pocket = 'advance' then coalesce(l.pocket_amount, l.amount) else 0 end) +
              (case when l.pocket2 = 'advance' then coalesce(l.pocket2_amount, 0) else 0 end)
            else 0 end
          ), 0)::float8 as adv_today,
          coalesce(sum(
            case when coalesce(l.advance_cleared, false) then
              (case when l.pocket = 'advance' then coalesce(l.pocket_amount, l.amount) else 0 end) +
              (case when l.pocket2 = 'advance' then coalesce(l.pocket2_amount, 0) else 0 end)
            else 0 end
          ), 0)::float8 as adv_cleared
        from ledger_entries l
        where l.kind = 'expense'
      )
      select
        coalesce((
          select sum(amount) from ledger_entries
          where kind = 'income' and counts and method = 'cash'
            and ((${hasShift}::boolean and created_at > ${shiftSince}::timestamptz)
                 or (not ${hasShift}::boolean and created_at >= ${shiftSince}::timestamptz))
        ), 0)::float8 as cash_led,
        coalesce((
          select sum(delta) from pocket_adjustments
          where pocket = 'counter_cash'
            and ((${hasShift}::boolean and created_at > ${shiftSince}::timestamptz)
                 or (not ${hasShift}::boolean and created_at >= ${shiftSince}::timestamptz))
        ), 0)::float8 as adj_counter,
        coalesce((
          select sum(delta) from pocket_adjustments
          where pocket = 'working_capital'
        ), 0)::float8 as adj_work,
        coalesce((
          select sum(amount) from profit_sweeps
          where destination = 'บัญชีสำรองทุนหมุนเวียน'
        ), 0)::float8 as sweep_work,
        coalesce((
          select sum(amount) from profit_sweeps
          where coalesce(deduct_working_capital, false) = true
            and destination <> 'บัญชีสำรองทุนหมุนเวียน'
        ), 0)::float8 as sweep_deduct,
        coalesce((
          select sum(l.amount)
          from ledger_entries l
          left join orders o on o.order_code = l.order_code
          where l.kind = 'income'
            and l.method in ('qr', 'transfer')
            and l.created_at >= ${transferSince}::timestamptz
            and (
              l.counts = true
              or (
                l.order_code is not null
                and o.id is not null
                and o.status <> 'cancelled'
                and not (coalesce(o.area, '') ilike '%QR%' or coalesce(o.area, '') ilike '%โอน%')
              )
            )
        ), 0)::float8 as transfer_led,
        coalesce((
          select sum(l.amount)
          from ledger_entries l
          left join orders o on o.order_code = l.order_code
          where l.kind = 'income'
            and l.method in ('qr', 'transfer')
            and l.created_at >= ${transferSince}::timestamptz
            and (l.created_at at time zone 'Asia/Bangkok')::date = (select today from bkk)
            and (
              l.counts = true
              or (
                l.order_code is not null
                and o.id is not null
                and o.status <> 'cancelled'
                and not (coalesce(o.area, '') ilike '%QR%' or coalesce(o.area, '') ilike '%โอน%')
              )
            )
        ), 0)::float8 as transfer_led_today,
        (coalesce((
          select sum(amount) from profit_sweeps
          where destination <> 'บัญชีสำรองทุนหมุนเวียน'
        ), 0) + coalesce((
          select sum(safe_transfer_amount) from shift_closes
          where profit_sweep_id is null and coalesce(safe_transfer_amount, 0) > 0
        ), 0))::float8 as safe_swept,
        (coalesce((
          select sum(amount) from profit_sweeps
          where destination <> 'บัญชีสำรองทุนหมุนเวียน' and channel = 'cash_safe'
        ), 0) + coalesce((
          select sum(safe_transfer_amount) from shift_closes
          where profit_sweep_id is null and coalesce(safe_transfer_amount, 0) > 0
        ), 0))::float8 as safe_cash_swept,
        coalesce((
          select sum(amount) from profit_sweeps
          where destination <> 'บัญชีสำรองทุนหมุนเวียน' and channel <> 'cash_safe'
        ), 0)::float8 as safe_bank_swept,
        coalesce((
          select sum(delta) from pocket_adjustments
          where pocket = 'safe'
        ), 0)::float8 as adj_safe,
        exp.spent_counter,
        exp.spent_work,
        exp.adv_pending,
        exp.adv_today,
        exp.adv_cleared
      from exp`,
    sql<{
      payer: string;
      pending: number;
      today: number;
      cleared: number;
      cnt: number;
    }>`
      with bkk as (select (now() at time zone 'Asia/Bangkok')::date as today)
      select
        coalesce(nullif(trim(l.advanced_by), ''), 'ไม่ระบุ') as payer,
        coalesce(sum(
          case when not coalesce(l.advance_cleared, false) then
            (case when l.pocket = 'advance' then coalesce(l.pocket_amount, l.amount) else 0 end) +
            (case when l.pocket2 = 'advance' then coalesce(l.pocket2_amount, 0) else 0 end)
          else 0 end
        ), 0)::float8 as pending,
        coalesce(sum(
          case when (l.created_at at time zone 'Asia/Bangkok')::date = (select today from bkk) then
            (case when l.pocket = 'advance' then coalesce(l.pocket_amount, l.amount) else 0 end) +
            (case when l.pocket2 = 'advance' then coalesce(l.pocket2_amount, 0) else 0 end)
          else 0 end
        ), 0)::float8 as today,
        coalesce(sum(
          case when coalesce(l.advance_cleared, false) then
            (case when l.pocket = 'advance' then coalesce(l.pocket_amount, l.amount) else 0 end) +
            (case when l.pocket2 = 'advance' then coalesce(l.pocket2_amount, 0) else 0 end)
          else 0 end
        ), 0)::float8 as cleared,
        count(*)::int as cnt
      from ledger_entries l
      where l.kind = 'expense'
        and (l.pocket = 'advance' or l.pocket2 = 'advance')
      group by 1`,
    sql<{ id: number; pocket: AdjustablePocket; delta: number; note: string | null; staff_label: string | null; at: string }>`
      select id::int as id, pocket, delta::float8 as delta, note, staff_label, created_at::text as at
      from pocket_adjustments
      order by created_at desc, id desc
      limit 20`,
    sql<{ total: number; area: string | null; at: string }>`
      select total::float8 as total, area, created_at::text as at
      from orders
      where status <> 'cancelled' and created_at >= ${ordersSince}::timestamptz`,
  ]);

  // Single shared channel classifier for orders (same result as shift close, Ledger and Dashboard).
  let cashOrd = 0;
  let transferOrd = 0;
  let transferOrdToday = 0;
  for (const o of orderRows) {
    const total = Number(o.total) || 0;
    const ms = Date.parse(o.at);
    const channel = classifyPaymentChannel(o.area);
    const inShift = hasShift ? ms > shiftMs : ms >= shiftMs;
    if (inShift && channel === "cash") cashOrd += total;
    if (ms >= transferMs && channel === "transfer") {
      transferOrd += total;
      if (bkkDayFmt.format(new Date(ms)) === bkkToday) transferOrdToday += total;
    }
  }

  const todayCashIn = Math.round(cashOrd + (row?.cash_led ?? 0));
  const netCounterFloat = Math.round(prevShiftFloat + (row?.adj_counter ?? 0));
  // Raw balances: negative available cash is shown as-is so discrepancies stay visible.
  const openingFloat = netCounterFloat;
  const todayCounterSpent = Math.round(row?.spent_counter ?? 0);
  const counterAvail = Math.round(
    expectedShiftCash({
      openingFloat: netCounterFloat,
      cashSales: cashOrd,
      manualCashIn: row?.cash_led ?? 0,
      cashExpenses: todayCounterSpent,
      withdrawals: 0,
    }),
  );

  const transferInTotal = Math.round(transferOrd + (row?.transfer_led ?? 0));
  const transferInToday = Math.round(transferOrdToday + (row?.transfer_led_today ?? 0));
  const manualFunded = Math.round(row?.adj_work ?? 0);
  const sweepIn = Math.round(row?.sweep_work ?? 0);
  const sweepDeducted = Math.round(row?.sweep_deduct ?? 0);
  const totalFunded = manualFunded + sweepIn + transferInTotal;
  const totalWorkSpent = Math.round(row?.spent_work ?? 0);
  const workAvail = totalFunded - totalWorkSpent - sweepDeducted;

  const safeSwept = Math.round(row?.safe_swept ?? 0);
  const safeManual = Math.round(row?.adj_safe ?? 0);
  const safeAvail = safeSwept + safeManual;

  const payerMap = new Map<string, AdvancePayerSummary>();
  for (const preset of ADVANCE_PAYERS) {
    payerMap.set(preset, { payer: preset, pending: 0, today: 0, cleared: 0, count: 0 });
  }
  for (const pr of payerRows) {
    payerMap.set(pr.payer, {
      payer: pr.payer,
      pending: Math.round(pr.pending),
      today: Math.round(pr.today),
      cleared: Math.round(pr.cleared),
      count: Number(pr.cnt),
    });
  }
  const byPayer: AdvancePayerSummary[] = [
    ...ADVANCE_PAYERS.map((p) => payerMap.get(p)!),
    ...Array.from(payerMap.values()).filter((p) => !(ADVANCE_PAYERS as readonly string[]).includes(p.payer)),
  ];

  const recentAdjustments: PocketAdjustmentLogItem[] = recentRows.map((r) => ({
    id: r.id,
    pocket: r.pocket,
    delta: Math.round(r.delta),
    note: r.note,
    staffLabel: r.staff_label,
    at: r.at,
  }));

  return {
    counterCash: {
      available: counterAvail,
      todayCashIn,
      openingFloat,
      todaySpent: todayCounterSpent,
      shiftSince,
      lastSafeTransfer,
    },
    workingCapital: {
      available: workAvail,
      totalFunded,
      totalSpent: totalWorkSpent + sweepDeducted,
      transferInTotal,
      transferInToday,
      manualFunded,
      sweepIn,
      sweepDeducted,
      transferSince,
    },
    advance: {
      pendingReimburse: Math.round(row?.adv_pending ?? 0),
      todayAdvance: Math.round(row?.adv_today ?? 0),
      clearedTotal: Math.round(row?.adv_cleared ?? 0),
      byPayer,
    },
    safe: {
      available: safeAvail,
      sweptIn: safeSwept,
      manualAdjust: safeManual,
      cashSafeSwept: Math.round(row?.safe_cash_swept ?? 0),
      bankSwept: Math.round(row?.safe_bank_swept ?? 0),
    },
    config,
    recentAdjustments,
  };
}

/** Detailed running-balance audit trail for Working Capital (customer transfers in, manual top-ups, sweeps, expenses out). */
export async function getWorkingCapitalAudit(
  sql: Sql,
  opts: { fromIso: string; toIso: string },
): Promise<WorkingCapitalAuditData> {
  await ensureBatchAndWithdrawalTables(sql);
  const transferSince = await getWorkingCapitalTransferSince(sql);

  const [ordRows, ledInRows, adjRows, sweepInRows, sweepOutRows, expRows] = await Promise.all([
    sql<{ id: number; order_code: string; total: number; area: string | null; staff_label: string | null; at: string }>`
      select id::int as id, order_code, total::float8 as total, area, staff_label, created_at::text as at
      from orders
      where status <> 'cancelled'
        and (area ilike '%QR%' or area ilike '%โอน%')
        and created_at >= ${transferSince}::timestamptz
        and created_at < ${opts.toIso}::timestamptz`,
    sql<{ id: number; amount: number; category: string; source: string; slip_bank: string | null; order_code: string | null; note: string | null; at: string }>`
      select l.id::int as id, l.amount::float8 as amount, l.category, l.source, l.slip_bank, l.order_code, l.note, l.created_at::text as at
      from ledger_entries l
      left join orders o on o.order_code = l.order_code
      where l.kind = 'income'
        and l.method in ('qr', 'transfer')
        and l.created_at >= ${transferSince}::timestamptz
        and l.created_at < ${opts.toIso}::timestamptz
        and (
          l.counts = true
          or (
            l.order_code is not null
            and o.id is not null
            and o.status <> 'cancelled'
            and not (coalesce(o.area, '') ilike '%QR%' or coalesce(o.area, '') ilike '%โอน%')
          )
        )`,
    sql<{ id: number; delta: number; note: string | null; staff_label: string | null; at: string }>`
      select id::int as id, delta::float8 as delta, note, staff_label, created_at::text as at
      from pocket_adjustments
      where pocket = 'working_capital'
        and created_at < ${opts.toIso}::timestamptz`,
    sql<{ id: number; amount: number; destination: string; note: string | null; at: string }>`
      select id::int as id, amount::float8 as amount, destination, note, created_at::text as at
      from profit_sweeps
      where destination = 'บัญชีสำรองทุนหมุนเวียน'
        and created_at < ${opts.toIso}::timestamptz`,
    sql<{ id: number; amount: number; destination: string; note: string | null; at: string }>`
      select id::int as id, amount::float8 as amount, destination, note, created_at::text as at
      from profit_sweeps
      where coalesce(deduct_working_capital, false) = true
        and destination <> 'บัญชีสำรองทุนหมุนเวียน'
        and created_at < ${opts.toIso}::timestamptz`,
    sql<{ id: number; category: string; note: string | null; work_amt: number; at: string }>`
      select id::int as id, category, note,
        ((case when pocket = 'working_capital' then coalesce(pocket_amount, amount) else 0 end) +
         (case when pocket2 = 'working_capital' then coalesce(pocket2_amount, 0) else 0 end))::float8 as work_amt,
        created_at::text as at
      from ledger_entries
      where kind = 'expense'
        and (pocket = 'working_capital' or pocket2 = 'working_capital')
        and created_at < ${opts.toIso}::timestamptz`,
  ]);

  type RawEvent = Omit<WorkingCapitalFlowItem, "runningBalance"> & { signed: number };
  const all: RawEvent[] = [
    ...ordRows.map<RawEvent>((o) => ({
      key: `wc-o-${o.id}`,
      at: o.at,
      direction: "in",
      kind: "order_transfer",
      label: `ลูกค้าโอน · บิล ${o.order_code}`,
      sub: [o.area, o.staff_label ? `โดย ${o.staff_label}` : null].filter(Boolean).join(" · ") || "โอน/QR",
      amount: Math.round(o.total),
      signed: Math.round(o.total),
      ref: o.order_code,
    })),
    ...ledInRows.map<RawEvent>((l) => ({
      key: `wc-li-${l.id}`,
      at: l.at,
      direction: "in",
      kind: "slip_transfer",
      label: l.source === "slip" ? `สลิปโอน${l.slip_bank ? ` ${l.slip_bank}` : ""}` : `โอนเข้า · ${l.category}`,
      sub: [l.order_code ? `ยืนยันบิล ${l.order_code}` : null, l.note].filter(Boolean).join(" · ") || "โอนเข้าเงินพักทุน",
      amount: Math.round(l.amount),
      signed: Math.round(l.amount),
      ref: l.order_code,
    })),
    ...adjRows.map<RawEvent>((a) => {
      const amt = Math.round(a.delta);
      return {
        key: `wc-adj-${a.id}`,
        at: a.at,
        direction: amt >= 0 ? "in" : "out",
        kind: "manual_adjust",
        label: amt >= 0 ? "เติมเงินพักทุน" : "หัก/ปรับยอดพักทุน",
        sub: [a.note, a.staff_label ? `โดย ${a.staff_label}` : null].filter(Boolean).join(" · ") || "ปรับยอดพักทุน",
        amount: Math.abs(amt),
        signed: amt,
      };
    }),
    ...sweepInRows.map<RawEvent>((s) => ({
      key: `wc-swi-${s.id}`,
      at: s.at,
      direction: "in",
      kind: "sweep_in",
      label: "โอนเข้าพักทุนจากตู้เซฟ",
      sub: s.note || s.destination,
      amount: Math.round(s.amount),
      signed: Math.round(s.amount),
    })),
    ...sweepOutRows.map<RawEvent>((s) => ({
      key: `wc-swo-${s.id}`,
      at: s.at,
      direction: "out",
      kind: "sweep_out",
      label: `โอนเก็บกำไร (${s.destination})`,
      sub: s.note || "ตัดออกจากเงินพักทุน",
      amount: Math.round(s.amount),
      signed: -Math.round(s.amount),
    })),
    ...expRows
      .filter((e) => e.work_amt > 0)
      .map<RawEvent>((e) => ({
        key: `wc-ex-${e.id}`,
        at: e.at,
        direction: "out",
        kind: "expense",
        label: `จ่าย: ${e.category}`,
        sub: e.note || "หักจากเงินพักทุน",
        amount: Math.round(e.work_amt),
        signed: -Math.round(e.work_amt),
      })),
  ];

  all.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.key.localeCompare(b.key)));

  const fromMs = Date.parse(opts.fromIso);
  let running = 0;
  let openingBeforeRange = 0;
  let periodTransferIn = 0;
  let periodManualIn = 0;
  let periodSpentOut = 0;
  const inRange: WorkingCapitalFlowItem[] = [];

  for (const ev of all) {
    running += ev.signed;
    const evMs = Date.parse(ev.at);
    if (evMs < fromMs) {
      openingBeforeRange = running;
      continue;
    }
    if (ev.kind === "order_transfer" || ev.kind === "slip_transfer") {
      periodTransferIn += ev.amount;
    } else if (ev.signed > 0) {
      periodManualIn += ev.amount;
    } else {
      periodSpentOut += ev.amount;
    }
    inRange.push({
      key: ev.key,
      at: ev.at,
      direction: ev.direction,
      kind: ev.kind,
      label: ev.label,
      sub: ev.sub,
      amount: ev.amount,
      runningBalance: running,
      ref: ev.ref,
    });
  }

  return {
    transferSince,
    openingBeforeRange,
    periodTransferIn,
    periodManualIn,
    periodSpentOut,
    closingBalance: running,
    items: inRange.reverse().slice(0, 80),
  };
}

/** Bottle sales vs current stock per flavor in a date range for the Boil-Pot Production Planner. */
export type BoilPlanFlavorRow = {
  flavor: FlavorKey;
  label: string;
  soldInRange: number;
  currentStock: number;
  lowThreshold: number;
  suggestedBottles: number;
  suggestedPots: number;
  avgCostPerBottle: number;
};

export async function getBoilProductionPlan(
  sql: Sql,
  opts: { fromIso: string; toIso: string; days: number },
): Promise<BoilPlanFlavorRow[]> {
  await ensureBatchAndWithdrawalTables(sql);
  const [ordRows, stockRows, avgRows] = await Promise.all([
    sql<{ items_json: string }>`
      select items_json from orders
      where status <> 'cancelled'
        and created_at >= ${opts.fromIso}::timestamptz
        and created_at < ${opts.toIso}::timestamptz`,
    sql<{ item_id: string; qty: number; low_threshold: number; cost: number }>`
      select item_id, qty::int as qty, low_threshold::int as low_threshold, cost::float8 as cost
      from stock_levels where item_id in ('red','silver','kai')`,
    sql<{ flavor: FlavorKey; avg_cost: number }>`
      select flavor, coalesce(avg(cost_per_bottle), 0)::float8 as avg_cost
      from boil_batches
      where created_at >= now() - interval '30 days'
      group by flavor`,
  ]);

  const sold: Record<FlavorKey, number> = { red: 0, silver: 0, kai: 0 };
  for (const o of ordRows) {
    try {
      const items = JSON.parse(o.items_json) as { id?: string; qty?: number }[];
      if (!Array.isArray(items)) continue;
      for (const it of items) {
        const q = Math.max(0, Number(it.qty) || 0);
        if (it.id === "red" || it.id === "silver" || it.id === "kai") sold[it.id] += q;
        else if (it.id === "pos-trio-mix") {
          sold.red += q;
          sold.silver += q;
          sold.kai += q;
        }
      }
    } catch {
      /* ignore malformed */
    }
  }
  const stockMap = new Map(stockRows.map((r) => [r.item_id, r]));
  const avgMap = new Map(avgRows.map((r) => [r.flavor, r.avg_cost]));
  const spanDays = Math.max(1, opts.days);

  return (["red", "silver", "kai"] as FlavorKey[]).map((f) => {
    const st = stockMap.get(f);
    const cur = st?.qty ?? 0;
    const low = st?.low_threshold ?? 5;
    const dailyRate = sold[f] / spanDays;
    // Target buffer = max(2 days of demand, low * 2, 15 bottles)
    const targetStock = Math.max(Math.ceil(dailyRate * 2), low * 2, 15);
    const suggestedBottles = Math.max(0, targetStock - cur);
    const suggestedPots = suggestedBottles > 0 ? Math.ceil(suggestedBottles / 20) : 0;
    return {
      flavor: f,
      label: FLAVOR_META[f].label,
      soldInRange: sold[f],
      currentStock: cur,
      lowThreshold: low,
      suggestedBottles,
      suggestedPots,
      avgCostPerBottle: Math.round((avgMap.get(f) ?? st?.cost ?? 13) * 100) / 100,
    };
  });
}

/** Resolve & validate 1 or 2 pockets against live `ยอดที่มี` so totals are strictly consistent. */
export async function resolveExpensePockets(
  sql: Sql,
  amount: number,
  input?: ExpensePocketInput,
): Promise<{
  pocket: ExpensePocket;
  pocketAmount: number;
  pocket2: ExpensePocket | null;
  pocket2Amount: number;
  label: string;
}> {
  const balances = await getPocketBalances(sql);
  const p1: ExpensePocket = input?.pocket ?? "counter_cash";
  let p2: ExpensePocket | null = input?.pocket2 && input.pocket2 !== p1 ? input.pocket2 : null;
  let customP1 = input?.pocketAmount;

  let split = computePocketSplit(amount, p1, p2, balances, customP1);

  // If no explicit pocket2 was chosen but autoSplit is allowed (e.g. Telegram quick expense) and p1 lacks balance,
  // fill up to p1's available first, then pull remaining from working_capital or advance!
  if (!split.isValid && input?.autoSplit) {
    if (!p2) {
      p2 = p1 === "counter_cash"
        ? balances.workingCapital.available >= split.shortfall
          ? "working_capital"
          : "advance"
        : balances.counterCash.available >= split.shortfall
          ? "counter_cash"
          : "advance";
      customP1 = undefined;
      split = computePocketSplit(amount, p1, p2, balances, undefined);
    }
    if (!split.isValid && p2 !== "advance") {
      p2 = "advance";
      split = computePocketSplit(amount, p1, p2, balances, undefined);
    }
  }

  if (!split.isValid) {
    const pm1 = pocketMeta(p1);
    const pm2 = p2 ? pocketMeta(p2) : null;
    if (pm2) {
      throw new Error(
        `ยอดใน "${pm2.label}" ไม่พอจ่ายส่วนที่ 2 (ขาดอีก ฿${split.shortfall.toLocaleString("th-TH")}) กรุณาเลือกผสมกับ "สำรองจ่าย" หรือเติมยอดก่อน`,
      );
    }
    throw new Error(
      `ยอด "${pm1.label}" มีไม่พอ (ขาดอีก ฿${split.shortfall.toLocaleString("th-TH")}) — กรุณาเลือกจ่ายผสม 2 ส่วน หรือใช้ "สำรองจ่าย"`,
    );
  }

  const label = split.pocket2
    ? `${pocketMeta(split.pocket1).icon}${pocketMeta(split.pocket1).short} ฿${Math.round(split.pocket1Amount)} + ${pocketMeta(split.pocket2).icon}${pocketMeta(split.pocket2).short} ฿${Math.round(split.pocket2Amount)}`
    : `${pocketMeta(split.pocket1).icon}${pocketMeta(split.pocket1).short}`;

  return {
    pocket: split.pocket1,
    pocketAmount: split.pocket1Amount,
    pocket2: split.pocket2,
    pocket2Amount: split.pocket2Amount,
    label,
  };
}

const MANAGED_POCKET_LABEL: Record<ManagedPocket, string> = {
  safe: "ตู้เซฟเจ้าของ",
  working_capital: "สำรองทุน / พักทุน",
  counter_cash: "แคชเชียร์หน้าเก๊ะ",
};

async function getRawManagedPocketBalance(sql: Sql, pocket: ManagedPocket): Promise<number> {
  const b = await getPocketBalances(sql);
  if (pocket === "safe") {
    return Math.round((b.safe?.sweptIn ?? 0) + (b.safe?.manualAdjust ?? 0));
  }
  if (pocket === "working_capital") {
    return Math.round(b.workingCapital.totalFunded - b.workingCapital.totalSpent);
  }
  const [lastShift] = await sql<{
    created_at: string;
    cash_counted: number;
    next_opening_float: number;
    float_configured: boolean;
  }>`
    select created_at::text as created_at,
           coalesce(cash_counted, 0)::float8 as cash_counted,
           coalesce(next_opening_float, 0)::float8 as next_opening_float,
           coalesce(float_configured, false) as float_configured
    from shift_closes
    order by created_at desc, id desc
    limit 1`;
  const hasShift = Boolean(lastShift);
  const shiftSince = lastShift?.created_at ?? (await openShiftSinceIso(sql));
  const prevShiftFloat = lastShift
    ? lastShift.float_configured
      ? Math.max(0, Math.round(lastShift.next_opening_float))
      : Math.max(0, Math.round(lastShift.cash_counted))
    : 0;
  const [adjRow] = await sql<{ adj: number }>`
    select coalesce(sum(delta), 0)::float8 as adj
    from pocket_adjustments
    where pocket = 'counter_cash'
      and ((${hasShift}::boolean and created_at > ${shiftSince}::timestamptz)
           or (not ${hasShift}::boolean and created_at >= ${shiftSince}::timestamptz))`;
  const netCounterFloat = Math.round(prevShiftFloat + (adjRow?.adj ?? 0));
  return Math.round(b.counterCash.todayCashIn + netCounterFloat - b.counterCash.todaySpent);
}

export async function adjustPocketBalance(
  sql: Sql,
  input: { pocket: AdjustablePocket; delta: number; note?: string | null; staff?: string | null },
) {
  await ensureBatchAndWithdrawalTables(sql);
  const delta = Math.round(Number(input.delta) * 100) / 100;
  if (!Number.isFinite(delta) || delta === 0) throw new Error("จำนวนเงินไม่ถูกต้อง");
  await sql`
    insert into pocket_adjustments (pocket, delta, note, staff_label)
    values (${input.pocket}, ${delta}, ${input.note ? input.note.trim().slice(0, 120) : null}, ${input.staff ? input.staff.slice(0, 40) : null})`;
  return getPocketBalances(sql);
}

/** Set exact target baht balance on Safe, Working Capital Reserve, or Cashier Drawer with full audit trail. */
export async function setExactPocketBalance(
  sql: Sql,
  input: { pocket: ManagedPocket; targetAmount: number; note?: string | null; staff?: string | null },
): Promise<PocketBalances> {
  await ensureBatchAndWithdrawalTables(sql);
  const target = Math.round(Number(input.targetAmount) * 100) / 100;
  if (!Number.isFinite(target) || target < 0 || target > 100_000_000) {
    throw new Error("ยอดเงินตั้งต้น/แก้ไขต้องตั้งแต่ ฿0 ขึ้นไป");
  }
  const currentRaw = await getRawManagedPocketBalance(sql, input.pocket);
  const delta = Math.round((target - currentRaw) * 100) / 100;
  if (delta !== 0) {
    const label = MANAGED_POCKET_LABEL[input.pocket];
    const autoNote = `ตั้งยอด${label}เป็น ฿${Math.round(target).toLocaleString("th-TH")} (เดิม ฿${Math.max(0, currentRaw).toLocaleString("th-TH")})`;
    const finalNote = input.note?.trim()
      ? `${input.note.trim()} · ${autoNote}`.slice(0, 120)
      : autoNote.slice(0, 120);
    await sql`
      insert into pocket_adjustments (pocket, delta, note, staff_label)
      values (${input.pocket}, ${delta}, ${finalNote}, ${input.staff ? input.staff.slice(0, 40) : null})`;
  }
  return getPocketBalances(sql);
}

/** Move funds atomically between Cashier Drawer, Working Capital Reserve, and Owner Safe. */
export async function transferBetweenPockets(sql: Sql, input: Parameters<typeof transferBetweenPocketsTx>[1]) {
  await ensureBatchAndWithdrawalTables(sql);
  return withTransaction(sql, async (tx) => {
    await tx`lock table pocket_adjustments in share row exclusive mode`;
    return transferBetweenPocketsTx(tx, input);
  });
}

async function transferBetweenPocketsTx(
  sql: Sql,
  input: {
    fromPocket: ManagedPocket;
    toPocket: ManagedPocket;
    amount: number;
    note?: string | null;
    staff?: string | null;
  },
): Promise<PocketBalances> {
  await ensureBatchAndWithdrawalTables(sql);
  if (input.fromPocket === input.toPocket) {
    throw new Error("กรุณาเลือกต้นทางและปลายทางให้ต่างกองกัน");
  }
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0 || amount > 50_000_000) {
    throw new Error("จำนวนเงินที่โยกต้องมากกว่า ฿0");
  }
  const balances = await getPocketBalances(sql);
  const availFrom =
    input.fromPocket === "safe"
      ? balances.safe?.available ?? 0
      : input.fromPocket === "working_capital"
        ? balances.workingCapital.available
        : balances.counterCash.available;
  if (availFrom < amount) {
    throw new Error(
      `ยอดใน "${MANAGED_POCKET_LABEL[input.fromPocket]}" มีไม่พอโยก (มี ฿${availFrom.toLocaleString("th-TH")} / ต้องการ ฿${amount.toLocaleString("th-TH")})`,
    );
  }
  const fromLabel = MANAGED_POCKET_LABEL[input.fromPocket];
  const toLabel = MANAGED_POCKET_LABEL[input.toPocket];
  const suffix = input.note?.trim() ? ` · ${input.note.trim()}` : "";
  const staff = input.staff ? input.staff.slice(0, 40) : null;

  await sql`
    insert into pocket_adjustments (pocket, delta, note, staff_label)
    values
      (${input.fromPocket}, ${-amount}, ${`โยกไป${toLabel} ฿${Math.round(amount).toLocaleString("th-TH")}${suffix}`.slice(0, 120)}, ${staff}),
      (${input.toPocket}, ${amount}, ${`รับโยกจาก${fromLabel} ฿${Math.round(amount).toLocaleString("th-TH")}${suffix}`.slice(0, 120)}, ${staff})`;

  return getPocketBalances(sql);
}

/** 1-Click Initial System Setup: configure Safe, Reserve, Cashier Drawer, and standard rules all at once. */
export async function setupInitialFinanceBalances(
  sql: Sql,
  input: {
    safeBalance?: number | null;
    reserveBalance?: number | null;
    cashierBalance?: number | null;
    defaultOpeningFloat?: number | null;
    reserveTarget?: number | null;
    resetTransferSinceNow?: boolean;
    note?: string | null;
    staff?: string | null;
  },
): Promise<PocketBalances> {
  await ensureBatchAndWithdrawalTables(sql);
  await saveFinanceConfig(sql, {
    defaultOpeningFloat:
      input.defaultOpeningFloat != null && Number.isFinite(input.defaultOpeningFloat)
        ? input.defaultOpeningFloat
        : undefined,
    reserveTarget:
      input.reserveTarget != null && Number.isFinite(input.reserveTarget)
        ? input.reserveTarget
        : undefined,
    transferSince: input.resetTransferSinceNow ? new Date().toISOString() : undefined,
  });
  const tag = input.note?.trim() || "ตั้งต้นระบบการเงิน";
  if (input.safeBalance != null && Number.isFinite(input.safeBalance) && input.safeBalance >= 0) {
    await setExactPocketBalance(sql, {
      pocket: "safe",
      targetAmount: input.safeBalance,
      note: tag,
      staff: input.staff,
    });
  }
  if (input.reserveBalance != null && Number.isFinite(input.reserveBalance) && input.reserveBalance >= 0) {
    await setExactPocketBalance(sql, {
      pocket: "working_capital",
      targetAmount: input.reserveBalance,
      note: tag,
      staff: input.staff,
    });
  }
  if (input.cashierBalance != null && Number.isFinite(input.cashierBalance) && input.cashierBalance >= 0) {
    await setExactPocketBalance(sql, {
      pocket: "counter_cash",
      targetAmount: input.cashierBalance,
      note: tag,
      staff: input.staff,
    });
  }
  return getPocketBalances(sql);
}

export async function clearAdvanceReimbursements(sql: Sql, input: Parameters<typeof clearAdvanceReimbursementsTx>[1]) {
  await ensureBatchAndWithdrawalTables(sql);
  return withTransaction(sql, async (tx) => {
    await tx`lock table pocket_adjustments in share row exclusive mode`;
    return clearAdvanceReimbursementsTx(tx, input);
  });
}

async function clearAdvanceReimbursementsTx(
  sql: Sql,
  input: { payFromPocket: "counter_cash" | "working_capital"; payer?: string | null; staff?: string | null },
) {
  const balances = await getPocketBalances(sql);
  const payerClean = input.payer ? input.payer.trim().slice(0, 40) : null;
  let pending = balances.advance.pendingReimburse;
  if (payerClean) {
    const match = balances.advance.byPayer.find((p) => p.payer === payerClean);
    pending = match?.pending ?? 0;
  }
  if (pending <= 0) {
    throw new Error(payerClean ? `ไม่มียอดสำรองจ่ายค้างคืนของ "${payerClean}"` : "ไม่มียอดสำรองจ่ายค้างคืน");
  }
  const avail = input.payFromPocket === "counter_cash" ? balances.counterCash.available : balances.workingCapital.available;
  if (avail < pending) {
    const pm = pocketMeta(input.payFromPocket);
    throw new Error(`"${pm.label}" มียอดไม่พอเคลียร์คืน (มี ฿${avail.toLocaleString("th-TH")} / ต้องคืน ฿${pending.toLocaleString("th-TH")})`);
  }
  if (payerClean === "ไม่ระบุ") {
    await sql`
      update ledger_entries set advance_cleared = true
      where kind = 'expense' and not coalesce(advance_cleared, false)
        and (pocket = 'advance' or pocket2 = 'advance')
        and (advanced_by is null or trim(advanced_by) = '')`;
  } else if (payerClean) {
    await sql`
      update ledger_entries set advance_cleared = true
      where kind = 'expense' and not coalesce(advance_cleared, false)
        and (pocket = 'advance' or pocket2 = 'advance')
        and trim(coalesce(advanced_by, '')) = ${payerClean}`;
  } else {
    await sql`
      update ledger_entries set advance_cleared = true
      where kind = 'expense' and not coalesce(advance_cleared, false)
        and (pocket = 'advance' or pocket2 = 'advance')`;
  }
  const note = payerClean
    ? `เคลียร์คืนสำรองจ่าย (${payerClean}) ฿${pending}`
    : `เคลียร์คืนยอดสำรองจ่าย ฿${pending}`;
  await sql`
    insert into pocket_adjustments (pocket, delta, note, staff_label)
    values (${input.payFromPocket}, ${-pending}, ${note}, ${input.staff ? input.staff.slice(0, 40) : null})`;
  return { cleared: pending, payer: payerClean, balances: await getPocketBalances(sql) };
}

function makeBatchCode(flavor: FlavorKey) {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `POT-${flavor.toUpperCase().slice(0, 1)}${n}`;
}

export type RecordBoilBatchInput = {
  flavor: FlavorKey;
  palmSugarQty: number;
  dingfongQty: number;
  syrupFlavor?: FlavorKey;
  syrupQty: number;
  syrupUnitCost?: number;
  iceSackQty: number;
  leafOtherCost: number;
  bottlesYield: number;
  boilMinutes: number;
  addToStock?: boolean;
  logExpense?: boolean;
  note?: string | null;
  staff?: string | null;
  pocket?: ExpensePocket;
  pocketAmount?: number | null;
  pocket2?: ExpensePocket | null;
  pocket2Amount?: number | null;
  advancedBy?: string | null;
};

export async function recordBoilBatch(sql: Sql, input: RecordBoilBatchInput) {
  await ensureBatchAndWithdrawalTables(sql);
  return withTransaction(sql, (tx) => recordBoilBatchTx(tx, input));
}

async function recordBoilBatchTx(sql: Sql, input: RecordBoilBatchInput): Promise<BoilBatchItem> {
  await ensureBatchAndWithdrawalTables(sql);
  const flavor: FlavorKey = input.flavor === "silver" || input.flavor === "kai" ? input.flavor : "red";
  const syrupFlavor: FlavorKey =
    input.syrupFlavor === "red" || input.syrupFlavor === "silver" || input.syrupFlavor === "kai"
      ? input.syrupFlavor
      : flavor;
  const palmSugarQty = Math.max(0, Number(input.palmSugarQty) || 0);
  const dingfongQty = Math.max(0, Number(input.dingfongQty) || 0);
  const syrupQty = Math.max(0, Number(input.syrupQty) || 0);
  const syrupUnitCost = Math.max(0, Number(input.syrupUnitCost ?? 60) || 0);
  const iceSackQty = Math.max(0, Number(input.iceSackQty) || 0);
  const leafOtherCost = Math.max(0, Number(input.leafOtherCost) || 0);
  const bottlesYield = Math.max(1, Math.min(5000, Math.round(Number(input.bottlesYield) || 1)));
  const boilMinutes = Math.max(1, Math.min(1440, Math.round(Number(input.boilMinutes) || 1)));
  const addToStock = input.addToStock !== false;
  const logExpense = input.logExpense !== false;
  const advancedBy = input.advancedBy ? input.advancedBy.trim().slice(0, 40) || null : null;

  const totalCost =
    Math.round(
      (palmSugarQty * 25 +
        dingfongQty * 85 +
        syrupQty * syrupUnitCost +
        iceSackQty * 50 +
        leafOtherCost) *
        100,
    ) / 100;
  const costPerBottle = Math.round((totalCost / bottlesYield) * 100) / 100;
  const batchCode = makeBatchCode(flavor);
  const staffLabel = input.staff ? input.staff.slice(0, 40) : null;
  const noteClean = input.note ? input.note.trim().slice(0, 140) || null : null;

  let pocketRes: Awaited<ReturnType<typeof resolveExpensePockets>> | null = null;
  if (logExpense && totalCost > 0) {
    try {
      pocketRes = await resolveExpensePockets(sql, totalCost, {
        pocket: input.pocket ?? "counter_cash",
        pocketAmount: input.pocketAmount,
        pocket2: input.pocket2,
        pocket2Amount: input.pocket2Amount,
        autoSplit: input.pocket == null || input.pocket2 == null,
      });
    } catch (err) {
      if (input.pocket && input.pocket2) throw err;
      pocketRes = await resolveExpensePockets(sql, totalCost, {
        pocket: "advance",
      });
    }
  }

  const [row] = await sql<{
    id: number;
    batch_code: string;
    flavor: FlavorKey;
    palm_sugar_qty: number;
    dingfong_qty: number;
    syrup_flavor: FlavorKey;
    syrup_qty: number;
    syrup_unit_cost: number;
    ice_sack_qty: number;
    leaf_other_cost: number;
    total_cost: number;
    bottles_yield: number;
    cost_per_bottle: number;
    boil_minutes: number;
    added_to_stock: boolean;
    logged_expense: boolean;
    note: string | null;
    staff_label: string | null;
    created_at: string;
  }>`
    insert into boil_batches (
      batch_code, flavor, palm_sugar_qty, dingfong_qty, syrup_flavor, syrup_qty, syrup_unit_cost,
      ice_sack_qty, leaf_other_cost, total_cost, bottles_yield, cost_per_bottle, boil_minutes,
      added_to_stock, logged_expense, note, staff_label
    )
    values (
      ${batchCode}, ${flavor}, ${palmSugarQty}, ${dingfongQty}, ${syrupFlavor}, ${syrupQty}, ${syrupUnitCost},
      ${iceSackQty}, ${leafOtherCost}, ${totalCost}, ${bottlesYield}, ${costPerBottle}, ${boilMinutes},
      ${addToStock}, ${Boolean(pocketRes)}, ${noteClean}, ${staffLabel}
    )
    returning id::int as id, batch_code, flavor, palm_sugar_qty::float8 as palm_sugar_qty,
      dingfong_qty::float8 as dingfong_qty, syrup_flavor, syrup_qty::float8 as syrup_qty,
      syrup_unit_cost::float8 as syrup_unit_cost, ice_sack_qty::float8 as ice_sack_qty,
      leaf_other_cost::float8 as leaf_other_cost, total_cost::float8 as total_cost,
      bottles_yield::int as bottles_yield, cost_per_bottle::float8 as cost_per_bottle,
      boil_minutes::int as boil_minutes, added_to_stock, logged_expense, note, staff_label, created_at::text as created_at`;

  const meta = FLAVOR_META[flavor];
  const roundedUnitCost = costPerBottle > 0 ? Math.max(1, Math.round(costPerBottle)) : undefined;
  if (addToStock) {
    await moveStock(sql, {
      itemId: flavor,
      kind: "receive",
      amount: bottlesYield,
      cost: roundedUnitCost,
      ref: batchCode,
      staff: staffLabel,
      note: `ต้มหม้อ ${batchCode} (${meta.label} · ${boilMinutes} นาที · ทุน ฿${costPerBottle}/ขวด)`,
    });
  } else if (roundedUnitCost !== undefined) {
    await sql`
      insert into stock_levels (item_id, qty, cost, updated_at)
      values (${flavor}, 0, ${roundedUnitCost}, now())
      on conflict (item_id) do update set cost = excluded.cost, updated_at = now()`;
  }

  if (pocketRes && totalCost > 0) {
    const parts = [
      palmSugarQty > 0 ? `น้ำตาลสดx${palmSugarQty}` : null,
      dingfongQty > 0 ? `ติ่งฟงx${dingfongQty}` : null,
      syrupQty > 0 ? `${FLAVOR_META[syrupFlavor].syrupLabel}x${syrupQty}` : null,
      iceSackQty > 0 ? `น้ำแข็งx${iceSackQty}กระสอบ` : null,
      leafOtherCost > 0 ? `ใบ/อื่นๆ ฿${leafOtherCost}` : null,
    ].filter(Boolean);
    const hasAdv = pocketRes.pocket === "advance" || pocketRes.pocket2 === "advance";
    await sql`
      insert into ledger_entries (kind, amount, category, method, note, source, staff_label, pocket, pocket_amount, pocket2, pocket2_amount, advanced_by)
      values (
        'expense',
        ${totalCost},
        'มิกเซอร์/ไซรัป',
        'cash',
        ${`ต้นทุนหม้อ ${batchCode} (${meta.label} · ${bottlesYield}ขวด): ${parts.join(", ")}`.slice(0, 120)},
        ${staffLabel?.startsWith("tg:") ? "telegram" : "manual"},
        ${staffLabel},
        ${pocketRes.pocket},
        ${pocketRes.pocketAmount},
        ${pocketRes.pocket2},
        ${pocketRes.pocket2Amount},
        ${hasAdv ? advancedBy : null}
      )`;
  }

  return {
    id: row.id,
    batchCode: row.batch_code,
    flavor: row.flavor,
    palmSugarQty: row.palm_sugar_qty,
    dingfongQty: row.dingfong_qty,
    syrupFlavor: row.syrup_flavor,
    syrupQty: row.syrup_qty,
    syrupUnitCost: row.syrup_unit_cost,
    iceSackQty: row.ice_sack_qty,
    leafOtherCost: row.leaf_other_cost,
    totalCost: row.total_cost,
    bottlesYield: row.bottles_yield,
    costPerBottle: row.cost_per_bottle,
    boilMinutes: row.boil_minutes,
    addedToStock: row.added_to_stock,
    loggedExpense: row.logged_expense,
    note: row.note,
    staffLabel: row.staff_label,
    at: row.created_at,
  };
}

/**
 * Delete a boil batch and undo what saving it did: its bottles leave stock and its ledger expense goes.
 * If the item was counted by hand after the batch, that count already is the truth, so stock stays.
 * Returns false when the batch was already gone.
 */
export async function deleteBoilBatchInDb(sql: Sql, id: number, actor: string): Promise<boolean> {
  await ensureBatchAndWithdrawalTables(sql);
  return withActor(sql, actor, async (tx) => {
    const [b] = await tx<{
      batch_code: string;
      flavor: FlavorKey;
      bottles_yield: number;
      added_to_stock: boolean;
      logged_expense: boolean;
      created_at: string;
    }>`
      delete from boil_batches where id = ${id}
      returning batch_code, flavor, bottles_yield::int as bottles_yield, added_to_stock, logged_expense, created_at::text as created_at`;
    if (!b) return false;
    if (b.added_to_stock) {
      // Lock first, so a count or sale saved at this moment is seen.
      await tx`select 1 from stock_levels where item_id = ${b.flavor} for update`;
      const [counted] = await tx<{ id: number }>`
        select id::int as id from stock_moves
        where item_id = ${b.flavor} and kind = 'adjust' and coalesce(ref, '') not like 'POT-%'
          and created_at > ${b.created_at}::timestamptz
        limit 1`;
      if (!counted) {
        await moveStock(tx, {
          itemId: b.flavor,
          kind: "adjust",
          amount: -b.bottles_yield,
          ref: b.batch_code,
          staff: actor.slice(0, 40),
          note: `ลบหม้อ ${b.batch_code}`,
        });
      }
    }
    if (b.logged_expense) {
      // No id links the two rows and batch codes can repeat, so match the code and the moment of saving.
      await tx`
        delete from ledger_entries where id = (
          select id from ledger_entries
          where kind = 'expense' and note like ${`ต้นทุนหม้อ ${b.batch_code} (%`}
            and created_at between ${b.created_at}::timestamptz - interval '1 minute' and ${b.created_at}::timestamptz + interval '1 minute'
          order by id desc limit 1
        )`;
    }
    return true;
  });
}

export async function recordStaffWithdrawal(sql: Sql, input: Parameters<typeof recordStaffWithdrawalTx>[1]) {
  await ensureBatchAndWithdrawalTables(sql);
  return withTransaction(sql, (tx) => recordStaffWithdrawalTx(tx, input));
}

async function recordStaffWithdrawalTx(
  sql: Sql,
  input: {
    employeeName: string;
    amount: number;
    note?: string | null;
    staff?: string | null;
    pocket?: ExpensePocket;
    pocketAmount?: number | null;
    pocket2?: ExpensePocket | null;
    pocket2Amount?: number | null;
    advancedBy?: string | null;
    autoSplit?: boolean;
  },
): Promise<{ withdrawal: StaffWithdrawalItem; todayTotal: number; monthTotal: number; pocketLabel: string }> {
  await ensureBatchAndWithdrawalTables(sql);
  const employeeName = input.employeeName.trim().slice(0, 40) || "พนักงาน";
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!(amount > 0 && amount <= 10_000_000)) throw new Error("จำนวนเงินเบิกไม่ถูกต้อง");

  const pocketRes = await resolveExpensePockets(sql, amount, {
    pocket: input.pocket ?? "counter_cash",
    pocketAmount: input.pocketAmount,
    pocket2: input.pocket2,
    pocket2Amount: input.pocket2Amount,
    autoSplit: input.autoSplit ?? input.pocket == null,
  });

  const noteClean = input.note ? input.note.trim().slice(0, 100) || null : null;
  const staffLabel = input.staff ? input.staff.slice(0, 40) : null;
  const ledgerNote = `เบิก: ${employeeName}${noteClean ? ` · ${noteClean}` : ""}`.slice(0, 120);
  const hasAdv = pocketRes.pocket === "advance" || pocketRes.pocket2 === "advance";
  const advancedBy = hasAdv && input.advancedBy ? input.advancedBy.trim().slice(0, 40) || null : null;

  const [le] = await sql<{ id: number }>`
    insert into ledger_entries (kind, amount, category, method, note, source, staff_label, pocket, pocket_amount, pocket2, pocket2_amount, advanced_by)
    values (
      'expense', ${amount}, 'พนักงานเบิก', 'cash', ${ledgerNote},
      ${staffLabel?.startsWith("tg:") ? "telegram" : "manual"}, ${staffLabel},
      ${pocketRes.pocket}, ${pocketRes.pocketAmount}, ${pocketRes.pocket2}, ${pocketRes.pocket2Amount}, ${advancedBy}
    )
    returning id::int as id`;

  const [sw] = await sql<{
    id: number;
    employee_name: string;
    amount: number;
    note: string | null;
    ledger_id: number | null;
    staff_label: string | null;
    created_at: string;
  }>`
    insert into staff_withdrawals (employee_name, amount, note, ledger_id, staff_label)
    values (${employeeName}, ${amount}, ${noteClean}, ${le.id}, ${staffLabel})
    returning id::int as id, employee_name, amount::float8 as amount, note, ledger_id::int as ledger_id, staff_label, created_at::text as created_at`;

  const [totals] = await sql<{ today_total: number; month_total: number }>`
    select
      coalesce(sum(amount) filter (where (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date), 0)::float8 as today_total,
      coalesce(sum(amount) filter (where date_trunc('month', created_at at time zone 'Asia/Bangkok') = date_trunc('month', now() at time zone 'Asia/Bangkok')), 0)::float8 as month_total
    from staff_withdrawals
    where lower(employee_name) = lower(${employeeName})`;

  return {
    withdrawal: {
      id: sw.id,
      employeeName: sw.employee_name,
      amount: sw.amount,
      note: sw.note,
      ledgerId: sw.ledger_id,
      staffLabel: sw.staff_label,
      at: sw.created_at,
    },
    todayTotal: totals?.today_total ?? amount,
    monthTotal: totals?.month_total ?? amount,
    pocketLabel: pocketRes.label,
  };
}

export async function recordMixerPresetExpense(
  sql: Sql,
  input: {
    presetKey: MixerPresetKey;
    qty: number;
    customUnitPrice?: number;
    note?: string | null;
    staff?: string | null;
    pocket?: ExpensePocket;
    pocketAmount?: number | null;
    pocket2?: ExpensePocket | null;
    pocket2Amount?: number | null;
    advancedBy?: string | null;
    autoSplit?: boolean;
  },
) {
  const preset = MIXER_PRESETS.find((m) => m.key === input.presetKey);
  if (!preset) throw new Error("ไม่พบรายการมิกเซอร์นี้");
  const qty = Math.max(1, Math.min(500, Math.round(Number(input.qty) || 1)));
  const unitPrice = input.customUnitPrice != null && input.customUnitPrice > 0 ? input.customUnitPrice : preset.unitPrice;
  const amount = Math.round(qty * unitPrice * 100) / 100;
  const staffLabel = input.staff ? input.staff.slice(0, 40) : null;
  const desc = `${preset.label} ${unitPrice}฿×${qty}${preset.unit}${input.note ? ` · ${input.note.trim()}` : ""}`.slice(0, 120);

  const pocketRes = await resolveExpensePockets(sql, amount, {
    pocket: input.pocket ?? "counter_cash",
    pocketAmount: input.pocketAmount,
    pocket2: input.pocket2,
    pocket2Amount: input.pocket2Amount,
    autoSplit: input.autoSplit ?? input.pocket == null,
  });
  const hasAdv = pocketRes.pocket === "advance" || pocketRes.pocket2 === "advance";
  const advancedBy = hasAdv && input.advancedBy ? input.advancedBy.trim().slice(0, 40) || null : null;

  const [le] = await sql<{ id: number }>`
    insert into ledger_entries (kind, amount, category, method, note, source, staff_label, pocket, pocket_amount, pocket2, pocket2_amount, advanced_by)
    values (
      'expense', ${amount}, ${preset.category}, 'cash', ${desc},
      ${staffLabel?.startsWith("tg:") ? "telegram" : "manual"}, ${staffLabel},
      ${pocketRes.pocket}, ${pocketRes.pocketAmount}, ${pocketRes.pocket2}, ${pocketRes.pocket2Amount}, ${advancedBy}
    )
    returning id::int as id`;

  return { id: le.id, amount, category: preset.category, label: preset.label, qty, unit: preset.unit, unitPrice, desc, pocketLabel: pocketRes.label };
}

export async function listBatchAndWithdrawalOverview(sql: Sql): Promise<BatchOverviewData> {
  await ensureBatchAndWithdrawalTables(sql);
  const [pockets, batchRows, wRows, empRows] = await Promise.all([
    getPocketBalances(sql),
    sql<{
      id: number;
      batch_code: string;
      flavor: FlavorKey;
      palm_sugar_qty: number;
      dingfong_qty: number;
      syrup_flavor: FlavorKey;
      syrup_qty: number;
      syrup_unit_cost: number;
      ice_sack_qty: number;
      leaf_other_cost: number;
      total_cost: number;
      bottles_yield: number;
      cost_per_bottle: number;
      boil_minutes: number;
      added_to_stock: boolean;
      logged_expense: boolean;
      note: string | null;
      staff_label: string | null;
      created_at: string;
    }>`
      select id::int as id, batch_code, flavor, palm_sugar_qty::float8 as palm_sugar_qty,
        dingfong_qty::float8 as dingfong_qty, syrup_flavor, syrup_qty::float8 as syrup_qty,
        syrup_unit_cost::float8 as syrup_unit_cost, ice_sack_qty::float8 as ice_sack_qty,
        leaf_other_cost::float8 as leaf_other_cost, total_cost::float8 as total_cost,
        bottles_yield::int as bottles_yield, cost_per_bottle::float8 as cost_per_bottle,
        boil_minutes::int as boil_minutes, added_to_stock, logged_expense, note, staff_label, created_at::text as created_at
      from boil_batches
      order by created_at desc
      limit 40`,
    sql<{
      id: number;
      employee_name: string;
      amount: number;
      note: string | null;
      ledger_id: number | null;
      staff_label: string | null;
      created_at: string;
    }>`
      select id::int as id, employee_name, amount::float8 as amount, note, ledger_id::int as ledger_id, staff_label, created_at::text as created_at
      from staff_withdrawals
      order by created_at desc
      limit 40`,
    sql<{
      employee_name: string;
      today_total: number;
      month_total: number;
      cnt: number;
    }>`
      select
        employee_name,
        coalesce(sum(amount) filter (where (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date), 0)::float8 as today_total,
        coalesce(sum(amount) filter (where date_trunc('month', created_at at time zone 'Asia/Bangkok') = date_trunc('month', now() at time zone 'Asia/Bangkok')), 0)::float8 as month_total,
        count(*)::int as cnt
      from staff_withdrawals
      where created_at > now() - interval '60 days'
      group by employee_name
      order by month_total desc
      limit 12`,
  ]);

  return {
    pockets,
    batches: batchRows.map((r) => ({
      id: r.id,
      batchCode: r.batch_code,
      flavor: r.flavor,
      palmSugarQty: r.palm_sugar_qty,
      dingfongQty: r.dingfong_qty,
      syrupFlavor: r.syrup_flavor,
      syrupQty: r.syrup_qty,
      syrupUnitCost: r.syrup_unit_cost,
      iceSackQty: r.ice_sack_qty,
      leafOtherCost: r.leaf_other_cost,
      totalCost: r.total_cost,
      bottlesYield: r.bottles_yield,
      costPerBottle: r.cost_per_bottle,
      boilMinutes: r.boil_minutes,
      addedToStock: r.added_to_stock,
      loggedExpense: r.logged_expense,
      note: r.note,
      staffLabel: r.staff_label,
      at: r.created_at,
    })),
    withdrawals: wRows.map((w) => ({
      id: w.id,
      employeeName: w.employee_name,
      amount: w.amount,
      note: w.note,
      ledgerId: w.ledger_id,
      staffLabel: w.staff_label,
      at: w.created_at,
    })),
    employeeTotals: empRows.map(
      (e): EmployeeWithdrawalSummary => ({
        employeeName: e.employee_name,
        todayTotal: e.today_total,
        monthTotal: e.month_total,
        count: e.cnt,
      }),
    ),
  };
}
