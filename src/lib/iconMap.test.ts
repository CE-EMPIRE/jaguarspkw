import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { POS_ICON_PATHS, resolveProductIcon } from "./iconMap.ts";
import { normalizeJaguarProductName } from "./asset-map.ts";

describe("iconMap semantic resolution", () => {
  it("maps known variants to their semantic icons", () => {
    assert.equal(resolveProductIcon("บุหรี่ Vess แดง"), POS_ICON_PATHS["cigarette-pack"]);
    assert.equal(resolveProductIcon("ขวดฝาแดง"), POS_ICON_PATHS["bottle-red"]);
    assert.equal(resolveProductIcon("ฝาไก่"), POS_ICON_PATHS["bottle-gold"]);
    assert.equal(resolveProductIcon("ดอกกัญชา 3 กรัม"), POS_ICON_PATHS["herb-gram"]);
    assert.equal(resolveProductIcon("สมุนไพร วัตถุดิบ"), POS_ICON_PATHS["herb-gram"]);
    assert.equal(resolveProductIcon("คอมโบโปร"), POS_ICON_PATHS["combo-set"]);
    assert.equal(resolveProductIcon("น้ำแข็ง"), POS_ICON_PATHS["ice-cube"]);
    assert.equal(resolveProductIcon("แก้ว"), POS_ICON_PATHS["glass-tumbler"]);
    assert.equal(resolveProductIcon("ถุงสมุนไพร"), POS_ICON_PATHS["bag-kraft"]);
    assert.equal(resolveProductIcon("ไซรัป"), POS_ICON_PATHS["mixer-syrup"]);
  });

  it("never falls back to bottle-gold for generic or unknown items", () => {
    for (const name of ["ขวด", "1L", "abc XYZ", ""]) {
      assert.equal(resolveProductIcon(name), POS_ICON_PATHS["product-generic"], name);
      assert.notEqual(resolveProductIcon(name), POS_ICON_PATHS["bottle-gold"], name);
    }
    assert.equal(resolveProductIcon("ขวด", "ขวด"), POS_ICON_PATHS["product-generic"]);
    assert.equal(resolveProductIcon("ฝาเงิน 1L"), POS_ICON_PATHS["product-generic"]);
  });

  it("normalizes legacy product names (ฝาเทา -> ฝาเงิน)", () => {
    assert.equal(normalizeJaguarProductName("ฝาเทา"), "ฝาเงิน");
    assert.equal(normalizeJaguarProductName("ฝาเทา 1 ลิตร"), "ฝาเงิน 1L");
    assert.equal(normalizeJaguarProductName("สูตรเทา"), "สูตรเงิน");
  });

  it("every mapped icon path exists on disk (no 404)", () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
    for (const [key, iconPath] of Object.entries(POS_ICON_PATHS)) {
      assert.ok(existsSync(path.join(root, "public", iconPath)), `missing file for ${key}: ${iconPath}`);
    }
  });
});
