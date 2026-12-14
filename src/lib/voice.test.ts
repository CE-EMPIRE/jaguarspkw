import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { VOICE_MAP, VOICE_PREVIEW_LIST, type VoiceKind } from "./voice.ts";
import { BRAND_ASSETS } from "./brand-assets.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");

describe("JAGUAR SPK Thai Female Voice Pack & 3D Layout Artworks", () => {
  it("maps every transaction VoiceKind to a real non-empty studio MP3 in public/assets/voice/", () => {
    const entries = Object.entries(VOICE_MAP) as [VoiceKind, (typeof VOICE_MAP)[VoiceKind]][];
    assert.ok(entries.length >= 28, "expected at least 28 transaction voice clips");

    for (const [kind, meta] of entries) {
      assert.equal(meta.kind, kind);
      assert.ok(meta.text.endsWith("ค่ะ"), `expected polite female Thai ending 'ค่ะ' for ${kind}: ${meta.text}`);
      const diskPath = path.join(ROOT, "public", meta.src.replace(/^\//, ""));
      assert.ok(fs.existsSync(diskPath), `missing MP3 file for ${kind}: ${diskPath}`);
      const stat = fs.statSync(diskPath);
      assert.ok(stat.size > 3000, `MP3 too small (${stat.size}B) for ${kind}`);
    }
  });

  it("includes exact user-requested phrases for POS stamp sale and expense recording", () => {
    assert.equal(
      VOICE_MAP.pos_stamp_sale.text,
      "ทำรายการปั๊มแต้ม และบันทึกรายการเรียบร้อยค่ะ",
    );
    assert.equal(VOICE_MAP.expense_saved.text, "ลงรายจ่ายเรียบร้อยค่ะ");
    assert.ok(VOICE_PREVIEW_LIST.length >= 10);
  });

  it("ships all 6 bespoke 3D Octane JAGUAR SPK layout WebP artworks on disk", () => {
    for (const [domain, relPath] of Object.entries(BRAND_ASSETS.layouts_3d)) {
      const diskPath = path.join(ROOT, "public", relPath.replace(/^\//, ""));
      assert.ok(fs.existsSync(diskPath), `missing 3D layout artwork for ${domain}: ${diskPath}`);
      const stat = fs.statSync(diskPath);
      assert.ok(stat.size > 10_000, `3D layout WebP too small (${stat.size}B) for ${domain}`);
    }
  });
});
