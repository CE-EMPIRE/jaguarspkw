import assert from "node:assert/strict";
import { test } from "node:test";
import { groupSalesBills } from "./bill-display-groups.ts";
import { summarizeOrderTotals } from "./sales-totals.ts";

test("sales groups preserve every bill exactly once and separate operational status", () => {
  const rows = [
    { id: "a", area: "เงินสด", total: 123.45, status: "received" },
    { id: "b", area: "โอน QR", total: 220, status: "delivering" },
    { id: "c", area: "เงินสด", total: 300, status: "delivered" },
    { id: "d", area: "โอน QR", total: 400, status: "delivered" },
    { id: "e", area: "เดลิเวอรี่", total: 500, status: "delivered" },
    { id: "f", area: "เงินสด", total: 600, status: "cancelled" },
  ];
  const groups = groupSalesBills(rows);
  assert.deepEqual(groups.map((group) => group.id), ["received", "delivering", "cash", "transfer", "other", "cancelled"]);
  assert.deepEqual(groups.flatMap((group) => group.rows.map((row) => row.id)).sort(), rows.map((row) => row.id).sort());
  assert.equal(groups.reduce((sum, group) => sum + group.totals.net, 0), summarizeOrderTotals(rows).net);
  assert.equal(groups.find((group) => group.id === "cancelled")?.totals.net, 0);
  assert.equal(groups.find((group) => group.id === "cancelled")?.totals.cancelledTotal, 600);
  assert.equal(groups.find((group) => group.id === "received")?.totals.net, 123.45);
});

test("missing channels are not mislabeled as cash and empty sections are omitted", () => {
  assert.deepEqual(groupSalesBills([]), []);
  assert.deepEqual(groupSalesBills([{ total: 50 }]).map((group) => group.id), ["other"]);
});
