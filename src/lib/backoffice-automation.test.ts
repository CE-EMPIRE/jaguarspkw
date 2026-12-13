import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import type { Sql } from "./db.ts";
import { computePosEarnedStamps, isTestMemberAccount } from "./member-helpers.ts";
import { BADGE_ICON_NAMES, PRODUCT_BADGE_ICON, badgeIconSrc, expenseCategoryIcon } from "./badge-icons.ts";
import { MENU } from "./catalog.ts";
import {
  computeTotalStockCostValue,
  deductForOrder,
  listStock,
  moveStock,
  toPublicPackStock,
} from "./stock.server.ts";
import {
  adjustPocketBalance,
  clearAdvanceReimbursements,
  ensureBatchAndWithdrawalTables,
  getPocketBalances,
  getWorkingCapitalAudit,
  recordBoilBatch,
  recordMixerPresetExpense,
  setWorkingCapitalTransferSince,
} from "./batch.server.ts";

function wrapPgliteSql(pg: PGlite): Sql {
  const run = async <T>(text: string, params: unknown[]): Promise<T[]> => {
    const res = await pg.query<T>(text, params);
    return res.rows;
  };
  const sql = (async <T = Record<string, unknown>>(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ): Promise<T[]> => {
    let text = strings[0] ?? "";
    for (let i = 0; i < values.length; i += 1) {
      text += `$${i + 1}${strings[i + 1] ?? ""}`;
    }
    return run<T>(text, values);
  }) as unknown as Sql;
  sql.query = <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
    run<T>(text, params);
  return sql;
}

async function makeFreshSql(): Promise<{ db: PGlite; sql: Sql }> {
  const db = new PGlite();
  const migDir = path.resolve(process.cwd(), "migrations");
  const files = fs
    .readdirSync(migDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const f of files) {
    await db.exec(fs.readFileSync(path.join(migDir, f), "utf8"));
  }
  return { db, sql: wrapPgliteSql(db) };
}

describe("Backoffice Automation & 2026 3D Asset Integrity", () => {
  it("maps every 3D BadgeIcon name to an existing public/icons/3d/*.webp file and covers all catalog SKUs & expense categories", () => {
    assert.equal(BADGE_ICON_NAMES.length, 70);
    for (const name of BADGE_ICON_NAMES) {
      const diskPath = path.resolve(process.cwd(), "public", badgeIconSrc(name).replace(/^\//, ""));
      assert.equal(fs.existsSync(diskPath), true, `Missing 3D icon file: ${diskPath}`);
    }
    for (const item of MENU) {
      assert.ok(PRODUCT_BADGE_ICON[item.id], `Missing 3D icon mapping for SKU ${item.id}`);
    }
    // Verify expense category icon mapper covers all semantic expense types
    assert.equal(expenseCategoryIcon("ค่าน้ำแข็ง"), "raw-ice");
    assert.equal(expenseCategoryIcon("ใบสมุนไพร/แก๊ส"), "raw-leaf");
    assert.equal(expenseCategoryIcon("มิกเซอร์/ไซรัป"), "raw-syrup");
    assert.equal(expenseCategoryIcon("ค่าขนส่ง"), "staff-delivery");
    assert.equal(expenseCategoryIcon("ค่าแรงงาน"), "exp-labor");
    assert.equal(expenseCategoryIcon("ค่าเช่าสถานที่"), "exp-rent");
    assert.equal(expenseCategoryIcon("ค่าน้ำ/ค่าไฟ"), "exp-utility");
    assert.equal(expenseCategoryIcon("ค่าโปรโมท/การตลาด"), "exp-marketing");
    assert.equal(expenseCategoryIcon("เบ็ดเตล็ด/อื่นๆ"), "exp-misc");
  });

  it("computes POS auto-earned stamps by unit (1 bottle = 1 point, 1 cannabis bag = 1 point) and never for free lines", () => {
    // 2x Red 1L + 1x Superboof 3G + 1x King 1G + 1x Vess Red (non-loyalty)
    const full = computePosEarnedStamps(
      [
        { id: "red", qty: 2, price: 50 },
        { id: "superboof", qty: 1, price: 100 },
        { id: "king", qty: 1, price: 60 },
        { id: "vess-red", qty: 1, price: 40 },
      ],
      250,
    );
    assert.equal(full.kratomStamps, 2);
    assert.equal(full.cannabisStamps, 2);

    // Combo 150 / Duo 120 = 1 bottle + 1 bag; Trio set = 3 bottles
    const combo = computePosEarnedStamps([{ id: "combo-150", qty: 1, price: 150 }], 150);
    assert.equal(combo.kratomStamps, 1);
    assert.equal(combo.cannabisStamps, 1);
    const trio = computePosEarnedStamps([{ id: "pos-trio-mix", qty: 2, price: 150 }], 300);
    assert.equal(trio.kratomStamps, 6);
    assert.equal(trio.cannabisStamps, 0);

    // Discounted bill still counts units; capped at 10; free (price 0) lines & 0-baht bills earn nothing
    const discounted = computePosEarnedStamps([{ id: "red", qty: 4, price: 50 }], 150);
    assert.equal(discounted.kratomStamps, 4);
    const capped = computePosEarnedStamps([{ id: "silver", qty: 14, price: 50 }]);
    assert.equal(capped.kratomStamps, 10);
    const freebie = computePosEarnedStamps([{ id: "red", qty: 1, price: 0 }]);
    assert.equal(freebie.kratomStamps, 0);
    const zeroBill = computePosEarnedStamps([{ id: "kai", qty: 1, price: 50 }], 0);
    assert.equal(zeroBill.kratomStamps, 0);
  });

  it("identifies test member accounts accurately without flagging real customers", () => {
    assert.equal(
      isTestMemberAccount({ nickname: "ทดสอบระบบ 1", phone: "0812345678", note: null, vipTag: null }),
      true,
    );
    assert.equal(
      isTestMemberAccount({ nickname: "E2E Smoke", phone: "0999999999", note: null, vipTag: null }),
      true,
    );
    assert.equal(
      isTestMemberAccount({ nickname: "คุณบอย ซอย 6", phone: "0891234567", note: "ลูกค้าประจำ", vipTag: "สายน้ำ 1L" }),
      false,
    );
  });

  it("links all 14 active SKUs (without retired ice-cup & roll-kit), deducts 3G flower pack from shared gram pool, avoids double-counting cost value, and imports boil batch cost + stock + ledger", async () => {
    const { db, sql } = await makeFreshSql();
    try {
      const initialRows = await listStock(sql);
      assert.equal(initialRows.length, 14);
      assert.equal(initialRows.some((r) => r.id === "ice-cup" || r.id === "roll-kit"), false);
      assert.equal(initialRows.every((r) => r.tracked), true);

      // Set shared Superboof gram pool (`superboof1`) to 10G at 12 THB/G cost
      await moveStock(sql, {
        itemId: "superboof1",
        kind: "adjust",
        amount: 10,
        mode: "set",
        cost: 12,
        staff: "บอส",
      });

      const afterAdjust = await listStock(sql);
      const sb1 = afterAdjust.find((r) => r.id === "superboof1")!;
      const sb3 = afterAdjust.find((r) => r.id === "superboof")!;
      assert.equal(sb1.qty, 10);
      assert.equal(sb1.unit, "กรัม");
      assert.equal(sb3.qty, 10); // shared gram pool
      assert.equal(sb3.packGrams, 3);
      assert.equal(sb3.packCost, 36); // 3G * 12 THB/G

      const packMap = toPublicPackStock([
        { item_id: "superboof1", qty: sb1.qty, low_threshold: sb1.low },
        { item_id: "superboof", qty: sb3.qty, low_threshold: sb3.low },
      ]);
      assert.equal(packMap.superboof?.qty, 3); // floor(10 / 3) = 3 packs

      // Verify total cost value does NOT double-count shared `superboof` + `superboof1` pool
      const costBeforeDeduct = computeTotalStockCostValue(afterAdjust);

      // Sell 1x `superboof` (โปร 3G ร้อย) -> must deduct 3 grams from `superboof1`
      await deductForOrder(sql, [{ id: "superboof", qty: 1 }], "SPK-TEST3G", "บอส", false);
      const afterSale = await listStock(sql);
      assert.equal(afterSale.find((r) => r.id === "superboof1")!.qty, 7);
      assert.equal(computeTotalStockCostValue(afterSale), costBeforeDeduct - 36);

      // Cancel order -> restores 3 grams
      await deductForOrder(sql, [{ id: "superboof", qty: 1 }], "SPK-TEST3G", "บอส", true);
      const afterRestore = await listStock(sql);
      assert.equal(afterRestore.find((r) => r.id === "superboof1")!.qty, 10);

      // Record boil batch for Red 1L -> updates unit cost, adds +bottlesYield to stock, and logs mixer expense
      const redBefore = afterRestore.find((r) => r.id === "red")!.qty;
      const boil = await recordBoilBatch(sql, {
        flavor: "red",
        palmSugarQty: 4, // 100
        dingfongQty: 1, // 85
        syrupQty: 2, // 120
        iceSackQty: 2, // 100
        leafOtherCost: 195, // total = 600 THB / 30 bottles = 20 THB/bottle
        bottlesYield: 30,
        boilMinutes: 120,
        staff: "บอส",
      });
      assert.equal(boil.totalCost, 600);
      assert.equal(boil.costPerBottle, 20);
      assert.equal(boil.loggedExpense, true, "Expected automatic ledger expense entry");

      const afterBoil = await listStock(sql);
      const redRow = afterBoil.find((r) => r.id === "red")!;
      assert.equal(redRow.qty, redBefore + 30);
      assert.equal(redRow.cost, 20);
    } finally {
      await db.close();
    }
  });

  it("syncs Working Capital in real-time with customer transfers since cutoff (zero double count, adjusts on cancel & sweep deduct) and computes exact running balance", async () => {
    const { db, sql } = await makeFreshSql();
    try {
      await ensureBatchAndWithdrawalTables(sql);
      const cutoff = "2026-06-01T00:00:00.000Z";
      await setWorkingCapitalTransferSince(sql, cutoff);

      // Pre-cutoff transfer (MUST be ignored because before cutoff!)
      await sql`
        insert into orders (order_code, items_json, total, area, status, created_at)
        values ('SPK-OLD', '[]', 999, 'หน้าร้าน · QR', 'delivered', '2026-05-31T23:00:00.000Z')
      `;

      // 1) POS QR order after cutoff (+350)
      await sql`
        insert into orders (order_code, items_json, total, area, status, created_at)
        values ('SPK-QR1', '[]', 350, 'หน้าร้าน · โอน/QR', 'delivered', '2026-06-02T10:00:00.000Z')
      `;

      // 2) Web slip product match (+200) with BOTH orders row (area contains โอน) AND ledger_entries row (counts=false, order_code) -> MUST count only ONCE!
      await sql`
        insert into orders (order_code, items_json, total, area, status, created_at)
        values ('SPK-SLIP1', '[]', 200, 'สลิปโอน · จับคู่สินค้า', 'delivered', '2026-06-02T11:00:00.000Z')
      `;
      await sql`
        insert into ledger_entries (kind, amount, method, category, note, counts, order_code, created_at)
        values ('income', 200, 'transfer', 'โอนจากสลิป', 'สลิปจับคู่สินค้า', false, 'SPK-SLIP1', '2026-06-02T11:00:05.000Z')
      `;

      // 3) Delivery order (area = บางเมือง, NOT matching โอน/QR) paid via slip (+150) -> MUST count via ledger_entries!
      await sql`
        insert into orders (order_code, items_json, total, area, status, created_at)
        values ('SPK-DEL1', '[]', 150, 'บางเมือง', 'delivered', '2026-06-02T12:00:00.000Z')
      `;
      await sql`
        insert into ledger_entries (kind, amount, method, category, note, counts, order_code, created_at)
        values ('income', 150, 'transfer', 'โอนจากสลิป', 'สลิปส่งบางเมือง', false, 'SPK-DEL1', '2026-06-02T12:01:00.000Z')
      `;

      // 4) Expense paid from Working Capital (-120)
      await sql`
        insert into ledger_entries (kind, amount, category, note, pocket, created_at)
        values ('expense', 120, 'ค่าน้ำแข็ง', 'ซื้อน้ำแข็ง', 'working_capital', '2026-06-02T13:00:00.000Z')
      `;

      // 5) Profit sweep deducted from Working Capital (-100)
      await sql`
        insert into profit_sweeps (amount, channel, destination, deduct_working_capital, created_at)
        values (100, 'bank', 'บัญชีเก็บกำไรหลัก', true, '2026-06-02T14:00:00.000Z')
      `;

      // Expected Working Capital: 350 + 200 + 150 - 120 - 100 = 480
      const p1 = await getPocketBalances(sql);
      assert.equal(p1.workingCapital.transferInTotal, 700);
      assert.equal(p1.workingCapital.totalSpent, 220);
      assert.equal(p1.workingCapital.sweepDeducted, 100);
      assert.equal(p1.workingCapital.available, 480);

      // Verify audit trail running balance matches available balance exactly
      const audit = await getWorkingCapitalAudit(sql, {
        fromIso: "2026-06-01T00:00:00.000Z",
        toIso: "2026-06-03T00:00:00.000Z",
      });
      assert.equal(audit.closingBalance, 480);
      assert.equal(audit.items[0]?.runningBalance, 480);

      // 6) Cancel SPK-QR1 -> Working Capital MUST drop automatically by 350 (480 -> 130)
      await sql`update orders set status = 'cancelled' where order_code = 'SPK-QR1'`;
      const p2 = await getPocketBalances(sql);
      assert.equal(p2.workingCapital.transferInTotal, 350);
      assert.equal(p2.workingCapital.available, 130);
    } finally {
      await db.close();
    }
  });

  it("tracks Advance expenses separately for นอต vs หนอน and clears only the selected payer", async () => {
    const { db, sql } = await makeFreshSql();
    try {
      await ensureBatchAndWithdrawalTables(sql);
      // Fund Working Capital so reimbursement can be paid cleanly out of working_capital
      await adjustPocketBalance(sql, {
        pocket: "working_capital",
        delta: 500,
        note: "ทุนสำรองเริ่มต้น",
        staff: "บอส",
      });

      await recordMixerPresetExpense(sql, {
        presetKey: "ice_sack",
        qty: 3, // 3 * 50 = 150
        pocket: "advance",
        advancedBy: "นอต",
        staff: "บอส",
      });
      await recordMixerPresetExpense(sql, {
        presetKey: "syrup_red",
        qty: 4, // 4 * 60 = 240
        pocket: "advance",
        advancedBy: "หนอน",
        staff: "บอส",
      });

      const beforeClear = await getPocketBalances(sql);
      assert.equal(beforeClear.advance.pendingReimburse, 390);
      const notBefore = beforeClear.advance.byPayer.find((x) => x.payer === "นอต");
      const nonBefore = beforeClear.advance.byPayer.find((x) => x.payer === "หนอน");
      assert.equal(notBefore?.pending, 150);
      assert.equal(nonBefore?.pending, 240);

      // Clear ONLY นอต -> หนอน must remain pending!
      const cleared = await clearAdvanceReimbursements(sql, {
        payFromPocket: "working_capital",
        payer: "นอต",
        staff: "บอส",
      });
      assert.equal(cleared.cleared, 150);
      assert.equal(cleared.payer, "นอต");

      const afterClear = await getPocketBalances(sql);
      assert.equal(afterClear.advance.pendingReimburse, 240);
      assert.equal(afterClear.workingCapital.available, 350);
      assert.equal(afterClear.advance.byPayer.find((x) => x.payer === "นอต")?.pending, 0);
      assert.equal(afterClear.advance.byPayer.find((x) => x.payer === "หนอน")?.pending, 240);
    } finally {
      await db.close();
    }
  });

  it("carries next_opening_float into next shift opening float after Owner Safe Transfer split", async () => {
    const { db, sql } = await makeFreshSql();
    try {
      await ensureBatchAndWithdrawalTables(sql);

      // Close a shift where 1,000 THB was counted, 800 THB sent to Owner Safe, 200 THB kept as next shift float
      await sql`
        insert into shift_closes (
          staff_label, cash_expected, cash_counted, cash_diff,
          qr_total, delivery_total, grand_total, order_count,
          safe_transfer_amount, next_opening_float, float_configured
        ) values (
          'นอต', 1000, 1000, 0,
          0, 0, 1000, 5,
          800, 200, true
        )
      `;

      const pockets = await getPocketBalances(sql);
      assert.equal(pockets.counterCash.openingFloat, 200);
      assert.equal(pockets.counterCash.lastSafeTransfer, 800);
      assert.equal(pockets.counterCash.available, 200);
    } finally {
      await db.close();
    }
  });
});
