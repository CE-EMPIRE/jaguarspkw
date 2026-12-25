import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { staffOpsDisplayText } from "./asset-map.ts";
import {
  STAFF_BILL_LAYOUT_PREVIEW,
  STAFF_BILL_LAYOUT_PREVIEW_NOTE,
  isStaffBillLayoutPreview,
} from "./staff-bill-layout-preview.ts";

describe("staff bill layout preview fixture", () => {
  it("stays local and is not a live shop bill list", () => {
    assert.equal(isStaffBillLayoutPreview("jaguarspk.vercel.app", "#layout-preview"), false);
    assert.equal(isStaffBillLayoutPreview("127.0.0.1", ""), false);
    assert.equal(isStaffBillLayoutPreview("127.0.0.1", "#layout-preview"), true);
    assert.match(STAFF_BILL_LAYOUT_PREVIEW_NOTE, /ไม่ใช่บิลร้านจริง/);
    assert.ok(STAFF_BILL_LAYOUT_PREVIEW.every((bill) => bill.code.startsWith("LAYOUT-")));
    assert.ok(STAFF_BILL_LAYOUT_PREVIEW.every((bill) => !bill.code.startsWith("SPK-")));
  });

  it("keeps fixture copy on staff-safe labels", () => {
    const text = staffOpsDisplayText(
      STAFF_BILL_LAYOUT_PREVIEW.flatMap((bill) => [
        bill.code,
        bill.area ?? "",
        bill.note ?? "",
        ...(bill.items ?? []).map((item) => item.name),
      ]).join(" "),
    );
    for (const banned of ["กัญชา", "กระท่อม", "ฝาเทา", "งานตัดไม้"]) {
      assert.equal(text.includes(banned), false, banned);
    }
  });
});
