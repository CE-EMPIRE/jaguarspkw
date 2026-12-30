import assert from "node:assert/strict";
import { test } from "node:test";
import { nextStaffStep } from "./staff-next-step.ts";
import { STAFF_WORKSPACES } from "./staff-workspaces.ts";

test("every workspace leads to a different, existing workspace", () => {
  const views = new Set(STAFF_WORKSPACES.map((item) => item.view));
  for (const { view } of STAFF_WORKSPACES) {
    for (const state of [{}, { activeOrders: 2 }, { lowStockCount: 3 }, { activeOrders: 1, lowStockCount: 1 }]) {
      const next = nextStaffStep(view, state);
      assert.ok(views.has(next.view), `${view} -> ${next.view}`);
      assert.notEqual(next.view, view);
      assert.ok(next.label.length <= 10, next.label);
    }
  }
});

test("a quiet shift runs overview, sale, close, safe, overview", () => {
  assert.equal(nextStaffStep("dash").view, "pos");
  assert.equal(nextStaffStep("pos").view, "shift");
  assert.equal(nextStaffStep("shift").view, "vault");
  assert.equal(nextStaffStep("vault").view, "dash");
});

test("waiting orders come before low stock and before closing the shift", () => {
  assert.equal(nextStaffStep("pos", { activeOrders: 1, lowStockCount: 4 }).view, "orders");
  assert.equal(nextStaffStep("shift", { activeOrders: 1 }).view, "orders");
  assert.equal(nextStaffStep("pos", { lowStockCount: 4 }).view, "stock");
  assert.equal(nextStaffStep("orders", { activeOrders: 5 }).view, "pos");
});

test("tabs that share a workspace get that workspace's next step", () => {
  assert.deepEqual(nextStaffStep("quota"), nextStaffStep("perks"));
});
