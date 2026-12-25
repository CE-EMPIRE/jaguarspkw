import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

// Exercise the actual TSX component without starting the app, database or PIN gate.
const sourceUrl = new URL("../src/components/staff/StaffLucide3DBridge.tsx", import.meta.url);
const { outputText } = ts.transpileModule(readFileSync(sourceUrl, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React },
});
const compiled = outputText.replace(/from "(react|lucide-react)"/g, (_, name) =>
  `from ${JSON.stringify(import.meta.resolve(name))}`,
);
const icons = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
const render = (name, props = {}) => renderToStaticMarkup(React.createElement(icons[name], props));

test("every staff 3D icon and advertised PNG fallback exists", () => {
  for (const src of Object.values(icons.STAFF_3D_ICON_MAP)) {
    assert.ok(existsSync(new URL(`../public${src}`, import.meta.url)), src);
    if (src.endsWith(".webp") && src.startsWith("/assets/ui/user")) {
      const fallback = src.replace(/\.webp$/, ".png");
      assert.ok(existsSync(new URL(`../public${fallback}`, import.meta.url)), fallback);
    }
  }
});

test("opposite actions, directions and warnings retain their recognizable control glyphs", () => {
  for (const [name, glyph] of Object.entries({
    ChevronDown: "chevron-down", ChevronUp: "chevron-up",
    ChevronLeft: "chevron-left", ChevronRight: "chevron-right",
    ArrowUp: "arrow-up", ArrowDown: "arrow-down", ArrowUpDown: "arrow-up-down",
    ArrowRightLeft: "arrow-right-left", ArrowDownToLine: "arrow-down-to-line",
    Minus: "minus", EyeOff: "eye-off", VolumeX: "volume-x", CameraOff: "camera-off",
    AlertTriangle: "triangle-alert", TriangleAlert: "triangle-alert", Download: "download",
  })) {
    assert.match(render(name), new RegExp(`lucide-${glyph}(?: |")`), name);
  }
});

test("decorative 3D icons apply sizing utilities to the image, without fixed inline dimensions", () => {
  const html = render("Coins", { className: "h-3.5 w-3.5", size: 18 });
  const img = html.match(/<img\b[^>]*>/)?.[0] ?? "";
  assert.match(img, /width="18"/);
  assert.match(img, /height="18"/);
  assert.match(img, /class="[^"]*h-3\.5 w-3\.5/);
  assert.doesNotMatch(img, /style="[^"]*(?:width|height):/);
});

test("3D icons preserve caller style and accessible labels", () => {
  const html = render("Coins", {
    size: 16, style: { width: 28, height: 28, opacity: 0.5 },
    "aria-label": "Cash total", role: "img", id: "cash-icon",
  });
  assert.match(html, /width:28px/);
  assert.match(html, /height:28px/);
  assert.match(html, /opacity:0\.5/);
  assert.match(html, /aria-label="Cash total"/);
  assert.match(html, /role="img"/);
  assert.match(html, /id="cash-icon"/);
  assert.doesNotMatch(html, /aria-hidden="true"/);
  assert.match(render("Coins"), /aria-hidden="true"/);
});

test("loading controls have one spinner and respect the caller's classes", () => {
  const html = render("Loader2", { className: "animate-spin h-4 w-4", "aria-label": "Loading" });
  assert.match(html, /<svg/);
  assert.doesNotMatch(html, /\.gif/);
  assert.equal((html.match(/animate-spin/g) ?? []).length, 1);
  assert.match(html, /aria-label="Loading"/);
});
