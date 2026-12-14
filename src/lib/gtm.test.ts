import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildGtmHeadScript,
  buildGtmNoscriptHtml,
  getGtmId,
  pushDataLayer,
  resolveGtmPageSection,
  sanitizeGtmPagePath,
  toGtmItem,
} from "./gtm.ts";

describe("Google Tag Manager (GTM) helper", () => {
  it("validates GTM container IDs strictly and blocks empty or unsafe strings", () => {
    assert.equal(getGtmId(""), "");
    assert.equal(getGtmId("   "), "");
    assert.equal(getGtmId("UA-12345-1"), "");
    assert.equal(getGtmId("GTM-ABC'/><script>"), "");
    assert.equal(getGtmId("gtm-spk2026"), "GTM-SPK2026");
  });

  it("builds official head script and noscript iframe only when GTM ID is valid", () => {
    assert.equal(buildGtmHeadScript(""), "");
    assert.equal(buildGtmNoscriptHtml(""), "");
    const head = buildGtmHeadScript("GTM-SPK2026");
    const body = buildGtmNoscriptHtml("GTM-SPK2026");
    assert.ok(head.includes("https://www.googletagmanager.com/gtm.js?id="));
    assert.ok(head.includes("'GTM-SPK2026'"));
    assert.equal(
      body,
      '<iframe src="https://www.googletagmanager.com/ns.html?id=GTM-SPK2026" height="0" width="0" style="display:none;visibility:hidden"></iframe>',
    );
  });

  it("strips PII query params (phone, PIN, pick, token) from page_view paths", () => {
    assert.equal(sanitizeGtmPagePath("/staff", "?view=pos&pick=0812345678&pin=2468"), "/staff?view=pos");
    assert.equal(sanitizeGtmPagePath("/track", "?code=SPK-4A9K&phone=0891112222"), "/track?code=SPK-4A9K");
    assert.equal(sanitizeGtmPagePath("/", ""), "/");
    assert.equal(resolveGtmPageSection("/"), "storefront");
    assert.equal(resolveGtmPageSection("/track"), "track");
    assert.equal(resolveGtmPageSection("/staff"), "staff");
  });

  it("no-ops during SSR or missing GTM ID, and pushes sanitized events when GTM ID is active", () => {
    const g = globalThis as unknown as { window?: { dataLayer?: Record<string, unknown>[] } };
    const prevWindow = g.window;
    try {
      delete g.window;
      pushDataLayer("age_gate_confirm", undefined, "GTM-SPK2026");

      const mockWin = {} as { dataLayer?: Record<string, unknown>[] };
      g.window = mockWin;
      // Missing GTM ID -> must not initialize or push
      pushDataLayer("age_gate_confirm", undefined, "");
      assert.equal(mockWin.dataLayer, undefined);

      // Valid GTM ID -> initializes dataLayer and strips sensitive keys
      const item = toGtmItem({ id: "red", name: "สูตรแดง 1L", cat: "bottle", price: 50 }, 2);
      pushDataLayer(
        "add_to_cart",
        {
          currency: "THB",
          value: 100,
          items: [item],
          phone: "0812345678",
          pin: "2468",
        },
        "GTM-SPK2026",
      );

      const dl = mockWin.dataLayer as Record<string, unknown>[] | undefined;
      assert.equal(dl?.length, 1);
      assert.deepEqual(dl?.[0], {
        event: "add_to_cart",
        currency: "THB",
        value: 100,
        items: [
          {
            item_id: "red",
            item_name: "สูตรแดง 1L",
            item_category: "bottle",
            price: 50,
            quantity: 2,
          },
        ],
      });
    } finally {
      if (prevWindow === undefined) delete g.window;
      else g.window = prevWindow;
    }
  });
});
