import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

delete process.env.DATABASE_URL;
process.env.STAFF_PIN = "2468";
process.env.BETTER_AUTH_SECRET = "jaguar-spk-scheduler-test-secret";

/** Bangkok is UTC+7: 14:30 UTC is 21:30 there, 13:00 UTC is 20:00. */
const at = (utc: string) => new Date(`2026-12-30T${utc}:00Z`);

async function claimJob_(sql: import("./db.ts").Sql, key: string) {
  const { claimJob } = await import("./scheduler.server.ts");
  await sql`update job_runs set last_status = 'ok', last_started_at = now() - interval '1 hour' where name = 'daily_summary'`;
  assert.equal(await claimJob(sql, "daily_summary", key), true);
}

describe("in-app scheduler (PGLite)", () => {
  const load = async () => {
    const { getSql } = await import("./db.ts");
    const sched = await import("./scheduler.server.ts");
    const sql = await getSql();
    return { sql, ...sched };
  };

  beforeEach(async () => {
    const { sql } = await load();
    await sql`delete from job_runs`;
    await sql`delete from shift_closes`;
    await sql`delete from orders`;
    await sql`delete from ledger_entries`;
  });

  it("reads the Bangkok date and hour, not UTC", async () => {
    const { bangkokDay, bangkokHour } = await load();
    assert.equal(bangkokDay(at("17:30")), "2026-12-31");
    assert.equal(bangkokHour(at("17:30")), 0);
    assert.equal(bangkokHour(at("14:30")), 21);
  });

  it("does not run the daily summary before 21:00 Bangkok", async () => {
    const { sql, runDueJobs } = await load();
    const r = await runDueJobs(sql, at("13:00"));
    assert.equal(r.find((j) => j.name === "daily_summary"), undefined);
  });

  it("runs the daily summary once per Bangkok day and records it", async () => {
    const { sql, runDueJobs } = await load();
    const first = await runDueJobs(sql, at("14:30"));
    assert.deepEqual(first.find((j) => j.name === "daily_summary"), { name: "daily_summary", ran: true, ok: false });
    const again = await runDueJobs(sql, at("14:40"));
    assert.equal(again.find((j) => j.name === "daily_summary")?.ran, false, "a minute later: not tried again yet");
    const [row] = await sql<{ last_status: string; runs: number }>`select last_status, runs from job_runs where name = 'daily_summary'`;
    assert.equal(row.last_status, "skipped", "no Telegram chat is set up in the test database");
    assert.equal(row.runs, 1);
    await sql`update job_runs set last_started_at = now() - interval '1 day' where name = 'daily_summary'`;
    const next = await runDueJobs(sql, new Date("2026-12-31T14:30:00Z"));
    assert.equal(next.find((j) => j.name === "daily_summary")?.ran, true, "next day: runs again");
  });

  it("judges a send by how many chats it reached, since Telegram errors are swallowed", async () => {
    const { sql, settleSend } = await load();
    const status = async () => (await sql<{ last_status: string; last_error: string | null }>`select last_status, last_error from job_runs where name = 'daily_summary'`)[0];
    await claimJob_(sql, "k");
    await settleSend(sql, "daily_summary", 2, 2);
    assert.equal((await status()).last_status, "ok");
    await claimJob_(sql, "k2");
    await settleSend(sql, "daily_summary", 0, 0);
    assert.equal((await status()).last_status, "skipped", "no chat: not a success");
    await claimJob_(sql, "k3");
    await assert.rejects(settleSend(sql, "daily_summary", 3, 0), /Telegram/, "chats set up, none reached: a failure to retry");
  });

  it("a run that had no chat is tried again after the wait, so a chat linked later that evening still gets it", async () => {
    const { sql, runDueJobs } = await load();
    await runDueJobs(sql, at("14:07"));
    const early = await runDueJobs(sql, at("14:47"));
    assert.equal(early.find((j) => j.name === "daily_summary")?.ran, false, "inside the wait");
    await sql`update job_runs set last_started_at = now() - interval '1 hour' where name = 'daily_summary'`;
    const later = await runDueJobs(sql, at("14:47"));
    assert.equal(later.find((j) => j.name === "daily_summary")?.ran, true, "after the wait: tries again");
  });

  it("two ticks at the same moment send one summary", async () => {
    const { sql, claimJob } = await load();
    const results = await Promise.all([claimJob(sql, "daily_summary", "2026-12-30"), claimJob(sql, "daily_summary", "2026-12-30")]);
    assert.equal(results.filter(Boolean).length, 1);
  });

  it("retries a failed job only after the wait, and a stuck run after longer", async () => {
    const { sql, claimJob, finishJob } = await load();
    assert.equal(await claimJob(sql, "daily_summary", "k1"), true);
    await finishJob(sql, "daily_summary", new Error("telegram down"));
    assert.equal(await claimJob(sql, "daily_summary", "k1"), false, "too soon after an error");
    await sql`update job_runs set last_started_at = now() - interval '11 minutes' where name = 'daily_summary'`;
    assert.equal(await claimJob(sql, "daily_summary", "k1"), true, "retried after 10 minutes");
    await sql`update job_runs set last_started_at = now() - interval '5 minutes' where name = 'daily_summary'`;
    assert.equal(await claimJob(sql, "daily_summary", "k1"), false, "a live run is left alone");
    await sql`update job_runs set last_started_at = now() - interval '16 minutes' where name = 'daily_summary'`;
    assert.equal(await claimJob(sql, "daily_summary", "k1"), true, "a stuck run is taken over");
  });

  it("alerts about a shift open for 24h only when something happened in it", async () => {
    const { sql, runDueJobs, openShiftAge } = await load();
    let r = await runDueJobs(sql, at("05:00"));
    assert.equal(r.find((j) => j.name === "unclosed_shift"), undefined, "quiet shop: no alert");
    await sql`
      insert into orders (order_code, items_json, total, status, created_at)
      values ('SCH-1', '[]', 50, 'delivered', now() - interval '30 hours')`;
    const age = await openShiftAge(sql);
    assert.ok(age.hasActivity && age.hours >= 29);
    r = await runDueJobs(sql, at("05:00"));
    assert.deepEqual(r.find((j) => j.name === "unclosed_shift"), { name: "unclosed_shift", ran: true, ok: false });
    r = await runDueJobs(sql, at("05:10"));
    assert.equal(r.find((j) => j.name === "unclosed_shift")?.ran, false, "once a day");
  });

  it("a shift close clears the alert", async () => {
    const { sql, runDueJobs } = await load();
    await sql`
      insert into orders (order_code, items_json, total, status, created_at)
      values ('SCH-2', '[]', 50, 'delivered', now() - interval '30 hours')`;
    await sql`
      insert into shift_closes (staff_label, grand_total, cash_diff, created_at)
      values ('test', 50, 0, now() - interval '1 hour')`;
    const r = await runDueJobs(sql, at("05:00"));
    assert.equal(r.find((j) => j.name === "unclosed_shift"), undefined);
  });

  it("health says the scheduler is alive right after a tick and dead without one", async () => {
    const { sql, runDueJobs, systemHealth } = await load();
    assert.equal((await systemHealth(sql)).scheduler.alive, false, "never ticked");
    await runDueJobs(sql, at("05:00"));
    const h = await systemHealth(sql);
    assert.equal(h.scheduler.alive, true);
    assert.ok(h.scheduler.ageMin != null && h.scheduler.ageMin < 1);
    await sql`update job_runs set last_ok_at = now() - interval '5 hours' where name = 'heartbeat'`;
    assert.equal((await systemHealth(sql)).scheduler.alive, true, "ticks come up to 6 hours apart");
    await sql`update job_runs set last_ok_at = now() - interval '8 hours' where name = 'heartbeat'`;
    assert.equal((await systemHealth(sql)).scheduler.alive, false, "silent for 8 hours");
  });
});
