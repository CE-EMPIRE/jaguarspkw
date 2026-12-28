import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isLegacyOrOwnerView,
  LEGACY_OWNER_VIEWS,
  OWNER_VIEWS,
  resolveStaffView,
  withStaffPick,
  withStaffView,
  withoutStaffPick,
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
  it("exposes all direct 1-tap OwnerView workspaces and logs alias", () => {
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
      "freebie",
      "quota",
      "staffbuy",
      "ledger",
      "vault",
      "bot",
      "settings",
      "media",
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

  it("resolves all direct OwnerViews directly without subTab and maps logs to settings", () => {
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

  it("maps every OwnerView to a valid 6-domain semantic color theme", () => {
    const domains = Object.keys(DOMAIN_STYLES);
    assert.equal(domains.length, 6);
    const hexes = new Set(Object.values(DOMAIN_STYLES).map((d) => d.accentHex));
    assert.equal(hexes.size, 5, "only finance and people share an accent");
    assert.equal(DOMAIN_STYLES.people.accentHex, DOMAIN_STYLES.finance.accentHex);
    assert.equal(VIEW_DOMAIN.stock, "production");
    assert.equal(VIEW_DOMAIN.bot, "ops");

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

describe("staff search-param transitions", () => {
  it("withStaffView sets the workspace, drops pagination, and clears pick outside stamp", () => {
    assert.deepEqual(withStaffView({ view: "dash", page: 3 }, "ledger"), { view: "ledger" });
    assert.deepEqual(
      withStaffView({ view: "stamp", pick: "M001", page: 2 }, "stock"),
      { view: "stock" },
    );
    // stamping keeps the pick so the member console survives the switch
    assert.deepEqual(withStaffView({ view: "dash", pick: "M001" }, "stamp"), {
      view: "stamp",
      pick: "M001",
    });
  });

  it("withStaffPick opens stamp and records the member, dropping pagination", () => {
    assert.deepEqual(withStaffPick({ view: "pos", page: 4 }, "M001"), {
      view: "stamp",
      pick: "M001",
    });
  });

  it("withoutStaffPick removes only the pick and is a no-op when absent", () => {
    assert.deepEqual(withoutStaffPick({ view: "stamp", pick: "M001" }), { view: "stamp" });
    const prev = { view: "stamp" } as const;
    assert.equal(withoutStaffPick(prev), prev);
  });
});
