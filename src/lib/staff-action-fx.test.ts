import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { staffActionFxFromDetail } from "./staff-action-fx.ts";

describe("staffActionFxFromDetail", () => {
  it("accepts a known staff celebration kind", () => {
    assert.deepEqual(staffActionFxFromDetail({ kind: "posCheckout", label: "ชำระเงินเรียบร้อย" }), {
      kind: "posCheckout",
      label: "ชำระเงินเรียบร้อย",
    });
  });

  it("ignores image-burst payloads that only carry a preset", () => {
    assert.equal(staffActionFxFromDetail({ preset: "fabShockwave", x: 12, y: 40 }), null);
  });

  it("ignores unknown or missing kinds instead of treating them as a save", () => {
    assert.equal(staffActionFxFromDetail({ kind: "fabShockwave" }), null);
    assert.equal(staffActionFxFromDetail({}), null);
    assert.equal(staffActionFxFromDetail(null), null);
  });
});
