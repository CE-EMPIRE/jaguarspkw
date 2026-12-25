import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  classifyOrderChannel,
  computeSalesAnalysis,
  formatSalesAnalysisReport,
  normalizeScheduleConfig,
  resolveAnalysisWindow,
  sortProductSales,
  type AnalysisOrderRecord,
} from "./sales-analysis.ts";

const NOW = new Date("2026-12-13T12:00:00+07:00");

const SAMPLE_ORDERS: AnalysisOrderRecord[] = [
  {
    orderCode: "SPK-A001",
    total: 250,
    status: "delivered",
    area: "เคาน์เตอร์ · เงินสด",
    createdAt: "2026-12-13T10:15:00+07:00",
    items: [
      { id: "red", name: "สูตรแดง 1L", qty: 3, price: 50 },
      { id: "superboof", name: "ซุปเปอร์บูฟ 3G", qty: 1, price: 100 },
    ],
  },
  {
    orderCode: "SPK-A002",
    total: 205,
    status: "delivered",
    area: "เคาน์เตอร์ · โอน/QR",
    createdAt: "2026-12-13T19:30:00+07:00",
    items: [
      { id: "red", name: "สูตรแดง 1L", qty: 1, price: 50 },
      { id: "silver", name: "สูตรเงิน 1L", qty: 1, price: 50 },
      { id: "vess-red", name: "บุหรี่ VESS แดง", qty: 2, price: 35 },
      { id: "king", name: "คิง (King) 1G", qty: 1, price: 35 },
    ],
  },
  {
    orderCode: "SPK-A003",
    total: 150,
    status: "delivered",
    area: "บางเมือง · เดลิเวอรี่",
    createdAt: "2026-12-11T22:45:00+07:00",
    items: [
      { id: "kai", name: "สูตรไก่ 1L", qty: 2, price: 50 },
      { id: "palm-fresh", name: "น้ำตาลสดแท้แช่เย็น", qty: 2, price: 25 },
    ],
  },
  {
    orderCode: "SPK-CANC",
    total: 999,
    status: "cancelled",
    area: "เคาน์เตอร์ · เงินสด",
    createdAt: "2026-12-13T11:00:00+07:00",
    items: [{ id: "red", name: "สูตรแดง 1L", qty: 10, price: 50 }],
  },
];

describe("sales-analysis engine", () => {
  it("classifies Cash, Transfer/QR, and Delivery channels accurately", () => {
    assert.equal(classifyOrderChannel("เคาน์เตอร์ · เงินสด"), "cash");
    assert.equal(classifyOrderChannel("เคาน์เตอร์ · โอน/QR"), "qr");
    assert.equal(classifyOrderChannel("บางเมือง", "โอนสลิปแล้ว"), "qr");
    assert.equal(classifyOrderChannel("บางเมือง · เดลิเวอรี่"), "delivery");
  });

  it("computes daily bottles, grams (including 3G pack multiplication), smoke packs, distinct SKUs, and Cash vs QR split", () => {
    const res = computeSalesAnalysis(SAMPLE_ORDERS, { period: "daily" }, { now: NOW });
    assert.equal(res.orderCount, 2, "cancelled orders must be excluded");
    assert.equal(res.totalRevenue, 455);
    assert.equal(res.totalBottles, 5, "3 red + 1 red + 1 silver = 5 bottles");
    assert.equal(res.totalGrams, 4, "1x superboof 3G (3g) + 1x king 1G (1g) = 4g");
    assert.equal(res.totalSmokePacks, 2);
    assert.equal(res.distinctSkuCount, 5);

    assert.equal(res.channels.cash.revenue, 250);
    assert.equal(res.channels.cash.orders, 1);
    assert.equal(res.channels.qr.revenue, 205);
    assert.equal(res.channels.qr.orders, 1);

    const red = res.products.find((p) => p.id === "red");
    assert.ok(red);
    assert.equal(red.displayQty, 4);
    assert.equal(red.unitLabel, "ขวด");
    assert.equal(red.channels.cash.units, 3);
    assert.equal(red.channels.qr.units, 1);

    const boof = res.products.find((p) => p.id === "superboof");
    assert.ok(boof);
    assert.equal(boof.displayQty, 3, "1 pack of 3G must report 3 grams");
    assert.equal(boof.unitLabel, "กรัม");
  });

  it("supports weekly period + overnight/sub-day HH:MM time windows & custom ranges", () => {
    const weekly = computeSalesAnalysis(SAMPLE_ORDERS, { period: "weekly" }, { now: NOW });
    assert.equal(weekly.orderCount, 3);
    assert.equal(weekly.totalBottles, 7);
    assert.equal(weekly.channels.delivery.revenue, 150);

    // Night-shift time filter 18:00-06:00 across weekly window: should exclude 10:15 order and keep 19:30 + 22:45
    const nightOnly = computeSalesAnalysis(
      SAMPLE_ORDERS,
      { period: "weekly", startTime: "18:00", endTime: "06:00" },
      { now: NOW },
    );
    assert.equal(nightOnly.window.overnight, true);
    assert.equal(nightOnly.orderCount, 2);
    assert.equal(nightOnly.totalRevenue, 355);

    // Custom date + time range
    const customWin = resolveAnalysisWindow(
      { period: "custom", fromDate: "2026-12-13", toDate: "2026-12-13", startTime: "09:00", endTime: "12:00" },
      NOW,
    );
    const morningOnly = computeSalesAnalysis(SAMPLE_ORDERS, customWin, { now: NOW });
    assert.equal(morningOnly.orderCount, 1);
    assert.equal(morningOnly.totalRevenue, 250);
  });

  it("sorts product rows cleanly by quantity or revenue and formats readable Thai report", () => {
    const res = computeSalesAnalysis(SAMPLE_ORDERS, { period: "weekly" }, { now: NOW });
    const byQty = sortProductSales(res.products, "qty_desc");
    assert.equal(byQty[0]?.id, "red");
    const byRev = sortProductSales(res.products, "rev_desc");
    assert.equal(byRev[0]?.id, "red");

    const text = formatSalesAnalysisReport(res);
    assert.ok(text.includes("น้ำสมุนไพร 1L: 7 ขวด"));
    assert.ok(text.includes("ดอกคัดเกรด: 4 กรัม"));
    assert.ok(text.includes("เงินสดหน้าร้าน:"));
    assert.ok(text.includes("โอน / QR:"));
  });

  it("normalizes schedule config safely with valid HH:MM and weekday bounds", () => {
    const cfg = normalizeScheduleConfig({ dailyEnabled: true, dailyTime: "23:45", weeklyDay: 0, weeklyTime: "bad" });
    assert.equal(cfg.dailyTime, "23:45");
    assert.equal(cfg.weeklyDay, 0);
    assert.equal(cfg.weeklyTime, "09:00");
  });

  it("links live stock quantities and per-unit costs (bottles, 3G gram packs, cigarettes) for exact COGS & margin", () => {
    const stockMap = new Map([
      ["red", { unitCost: 13, stockQty: 26, lowThreshold: 5, tracked: true }],
      ["superboof", { unitCost: 18, stockQty: 97, lowThreshold: 10, tracked: true }],
      ["vess-red", { unitCost: 24, stockQty: 4, lowThreshold: 5, tracked: true }],
    ]);
    const res = computeSalesAnalysis(SAMPLE_ORDERS, { period: "daily" }, { now: NOW, stockMap });

    const red = res.products.find((p) => p.id === "red")!;
    assert.equal(red.displayQty, 4);
    assert.equal(red.totalCogs, 4 * 13);
    assert.equal(red.grossProfit, 200 - 52);
    assert.equal(red.stockQty, 26);
    assert.equal(red.stockLow, false);

    // 1 pack of superboof 3G = 3 grams * 18฿/gram = 54฿ COGS
    const boof = res.products.find((p) => p.id === "superboof")!;
    assert.equal(boof.displayQty, 3);
    assert.equal(boof.totalCogs, 3 * 18);
    assert.equal(boof.grossProfit, 100 - 54);
    assert.equal(boof.stockQty, 97);

    // 2 packs of vess-red = 2 * 24฿ = 48฿ COGS, stockQty 4 <= lowThreshold 5 => stockLow = true
    const smoke = res.products.find((p) => p.id === "vess-red")!;
    assert.equal(smoke.displayQty, 2);
    assert.equal(smoke.totalCogs, 48);
    assert.equal(smoke.stockLow, true);

    assert.equal(res.totalCogs, 52 + 54 + 48);
    assert.equal(res.totalGrossProfit, 455 - 154);
  });
});
