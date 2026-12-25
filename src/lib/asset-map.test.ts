import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  normalizeJaguarProductName,
  resolveStaffMenuSaveName,
  staffBillHistoryMatchesQuery,
  staffOpsDisplayText,
  staffProductDisplayName,
  staffProductNameMatchesQuery,
} from "./asset-map.ts";
import { STAFF_SUBCAT_PARENT_LABEL, SUBCAT_PARENT_LABEL } from "./menu-subcats.ts";

describe("normalizeJaguarProductName — single source of truth for product names", () => {
  it("converts ฝาเทา -> ฝาเงิน", () => {
    assert.equal(normalizeJaguarProductName("ฝาเทา"), "ฝาเงิน");
    assert.equal(normalizeJaguarProductName("น้ำฟาเทา"), "น้ำฝาเงิน");
  });

  it("converts ฝาเทา 1L -> ฝาเงิน 1L", () => {
    assert.equal(normalizeJaguarProductName("ฝาเทา 1L"), "ฝาเงิน 1L");
    assert.equal(normalizeJaguarProductName("ฝาเทา 1 ลิตร"), "ฝาเงิน 1L");
    assert.equal(normalizeJaguarProductName("ฝาเทา1L"), "ฝาเงิน 1L");
    assert.equal(normalizeJaguarProductName("ฟาเทา 1L"), "ฝาเงิน 1L");
  });

  it("converts สูตรเทา -> สูตรเงิน", () => {
    assert.equal(normalizeJaguarProductName("สูตรเทา"), "สูตรเงิน");
  });

  it("keeps already-normalized and protected names unchanged", () => {
    assert.equal(normalizeJaguarProductName("ฝาเงิน 1L"), "ฝาเงิน 1L");
    assert.equal(normalizeJaguarProductName("สูตรแดง 1L"), "สูตรแดง 1L");
    assert.equal(normalizeJaguarProductName(""), "");
    assert.equal(normalizeJaguarProductName(null), "");
  });

  it("collapses repeated whitespace", () => {
    assert.equal(normalizeJaguarProductName("ฝาเทา   1L"), "ฝาเงิน 1L");
  });
});

describe("staffProductDisplayName — staff screens keep ฝาแดง / ฝาเงิน / ฝาไก่", () => {
  it("maps legacy สูตร labels without changing the public normalizer", () => {
    assert.equal(staffProductDisplayName("สูตรแดง 1L"), "ฝาแดง 1L");
    assert.equal(staffProductDisplayName("สูตรเงิน 1L"), "ฝาเงิน 1L");
    assert.equal(staffProductDisplayName("สูตรไก่ 1L"), "ฝาไก่ 1L");
    assert.equal(staffProductDisplayName("ฝาเทา 1L"), "ฝาเงิน 1L");
    assert.equal(staffProductDisplayName("ดอกกัญชา 1G"), "ดอกคัดเกรด 1G");
    assert.equal(staffProductDisplayName("น้ำกระท่อม 1L"), "น้ำสมุนไพร 1L");
    assert.equal(staffOpsDisplayText("ดอกกัญชา 1G"), "ดอกคัดเกรด 1G");
    assert.equal(staffOpsDisplayText("งานตัดไม้"), "ดอกคัดเกรด");
    assert.equal(staffOpsDisplayText("เดลิเวอรี่"), "รับหน้าร้าน");
    assert.equal(staffOpsDisplayText("ฝาเงิน 1L"), "ฝาเงิน 1L");
    assert.equal(normalizeJaguarProductName("สูตรแดง 1L"), "สูตรแดง 1L");
    assert.equal(SUBCAT_PARENT_LABEL.flower, "ดอกกัญชา");
    assert.equal(STAFF_SUBCAT_PARENT_LABEL.flower, "ดอกคัดเกรด");
  });
});

describe("staff menu save and search keep public สูตร* names", () => {
  it("matches ฝาแดง / ฝาเงิน / ฝาไก่ against stored สูตร* bottle names", () => {
    assert.equal(staffProductNameMatchesQuery("สูตรแดง 1L", "ฝาแดง"), true);
    assert.equal(staffProductNameMatchesQuery("สูตรเงิน 1L", "ฝาเงิน"), true);
    assert.equal(staffProductNameMatchesQuery("สูตรไก่ 1L", "ฝาไก่"), true);
    assert.equal(staffProductNameMatchesQuery("สูตรแดง 1L", "สูตรแดง"), true);
    assert.equal(staffProductNameMatchesQuery("สูตรแดง 1L", "ฝาไก่"), false);
    assert.equal(staffProductNameMatchesQuery("ฝาเทา 1L", "ฝาเงิน"), true);
    assert.equal(staffProductNameMatchesQuery("งานตัดไม้ 1G", "ดอกคัดเกรด"), true);
    assert.equal(staffProductNameMatchesQuery("งานตัดไม้ 1G", "งานตัดไม้"), true);
  });

  it("lets bill history search find the on-screen label and the stored name", () => {
    const storedBill = ["บิล SPK-1", "งานตัดไม้ ×1", "ฝาเทา 1L ×1"];
    assert.equal(staffBillHistoryMatchesQuery(storedBill, "ดอกคัดเกรด"), true);
    assert.equal(staffBillHistoryMatchesQuery(storedBill, "งานตัดไม้"), true);
    assert.equal(staffBillHistoryMatchesQuery(storedBill, "ฝาเงิน"), true);
    assert.equal(staffBillHistoryMatchesQuery(storedBill, "ฝาเทา"), true);
    assert.equal(staffBillHistoryMatchesQuery(storedBill, "กรองทิพย์"), false);
    assert.equal(staffOpsDisplayText(storedBill.join(" ")).includes("งานตัดไม้"), false);
    assert.equal(staffOpsDisplayText(storedBill.join(" ")).includes("ฝาเทา"), false);
  });

  it("keeps the stored public name when staff save without editing the name", () => {
    assert.equal(resolveStaffMenuSaveName("สูตรแดง 1L", "ฝาแดง 1L"), "สูตรแดง 1L");
    assert.equal(resolveStaffMenuSaveName("สูตรเงิน 1L", "ฝาเงิน 1L"), "สูตรเงิน 1L");
    assert.equal(resolveStaffMenuSaveName("สูตรไก่ 1L", "ฝาไก่ 1L"), "สูตรไก่ 1L");
    assert.equal(resolveStaffMenuSaveName("สูตรเงิน 1L", "สูตรเงิน 1L"), "สูตรเงิน 1L");
  });

  it("saves an edited name and never writes ฝาเทา", () => {
    assert.equal(resolveStaffMenuSaveName("สูตรแดง 1L", "ฝาแดงพิเศษ 1L"), "ฝาแดงพิเศษ 1L");
    assert.equal(resolveStaffMenuSaveName("ฝาเทา 1L", "ฝาเงิน 1L"), "ฝาเงิน 1L");
    assert.equal(resolveStaffMenuSaveName("สูตรเงิน 1L", "ฝาเทา 1L"), "ฝาเงิน 1L");
    assert.equal(resolveStaffMenuSaveName(null, "เมนูใหม่"), "เมนูใหม่");
  });
});
