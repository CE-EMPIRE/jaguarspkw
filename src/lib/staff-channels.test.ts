import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { channelForView, STAFF_CHANNELS } from "./staff-channels.ts";
import { LEGACY_OWNER_VIEWS } from "./staff-views.ts";

describe("staff 6-channel color system", () => {
  it("has exactly 6 channels with unique ids and colors", () => {
    assert.equal(STAFF_CHANNELS.length, 6);
    assert.equal(new Set(STAFF_CHANNELS.map((c) => c.id)).size, 6);
    assert.equal(new Set(STAFF_CHANNELS.map((c) => c.color.toLowerCase())).size, 6);
  });

  it("every channel either targets a valid view or opens history", () => {
    for (const c of STAFF_CHANNELS) {
      if (c.action === "history") continue;
      assert.ok(c.targetView && LEGACY_OWNER_VIEWS.includes(c.targetView), c.id);
      assert.match(c.icon, /^\/assets\//);
    }
  });

  it("maps views to channels", () => {
    assert.equal(channelForView("pos")?.id, "pos");
    assert.equal(channelForView("vault")?.id, "vault");
    assert.equal(channelForView("boil")?.id, "boil");
    assert.equal(channelForView("dash"), null);
    assert.equal(channelForView(undefined), null);
  });
});
