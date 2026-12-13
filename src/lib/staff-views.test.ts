import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isLegacyOrOwnerView,
  LEGACY_OWNER_VIEWS,
  OWNER_VIEWS,
  resolveStaffView,
} from "./staff-views.ts";
import {
  BOIL_TAB_COLORS,
  DOMAIN_STYLES,
  LEDGER_TAB_COLORS,
  ORDER_FILTER_COLORS,
  PERK_TAB_COLORS,
  PRODUCT_CAT_COLORS,
  VIEW_DOMAIN,
  getViewDomainStyle,
} from "./domain-colors.ts";

describe("staff-views contract", () => {
  it("exposes all 14 direct 1-tap OwnerView workspaces and logs alias", () => {
    assert.deepEqual(OWNER_VIEWS, [
      "pos",
      "orders",
      "stamp",
      "shift",
      "dash",
      "menu",
      "stock",
      "boil",
      "perks",
      "staffbuy",
      "ledger",
      "vault",
      "bot",
      "settings",
    ]);
    assert.deepEqual(LEGACY_OWNER_VIEWS, [...OWNER_VIEWS, "logs"]);
  });

  it("validates OwnerView and LegacyOwnerView with isLegacyOrOwnerView", () => {
    for (const v of LEGACY_OWNER_VIEWS) {
      assert.equal(isLegacyOrOwnerView(v), true, `expected ${v} to be valid`);
    }
    assert.equal(isLegacyOrOwnerView("MENU"), false);
    assert.equal(isLegacyOrOwnerView(" pos "), false);
    assert.equal(isLegacyOrOwnerView("unknown"), false);
    assert.equal(isLegacyOrOwnerView(""), false);
    assert.equal(isLegacyOrOwnerView(null), false);
    assert.equal(isLegacyOrOwnerView(undefined), false);
    assert.equal(isLegacyOrOwnerView(123), false);
  });

  it("resolves all 11 direct OwnerViews directly without subTab and maps logs to settings", () => {
    for (const v of OWNER_VIEWS) {
      assert.deepEqual(resolveStaffView(v), { view: v });
      assert.deepEqual(resolveStaffView(` ${v.toUpperCase()} `), { view: v });
    }
    assert.deepEqual(resolveStaffView("logs"), { view: "settings", subTab: "logs" });
    assert.deepEqual(resolveStaffView(" LOGS "), { view: "settings", subTab: "logs" });
  });

  it("falls back safely to dash for empty, nullish, or unknown inputs", () => {
    assert.deepEqual(resolveStaffView(), { view: "dash" });
    assert.deepEqual(resolveStaffView(null), { view: "dash" });
    assert.deepEqual(resolveStaffView(""), { view: "dash" });
    assert.deepEqual(resolveStaffView("   "), { view: "dash" });
    assert.deepEqual(resolveStaffView("nonexistent"), { view: "dash" });
  });

  it("maps every OwnerView to a valid 6-domain semantic color theme with distinct accents", () => {
    const domains = Object.keys(DOMAIN_STYLES);
    assert.equal(domains.length, 6);
    const hexes = new Set(Object.values(DOMAIN_STYLES).map((d) => d.accentHex));
    assert.equal(hexes.size, 6, "each of the 6 domains must have a unique accent hex");

    for (const v of OWNER_VIEWS) {
      const domId = VIEW_DOMAIN[v];
      assert.ok(domId && domId in DOMAIN_STYLES, `view ${v} must map to a valid domain`);
      const style = getViewDomainStyle(v);
      assert.ok(style.activePillCls.length > 0);
      assert.ok(style.headerSurfaceCls.length > 0);
      assert.ok(style.drawerActiveCls.length > 0);
    }

    // Verify category/tab color registries cover all primary tabs
    for (const cat of ["all", "bottle", "flower", "smoke", "addon", "combo", "low", "out", "untracked"]) {
      assert.ok(PRODUCT_CAT_COLORS[cat]?.activeCls, `missing product cat color for ${cat}`);
    }
    for (const f of ["all", "received", "delivering", "delivered", "cash", "qr", "cancelled"]) {
      assert.ok(ORDER_FILTER_COLORS[f]?.activeCls, `missing order filter color for ${f}`);
    }
    assert.deepEqual(Object.keys(LEDGER_TAB_COLORS), ["overview", "expense", "advance", "history"]);
    assert.deepEqual(Object.keys(PERK_TAB_COLORS), ["giveaway", "freebie", "quota"]);
    assert.deepEqual(Object.keys(BOIL_TAB_COLORS), ["pot", "cost_sheet"]);
  });
});
