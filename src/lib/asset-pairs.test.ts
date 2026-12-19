import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { BRAND_ASSETS } from "./brand-assets.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ui = (...p: string[]) => path.join(root, "public/assets/ui", ...p);
const base = (f: string, ext: string) => f.slice(0, -ext.length);

describe("asset pair completeness (no orphan images)", () => {
  it("buttons & empty-states: every WebP has a PNG pair and vice versa", () => {
    for (const dir of ["buttons", "empty-states"]) {
      const files = readdirSync(ui(dir));
      const webps = files.filter((f) => f.endsWith(".webp")).map((f) => base(f, ".webp"));
      const pngs = files.filter((f) => f.endsWith(".png")).map((f) => base(f, ".png"));
      for (const b of webps) assert.ok(pngs.includes(b), `${dir}/${b}.webp has no PNG pair`);
      for (const b of pngs) assert.ok(webps.includes(b), `${dir}/${b}.png has no WebP pair`);
    }
  });

  it("UI chrome registry uses existing button assets", () => {
    for (const assetPath of Object.values(BRAND_ASSETS.ui_chrome)) {
      assert.ok(assetPath.startsWith("/assets/ui/buttons/"), assetPath);
      assert.ok(existsSync(path.join(root, "public", assetPath)), `missing ${assetPath}`);
    }
  });

  it("section backgrounds: every desktop WebP has PNG + mobile WebP pairs", () => {
    const dir = ui("backgrounds", "sections");
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".webp"))) {
      const b = base(f, ".webp");
      assert.ok(existsSync(path.join(dir, `${b}.png`)), `${b} missing PNG pair`);
      assert.ok(
        existsSync(ui("backgrounds", "sections-mobile", `${b}-mobile.webp`)),
        `${b} missing mobile pair`,
      );
    }
  });
});
