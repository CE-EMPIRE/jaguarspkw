import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MENU } from "./catalog.ts";
import { mergeMenuWithDeleted } from "./menu-merge.ts";
import type { MenuOverride } from "./ops-api.ts";
import { isProtectedRealProductPhoto } from "./asset-map.ts";

function silverOverride(name: string): MenuOverride {
  const base = MENU.find((item) => item.id === "silver");
  assert.ok(base);
  return {
    ...base,
    name,
    image: "/brand/menu/kratom-silver.webp",
    inStock: true,
  };
}

describe("menu read path normalizes legacy silver names", () => {
  it("renders a ฝาเทา override as ฝาเงิน and leaves the stored photo path alone", () => {
    const override = silverOverride("ฝาเทา 1L");
    const { active } = mergeMenuWithDeleted([override], {}, []);
    const silver = active.find((item) => item.id === "silver");
    assert.ok(silver);
    assert.equal(silver.name, "ฝาเงิน 1L");
    assert.equal(override.image, "/brand/menu/kratom-silver.webp");
    assert.equal(isProtectedRealProductPhoto(override.image), true);
    assert.equal(override.name, "ฝาเทา 1L");
    assert.equal(silver.image, "/brand/products_modern/kratom-silver-1l-b2.webp");
  });

  it("keeps an already-correct ฝาเงิน name", () => {
    const { active } = mergeMenuWithDeleted([silverOverride("ฝาเงิน 1L")], {}, []);
    assert.equal(active.find((item) => item.id === "silver")?.name, "ฝาเงิน 1L");
  });
});
