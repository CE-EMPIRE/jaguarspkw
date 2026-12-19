import assert from "node:assert/strict";
import { describe, it } from "node:test";

delete process.env.DATABASE_URL;
process.env.STAFF_PIN = "2468";
process.env.BETTER_AUTH_SECRET = "jaguar-spk-ledger-test-secret";

describe("ledger.server vaultSnapshot + guessCat", () => {
  it("guessCat respects marketing and English word boundaries", async () => {
    const { guessCat } = await import("./ledger.server.ts");
    assert.equal(guessCat("ใบปลิว"), "mkt");
    assert.equal(guessCat("ใบ"), "stock");
    assert.equal(guessCat("robot"), null);
    assert.equal(guessCat("cot"), null);
    assert.equal(guessCat("OT 100"), "wage");
    assert.equal(guessCat("ot"), "wage");
  });

  it("vaultSnapshot aggregates order revenue, COGS, and daily net in SQL", async () => {
    const { getSql } = await import("./db.ts");
    const { addSweepEntry, ensureProfitSweepsTable, vaultSnapshot } = await import("./ledger.server.ts");
    const sql = await getSql();
    await ensureProfitSweepsTable(sql);
    await sql`delete from profit_sweeps`;
    await sql`delete from ledger_entries`;
    await sql`delete from orders`;
    await sql`delete from stock_levels`;

    await sql`insert into stock_levels (item_id, cost) values ('red', 10), ('silver', 20)`;
    await sql`
      insert into orders (order_code, items_json, total, status, area)
      values
        ('LEDGER-SQL-1', ${JSON.stringify([{ id: "red", qty: 2 }, { id: "silver", qty: 1 }])}, 100, 'received', 'เงินสด'),
        ('LEDGER-SQL-2', ${JSON.stringify([{ id: "red", qty: 1 }])}, 50, 'delivered', 'เงินสด'),
        ('LEDGER-SQL-3', ${JSON.stringify([{ id: "unknown", qty: 2 }])}, 30, 'received', 'เงินสด'),
        ('LEDGER-SQL-4', 'not-json', 40, 'received', 'เงินสด'),
        ('LEDGER-SQL-CANCEL', ${JSON.stringify([{ id: "red", qty: 99 }])}, 999, 'cancelled', 'เงินสด')`;
    await sql`
      insert into ledger_entries (kind, amount, category, counts)
      values
        ('income', 20, 'รายรับหน้าร้าน', true),
        ('expense', 5, 'ค่าเช่า', true),
        ('expense', 7, 'ค่าของ/สต๊อก', true)`;
    await addSweepEntry(sql, {
      amount: 25,
      channel: "bank",
      destination: "บัญชีเก็บกำไรหลัก",
      note: "SQL aggregation test",
      staff: "test",
    });

    const vault = await vaultSnapshot(sql);
    // netProfit = orderRevenue(220) + otherIncome(20) - COGS(50) - opex(5); stock cash (7) is cash-flow only.
    assert.equal(vault.netProfit, 185);
    assert.equal(vault.stockPurchases, 7);
    assert.equal(vault.sweptTotal, 25);
    assert.equal(vault.unsweptAvailable, 160);
    assert.equal(vault.sweptToday, 25);

    const [today] = await sql<{ d: string }>`
      select (now() at time zone 'Asia/Bangkok')::date::text as d`;
    assert.equal(vault.days.find((d) => d.date === today.d)?.netProfit, 185);
    assert.equal(vault.days.find((d) => d.date === today.d)?.swept, 25);

    await sql`delete from stock_levels`;
    const withoutStockCosts = await vaultSnapshot(sql);
    assert.equal(withoutStockCosts.netProfit, 235);
    assert.equal(withoutStockCosts.stockPurchases, 7);
    assert.equal(withoutStockCosts.days.find((d) => d.date === today.d)?.netProfit, 235);
  });
});
