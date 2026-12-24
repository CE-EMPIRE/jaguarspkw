import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const url = (text) => `data:text/javascript;base64,${Buffer.from(text).toString("base64")}`;
const refs = url('export const STAFF_REFERENCE_ICONS = new Proxy({}, { get: (_, key) => `/test/${key}.webp` });');
const controls = url('export function ArrowRight() { return null; }');
const compiled = ts.transpileModule(readFileSync(new URL("../src/components/staff/staff-command-overview.tsx", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText.replace(/from "([^"]+)"/g, (_, name) => `from ${JSON.stringify(name === "../../lib/staff-reference-icons" ? refs : name === "../ui/staff-svg-controls" ? controls : import.meta.resolve(name))}`);
const { StaffCommandOverview } = await import(url(compiled));
const render = (props = {}) => renderToStaticMarkup(React.createElement(StaffCommandOverview, { activeOrders: 3, lowStockCount: 2, onSelect() {}, ...props }));

test("command overview renders supplied figures, distinct cash and today labels without inventing data", () => {
  const html = render({ todayRevenue: 1234.5, counterCashBalance: 879.25, todayStamps: 8 });
  assert.match(html, /฿1,234\.5/);
  assert.match(html, /฿879\.25/);
  assert.match(html, /ยอดขายวันนี้/);
  assert.match(html, /ยอดคงเหลือ ไม่ใช่กำไร/);
  assert.match(html, /แต้มที่บันทึกวันนี้/);
  assert.match(html, /รายการบิล/);
  assert.match(html, /ตรวจยอดปิดกะ/);
  assert.doesNotMatch(html, /LIVE|เปิดร้าน/);
});

test("missing monetary data stays a placeholder and loading is announced", () => {
  const html = render({ loading: true });
  assert.match(html, /aria-busy="true"/);
  assert.doesNotMatch(html, /฿0/);
  assert.ok((html.match(/—/g) ?? []).length >= 3);
});

test("overview precedes the detail panels and full directory in the actual shell", () => {
  const source = readFileSync(new URL("../src/components/staff-layout.tsx", import.meta.url), "utf8");
  const main = source.slice(source.indexOf("<main ref={mainRef}"));
  assert.ok(main.indexOf("<StaffCommandOverview") < main.indexOf('className="sw-content"'));
  assert.ok(main.indexOf('className="sw-content"') < main.indexOf("<StaffWorkspaceNavigation"));
  assert.match(source, /data-dashboard-design="command-2027"/);
});
