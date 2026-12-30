import assert from "node:assert/strict";
import { before, beforeEach, describe, it } from "node:test";
import { getSql, withTransaction, type Sql } from "./db.ts";
import { runOnce } from "./run-once.server.ts";
import { recordPosSale, type PosSaleInput } from "./pos-sale.server.ts";
import { closeShiftInDb } from "./shift-close.server.ts";
import { priceCustomerItems } from "./order-pricing.server.ts";
import { recordBoilBatch, recordStaffWithdrawal, transferBetweenPockets, adjustPocketBalance } from "./batch.server.ts";
import { deletePerkInDb, recordPosQuotaCartInDb, recordStaffPerkInDb } from "./perks.server.ts";
import { commitCartSale, undoLastChatSale } from "./chat-pos.server.ts";
import { vaultSnapshot } from "./ledger.server.ts";
import { moveStock } from "./stock.server.ts";
import { createRequestKey } from "./request-key.ts";

let sql: Sql;
const sale = (over: Partial<PosSaleInput> = {}): PosSaleInput => ({
  items: [{ id: "red", name: "สูตรแดง 1L", qty: 1, price: 50 }],
  total: 50,
  area: "เคาน์เตอร์ · เงินสด",
  baseNote: null,
  diffNote: null,
  memberCode: null,
  staffLabel: "นอต",
  requestKey: "sale-key-0001",
  ...over,
});
const close = (over = {}) => ({
  cashCounted: 500,
  safeTransferAmount: 200,
  openingFloatOverride: null,
  staffLabel: "นอต",
  note: null,
  requestKey: "close-key-0001",
  seenSinceAt: null,
  ...over,
});
const n = async (q: string) => Number((await sql.query<{ n: number }>(q))[0].n);

before(async () => {
  sql = await getSql();
});
beforeEach(async () => {
  for (const t of ["orders", "stock_moves", "shift_closes", "profit_sweeps", "request_results", "ledger_entries", "pocket_adjustments", "stamp_events", "boil_batches", "staff_perks", "staff_withdrawals"])
    await sql.query(`delete from ${t}`).catch(() => {});
  await sql.query("delete from menu_items_custom");
  await moveStock(sql, { itemId: "red", kind: "adjust", amount: 30, mode: "set", cost: 20 });
  await sql.query("delete from stock_moves");
});

describe("runOnce", () => {
  it("runs again after a failed attempt with the same key", async () => {
    const once = (fn: () => Promise<number>) => withTransaction(sql, (tx) => runOnce(tx, "k-12345678", "t", fn));
    await assert.rejects(once(async () => { throw new Error("boom"); }), /boom/);
    assert.deepEqual(await once(async () => 7), { value: 7, replayed: false });
    assert.deepEqual(await once(async () => 8), { value: 7, replayed: true });
  });
  it("refuses a key that was used for another kind of request", async () => {
    await withTransaction(sql, (tx) => runOnce(tx, "k-12345678", "a", async () => 1));
    await assert.rejects(withTransaction(sql, (tx) => runOnce(tx, "k-12345678", "b", async () => 2)));
  });
});

describe("POS sale", () => {
  it("saves one bill and deducts stock once when the same request is sent twice", async () => {
    const a = await recordPosSale(sql, sale());
    const b = await recordPosSale(sql, sale());
    assert.equal(b.order.order_code, a.order.order_code);
    assert.equal(b.replayed, true);
    assert.equal(await n("select count(*) n from orders"), 1);
    assert.equal(await n("select qty n from stock_levels where item_id='red'"), 29);
  });
  it("saves two bills for two separate requests", async () => {
    await recordPosSale(sql, sale());
    await recordPosSale(sql, sale({ requestKey: "sale-key-0002" }));
    assert.equal(await n("select count(*) n from orders"), 2);
  });
  it("awards member points once on a repeated request", async () => {
    const input = sale({ memberCode: "ลูกค้าแต้ม", total: 200, items: [{ id: "red", name: "สูตรแดง 1L", qty: 4, price: 50 }] });
    const a = await recordPosSale(sql, input);
    const b = await recordPosSale(sql, input);
    assert.equal(a.kratomEarned, 4);
    assert.equal(b.kratomEarned, 4);
    assert.equal(await n("select coalesce(sum(delta),0) n from stamp_events"), 4);
  });
  it("saves no bill when the stock deduction fails", async () => {
    await sql.query("alter table stock_moves add constraint t_block check (kind <> 'sale')");
    try {
      await assert.rejects(recordPosSale(sql, sale()));
    } finally {
      await sql.query("alter table stock_moves drop constraint t_block");
    }
    assert.equal(await n("select count(*) n from orders"), 0);
    assert.equal(await n("select qty n from stock_levels where item_id='red'"), 30);
  });
});

describe("shift close", () => {
  it("closes once and moves cash to the safe once when the same request is sent twice", async () => {
    await recordPosSale(sql, sale());
    const a = await closeShiftInDb(sql, close());
    const b = await closeShiftInDb(sql, close());
    assert.equal(b.record.id, a.record.id);
    assert.equal(a.record.cashSalesIn, 50);
    assert.equal(await n("select count(*) n from shift_closes"), 1);
    assert.equal(await n("select sum(amount) n from profit_sweeps"), 200);
  });
  it("refuses a close from a screen opened before the last close", async () => {
    await recordPosSale(sql, sale());
    const seen = "2020-01-01T00:00:00Z";
    await closeShiftInDb(sql, close({ seenSinceAt: seen }));
    await assert.rejects(closeShiftInDb(sql, close({ requestKey: "close-key-0002", seenSinceAt: seen })), /ปิดไปแล้ว/);
    assert.equal(await n("select count(*) n from shift_closes"), 1);
  });
  it("counts each sale in exactly one shift", async () => {
    await recordPosSale(sql, sale());
    const a = await closeShiftInDb(sql, close());
    await recordPosSale(sql, sale({ requestKey: "sale-key-0002", total: 70 }));
    const b = await closeShiftInDb(sql, close({ requestKey: "close-key-0002", safeTransferAmount: 0 }));
    assert.deepEqual([a.record.cashSalesIn, b.record.cashSalesIn], [50, 70]);
  });
  it("keeps a negative expected amount visible", async () => {
    await sql.query("insert into ledger_entries (kind, amount, category, method, source) values ('expense', 80, 'อื่นๆ', 'cash', 'manual')");
    const a = await closeShiftInDb(sql, close({ cashCounted: 0, safeTransferAmount: 0 }));
    assert.equal(a.record.cashExpected, -80);
    assert.equal(a.record.cashDiff, 80);
  });
});

describe("customer order prices", () => {
  const line = { id: "red", name: "สูตรแดง 1L", qty: 2, price: 50 };
  it("accepts the shop's own price", async () => {
    assert.deepEqual(await priceCustomerItems(sql, [line]), [line]);
  });
  it("refuses a price that differs from the shop's price", async () => {
    await assert.rejects(priceCustomerItems(sql, [{ ...line, price: 1 }]), /ราคา/);
  });
  it("uses the price set in the back office", async () => {
    await sql.query("insert into menu_items_custom (id,name,tag,price,cat,image,note) values ('red','แดงใหม่','t',60,'bottle','x','')");
    assert.deepEqual(await priceCustomerItems(sql, [{ ...line, price: 60 }]), [{ ...line, name: "แดงใหม่", price: 60 }]);
  });
  it("refuses an unknown item", async () => {
    await assert.rejects(priceCustomerItems(sql, [{ ...line, id: "nope" }]), /ไม่มีขาย/);
  });
});

describe("boil cost in profit", () => {
  const boil = { flavor: "red" as const, palmSugarQty: 0, dingfongQty: 0, syrupQty: 0, iceSackQty: 0, leafOtherCost: 200, bottlesYield: 10, boilMinutes: 60, pocket: "advance" as const };
  it("counts the pot cost once, through the bottles sold", async () => {
    const start = (await vaultSnapshot(sql)).netProfit;
    await recordBoilBatch(sql, boil);
    assert.equal((await vaultSnapshot(sql)).netProfit, start);
    await recordPosSale(sql, sale());
    assert.equal((await vaultSnapshot(sql)).netProfit, start + 30);
  });
  it("still counts an ordinary mixer expense as an expense", async () => {
    await sql.query("insert into ledger_entries (kind, amount, category, method, source, note) values ('expense', 80, 'มิกเซอร์/ไซรัป', 'cash', 'manual', 'ซื้อโค้ก')");
    assert.equal((await vaultSnapshot(sql)).netProfit, -80);
  });
});

/** Run `fn` while every insert into `table` fails, as a dropped connection would halfway through. */
async function whileInsertFails(table: string, fn: () => Promise<unknown>) {
  await sql.query("create or replace function t_fail() returns trigger language plpgsql as $$ begin raise exception 'cut off'; end $$");
  await sql.query(`create trigger t_fail before insert on ${table} for each row execute function t_fail()`);
  try {
    await assert.rejects(fn(), /cut off/);
  } finally {
    await sql.query(`drop trigger t_fail on ${table}`);
  }
}

describe("multi-step money writes save everything or nothing", () => {
  const redQty = () => n("select qty n from stock_levels where item_id='red'");
  const perk = { kind: "staff_buy" as const, itemId: "red", qty: 2, employeeName: "นอต" };
  const cart = { items: [{ id: "red", name: "สูตรแดง 1L", qty: 1, price: 50 }], pendingGroup: null, pendingQty: 1, presetMethod: null };

  it("staff purchase", async () => {
    await whileInsertFails("staff_perks", () => recordStaffPerkInDb(sql, perk));
    assert.equal(await redQty(), 30);
    assert.equal(await n("select count(*) n from ledger_entries"), 0);
  });
  it("staff quota bill sent twice is saved once", async () => {
    const input = { items: cart.items, employeeName: "นอต", paidAmount: 20, requestKey: "quota-key-0001" };
    await recordPosQuotaCartInDb(sql, input);
    await recordPosQuotaCartInDb(sql, input);
    assert.equal(await redQty(), 29);
    assert.equal(await n("select sum(amount) n from ledger_entries"), 20);
  });
  it("deleting a staff purchase twice returns stock once", async () => {
    const { id } = await recordStaffPerkInDb(sql, perk);
    await Promise.all([deletePerkInDb(sql, id, "นอต"), deletePerkInDb(sql, id, "นอต")]);
    assert.equal(await redQty(), 30);
    assert.equal(await n("select count(*) n from ledger_entries"), 0);
  });
  it("boiled pot", async () => {
    await whileInsertFails("ledger_entries", () =>
      recordBoilBatch(sql, { flavor: "red", palmSugarQty: 0, dingfongQty: 0, syrupQty: 0, iceSackQty: 0, leafOtherCost: 200, bottlesYield: 10, boilMinutes: 60, pocket: "advance" }),
    );
    assert.equal(await redQty(), 30);
    assert.equal(await n("select count(*) n from boil_batches"), 0);
  });
  it("staff withdrawal", async () => {
    await whileInsertFails("staff_withdrawals", () =>
      recordStaffWithdrawal(sql, { employeeName: "นอต", amount: 10, pocket: "advance" }),
    );
    assert.equal(await n("select count(*) n from ledger_entries"), 0);
  });
  it("chat sale", async () => {
    await whileInsertFails("stock_moves", () => commitCartSale(sql, cart, "cash", "นอต", "tg"));
    assert.equal(await n("select count(*) n from orders"), 0);
  });
  it("undoing a chat sale", async () => {
    await commitCartSale(sql, cart, "cash", "นอต", "tg");
    await whileInsertFails("stock_moves", () => undoLastChatSale(sql, "นอต", "tg"));
    assert.equal(await n("select count(*) n from orders where status = 'delivered'"), 1);
  });
  it("two transfers at once cannot spend the same money", async () => {
    await adjustPocketBalance(sql, { pocket: "counter_cash", delta: 100, note: "t", staff: "นอต" } as never);
    const move = () => transferBetweenPockets(sql, { fromPocket: "counter_cash", toPocket: "working_capital", amount: 100 });
    const res = await Promise.allSettled([move(), move()]);
    assert.deepEqual(res.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
  });
});

describe("request key", () => {
  it("stays the same for a retry and changes with the content or after success", () => {
    const k = createRequestKey();
    const a = k.for({ total: 50 });
    assert.match(a, /^[\w-]{8,64}$/);
    assert.equal(k.for({ total: 50 }), a);
    const b = k.for({ total: 60 });
    assert.notEqual(b, a);
    k.done();
    assert.notEqual(k.for({ total: 60 }), b);
  });
});
