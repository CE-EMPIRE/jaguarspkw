import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_STOREFRONT_VISIBILITY,
  STOREFRONT_SECTION_TOGGLES,
  isItemVisibleOnStorefront,
  isStorefrontFilterShown,
  normalizeStorefrontVisibility,
  parseStorefrontVisibilityJson,
} from "./storefront-visibility.ts";

describe("storefront-visibility", () => {
  it("hides Combo ฿150 promo by default while keeping standard storefront sections visible", () => {
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showComboPromo, false);
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showPromoBanner, true);
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showAiConciergeBar, true);
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showHowItWorks, true);
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showVipClub, true);
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showStoreMap, true);
    assert.deepEqual(DEFAULT_STOREFRONT_VISIBILITY.hiddenCategories, []);
    assert.deepEqual(DEFAULT_STOREFRONT_VISIBILITY.hiddenItemIds, []);
    assert.equal(STOREFRONT_SECTION_TOGGLES.length, 6);
  });

  it("normalizes malformed inputs safely and deduplicates hidden categories and SKU IDs", () => {
    const fallback = normalizeStorefrontVisibility(null);
    assert.equal(fallback.showComboPromo, false);
    assert.equal(fallback.showPromoBanner, true);

    const normalized = normalizeStorefrontVisibility({
      showComboPromo: true,
      showStoreMap: false,
      hiddenCategories: ["smoke", "invalid_cat", "smoke", "flower"],
      hiddenItemIds: ["  KRATOM-RED-1L ", "kratom-red-1l", "cigs_sms!", ""],
    });
    assert.equal(normalized.showComboPromo, true);
    assert.equal(normalized.showStoreMap, false);
    assert.equal(normalized.showVipClub, true);
    assert.deepEqual(normalized.hiddenCategories, ["smoke", "flower"]);
    assert.deepEqual(normalized.hiddenItemIds, ["kratom-red-1l", "cigssms"]);
  });

  it("parses JSON safely with default fallback on corrupted JSON", () => {
    const broken = parseStorefrontVisibilityJson("{bad-json");
    assert.equal(broken.showComboPromo, false);
    assert.equal(broken.showPromoBanner, true);

    const valid = parseStorefrontVisibilityJson(
      JSON.stringify({
        showComboPromo: true,
        showVipClub: false,
        hiddenCategories: ["addon"],
      }),
    );
    assert.equal(valid.showComboPromo, true);
    assert.equal(valid.showVipClub, false);
    assert.deepEqual(valid.hiddenCategories, ["addon"]);
  });

  it("checks item visibility against both hiddenCategories and hiddenItemIds", () => {
    const cfg = normalizeStorefrontVisibility({
      hiddenCategories: ["smoke"],
      hiddenItemIds: ["red-1l"],
    });

    assert.equal(
      isItemVisibleOnStorefront({ id: "silver-1l", cat: "bottle" }, cfg),
      true,
    );
    assert.equal(
      isItemVisibleOnStorefront({ id: "red-1l", cat: "bottle" }, cfg),
      false,
    );
    assert.equal(
      isItemVisibleOnStorefront({ id: "sms-green", cat: "smoke" }, cfg),
      false,
    );
  });

  it("shows a menu tab only while it has something to sell", () => {
    const cfg = normalizeStorefrontVisibility({ hiddenCategories: ["smoke"] });

    assert.equal(isStorefrontFilterShown("all", 0, cfg), true);
    assert.equal(isStorefrontFilterShown("addon", 0, cfg), false);
    assert.equal(isStorefrontFilterShown("addon", 1, cfg), true);
    assert.equal(isStorefrontFilterShown("hot", 0, cfg), false);
    assert.equal(isStorefrontFilterShown("smoke", 4, cfg), false);
  });
});
