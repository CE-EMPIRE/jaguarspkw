import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const src = readFileSync(
  fileURLToPath(new URL("../components/staff/staff-filled-icons.tsx", import.meta.url)),
  "utf8",
);

describe("staff filled icons", () => {
  it("covers nav, header, album, and status glyphs", () => {
    for (const name of [
      "dash",
      "orders",
      "pos",
      "shift",
      "menu",
      "sound-on",
      "sound-off",
      "album",
      "slip",
      "receipt",
      "stock",
      "docs",
      "check",
      "warn",
      "error",
    ]) {
      assert.match(src, new RegExp(`"?${name}"?:`));
    }
    assert.match(src, /fill="currentColor"/);
  });
});
