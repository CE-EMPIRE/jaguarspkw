import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import {
  JAGUAR_MINI_ICONS,
  POS_ICON_PATHS,
  resolveJaguarMiniIcon,
  resolveProductIcon,
} from "./iconMap.ts";
import { STAFF_REFERENCE_ICONS } from "./staff-reference-icons.ts";
import { normalizeJaguarProductName } from "./asset-map.ts";

describe("iconMap semantic resolution", () => {
  it("maps known variants to their semantic icons", () => {
    assert.equal(resolveProductIcon("บุหรี่ Vess แดง"), POS_ICON_PATHS["cigarette-pack"]);
    assert.equal(resolveProductIcon("ขวดฝาแดง"), POS_ICON_PATHS["bottle-red"]);
    assert.equal(resolveProductIcon("ฝาไก่"), POS_ICON_PATHS["bottle-gold"]);
    assert.equal(resolveProductIcon("ดอกกัญชา 3 กรัม"), POS_ICON_PATHS["herb-gram"]);
    assert.equal(resolveProductIcon("สมุนไพร วัตถุดิบ"), JAGUAR_MINI_ICONS.KRAFT_HERB_BAG);
    assert.equal(resolveProductIcon("คอมโบโปร"), POS_ICON_PATHS["combo-set"]);
    assert.equal(resolveProductIcon("น้ำแข็ง"), POS_ICON_PATHS["ice-cube"]);
    assert.equal(resolveProductIcon("แก้ว"), POS_ICON_PATHS["glass-tumbler"]);
    assert.equal(resolveProductIcon("ถุงสมุนไพร"), POS_ICON_PATHS["bag-kraft"]);
    assert.equal(resolveProductIcon("ไซรัป"), POS_ICON_PATHS["mixer-syrup"]);
  });

  it("resolves the five canonical mini-icons with semantic keywords", () => {
    for (const name of ["ค่าน้ำแข็ง", "น้ำแข็ง"]) {
      assert.equal(resolveJaguarMiniIcon(name), STAFF_REFERENCE_ICONS.ice);
    }
    assert.equal(resolveJaguarMiniIcon("แก้วใส"), JAGUAR_MINI_ICONS.CLEAR_GLASS);
    assert.equal(resolveJaguarMiniIcon("ถุงคราฟต์สมุนไพร"), JAGUAR_MINI_ICONS.KRAFT_HERB_BAG);
    assert.equal(resolveJaguarMiniIcon("jg01 หม้อต้ม"), STAFF_REFERENCE_ICONS.pot);
    assert.equal(resolveJaguarMiniIcon("unknown item"), JAGUAR_MINI_ICONS.GENERIC_FALLBACK);
  });

  it("never falls back to bottle-gold for generic or unknown items", () => {
    for (const name of ["ขวด", "1L", "abc XYZ", ""]) {
      assert.equal(resolveProductIcon(name), POS_ICON_PATHS["product-generic"], name);
      assert.notEqual(resolveProductIcon(name), POS_ICON_PATHS["bottle-gold"], name);
    }
    assert.equal(resolveProductIcon("ขวด", "ขวด"), POS_ICON_PATHS["product-generic"]);
    assert.equal(resolveProductIcon("ฝาเงิน 1L"), POS_ICON_PATHS["product-generic"]);
  });

  it("normalizes legacy product names before resolving icons", () => {
    assert.equal(normalizeJaguarProductName("ฝาเทา"), "ฝาเงิน");
    assert.equal(normalizeJaguarProductName("ฝาเทา 1 ลิตร"), "ฝาเงิน 1L");
    assert.equal(normalizeJaguarProductName("สูตรเทา"), "สูตรเงิน");
    assert.equal(resolveJaguarMiniIcon("ฝาเทา น้ำแข็ง"), JAGUAR_MINI_ICONS.ICE_CUBE);
  });

  it("passes real product photo URLs through unchanged", () => {
    const productPhoto = "/brand/menu/cannabis-king.webp";
    assert.equal(
      resolveJaguarMiniIcon("น้ำแข็ง", { productPhotoUrl: productPhoto }),
      productPhoto,
    );
  });

  it("every canonical mini-icon path exists on disk (no 404)", () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
    for (const [key, iconPath] of Object.entries(JAGUAR_MINI_ICONS)) {
      assert.ok(existsSync(path.join(root, "public", iconPath)), `missing file for ${key}: ${iconPath}`);
    }
  });

  it("every mapped icon path exists on disk (no 404)", () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
    for (const [key, iconPath] of Object.entries(POS_ICON_PATHS)) {
      assert.ok(existsSync(path.join(root, "public", iconPath)), `missing file for ${key}: ${iconPath}`);
    }
  });
});
