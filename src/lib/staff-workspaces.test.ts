import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { groupStaffWorkspaces, STAFF_WORKSPACE_SECTIONS, STAFF_WORKSPACES, filterStaffWorkspaces, findStaffWorkspace } from "./staff-workspaces.ts";
import {
  OWNER_VIEWS,
  consolidateStaffView,
  isLegacyOrOwnerView,
  withStaffView,
} from "./staff-views.ts";

describe("direct staff workspaces", () => {
  it("exposes every page exactly once, including history, freebies and quota", () => {
    const views = STAFF_WORKSPACES.map((item) => item.view);
    assert.equal(new Set(views).size, views.length);
    assert.deepEqual([...views].sort(), [...OWNER_VIEWS, "logs"].sort());
    assert.equal(new Set(STAFF_WORKSPACES.map((item) => item.label)).size, views.length);
    for (const item of STAFF_WORKSPACES) {
      assert.ok(isLegacyOrOwnerView(item.view));
      assert.ok(item.description.length > 12);
      assert.ok(item.action.length > 4);
      assert.ok(existsSync(new URL(`../../public${item.icon}`, import.meta.url)), item.icon);
      assert.deepEqual(
        withStaffView({ view: "stamp", pick: "M001", page: 3 }, item.view),
        item.view === "stamp" ? { view: "stamp", pick: "M001" } : { view: item.view },
      );
      assert.equal(findStaffWorkspace(item.view), item);
    }
  });
  it("searches labels, descriptions and action names without hiding unrelated pages permanently", () => {
    assert.equal(filterStaffWorkspaces("  ").length, STAFF_WORKSPACES.length);
    assert.deepEqual(
      filterStaffWorkspaces("ของแถมลูกค้า").map((item) => item.view),
      ["freebie"],
    );
    assert.deepEqual(
      filterStaffWorkspaces("โควต้า").map((item) => item.view),
      ["quota"],
    );
    assert.deepEqual(
      filterStaffWorkspaces("  TELEGRAM ").map((item) => item.view),
      ["bot"],
    );
    assert.equal(filterStaffWorkspaces("no-such-workspace").length, 0);
  });
  it("routes standalone benefit pages to the real benefit workspace, never the overview fallback", () => {
    for (const view of ["perks", "freebie", "quota"]) {
      const route = consolidateStaffView(view);
      assert.equal(route.primaryTab, "pos");
      assert.equal(route.posSub, "sale");
      assert.equal(route.posMode, "perks");
      assert.equal(route.drawerView, undefined);
    }
    assert.equal(consolidateStaffView("logs").drawerView, "logs");
  });
});


describe("task-oriented visual sections", () => {
  it("groups every destination exactly once without hiding or removing any task", () => {
    const groups = groupStaffWorkspaces();
    assert.equal(groups.length, 6);
    assert.equal(groups.length, STAFF_WORKSPACE_SECTIONS.length);
    const views = groups.flatMap((group) => group.items.map((item) => item.view));
    assert.equal(new Set(views).size, STAFF_WORKSPACES.length);
    assert.deepEqual([...views].sort(), STAFF_WORKSPACES.map((item) => item.view).sort());
  });
  it("search returns only matching groups and preserves their direct destinations", () => {
    const groups = groupStaffWorkspaces("ตู้เซฟ");
    assert.equal(groups.length, 1);
    assert.equal(groups[0].id, "money");
    assert.ok(groups[0].items.some((item) => item.view === "vault"));
    assert.equal(groupStaffWorkspaces("no-such-workspace").length, 0);
  });
});
