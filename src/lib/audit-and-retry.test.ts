import assert from "node:assert/strict";
import { before, beforeEach, describe, it } from "node:test";
import { getSql, type Sql } from "./db.ts";
import { withActor } from "./audit.server.ts";
import { deleteBoilBatchInDb, recordBoilBatch, recordStaffWithdrawal, transferBetweenPockets, adjustPocketBalance } from "./batch.server.ts";
import { queryUnifiedHistoryInDb } from "./history-hub.server.ts";
import { saveOnce } from "./run-once.server.ts";
import { moveStock } from "./stock.server.ts";

let sql: Sql;
const n = async (q: string) => Number((await sql.query<{ n: number }>(q))[0].n);
const stockQty = () => n("select qty n from stock_levels where item_id = 'red'");
const boil = (over = {}) =>
  recordBoilBatch(sql, {
    flavor: "red", palmSugarQty: 2, dingfongQty: 0, syrupQty: 0, iceSackQty: 0, leafOtherCost: 0,
    bottlesYield: 20, boilMinutes: 60, addToStock: true, logExpense: true, pocket: "advance", staff: "นอต", ...over,
  });

before(async () => {
  sql = await getSql();
});
beforeEach(async () => {
  for (const t of ["ledger_entries", "pocket_adjustments", "boil_batches", "staff_withdrawals", "profit_sweeps", "orders", "request_results"])
    await sql.query(`delete from ${t}`);
  await moveStock(sql, { itemId: "red", kind: "adjust", amount: 30, mode: "set", cost: 20 });
  await sql.query("delete from stock_moves");
  await sql.query("delete from audit_log");
});

describe("a repeated request saves once", () => {
  it("records one withdrawal", async () => {
    const save = () =>
      saveOnce(sql, "draw-key-0001", "withdrawal", (tx) =>
        recordStaffWithdrawal(tx, { employeeName: "บอส", amount: 100, pocket: "advance" }));
    const a = await save();
    const b = await save();
    assert.equal(b.value.withdrawal.id, a.value.withdrawal.id);
    assert.deepEqual([a.replayed, b.replayed], [false, true]);
    assert.equal(await n("select count(*) n from ledger_entries"), 1);
    assert.equal(await n("select count(*) n from staff_withdrawals"), 1);
  });
  it("adds one boil to stock when both requests arrive together", async () => {
    const save = () => saveOnce(sql, "boil-key-0001", "boil", (tx) =>
      recordBoilBatch(tx, { flavor: "red", palmSugarQty: 2, dingfongQty: 0, syrupQty: 0, iceSackQty: 0, leafOtherCost: 0, bottlesYield: 20, boilMinutes: 60 }));
    await Promise.all([save(), save()]);
    assert.equal(await n("select count(*) n from boil_batches"), 1);
    assert.equal(await stockQty(), 50);
  });
  it("moves money between pockets once", async () => {
    await adjustPocketBalance(sql, { pocket: "counter_cash", delta: 1000 });
    const save = () => saveOnce(sql, "move-key-0001", "pocket-transfer", (tx) =>
      transferBetweenPockets(tx, { fromPocket: "counter_cash", toPocket: "safe", amount: 300 }));
    await save();
    await save();
    assert.equal(await n("select count(*) n from pocket_adjustments"), 3);
  });
});

describe("deleting a boil batch", () => {
  it("takes its bottles out of stock and removes its expense", async () => {
    const b = await boil();
    assert.equal(await stockQty(), 50);
    await deleteBoilBatchInDb(sql, b.id, "นอต");
    assert.equal(await stockQty(), 30);
    assert.equal(await n("select count(*) n from ledger_entries"), 0);
    assert.equal(await n("select count(*) n from boil_batches"), 0);
  });
  it("does nothing the second time", async () => {
    const b = await boil();
    await deleteBoilBatchInDb(sql, b.id, "นอต");
    await deleteBoilBatchInDb(sql, b.id, "นอต");
    assert.equal(await stockQty(), 30);
  });
  it("leaves stock alone when the batch never went into stock", async () => {
    const b = await boil({ addToStock: false });
    await deleteBoilBatchInDb(sql, b.id, "นอต");
    assert.equal(await stockQty(), 30);
  });
  it("keeps a later physical count", async () => {
    const b = await boil();
    await moveStock(sql, { itemId: "red", kind: "adjust", amount: 33, mode: "set" });
    await deleteBoilBatchInDb(sql, b.id, "นอต");
    assert.equal(await stockQty(), 33);
  });
  it("still corrects stock for a second batch after deleting the first", async () => {
    const a = await boil();
    const b = await boil();
    await deleteBoilBatchInDb(sql, a.id, "นอต");
    await deleteBoilBatchInDb(sql, b.id, "นอต");
    assert.equal(await stockQty(), 30);
  });
});

describe("audit trail", () => {
  const addExpense = async () =>
    (await sql.query<{ id: number }>("insert into ledger_entries (kind, amount, category, method, source, note) values ('expense', 80, 'น้ำแข็ง', 'cash', 'manual', 'เช้า') returning id::int as id"))[0].id;
  const logs = () => sql.query<{ action: string; actor: string | null; b: number; a: number | null }>(
    "select action, actor, (before->>'amount')::float8 b, (after->>'amount')::float8 a from audit_log order by id");

  it("keeps old and new values and who changed them", async () => {
    const id = await addExpense();
    await withActor(sql, "นอต", (tx) => tx`update ledger_entries set amount = 60 where id = ${id}`);
    await withActor(sql, "หนอน", (tx) => tx`delete from ledger_entries where id = ${id}`);
    assert.deepEqual(await logs(), [
      { action: "update", actor: "นอต", b: 80, a: 60 },
      { action: "delete", actor: "หนอน", b: 60, a: null },
    ]);
  });
  it("does not carry a name over to the next change", async () => {
    const id = await addExpense();
    await withActor(sql, "นอต", (tx) => tx`update ledger_entries set amount = 60 where id = ${id}`);
    await sql`delete from ledger_entries where id = ${id}`;
    assert.equal((await logs())[1].actor, null);
  });
  it("skips routine order steps but keeps cancels and price edits", async () => {
    await sql.query("insert into orders (order_code, items_json, total, status) values ('SPK-T1', '[]', 50, 'received')");
    await sql.query("update orders set status = 'delivered' where order_code = 'SPK-T1'");
    assert.equal(await n("select count(*) n from audit_log"), 0);
    await sql.query("update orders set total = 40 where order_code = 'SPK-T1'");
    await sql.query("update orders set status = 'cancelled' where order_code = 'SPK-T1'");
    assert.equal(await n("select count(*) n from audit_log"), 2);
  });
  it("shows the change on the history screen without changing its totals", async () => {
    const id = await addExpense();
    await withActor(sql, "นอต", (tx) => tx`update ledger_entries set amount = 60 where id = ${id}`);
    const { items } = await queryUnifiedHistoryInDb(sql, "today");
    const row = items.find((i) => i.id.startsWith("audit-"));
    assert.equal(row?.title, "แก้ไขบัญชีรายรับ-จ่าย");
    assert.equal(row?.category, "ledger");
    assert.equal(row?.level, "warn");
    assert.equal(row?.actor, "นอต");
    assert.equal(row?.amountThb, 0);
    assert.deepEqual(row?.details, ["ยอดเงิน: ฿80 → ฿60"]);
  });
});
