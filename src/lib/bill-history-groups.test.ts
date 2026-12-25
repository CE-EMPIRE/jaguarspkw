import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { FeedItem } from "./ledger-api.ts";
import { parseStructuredBill } from "./bill-format.ts";
import { BILL_HISTORY_GROUPS, classifyBillHistoryRow, sortBillHistoryRows } from "./bill-history-groups.ts";
import { isUnsafeStaffBillIcon, resolveStaffBillMiniIcon, STAFF_BILL_SAFE_ICONS } from "./staff-bill-icons.ts";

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
    const cases: [FeedItem, ReturnType<typeof classifyBillHistoryRow>][] = [
      [row(), "cash"],
      [row({ src: "slip", method: "qr", area: "PromptPay QR" }), "qr"],
      [row({ src: "order", method: "cash", area: "เงินสด", label: "บิล POS" }), "cash"],
      [row({ src: "order", method: "other", area: null, label: "บิลโควต้า" }), "other"],
      [row({ kind: "expense", category: "ค่าน้ำแข็ง", label: "ค่าน้ำแข็ง" }), "expense"],
      [row({ kind: "expense", category: "ปิดกะ", label: "ปิดกะ & ตู้เซฟ" }), "shift"],
      [row({ kind: "expense", category: "สต๊อก", label: "สต๊อก JG01" }), "stock_boil"],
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
    assert.deepEqual(
      BILL_HISTORY_GROUPS.map((group) => group.color),
      [
        "var(--dom-sales)",
        "var(--dom-ops)",
        "var(--dom-prod)",
        "var(--dom-finance)",
        "var(--dom-finance)",
        "var(--dom-people)",
      ],
    );
  });

  it("sorts grouped bills newest first with a stable key tie-break", () => {
    const rows = [
      { item: { at: "2026-12-19T01:00:00.000Z", key: "b" }, seqNo: 1 },
      { item: { at: "2026-12-19T03:00:00.000Z", key: "c" }, seqNo: 3 },
      { item: { at: "2026-12-19T03:00:00.000Z", key: "a" }, seqNo: 2 },
    ];
    assert.deepEqual(
      sortBillHistoryRows(rows).map((row) => row.item.key),
      ["c", "a", "b"],
    );
  });

  it("keeps staff bill mini icons free of leaf, flower and herb sheet art", () => {
    for (const [name, id] of [
      ["โมชิ 1G", "mochi"],
      ["คิง 1G", "king"],
      ["ฝาเงิน 1L", "silver"],
      ["ฝาเทา 1L", "silver"],
      ["ดอกคัดเกรด", undefined],
    ] as const) {
      const src = resolveStaffBillMiniIcon(name, id);
      assert.equal(isUnsafeStaffBillIcon(src), false, src);
    }
    assert.equal(resolveStaffBillMiniIcon("โมชิ 1G", "mochi"), STAFF_BILL_SAFE_ICONS.jar);
    assert.equal(resolveStaffBillMiniIcon("ฝาเทา"), STAFF_BILL_SAFE_ICONS.bottleSilver);
  });
});
