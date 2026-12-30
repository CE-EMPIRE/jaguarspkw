import assert from "node:assert/strict";
import { before, beforeEach, describe, it } from "node:test";
import { getSql, type Sql } from "./db.ts";
import { withTransaction } from "./sql-tx.ts";
import { syncOrderPointsInDb } from "./member-ops.server.ts";
import { recordPosSale } from "./pos-sale.server.ts";
import { queryUnifiedHistoryInDb } from "./history-hub.server.ts";

let sql: Sql;
const MEMBER = "0891112233";
const points = async (kind = "kratom") =>
  Number((await sql<{ p: number }>`select points p from stamp_balances b join member_quick_keys q on q.user_id = b.user_id where q.phone = ${MEMBER} and kind = ${kind}`)[0]?.p ?? 0);
const lifetime = async () => Number((await sql<{ n: number }>`select coalesce(sum(delta), 0)::int n from stamp_events where action = 'stamp'`)[0].n);
const setPoints = (p: number) => sql`update stamp_balances set points = ${p} where kind = 'kratom'`;
const sell = async (qty: number, over = {}) =>
  (await recordPosSale(sql, {
    items: [{ id: "red", name: "สูตรแดง 1L", qty, price: 50 }], total: 50 * qty, area: "เคาน์เตอร์ · เงินสด",
    baseNote: null, diffNote: null, memberCode: MEMBER, staffLabel: "นอต", requestKey: null, ...over,
  })).order.order_code;
const sync = (code: string, cancelled: boolean) => withTransaction(sql, (tx) => syncOrderPointsInDb(tx, code, cancelled, "นอต"));

before(async () => {
  sql = await getSql();
});
beforeEach(async () => {
  for (const t of ["stamp_events", "orders", "request_results"]) await sql.query(`delete from ${t}`);
  await sql.query("update stamp_balances set points = 0");
});

describe("points of a cancelled bill", () => {
  it("takes back what the bill gave and leaves other points alone", async () => {
    await sell(2);
    const code = await sell(3);
    assert.equal(await points(), 5);
    assert.deepEqual(await sync(code, true), { changed: -3, missing: 0 });
    assert.equal(await points(), 2);
    assert.equal(await lifetime(), 2);
  });
  it("takes them back only once", async () => {
    const code = await sell(3);
    await sell(2);
    await sync(code, true);
    assert.deepEqual(await sync(code, true), { changed: 0, missing: 0 });
    assert.equal(await points(), 2);
  });
  it("gives them back when the bill is reopened, and can cancel again", async () => {
    const code = await sell(3);
    await sync(code, true);
    assert.deepEqual(await sync(code, false), { changed: 3, missing: 0 });
    assert.equal(await points(), 3);
    await sync(code, true);
    assert.equal(await points(), 0);
  });
  it("stops at zero when the customer already used the points, and says how many are missing", async () => {
    const code = await sell(4);
    await setPoints(1);
    assert.deepEqual(await sync(code, true), { changed: -1, missing: 3 });
    assert.equal(await points(), 0);
    assert.deepEqual(await sync(code, false), { changed: 1, missing: 0 });
  });
  it("gives one point per bottle past 10, and takes all of them back", async () => {
    await sell(8);
    const code = await sell(14);
    assert.equal(await points(), 22);
    assert.deepEqual(await sync(code, true), { changed: -14, missing: 0 });
    assert.equal(await points(), 8);
    assert.deepEqual(await sync(code, false), { changed: 14, missing: 0 });
  });
  it("keeps the ceiling of 10 on the flower card", async () => {
    await sell(1);
    await assert.rejects(sql`update stamp_balances set points = 11 where kind = 'cannabis'`);
    await assert.rejects(sql`update stamp_balances set points = -1 where kind = 'kratom'`);
  });
  it("still finds the bill when the staff name is very long", async () => {
    const code = await sell(2, { staffLabel: "พนักงานกะดึกประจำเคาน์เตอร์หน้าร้านชื่อยาวมาก" });
    await sync(code, true);
    assert.equal(await points(), 0);
  });
  it("does nothing for a bill without a member", async () => {
    const code = await sell(2, { memberCode: null });
    assert.deepEqual(await sync(code, true), { changed: 0, missing: 0 });
  });
  it("shows the return in history", async () => {
    const code = await sell(2);
    await sync(code, true);
    const { items } = await queryUnifiedHistoryInDb(sql, "today");
    assert.ok(items.some((i) => i.category === "vip" && i.title.startsWith("ดึงแต้มคืน") && i.qtyValue === -2));
  });
});
