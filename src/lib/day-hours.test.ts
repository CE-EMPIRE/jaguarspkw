import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bangkokHour, hourSpan, peakHour, type HourSales } from "./day-hours.ts";
import { computeSalesAnalysis } from "./sales-analysis.ts";

const empty = (): HourSales => ({ cash: 0, qr: 0, other: 0, orders: 0 });

describe("day hours", () => {
  it("finds the best hour, the earlier one on a tie, and none on an empty day", () => {
    const hours = Array.from({ length: 24 }, empty);
    assert.equal(peakHour(hours), -1);
    hours[9].cash = 100;
    hours[20].qr = 100;
    assert.equal(peakHour(hours), 9);
    hours[20].cash = 1;
    assert.equal(peakHour(hours), 20);
  });

  it("names hours and reads the Bangkok clock", () => {
    assert.equal(hourSpan(9), "09:00–10:00");
    assert.equal(hourSpan(23), "23:00–24:00");
    assert.equal(bangkokHour(new Date("2026-12-30T17:30:00Z")), 0);
  });

  it("splits a day into 24 hours that add up to the day's total", () => {
    const order = (createdAt: string, total: number, area: string, status = "delivered") => ({
      orderCode: createdAt, items: [{ id: "red", name: "สูตรแดง 1L", qty: 1, price: total }], total, status, area, createdAt,
    });
    const res = computeSalesAnalysis(
      [
        order("2026-12-29T17:05:00Z", 50, "เงินสด"), // 00:05 in Bangkok
        order("2026-12-30T12:10:00Z", 80, "โอน QR"),
        order("2026-12-30T12:50:00Z", 35, "เงินสด"),
        order("2026-12-30T12:55:00Z", 999, "เงินสด", "cancelled"),
      ],
      { period: "daily" },
      { now: new Date("2026-12-30T13:00:00Z") },
    );
    assert.equal(res.hourly?.length, 24);
    assert.deepEqual(res.hourly?.[0], { cash: 50, qr: 0, other: 0, orders: 1 });
    assert.deepEqual(res.hourly?.[19], { cash: 35, qr: 80, other: 0, orders: 2 });
    const sum = res.hourly!.reduce((s, h) => s + h.cash + h.qr + h.other, 0);
    assert.equal(sum, res.totalRevenue);
  });

  it("has no hours for a range of days", () => {
    const res = computeSalesAnalysis([], { period: "weekly" }, { now: new Date("2026-12-30T13:00:00Z") });
    assert.equal(res.hourly, undefined);
  });
});
