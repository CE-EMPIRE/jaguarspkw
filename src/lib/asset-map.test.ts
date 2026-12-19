import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeJaguarProductName } from "./asset-map.ts";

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
