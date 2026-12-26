import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  analyzeStaffMedia,
  staffMediaChecklist,
  staffMediaManifestCsv,
  staffMediaManifestJson,
  summarizeStaffMedia,
  type StaffMediaRecord,
} from "./staff-media-organizer.ts";

describe("staff media organizer analyzer", () => {
  it("classifies transfer slips from filename and tall mobile screenshots", () => {
    const named = analyzeStaffMedia({ name: "kbank-slip-โอน.jpg", mime: "image/jpeg", size: 1200 });
    assert.equal(named.category, "slip");
    const tall = analyzeStaffMedia({
      name: "IMG_2048.PNG",
      mime: "image/png",
      size: 2200,
      width: 1170,
      height: 2532,
    });
    assert.equal(tall.category, "slip");
    assert.ok(tall.tags.includes("ภาพแนวตั้ง"));
  });

  it("classifies receipts, stock photos, and spreadsheet documents", () => {
    assert.equal(
      analyzeStaffMedia({ name: "ใบเสร็จ-makro.pdf", mime: "application/pdf", size: 800 }).category,
      "receipt",
    );
    assert.equal(
      analyzeStaffMedia({ name: "notes.pdf", mime: "application/pdf", size: 800 }).category,
      "docs",
    );
    assert.equal(
      analyzeStaffMedia({ name: "receipt-lotus.jpg", mime: "image/jpeg", size: 800, width: 1200, height: 900 }).category,
      "receipt",
    );
    assert.equal(
      analyzeStaffMedia({ name: "stock-shelf.webp", mime: "image/webp", size: 800, width: 1200, height: 900 }).category,
      "stock",
    );
    assert.equal(
      analyzeStaffMedia({ name: "ยอดขาย.csv", mime: "text/csv", size: 400 }).category,
      "docs",
    );
  });

  it("uses OCR slip text when present and builds export manifests", () => {
    const ocr = analyzeStaffMedia({
      name: "photo.jpg",
      mime: "image/jpeg",
      size: 900,
      width: 800,
      height: 800,
      text: "กสิกรไทย โอนเงิน จำนวน 150.00 บาท",
    });
    assert.equal(ocr.category, "slip");
    const item: StaffMediaRecord = {
      id: "1",
      name: "photo.jpg",
      suggestedName: ocr.suggestedName,
      mime: "image/jpeg",
      size: 900,
      category: ocr.category,
      tags: ocr.tags,
      width: 800,
      height: 800,
      addedAt: "2026-12-26T00:00:00.000Z",
      notes: ocr.notes,
      thumb: null,
    };
    const summary = summarizeStaffMedia([item]);
    assert.equal(summary.counts.slip, 1);
    assert.match(staffMediaManifestJson([item]), /photo\.jpg/);
    assert.match(staffMediaManifestCsv([item]), /สลิปโอนเงิน/);
    assert.match(staffMediaChecklist([item]), /อัลบั้มและจัดระเบียบไฟล์/);
  });
});
