import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { STAFF_REFERENCE_ICONS as REF } from "./staff-reference-icons.ts";
import { badgeIconSrc, expenseCategoryIcon } from "./badge-icons.ts";
import { resolveJaguarMiniIcon } from "./jaguar-mini-icons.ts";
import { resolveMiniIconForName } from "./bill-format.ts";

const publicFile = (src: string) => new URL(`../../public${src}`, import.meta.url);

describe("reference mini icons for subheadings and rows", () => {
  it("maps materials consistently across badges, bill rows and custom item IDs", () => {
    for (const [label, badge, src] of [
      ["ค่าน้ำแข็ง", "raw-ice", REF.ice],
      ["ถุงสมุนไพร", "raw-leaf", REF.herbs],
      ["มิกเซอร์", "raw-mixer", REF.mixer],
      ["ไซรัป", "raw-syrup", REF.mixer],
      ["หม้อต้ม JG01", "pot-boil", REF.pot],
    ] as const) {
      assert.equal(badgeIconSrc(badge), src);
      assert.equal(resolveJaguarMiniIcon(label), src);
      if (label === "ถุงสมุนไพร") {
        assert.notEqual(resolveMiniIconForName(label), src);
      } else {
        assert.equal(resolveMiniIconForName(label), src);
        assert.equal(resolveMiniIconForName(label, "custom-material-001"), src);
      }
    }
    assert.notEqual(REF.mixer, REF.pot);
    assert.equal(expenseCategoryIcon("ค่าน้ำแข็ง"), "raw-ice");
  });

  it("uses the reference master pack for semantic topic badges", () => {
    for (const [name, src] of [
      ["staff-pos", REF.pos], ["ui-qr-scan", REF.qr], ["exp-safe", REF.safe],
      ["ui-box-in", REF.stock], ["ui-ledger", REF.history],
      ["ui-telegram", REF.telegram], ["fin-setup", REF.settings],
    ] as const) assert.equal(badgeIconSrc(name), src);
  });

  it("does not replace directional controls or protected product photos", () => {
    for (const control of ["ui-back", "ui-plus", "ui-close", "ui-search", "ui-cancel"] as const) {
      assert.equal(badgeIconSrc(control), `/icons/3d/${control}.webp`);
    }
    const photo = "/brand/menu/pro-cap-gy.webp";
    assert.equal(resolveJaguarMiniIcon(photo), photo);
  });

  it("ships every reference and compact WebP material asset", () => {
    for (const src of Object.values(REF)) assert.ok(existsSync(publicFile(src)), src);
    for (const src of [REF.ice, REF.herbs, REF.mixer]) {
      const bytes = readFileSync(publicFile(src));
      assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
      assert.ok(bytes.length < 40_000, `${src} should be a small UI asset`);
    }
  });
});
