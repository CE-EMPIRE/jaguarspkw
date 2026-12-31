import type { Sql } from "./db.ts";

/**
 * In-app scheduler. Render's free web service has no cron, so an outside caller (a GitHub Actions
 * workflow) hits /api/cron/tick every few minutes. Each tick runs whatever is due, at most once per
 * Bangkok day per job, and writes the outcome to `job_runs` for the back office to show.
 */

export type JobName = "daily_summary" | "unclosed_shift";

export const SUMMARY_HOUR_BKK = 21;
export const UNCLOSED_SHIFT_HOURS = 24;
/** The workflow ticks at most 6 hours apart (plus GitHub delay), so older than this means it stopped. */
export const SCHEDULER_ALIVE_MIN = 450;
const RETRY_AFTER_ERROR_MIN = 10;
const STUCK_AFTER_MIN = 15;

const bkkDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const bkkHour = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", hour12: false });

export function bangkokDay(d: Date): string {
  return bkkDate.format(d);
}
export function bangkokHour(d: Date): number {
  return Number(bkkHour.format(d)) % 24;
}

/** True when the job may run now for `key`: not done for this key, and not a recent failure or a live run. */
export async function claimJob(sql: Sql, name: JobName, key: string): Promise<boolean> {
  const rows = await sql<{ name: string }>`
    insert into job_runs (name, run_key, last_status, last_started_at, runs)
    values (${name}, ${key}, 'running', now(), 1)
    on conflict (name) do update
      set run_key = ${key}, last_status = 'running', last_started_at = now(), runs = job_runs.runs + 1
      where (job_runs.run_key is distinct from ${key} and job_runs.last_status <> 'running'
             and (job_runs.last_status not in ('error', 'skipped')
                  or job_runs.last_started_at < now() - make_interval(mins => ${RETRY_AFTER_ERROR_MIN})))
         or (job_runs.last_status = 'running'
             and job_runs.last_started_at < now() - make_interval(mins => ${STUCK_AFTER_MIN}))
    returning name`;
  return rows.length > 0;
}

/** `note` marks a run that had nothing to send (no chat set up): not a success, and retried (after the same wait as an error) so a chat linked later that evening still gets it. */
export async function finishJob(sql: Sql, name: JobName, error: unknown, note?: string): Promise<void> {
  if (error == null && note) {
    await sql`
      update job_runs set last_status = 'skipped', last_error = ${note}, last_finished_at = now(), run_key = null
      where name = ${name}`;
    return;
  }
  if (error == null) {
    await sql`
      update job_runs set last_status = 'ok', last_error = null, last_finished_at = now(), last_ok_at = now()
      where name = ${name}`;
    return;
  }
  const msg = (error instanceof Error ? error.message : String(error)).slice(0, 300);
  // Clearing run_key lets the same day's job be claimed again, but only after RETRY_AFTER_ERROR_MIN.
  await sql`
    update job_runs set last_status = 'error', last_error = ${msg}, last_finished_at = now(), run_key = null
    where name = ${name}`;
}

/** Telegram swallows send errors, so judge by the count: chats set up but none reached is a failure. */
export async function settleSend(sql: Sql, name: JobName, chats: number, delivered: number): Promise<void> {
  if (chats === 0) return finishJob(sql, name, null, "ไม่มีแชต Telegram ที่เปิดรับแจ้งเตือน จึงไม่ได้ส่ง");
  if (delivered === 0) throw new Error(`Telegram ไม่รับข้อความ (${chats} แชต)`);
  return finishJob(sql, name, null);
}

export async function heartbeat(sql: Sql): Promise<void> {
  await sql`
    insert into job_runs (name, last_status, last_started_at, last_finished_at, last_ok_at, runs)
    values ('heartbeat', 'ok', now(), now(), now(), 1)
    on conflict (name) do update
      set last_status = 'ok', last_finished_at = now(), last_ok_at = now(), runs = job_runs.runs + 1`;
}

/** Hours since the last shift close (or since the first activity when none), and whether anything happened since. */
export async function openShiftAge(sql: Sql): Promise<{ sinceIso: string | null; hours: number; hasActivity: boolean }> {
  const [close] = await sql<{ at: string | null }>`select max(created_at)::text as at from shift_closes`;
  let sinceIso = close?.at ? new Date(close.at).toISOString() : null;
  if (!sinceIso) {
    const { openShiftSinceIso } = await import("./batch.server.ts");
    sinceIso = await openShiftSinceIso(sql).catch(() => null);
  }
  if (!sinceIso) return { sinceIso: null, hours: 0, hasActivity: false };
  const [act] = await sql<{ n: number }>`
    select (
      (select count(*) from orders where created_at >= ${sinceIso}::timestamptz) +
      (select count(*) from ledger_entries where created_at >= ${sinceIso}::timestamptz)
    )::int as n`;
  return {
    sinceIso,
    hours: Math.max(0, (Date.now() - Date.parse(sinceIso)) / 3_600_000),
    hasActivity: (act?.n ?? 0) > 0,
  };
}

export type TickResult = { name: JobName; ran: boolean; ok?: boolean }[];

export async function runDueJobs(sql: Sql, now = new Date()): Promise<TickResult> {
  await heartbeat(sql);
  const out: TickResult = [];
  const day = bangkokDay(now);

  if (bangkokHour(now) >= SUMMARY_HOUR_BKK) {
    const ran = await claimJob(sql, "daily_summary", day);
    out.push({ name: "daily_summary", ran });
    if (ran) {
      try {
        const { sendDailySummary } = await import("./telegram.server.ts");
        const sent = await sendDailySummary();
        await settleSend(sql, "daily_summary", sent.chats, sent.delivered);
        out[out.length - 1].ok = sent.chats > 0 && sent.delivered > 0;
      } catch (e) {
        await finishJob(sql, "daily_summary", e);
        out[out.length - 1].ok = false;
      }
    }
  }

  const age = await openShiftAge(sql);
  if (age.hasActivity && age.hours >= UNCLOSED_SHIFT_HOURS) {
    const ran = await claimJob(sql, "unclosed_shift", day);
    out.push({ name: "unclosed_shift", ran });
    if (ran) {
      try {
        const { notifyStaff } = await import("./telegram.server.ts");
        const [{ n: chats }] = await sql<{ n: number }>`select count(*)::int as n from telegram_chats where notify`;
        const delivered = await notifyStaff(
          `⏰ <b>ยังไม่ได้ปิดกะ</b>\nกะนี้เปิดมาแล้ว ${Math.floor(age.hours)} ชั่วโมง กรุณาปิดกะและนับเงินในเก๊ะ`,
        );
        await settleSend(sql, "unclosed_shift", chats, delivered);
        out[out.length - 1].ok = chats > 0 && delivered > 0;
      } catch (e) {
        await finishJob(sql, "unclosed_shift", e);
        out[out.length - 1].ok = false;
      }
    }
  }
  return out;
}

export type JobRow = {
  name: string;
  status: string;
  error: string | null;
  lastOkAt: string | null;
  lastStartedAt: string | null;
  runs: number;
};

export type SystemHealth = {
  nowIso: string;
  scheduler: { lastTickAt: string | null; ageMin: number | null; alive: boolean };
  jobs: JobRow[];
  shift: { sinceIso: string | null; hours: number; hasActivity: boolean; overdue: boolean };
  lastOrderAt: string | null;
  lastCloseAt: string | null;
  telegramLinked: number;
};

export async function systemHealth(sql: Sql): Promise<SystemHealth> {
  const rows = await sql<{
    name: string;
    last_status: string;
    last_error: string | null;
    last_ok_at: string | null;
    last_started_at: string | null;
    runs: number;
  }>`select name, last_status, last_error, last_ok_at::text as last_ok_at,
            last_started_at::text as last_started_at, runs from job_runs order by name`;
  const beat = rows.find((r) => r.name === "heartbeat");
  const lastTickAt = beat?.last_ok_at ? new Date(beat.last_ok_at).toISOString() : null;
  const ageMin = lastTickAt ? (Date.now() - Date.parse(lastTickAt)) / 60_000 : null;
  const age = await openShiftAge(sql);
  const [o] = await sql<{ at: string | null }>`select max(created_at)::text as at from orders`;
  const [c] = await sql<{ at: string | null }>`select max(created_at)::text as at from shift_closes`;
  const [t] = await sql<{ n: number }>`select count(*)::int as n from telegram_chats where notify`.catch(() => [{ n: 0 }]);
  const iso = (v: string | null | undefined) => (v ? new Date(v).toISOString() : null);
  return {
    nowIso: new Date().toISOString(),
    scheduler: { lastTickAt, ageMin, alive: ageMin != null && ageMin <= SCHEDULER_ALIVE_MIN },
    jobs: rows
      .filter((r) => r.name !== "heartbeat")
      .map((r) => ({
        name: r.name,
        status: r.last_status,
        error: r.last_error,
        lastOkAt: iso(r.last_ok_at),
        lastStartedAt: iso(r.last_started_at),
        runs: r.runs,
      })),
    shift: { ...age, overdue: age.hasActivity && age.hours >= UNCLOSED_SHIFT_HOURS },
    lastOrderAt: iso(o?.at),
    lastCloseAt: iso(c?.at),
    telegramLinked: t?.n ?? 0,
  };
}
