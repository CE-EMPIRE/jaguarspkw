import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

// Render the actual navigation without importing the database-backed app shell.
function compile(relativePath, replacements = {}) {
  const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX },
  });
  const compiled = outputText.replace(/from "([^"]+)"/g, (_, name) =>
    `from ${JSON.stringify(replacements[name] ?? import.meta.resolve(name))}`,
  );
  return `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`;
}
const controls = compile("../src/components/ui/staff-svg-controls.tsx");
const registry = compile("../src/lib/staff-workspaces.ts");
const { STAFF_WORKSPACES } = await import(registry);
const { StaffWorkspaceNavigation } = await import(
  compile("../src/components/staff/staff-workspace-navigation.tsx", {
    "../../lib/staff-workspaces": registry,
    "../ui/staff-svg-controls": controls,
  })
);

const props = { activeView: "quota", onSelect() {}, activeOrders: 3, lowStockCount: 2 };
test("all tasks have a visible label, description and unique destination in each navigation instance", () => {
  const html = renderToStaticMarkup(React.createElement(StaffWorkspaceNavigation, props));
  for (const item of STAFF_WORKSPACES) {
    assert.ok(html.includes(`data-staff-view="${item.view}"`), item.view);
    assert.ok(html.includes(`aria-label="${item.label}"`), item.label);
    assert.ok(html.includes(item.description), item.description);
  }
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
  assert.match(html, /ออเดอร์ค้าง 3 รายการ/);
  assert.match(html, /สินค้าใกล้หมด 2 รายการ/);
});

test("home, sidebar and open mobile menu do not duplicate IDs or description references", () => {
  const html = renderToStaticMarkup(React.createElement(React.Fragment, null,
    React.createElement(StaffWorkspaceNavigation, props),
    React.createElement(StaffWorkspaceNavigation, { ...props, variant: "rail" }),
    React.createElement(StaffWorkspaceNavigation, props),
  ));
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  const described = [...html.matchAll(/aria-describedby="([^"]+)"/g)].map((match) => match[1]);
  for (const id of described) assert.ok(ids.includes(id), id);
});

test("selected theSVG controls retain a viewBox, configurable size, and currentColor", async () => {
  const glyphs = await import(controls);
  for (const name of ["Search", "X", "ArrowRight", "ChevronDown", "ChevronUp"]) {
    const html = renderToStaticMarkup(React.createElement(glyphs[name], { size: 22, className: "test-control" }));
    assert.match(html, /viewBox="0 0 24 24"/);
    assert.match(html, /width="22"/);
    assert.match(html, /stroke="currentColor"/);
    assert.match(html, /aria-hidden="true"/);
    assert.doesNotMatch(html, /<script|<image|javascript:/g);
  }
});


test("task sections expose native deep links and announce search results", () => {
  const html = renderToStaticMarkup(React.createElement(StaffWorkspaceNavigation, props));
  for (const item of STAFF_WORKSPACES) assert.ok(html.includes(`href="/staff?view=${item.view}"`), item.view);
  assert.equal((html.match(/class="sw-task-section"/g) ?? []).length, 6);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /name="workspace-search"/);
  assert.match(html, /autoComplete="off"/);
});
