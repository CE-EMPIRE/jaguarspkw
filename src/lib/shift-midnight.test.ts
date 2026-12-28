import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

delete process.env.DATABASE_URL;
process.env.STAFF_PIN = "2468";
process.env.BETTER_AUTH_SECRET = "jaguar-spk-shift-midnight-test-secret";

/**
 * Regression: the shop is open 24h. Until the first shift close, the drawer
 * window used to restart at Bangkok midnight, so a cash bill at 23:26 vanished
 * from "expected cash" at 00:00.
 */
describe("open shift window across midnight (PGLite)", () => {
  const load = async () => {
    const { getSql } = await import("./db.ts");
    const batch = await import("./batch.server.ts");
    const sql = await getSql();
    await batch.ensureBatchAndWithdrawalTables(sql);
    return { sql, ...batch };
  };

  beforeEach(async () => {
    const { sql } = await load();
    await sql`delete from shift_closes`;
    await sql`delete from ledger_entries`;
    await sql`delete from pocket_adjustments`;
    await sql`delete from stamp_events`;
    await sql`delete from orders`;
  });

  it("keeps yesterday's cash bill in the drawer when no shift was ever closed", async () => {
    const { sql, getPocketBalances, openShiftSinceIso } = await load();
    await sql`
      insert into orders (order_code, items_json, total, status, area, created_at)
      values ('MID-1', '[]', 50, 'delivered', 'เคาน์เตอร์ · เงินสด', now() - interval '26 hours')`;
    const [{ ms }] = await sql<{ ms: number }>`
      select extract(epoch from created_at)::float8 * 1000 as ms from orders where order_code = 'MID-1'`;

    const since = Date.parse(await openShiftSinceIso(sql));
    assert.ok(since <= ms && ms - since < 2, "window starts at the first bill");

    const b = await getPocketBalances(sql);
    assert.equal(b.counterCash.available, 50);
  });

  it("counts yesterday's cash expense and drawer adjustment too", async () => {
    const { sql, getPocketBalances } = await load();
    await sql`
      insert into pocket_adjustments (pocket, delta, created_at)
      values ('counter_cash', 500, now() - interval '30 hours')`;
    await sql`
      insert into orders (order_code, items_json, total, status, area, created_at)
      values ('MID-2', '[]', 200, 'delivered', 'เงินสด', now() - interval '28 hours')`;
    await sql`
      insert into ledger_entries (kind, amount, category, method, counts, pocket, created_at)
      values ('expense', 80, 'ค่าน้ำแข็ง', 'cash', true, 'counter_cash', now() - interval '27 hours')`;
    const b = await getPocketBalances(sql);
    assert.equal(b.counterCash.available, 620);
  });

  it("starts from the last close once one exists", async () => {
    const { sql, getPocketBalances } = await load();
    await sql`
      insert into orders (order_code, items_json, total, status, area, created_at) values
        ('MID-3', '[]', 50, 'delivered', 'เงินสด', now() - interval '30 hours'),
        ('MID-4', '[]', 70, 'delivered', 'เงินสด', now() - interval '26 hours')`;
    await sql`
      insert into shift_closes (cash_expected, cash_counted, next_opening_float, float_configured, created_at)
      values (50, 50, 20, true, now() - interval '28 hours')`;
    const b = await getPocketBalances(sql);
    assert.equal(b.counterCash.available, 90);
  });

  it("falls back to Bangkok midnight on an empty shop", async () => {
    const { sql, openShiftSinceIso } = await load();
    const since = new Date(await openShiftSinceIso(sql));
    assert.equal(since.getUTCHours(), 17);
    assert.ok(since.getTime() <= Date.now());
  });
});
