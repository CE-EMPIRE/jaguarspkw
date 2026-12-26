import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { STAFF_TX_PHRASES, STAFF_TX_SOUND_FILES } from "./staff-tx-sound.ts";
import { STAFF_LOUNGE_BG, STAFF_VIBRANT_ICONS } from "./staff-vibrant-icons.ts";

describe("staff Thai transaction sound phrases", () => {
  it("uses the requested polite Thai confirmation lines", () => {
    assert.equal(STAFF_TX_PHRASES.sale, "บันทึกรายการขายเรียบร้อยค่ะ");
    assert.equal(STAFF_TX_PHRASES.payment, "ยืนยันรับยอดชำระแล้วค่ะ");
    assert.equal(STAFF_TX_PHRASES.status, "อัปเดตสถานะรายการแล้วค่ะ");
    assert.equal(STAFF_TX_PHRASES.error, "กรุณาตรวจสอบรายการอีกครั้งค่ะ");
  });

  it("ships the bundled neural clips under public/assets/sounds", () => {
    assert.equal(STAFF_TX_SOUND_FILES.sale, "/assets/sounds/tx-sale-success.mp3");
    assert.equal(STAFF_TX_SOUND_FILES.payment, "/assets/sounds/tx-payment-confirmed.mp3");
    assert.equal(STAFF_TX_SOUND_FILES.status, "/assets/sounds/tx-new-order.mp3");
    assert.equal(STAFF_TX_SOUND_FILES.error, "/assets/sounds/tx-alert.mp3");
    for (const src of Object.values(STAFF_TX_SOUND_FILES)) {
      const disk = fileURLToPath(new URL(`../../public${src}`, import.meta.url));
      assert.ok(existsSync(disk), src);
      assert.ok(statSync(disk).size > 20_000, `${src} too small`);
    }
  });
});

describe("staff vibrant 3D icons", () => {
  it("ships transparent lounge webp icons for POS, orders, stock, and album", () => {
    for (const src of Object.values(STAFF_VIBRANT_ICONS)) {
      const disk = fileURLToPath(new URL(`../../public${src}`, import.meta.url));
      assert.ok(existsSync(disk), src);
      assert.ok(statSync(disk).size > 8_000, `${src} too small`);
      const png = disk.replace(/\.webp$/, ".png");
      assert.ok(existsSync(png), png);
    }
    for (const src of Object.values(STAFF_LOUNGE_BG)) {
      const disk = fileURLToPath(new URL(`../../public${src}`, import.meta.url));
      assert.ok(existsSync(disk), src);
      assert.ok(statSync(disk).size > 20_000, `${src} too small`);
      assert.ok(statSync(disk).size < 180_000, `${src} too heavy for staff mobile`);
    }
  });
});
