import assert from "node:assert/strict";
import { test } from "node:test";
import { STATUS_PILL_META, statusPillText, type StatusPillKind } from "./status-pill-meta.ts";

test("status pill covers all unified statuses with uppercase labels", () => {
  const kinds: StatusPillKind[] = ["live", "ocr", "lowstock", "drawer", "telegram", "pin", "syncing", "sync-error"];
  assert.deepEqual(Object.keys(STATUS_PILL_META).sort(), [...kinds].sort());
  for (const k of kinds) {
    const m = STATUS_PILL_META[k];
    assert.equal(m.label, m.label.toUpperCase());
    assert.match(m.color, /^#[0-9A-F]{6}$/i);
    assert.ok(m.srLabel.length > 0);
  }
});

test("statusPillText appends a positive count only", () => {
  assert.equal(statusPillText("lowstock", 1), "LOW STOCK (1)");
  assert.equal(statusPillText("lowstock", 0), "LOW STOCK");
  assert.equal(statusPillText("live"), "LIVE SYNC");
  assert.equal(statusPillText("pin", undefined, "LOCKED"), "LOCKED");
});
