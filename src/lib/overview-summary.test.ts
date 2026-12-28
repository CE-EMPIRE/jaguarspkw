import assert from "node:assert/strict";
import { test } from "node:test";
import { formatOverviewBaht, salesSplit, splitDailyOutflow } from "./overview-summary.ts";

test("salesSplit: no sales gives zero for every channel", () => {
  assert.deepEqual(salesSplit({ cash: 0, transfer: 0, other: 0 }), { cash: 0, transfer: 0, other: 0 });
});

test("salesSplit: one channel takes the full share", () => {
  assert.deepEqual(salesSplit({ cash: 50, transfer: 0, other: 0 }), { cash: 100, transfer: 0, other: 0 });
});

test("salesSplit: rounded shares always add up to 100", () => {
  for (const [cash, transfer, other] of [[1, 1, 1], [2, 1, 0], [999, 1, 0], [335, 335, 330], [7, 11, 13]]) {
    const s = salesSplit({ cash, transfer, other });
    assert.equal(s.cash + s.transfer + s.other, 100, JSON.stringify(s));
  }
});

test("formatOverviewBaht: zero, thousands, negative and not loaded", () => {
  assert.equal(formatOverviewBaht(0), "฿0");
  assert.equal(formatOverviewBaht(12345.4), "฿12,345");
  assert.equal(formatOverviewBaht(-120), "-฿120");
  assert.equal(formatOverviewBaht(-0.2), "฿0");
  assert.equal(formatOverviewBaht(null), "—");
});

test("splitDailyOutflow: staff withdrawals are kept apart from shop expenses", () => {
  const rows = [
    { cat: "น้ำแข็ง", amount: 60 },
    { cat: "พนักงานเบิก", amount: 40 },
    { cat: "draw", amount: 5 },
  ];
  assert.deepEqual(splitDailyOutflow(rows), { expenses: 60, withdrawals: 45 });
  assert.deepEqual(splitDailyOutflow([]), { expenses: 0, withdrawals: 0 });
});
