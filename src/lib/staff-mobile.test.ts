import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sameStaffDash, sameStaffOrders } from "./staff-mobile.ts";

describe("staff mobile snapshot equality", () => {
  it("treats unchanged order lists as equal without serializing every field", () => {
    const a = [{ orderCode: "A1", status: "received", total: 50, updatedAt: "t1", vipTag: "ทอง" }];
    const b = [{ orderCode: "A1", status: "received", total: 50, updatedAt: "t1", vipTag: "ทอง" }];
    const c = [{ orderCode: "A1", status: "delivering", total: 50, updatedAt: "t2", vipTag: "ทอง" }];
    const d = [{ orderCode: "A1", status: "received", total: 50, updatedAt: "t1", vipTag: "เงิน" }];
    assert.equal(sameStaffOrders(a, b), true);
    assert.equal(sameStaffOrders(a, c), false);
    assert.equal(sameStaffOrders(a, d), false);
  });

  it("compares dashboard counters used by the overview poll", () => {
    const dash = {
      todayRevenue: 120,
      todayStamps: 2,
      todayRedeems: 0,
      totalMembers: 4,
      activeOrders: 1,
      todayDelivered: 3,
    };
    assert.equal(sameStaffDash(dash, { ...dash }), true);
    assert.equal(sameStaffDash(dash, { ...dash, activeOrders: 2 }), false);
    assert.equal(sameStaffDash(null, dash), false);
  });
});
