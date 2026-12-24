import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const moduleUrl = (text) => `data:text/javascript;base64,${Buffer.from(text).toString("base64")}`;
const groups = moduleUrl(ts.transpileModule(readFileSync(new URL("../src/lib/bill-history-groups.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText);
const dependencies = {
  "@/lib/bill-format": moduleUrl('export function fmtBillClock() { return "09:00"; }'),
  "@/lib/bill-history-groups": groups,
  "@/components/ui/badge-icon": moduleUrl('export function BadgeIcon() { return null; }'),
  "@/components/ui/JaguarButtonsAndEmptyStates": moduleUrl('export const JAGUAR_EMPTY_STATE_ASSETS = { emptyOrders: "/empty.webp" };'),
};
const compiled = ts.transpileModule(readFileSync(new URL("../src/components/ui/bill-history-grouped-list.tsx", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText
  .replace(/from "([^"]+)"/g, (_, name) => `from ${JSON.stringify(dependencies[name] ?? import.meta.resolve(name))}`);
const { BillHistoryGroupedList } = await import(moduleUrl(compiled));
const makeRow = (key, category, amount, kind = "expense") => ({
  item: { key, id: Number(key), src: "manual", kind, label: category, category, amount, sub: "", at: "2026-12-24T02:00:00Z", counted: true },
  bill: { actorName: "พนักงานทดสอบ", paymentGroup: "expense", paymentLabel: "จ่ายเงินสด", lines: [] }, seqNo: Number(key),
});

test("grouped history exposes expense categories, counts and separate income/expense totals", () => {
  const rows = [makeRow("1", "ค่าน้ำแข็ง", 50), makeRow("2", "ค่าแรง", 200), makeRow("3", "ค่าน้ำแข็ง", 75)];
  const before = rows.map((row) => row.item.key);
  const html = renderToStaticMarkup(React.createElement(BillHistoryGroupedList, { rows }));
  assert.equal((html.match(/class="sw-bill-category"/g) ?? []).length, 2);
  assert.match(html, /จ่าย ฿325/);
  assert.match(html, /ค่าน้ำแข็ง/);
  assert.match(html, /ค่าแรง/);
  assert.match(html, /2 รายการ/);
  assert.match(html, /หมวด: /);
  assert.deepEqual(rows.map((row) => row.item.key), before);
});

test("empty grouped history keeps its honest empty-state message", () => {
  const html = renderToStaticMarkup(React.createElement(BillHistoryGroupedList, { rows: [] }));
  assert.match(html, /ยังไม่มีรายการบิลในช่วงเวลานี้/);
  assert.doesNotMatch(html, /sw-bill-category/);
});
