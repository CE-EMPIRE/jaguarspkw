import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { FeedItem } from "./ledger-api.ts";
import { parseStructuredBill } from "./bill-format.ts";
import { BILL_HISTORY_GROUPS, classifyBillHistoryRow } from "./bill-history-groups.ts";

function row(overrides: Partial<FeedItem> = {}): FeedItem {
  return {
    key: "row-1",
    id: 1,
    src: "manual",
    kind: "income",
    amount: 1,
    label: "รายรับหน้าร้าน",
    sub: "",
    method: "cash",
    at: "2026-12-19T00:00:00.000Z",
    counted: true,
    ...overrides,
  };
}

describe("bill history six-category classifier", () => {
  it("classifies each operational row into exactly one blueprint group", () => {
    const cases: [FeedItem, (typeof BILL_HISTORY_GROUPS)[number]["id"]][] = [
      [row(), "cash"],
      [row({ src: "slip", method: "qr", area: "PromptPay QR" }), "qr"],
      [row({ src: "order", method: "cash", area: "เงินสด", label: "บิล POS" }), "beverage"],
      [row({ kind: "expense", category: "ค่าน้ำแข็ง", label: "ค่าน้ำแข็ง" }), "expense"],
      [row({ kind: "expense", category: "ปิดกะ", label: "ปิดกะ & ตู้เซฟ" }), "shift"],
      [row({ kind: "expense", category: "สต๊อก", label: "สต็อก JG01" }), "stock_boil"],
    ];
    for (const [item, expected] of cases) {
      assert.equal(classifyBillHistoryRow(item, parseStructuredBill(item)), expected, item.label);
    }
  });

  it("keeps the six group ids unique and ordered", () => {
    assert.deepEqual(
      BILL_HISTORY_GROUPS.map((group) => group.id),
      ["cash", "qr", "beverage", "expense", "shift", "stock_boil"],
    );
    assert.equal(new Set(BILL_HISTORY_GROUPS.map((group) => group.id)).size, 6);
  });
});
