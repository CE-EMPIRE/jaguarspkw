import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeJaguarProductName, staffProductDisplayName } from "./asset-map.ts";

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
    assert.equal(normalizeJaguarProductName("สูตรแดง 1L"), "สูตรแดง 1L");
  });
});
