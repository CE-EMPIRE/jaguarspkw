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
const atmosphere = compile("../src/lib/staff-atmosphere.ts");
const registry = compile("../src/lib/staff-workspaces.ts");
const domains = compile("../src/lib/domain-colors.ts");
const nextStep = compile("../src/lib/staff-next-step.ts", { "./staff-workspaces.ts": registry });
const motionKit = compile("../src/components/motion/jaguar-motion.tsx");
const ambient = compile("../src/components/living/ambient-scene.tsx");
const chipPlate = compile("../src/components/living/chip-plate.tsx", {
  "@/components/motion/jaguar-motion": motionKit,
});
const { STAFF_WORKSPACES, STAFF_WORKSPACE_SECTIONS } = await import(registry);
const { StaffWorkspaceNavigation } = await import(
  compile("../src/components/staff/staff-workspace-navigation.tsx", {
    "../../lib/staff-workspaces": registry,
    "../../lib/staff-atmosphere": atmosphere,
    "../../lib/domain-colors": domains,
    "../../lib/staff-next-step": nextStep,
    "../ui/staff-svg-controls": controls,
    "../living/ambient-scene": ambient,
    "../living/chip-plate": chipPlate,
  })
);

const props = { activeView: "quota", onSelect() {}, activeOrders: 3, lowStockCount: 2 };
test("all tasks have a visible label, description and unique destination in each navigation instance", () => {
  const html = renderToStaticMarkup(React.createElement(StaffWorkspaceNavigation, props));
  const rail = renderToStaticMarkup(
    React.createElement(StaffWorkspaceNavigation, { ...props, variant: "rail" }),
  );
  for (const item of STAFF_WORKSPACES) {
    assert.ok(html.includes(`data-staff-view="${item.view}"`), item.view);
    assert.ok(html.includes(`aria-label="${item.label}"`), item.label);
    assert.ok(html.includes(item.summary), item.summary);
    assert.ok(rail.includes(item.description), item.description);
  }
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
  assert.match(html, /ออเดอร์ค้าง 3 รายการ/);
  assert.match(html, /สินค้าใกล้หมด 2 รายการ/);
});

test("the sidebar opens the groups in use, shrinks the rest and marks one next task", () => {
  const rail = renderToStaticMarkup(
    React.createElement(StaffWorkspaceNavigation, { ...props, activeView: "pos", variant: "rail" }),
  );
  assert.equal((rail.match(/data-next="true"/g) ?? []).length, 1);
  assert.match(rail, /data-staff-view="orders"[^>]*data-next="true"|data-next="true"[^>]*data-staff-view="orders"/);
  assert.equal((rail.match(/data-open="true"/g) ?? []).length, 1);
  assert.equal((rail.match(/data-open="false"/g) ?? []).length, STAFF_WORKSPACE_SECTIONS.length - 1);
  for (const item of STAFF_WORKSPACES) assert.ok(rail.includes(`data-staff-view="${item.view}"`), item.view);
});

test("staff home layout opens on the dashboard instead of the workspace card directory", () => {
  const layout = readFileSync(new URL("../src/components/staff-layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /StaffWorkspaceHeading/);
  assert.match(layout, /variant="rail"/);
  assert.doesNotMatch(layout, /activeView === "dash" && \(\s*<StaffWorkspaceNavigation/);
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

test("selected Eva outline controls retain a viewBox, configurable size, and currentColor", async () => {
  const glyphs = await import(controls);
  for (const name of ["Search", "X", "ArrowRight", "ChevronDown", "ChevronUp"]) {
    const html = renderToStaticMarkup(React.createElement(glyphs[name], { size: 22, className: "test-control" }));
    assert.match(html, /viewBox="0 0 24 24"/);
    assert.match(html, /width="22"/);
    assert.match(html, /fill="currentColor"/);
    assert.match(html, /aria-hidden="true"/);
    assert.match(html, /stroke="none"/);
    assert.doesNotMatch(html, /<style|class="cls-|id="Layer/);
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

test("Telegram service artwork is local, compact and free of executable SVG content", () => {
  const svg = readFileSync(new URL("../public/assets/icons/brands/telegram.svg", import.meta.url), "utf8");
  assert.ok(Buffer.byteLength(svg) < 1024);
  assert.match(svg, /aria-label="Telegram"/);
  assert.match(svg, /viewBox="0 0 512 512"/);
  assert.doesNotMatch(svg, /<script|<foreignObject|<image|\bon\w+=|javascript:/i);
});

test("button embellishment preserves labels and provides a reduced-motion override", () => {
  const css = readFileSync(new URL("../src/styles/staff-workspaces-2027.css", import.meta.url), "utf8");
  const cue = css.slice(css.indexOf("/* Adapted line-slide cue"), css.indexOf("/* Attached atmosphere packs"));
  assert.match(cue, /pointer-events: none/);
  assert.match(cue, /focus-visible/);
  assert.match(cue, /prefers-reduced-motion: reduce/);
  assert.match(cue, /transition: none/);
  assert.doesNotMatch(cue, /animation:|content: attr/);
});


test("staff atmosphere covers every workspace with local responsive assets", async () => {
  const { staffAtmosphere, STAFF_AMBIENT_FX } = await import(atmosphere);
  for (const item of STAFF_WORKSPACES) {
    const pair = staffAtmosphere(item.view);
    for (const src of [pair.desktop, pair.mobile]) {
      assert.ok(readFileSync(new URL(`../public${src}`, import.meta.url)).length > 1000, src);
    }
  }
  for (const src of Object.values(STAFF_AMBIENT_FX)) assert.ok(readFileSync(new URL(`../public${src}`, import.meta.url)).length > 1000);
  const css = readFileSync(new URL("../src/styles/staff-workspaces-2027.css", import.meta.url), "utf8");
  const scope = css.slice(css.indexOf("/* Attached atmosphere packs"));
  assert.match(scope, /prefers-reduced-motion: reduce/);
  assert.match(scope, /animation: none/);
  assert.match(scope, /1100ms ease-out 1 both/);
  assert.doesNotMatch(scope, /infinite/);
});

test("the staff accounts card shows for owners only and stays findable by search", () => {
  const render = (extra) =>
    renderToStaticMarkup(React.createElement(StaffWorkspaceNavigation, { ...props, ...extra }));
  assert.doesNotMatch(render({}), /href="\/staff-accounts"/);
  for (const variant of ["cards", "rail"]) {
    const html = render({ canManageAccounts: true, variant });
    assert.equal((html.match(/href="\/staff-accounts"/g) ?? []).length, 1);
    for (const item of STAFF_WORKSPACES) assert.ok(html.includes(`data-staff-view="${item.view}"`), item.view);
  }
});

test("section tabs start on all tasks, appear only in the menu sheet and use existing artwork", () => {
  const cards = renderToStaticMarkup(React.createElement(StaffWorkspaceNavigation, props));
  const rail = renderToStaticMarkup(
    React.createElement(StaffWorkspaceNavigation, { ...props, variant: "rail" }),
  );
  assert.equal((cards.match(/role="tab"/g) ?? []).length, STAFF_WORKSPACE_SECTIONS.length + 1);
  assert.equal((cards.match(/aria-selected="true"/g) ?? []).length, 1);
  assert.doesNotMatch(rail, /role="tab"/);
  for (const item of [...STAFF_WORKSPACES, ...STAFF_WORKSPACE_SECTIONS]) {
    assert.ok(readFileSync(new URL(`../public${item.icon}`, import.meta.url)).length > 1000, item.icon);
  }
});
