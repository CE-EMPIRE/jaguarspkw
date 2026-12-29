import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "./db.ts";
import { setTxExecutor } from "./sql-tx.ts";
import { deductForOrder, moveStock } from "./stock.server.ts";
import {
  applyPosAutoStampsInDb,
  countUnifiedMembersInDb,
  createMemberInDb,
  queryCustomerDetailInDb,
  resolveOrCreatePosMemberSnapshot,
  searchMembersInDb,
  updateMemberInDb,
} from "./member-ops.server.ts";
import { recordPosQuotaCartInDb, recordStaffPerkInDb } from "./perks.server.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, "../../migrations");

const OID_INT8 = 20;
const OID_DATE = 1082;
const OID_INTERVAL = 1186;
const identity = (v: string) => v;

function wrapPgliteSql(pg: Pick<PGlite, "query"> & Partial<Pick<PGlite, "transaction">>): Sql {
  const run = async <T>(text: string, params: unknown[]): Promise<T[]> => {
    const res = await pg.query<T>(text, params);
    return res.rows;
  };
  const sql = (async <T = Record<string, unknown>>(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ): Promise<T[]> => {
    let text = strings[0];
    for (let i = 0; i < values.length; i += 1) {
      text += `$${i + 1}${strings[i + 1]}`;
    }
    return run<T>(text, values);
  }) as unknown as Sql;
  sql.query = <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
    run<T>(text, params);
  if (pg.transaction) setTxExecutor(sql, (fn) => pg.transaction!((tx) => fn(wrapPgliteSql(tx))) as never);
  return sql;
}

describe("tier5-db-ops (Real PGLite A-03 Concurrency/Atomic CTEs & A-04 Unified Member/Order Consistency)", () => {
  let pg: PGlite;
  let sql: Sql;

  before(async () => {
    pg = new PGlite({
      parsers: {
        [OID_INT8]: Number,
        [OID_DATE]: identity,
        [OID_INTERVAL]: identity,
      },
    });
    await pg.waitReady;

    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    for (const file of files) {
      const body = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
      await pg.exec(body);
    }
    sql = wrapPgliteSql(pg);
  });

  after(async () => {
    await pg.close();
  });

  it("A-03: moveStock executes atomic CTE transitions (delta -2, -3, +5, set 20) with exact stock_moves audit", async () => {
    const init = await moveStock(sql, {
      itemId: "red",
      kind: "adjust",
      amount: 10,
      mode: "set",
      cost: 28,
      low: 5,
      staff: "บอส",
      note: "ตั้งยอดเริ่มต้น",
    });
    assert.deepEqual(init, { qty: 10, delta: 10 });

    const r1 = await moveStock(sql, { itemId: "red", kind: "sale", amount: -2, ref: "SPK-A1" });
    assert.deepEqual(r1, { qty: 8, delta: -2 });

    const r2 = await moveStock(sql, { itemId: "red", kind: "sale", amount: -3, ref: "SPK-A2" });
    assert.deepEqual(r2, { qty: 5, delta: -3 });

    const r3 = await moveStock(sql, {
      itemId: "red",
      kind: "receive",
      amount: 5,
      cost: 30,
      low: 4,
      staff: "บอส",
    });
    assert.deepEqual(r3, { qty: 10, delta: 5 });

    const r4 = await moveStock(sql, {
      itemId: "red",
      kind: "adjust",
      amount: 20,
      mode: "set",
      staff: "บอส",
    });
    assert.deepEqual(r4, { qty: 20, delta: 10 });

    // Concurrent -2 and -3 from 20 must both apply cleanly (final qty = 15, zero lost updates)
    await Promise.all([
      moveStock(sql, { itemId: "red", kind: "sale", amount: -2, ref: "SPK-C1" }),
      moveStock(sql, { itemId: "red", kind: "sale", amount: -3, ref: "SPK-C2" }),
    ]);

    const [level] = await sql<{ qty: number; cost: number; low_threshold: number }>`
      select qty, cost, low_threshold from stock_levels where item_id = 'red'`;
    assert.equal(level.qty, 15);
    assert.equal(level.cost, 30);
    assert.equal(level.low_threshold, 4);

    const moves = await sql<{ kind: string; delta: number; qty_after: number }>`
      select kind, delta, qty_after from stock_moves where item_id = 'red' order by id asc`;
    assert.equal(moves.length, 7);
    assert.deepEqual(moves.slice(0, 5), [
      { kind: "adjust", delta: 10, qty_after: 10 },
      { kind: "sale", delta: -2, qty_after: 8 },
      { kind: "sale", delta: -3, qty_after: 5 },
      { kind: "receive", delta: 5, qty_after: 10 },
      { kind: "adjust", delta: 10, qty_after: 20 },
    ]);
    assert.equal(moves[6].qty_after, 15);
    assert.equal(
      moves.reduce((acc, m) => acc + m.delta, 0),
      15,
    );
  });

  it("A-03: deductForOrder safely skips malformed qty lines (NaN, 0, negative) while deducting valid tracked lines", async () => {
    await moveStock(sql, { itemId: "silver", kind: "adjust", amount: 6, mode: "set", low: 4 });
    const low = await deductForOrder(
      sql,
      [
        { id: "silver", qty: Number.NaN },
        { id: "silver", qty: 0 },
        { id: "silver", qty: -2 },
        { id: "", qty: 2 },
        { id: "silver", qty: 3 },
      ],
      "SPK-GUARD",
      "แคชเชียร์",
    );
    assert.deepEqual(low, [{ id: "silver", qty: 3 }]);

    const [level] = await sql<{ qty: number }>`select qty from stock_levels where item_id = 'silver'`;
    assert.equal(level.qty, 3);
  });

  it("A-03: updateMemberInDb FOR UPDATE stamp override records exact delta and skips no-op overrides", async () => {
    const created = await createMemberInDb(sql, {
      nickname: "คุณบอส",
      phone: "0812345678",
      pin: "654321",
      note: null,
      vipTag: null,
      staffLabel: "เจ้าของ",
    });
    const userId = created.member.userId;
    assert.ok(userId);

    const allowOwner = () => undefined;
    const up1 = await updateMemberInDb(
      sql,
      {
        userId,
        hasNote: false,
        note: null,
        hasVipTag: false,
        vipTag: null,
        kratomPoints: 7,
        staffLabel: "เจ้าของ",
      },
      allowOwner,
    );
    assert.equal(up1.balances.kratom, 7);

    const up2 = await updateMemberInDb(
      sql,
      {
        userId,
        hasNote: false,
        note: null,
        hasVipTag: false,
        vipTag: null,
        kratomPoints: 4,
        staffLabel: "เจ้าของ",
      },
      allowOwner,
    );
    assert.equal(up2.balances.kratom, 4);

    // No-op override to the same value must NOT emit a duplicate stamp_events audit row
    await updateMemberInDb(
      sql,
      {
        userId,
        hasNote: false,
        note: null,
        hasVipTag: false,
        vipTag: null,
        kratomPoints: 4,
        staffLabel: "เจ้าของ",
      },
      allowOwner,
    );

    const events = await sql<{ kind: string; action: string; delta: number; points_after: number }>`
      select kind, action, delta, points_after
      from stamp_events
      where user_id = ${userId} and action = 'adjust'
      order by id asc`;
    assert.deepEqual(events, [
      { kind: "kratom", action: "adjust", delta: 7, points_after: 7 },
      { kind: "kratom", action: "adjust", delta: -3, points_after: 4 },
    ]);
  });

  it("A-04: self-registered member without members row returns real order history in queryCustomerDetailInDb and matches unified count", async () => {
    const selfUserId = "u-self-reg-tier5";
    await sql`
      insert into "user" (id, name, email, "emailVerified")
      values (${selfUserId}, 'น้องมิ้นท์', '0891112222@member.jaguarspk.app', false)`;
    await sql`
      insert into member_quick_keys (user_id, nickname_lower, phone, pin_hash, pin_cipher)
      values (${selfUserId}, 'น้องมิ้นท์', '0891112222', 'test-hash-only', 'test-cipher-only')`;
    await sql`
      insert into orders (order_code, user_id, items_json, total, status, area)
      values (
        'SPK-T5A4',
        ${selfUserId},
        ${JSON.stringify([{ id: "red", name: "สูตรแดง 1L", qty: 3, price: 50 }])},
        150,
        'delivered',
        'ซอยบุญศิริ 6'
      )`;

    // Verify self-registered member truly has NO row in `members`
    const membersRows = await sql<{ user_id: string }>`
      select user_id from members where user_id = ${selfUserId}`;
    assert.equal(membersRows.length, 0);

    // Search sees both members (คุณบอส from previous test + น้องมิ้นท์)
    const search = await searchMembersInDb(sql, {
      q: "",
      page: 1,
      pageSize: 10,
      filter: "all",
      sort: "recent",
    });
    const foundSelf = search.items.find((m) => m.userId === selfUserId);
    assert.ok(foundSelf, "expected self-registered member in searchMembersInDb");
    assert.equal(foundSelf.orderCount, 1);
    assert.equal(foundSelf.spend, 150);

    // A-04 fix: queryCustomerDetailInDb returns full profile & real order history (does NOT throw "ไม่พบลูกค้า")
    const detail = await queryCustomerDetailInDb(sql, selfUserId);
    assert.equal(detail.customer.userId, selfUserId);
    assert.equal(detail.customer.name, "น้องมิ้นท์");
    assert.equal(detail.customer.memberCode, "0891112222");
    assert.equal(detail.customer.orderCount, 1);
    assert.equal(detail.customer.spend, 150);
    assert.equal(detail.orders.length, 1);
    assert.equal(detail.orders[0].orderCode, "SPK-T5A4");
    assert.equal(detail.orders[0].total, 150);
    assert.equal(detail.orders[0].items.length, 1);

    // A-04 fix: countUnifiedMembersInDb matches staffSearchMembers.counts.all (no member count drift!)
    const unifiedCount = await countUnifiedMembersInDb(sql);
    assert.equal(unifiedCount, search.counts.all);
    assert.equal(unifiedCount, 2);

    // Non-existent user still cleanly throws Thai not-found error
    await assert.rejects(() => queryCustomerDetailInDb(sql, "u-does-not-exist"), /ไม่พบลูกค้า/);
  });

  it("auto-creates a phone-less stamp card from customer name alone and remembers stamps continuously on repeat visits", async () => {
    // Visit 1: Staff enters unregistered customer name "ช่างบอย ซอย6" (no phone number!)
    const snap1 = await resolveOrCreatePosMemberSnapshot(sql, "ช่างบอย ซอย6", "นอต");
    assert.ok(snap1, "expected auto-created PosMemberSnapshot");
    assert.equal(snap1.autoCreated, true);
    assert.equal(snap1.nickname, "ช่างบอย ซอย6");
    assert.equal(snap1.displayName, "ช่างบอย ซอย6");
    assert.equal(snap1.phone, null);

    const stamped1 = await applyPosAutoStampsInDb(sql, {
      userId: snap1.userId,
      items: [
        { id: "red", name: "สูตรแดง 1L", qty: 2, price: 50 },
        { id: "king", name: "คิง 1G", qty: 1, price: 50 },
      ],
      actualTotal: 150,
      orderCode: "SPK-BOY1",
      staffLabel: "นอต",
    });
    assert.equal(stamped1.kratomPoints, 2);
    assert.equal(stamped1.cannabisPoints, 1);

    // Visit 2: Customer returns later; staff types name with extra spaces -> MUST resolve same card & remember stamps!
    const snap2 = await resolveOrCreatePosMemberSnapshot(sql, "  ช่างบอย   ซอย6  ", "หนอน");
    assert.ok(snap2);
    assert.equal(snap2.autoCreated, false);
    assert.equal(snap2.userId, snap1.userId);
    assert.equal(snap2.kratomPoints, 2);
    assert.equal(snap2.cannabisPoints, 1);

    const stamped2 = await applyPosAutoStampsInDb(sql, {
      userId: snap2.userId,
      items: [{ id: "kai", name: "สูตรไก่ 1L", qty: 3, price: 50 }],
      actualTotal: 150,
      orderCode: "SPK-BOY2",
      staffLabel: "หนอน",
    });
    assert.equal(stamped2.kratomPoints, 5);
    assert.equal(stamped2.cannabisPoints, 1);

    // Search directory by name finds the card with null phone, while internal "walkin" prefix never leaks
    const byName = await searchMembersInDb(sql, {
      q: "ช่างบอย",
      page: 1,
      pageSize: 10,
      filter: "all",
      sort: "recent",
    });
    assert.equal(byName.items.length, 1);
    assert.equal(byName.items[0]?.phone, null);
    assert.equal(byName.items[0]?.kratomPoints, 5);

    const byWalkinToken = await searchMembersInDb(sql, {
      q: "walkin",
      page: 1,
      pageSize: 10,
      filter: "all",
      sort: "recent",
    });
    assert.equal(byWalkinToken.items.length, 0);
  });

  it("records Staff Quota with custom staff-chosen payment amount (฿0 free or custom ฿ cash/QR) and syncs exact ledger income", async () => {
    // 1. Free quota (฿0 paid): deducts stock, zero ledger income row
    const freeQuota = await recordStaffPerkInDb(sql, {
      kind: "quota",
      itemId: "kai",
      qty: 1,
      employeeName: "นอต",
      customPaidAmount: 0,
      staffLabel: "นอต",
    });
    assert.equal(freeQuota.paidAmount, 0);
    assert.equal(freeQuota.ledgerId, null);

    // 2. Multi-item POS quota cart where staff chooses to pay ฿27 cash
    const paidQuota = await recordPosQuotaCartInDb(sql, {
      items: [
        { id: "red", name: "สูตรแดง 1L", qty: 1, price: 50 },
        { id: "vess-red", name: "บุหรี่ VESS แดง", qty: 1, price: 35 },
      ],
      employeeName: "หนอน",
      paidAmount: 27,
      payMethod: "cash",
      note: "เลือกจ่ายช่วยค่าของ",
      staffLabel: "หนอน",
    });
    assert.equal(paidQuota.ids.length, 2);
    assert.equal(paidQuota.paidAmount, 27);
    assert.equal(paidQuota.payMethod, "cash");

    const perkRows = await sql<{ paid_amount: number; ledger_id: number | null }>`
      select paid_amount::float8 as paid_amount, ledger_id::int as ledger_id
      from staff_perks
      where id = any(${paidQuota.ids}::bigint[])`;
    const sumPaid = Math.round(perkRows.reduce((s, r) => s + r.paid_amount, 0) * 100) / 100;
    assert.equal(sumPaid, 27);

    const ledgerIds = perkRows.map((r) => r.ledger_id).filter((id): id is number => id !== null);
    assert.equal(ledgerIds.length, 2);
    const ledgerRows = await sql<{ amount: number; category: string; method: string }>`
      select amount::float8 as amount, category, method
      from ledger_entries
      where id = any(${ledgerIds}::bigint[])`;
    const sumLedger = Math.round(ledgerRows.reduce((s, r) => s + r.amount, 0) * 100) / 100;
    assert.equal(sumLedger, 27);
    assert.ok(ledgerRows.every((r) => r.category === "โควต้าพนักงาน" && r.method === "cash"));
  });

  it("allows editing with /assets/ mini-icons, deleting discontinued default catalog SKUs, and restoring them cleanly", async () => {
    const { listStock, toPublicPackStock } = await import("./stock.server.ts");

    // 1. Discontinue/delete a default base SKU ('texas-blue')
    await sql`
      insert into menu_items_custom (id, name, tag, price, cat, image, note, in_stock, is_deleted, updated_at)
      values ('texas-blue', 'บุหรี่ TEXAS ฟ้า', 'ซองละ 40', 40, 'smoke', '/assets/icons/pos_mini/smoke-texas-blue.webp', 'เลิกขาย', false, true, now())
      on conflict (id) do update set in_stock = false, is_deleted = true, updated_at = now()`;

    const stockAfterDelete = await listStock(sql);
    assert.equal(stockAfterDelete.some((s) => s.id === "texas-blue"), false);

    const levels = await sql<{ item_id: string; qty: number; low_threshold: number }>`
      select item_id, qty, low_threshold from stock_levels`;
    const publicAfterDelete = toPublicPackStock(levels, new Set(["texas-blue"]));
    assert.equal("texas-blue" in publicAfterDelete, false);

    // 2. Restore 'texas-blue' with updated price 45 THB and /assets/ icon
    await sql`
      update menu_items_custom
      set price = 45, in_stock = true, is_deleted = false, updated_at = now()
      where id = 'texas-blue'`;

    const stockAfterRestore = await listStock(sql);
    const restored = stockAfterRestore.find((s) => s.id === "texas-blue");
    assert.ok(restored);
    assert.equal(restored.price, 45);
    assert.equal(restored.image, "/assets/icons/pos_mini/smoke-texas-blue.webp");
  });
});
