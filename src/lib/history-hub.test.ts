import { describe, it } from "node:test";
import assert from "node:assert/strict";

// Guarantee isolated in-memory PGLite
delete process.env.DATABASE_URL;
process.env.STAFF_PIN = "2468";
process.env.BETTER_AUTH_SECRET = "jaguar-spk-history-hub-test-secret";

import {
  buildUnifiedHistoryCsv,
  computeHistoryCategoryKpis,
  countHistoryByCategory,
  filterHistoryItems,
  HISTORY_CATEGORIES,
  normalizeHistoryCategory,
  normalizeHistoryPeriod,
} from "./history-hub.ts";
import { consolidateStaffView, resolveStaffView } from "./staff-views.ts";

describe("Unified History Hub (9-Category Single-Menu Aggregator & Routing)", () => {
  it("preserves legacy resolveStaffView('logs') while promoting consolidateStaffView('logs') to drawerView='logs'", () => {
    assert.deepEqual(resolveStaffView("logs"), { view: "settings", subTab: "logs" });
    const route = consolidateStaffView("logs");
    assert.equal(route.drawerView, "logs");
    assert.equal(route.settingsSub, "logs");
    assert.equal(HISTORY_CATEGORIES.length, 9);
    assert.equal(normalizeHistoryCategory("BOIL"), "boil");
    assert.equal(normalizeHistoryCategory("unknown"), "all");
    assert.equal(normalizeHistoryPeriod("7D"), "7d");
    assert.equal(normalizeHistoryPeriod("invalid"), "today");
  });

  it("aggregates all 9 real shop history categories in parallel from PGLite without double-counting mirror rows", async () => {
    const { getSql } = await import("./db.ts");
    const { queryUnifiedHistoryInDb } = await import("./history-hub.server.ts");
    const { ensureBatchAndWithdrawalTables } = await import("./batch.server.ts");
    const { ensurePerksSchema } = await import("./perks.server.ts");
    const { ensureMemberCrmCols } = await import("./member-ops.server.ts");

    const sql = await getSql();
    await Promise.all([
      ensureBatchAndWithdrawalTables(sql),
      ensurePerksSchema(sql),
      ensureMemberCrmCols(sql),
    ]);

    // 1. Order (POS sale via Telegram staff label `tg:บอส`)
    await sql`
      insert into orders (order_code, items_json, total, status, area, note, staff_label)
      values (
        'SPK-H101',
        ${JSON.stringify([{ id: "red-1l", name: "สูตรแดง 1L", qty: 2, price: 50 }])},
        100,
        'delivered',
        'หน้าร้าน POS (เงินสด)',
        'ทดสอบบิลประวัติรวม',
        'tg:บอส'
      )
    `;

    // Mirror ledger row (`counts = false`) that MUST NOT be double-listed in ledger history
    await sql`
      insert into ledger_entries (kind, amount, category, method, note, source, counts, staff_label)
      values ('income', 100, 'ขายสินค้า', 'cash', 'auto mirror SPK-H101', 'slip', false, 'บอส')
    `;

    // 2. Real Expense ledger row + Pocket adjustment
    await sql`
      insert into ledger_entries (kind, amount, category, method, note, source, pocket, pocket_amount, counts, staff_label)
      values ('expense', 60, 'ค่าน้ำแข็ง', 'cash', 'น้ำแข็ง 2 กระสอบ', 'manual', 'counter_cash', 60, true, 'นอต')
    `;
    await sql`
      insert into pocket_adjustments (pocket, delta, note, staff_label)
      values ('working_capital', 500, 'เติมเงินพักทุน', 'บอส')
    `;

    // 3. Staff Withdrawal + Staff Quota Perk
    await sql`
      insert into staff_withdrawals (employee_name, amount, note, staff_label)
      values ('บัง', 200, 'เบิกค่าข้าว', 'บอส')
    `;
    // Mirror ledger row (`พนักงานเบิก`) that MUST NOT be double-listed in ledger
    await sql`
      insert into ledger_entries (kind, amount, category, method, note, source, counts, staff_label)
      values ('expense', 200, 'พนักงานเบิก', 'cash', 'บัง · เบิกค่าข้าว', 'manual', true, 'บอส')
    `;
    await sql`
      insert into staff_perks (kind, item_id, item_name, qty, unit_cost, total_cost, paid_amount, pay_method, employee_name, staff_label)
      values ('quota', 'silver-1l', 'สูตรเงิน 1L', 1, 22, 22, 10, 'cash', 'นอต', 'นอต')
    `;

    // 4. Stock Movement (`ref` column)
    await sql`
      insert into stock_moves (item_id, kind, delta, qty_after, ref, staff_label, note)
      values ('red-1l', 'waste', -1, 19, 'AUDIT-01', 'บอส', 'ขวดรั่ว')
    `;

    // 5. Boil Pot Batch
    await sql`
      insert into boil_batches (batch_code, flavor, total_cost, bottles_yield, cost_per_bottle, boil_minutes, added_to_stock, staff_label, note)
      values ('B-TEST-01', 'red', 660, 30, 22, 45, true, 'บอส', 'หม้อเช้า')
    `;

    // 6. VIP 10+1 Stamp Event (via real POS auto-card & stamp engine)
    const { applyPosAutoStampsInDb, resolveOrCreatePosMemberSnapshot } = await import("./member-ops.server.ts");
    const vipSnap = await resolveOrCreatePosMemberSnapshot(sql, "คุณเอก VIP", "นอต");
    assert.ok(vipSnap);
    await applyPosAutoStampsInDb(sql, {
      userId: vipSnap.userId,
      actualTotal: 100,
      orderCode: "SPK-H101",
      staffLabel: "นอต",
      items: [{ id: "red", name: "สูตรแดง 1L", qty: 2, price: 50 }],
    });

    // 7. Shift Close (with variance) + Vault Profit Sweep
    await sql`
      insert into shift_closes (staff_label, cash_expected, cash_counted, cash_diff, qr_total, grand_total, order_count, safe_transfer_amount, note)
      values ('บอส', 1500, 1480, -20, 600, 2100, 14, 1000, 'ขาด 20 บาท')
    `;
    await sql`
      insert into profit_sweeps (amount, channel, destination, note, staff_label)
      values (1000, 'cash_safe', 'เซฟเงินสดเจ้าของ', 'เก็บกำไรกะดึก', 'บอส')
    `;

    // 8. Telegram Draft
    await sql`
      insert into telegram_drafts (chat_id, user_id, kind, amount, note, awaiting)
      values ('-100999888', '777001', 'income', 150, 'สลิปลูกค้าโอน', true)
    `;

    const summary = await queryUnifiedHistoryInDb(sql, "today");
    assert.equal(summary.preset, "today");
    assert.ok(summary.items.length >= 10, `expected >=10 unified items, got ${summary.items.length}`);

    const counts = countHistoryByCategory(summary.items);
    assert.ok(counts.orders >= 1, "orders present");
    assert.equal(counts.ledger, 2, "ledger has only real expense + pocket adjust (no mirror duplicates)");
    assert.equal(counts.perks_draw, 2, "perks_draw has withdrawal + quota");
    assert.ok(counts.stock >= 1, "stock present");
    assert.ok(counts.boil >= 1, "boil present");
    assert.ok(counts.vip >= 1, "vip present");
    assert.equal(counts.shift_vault, 2, "shift_vault has shift close + vault sweep");
    assert.ok(counts.telegram >= 2, "telegram includes telegram_drafts AND viaTelegram order");

    // Attention filter catches waste stock, negative shift variance, and awaiting telegram draft
    const attentionOnly = filterHistoryItems(summary.items, {
      category: "all",
      onlyAttention: true,
    });
    assert.ok(attentionOnly.length >= 3, "attention filter surfaces warn/error items");

    // Search filter finds boil batch by code
    const boilFound = filterHistoryItems(summary.items, {
      category: "boil",
      query: "B-TEST-01",
    });
    assert.equal(boilFound.length, 1);
    assert.equal(boilFound[0].qtyValue, 30);

    // Context-aware KPIs compute 4 valid cards for every category
    for (const cat of HISTORY_CATEGORIES) {
      const catItems = filterHistoryItems(summary.items, { category: cat.id });
      const kpis = computeHistoryCategoryKpis(catItems, cat.id);
      assert.equal(kpis.length, 4, `4 KPI cards for ${cat.id}`);
    }

    // CSV export includes UTF-8 BOM + rows
    const csv = buildUnifiedHistoryCsv(summary.items);
    assert.ok(csv.startsWith("\uFEFFวันเวลา,หมวดหมู่,"));
    assert.ok(csv.includes("SPK-H101"));
    assert.ok(csv.includes("B-TEST-01"));
  });
});
