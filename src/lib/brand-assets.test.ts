import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BRAND_ASSETS } from "./brand-assets.ts";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("master 3D icon system (owner reference sheet)", () => {
  it("ships every master_3d UI icon on disk", () => {
    for (const [key, relPath] of Object.entries(BRAND_ASSETS.master_3d)) {
      const diskPath = path.join(ROOT, "public", relPath.replace(/^\//, ""));
      assert.ok(fs.existsSync(diskPath), `missing master_3d icon for ${key}: ${diskPath}`);
      assert.ok(fs.statSync(diskPath).size > 1_000, `master_3d icon too small for ${key}`);
    }
  });

  it("ships a 512 PNG master for every master_3d UI icon", () => {
    for (const [key, relPath] of Object.entries(BRAND_ASSETS.master_3d)) {
      const masterPath = relPath.replace(/-256\.webp$/, "-512.png");
      const diskPath = path.join(ROOT, "public", masterPath.replace(/^\//, ""));
      assert.ok(fs.existsSync(diskPath), `missing 512 master for ${key}: ${diskPath}`);
    }
  });
});
