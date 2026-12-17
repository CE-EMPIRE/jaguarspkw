import { test, expect } from "@playwright/test";

const TARGET_URL = process.env.STAFF_URL || "https://jaguarspk.vercel.app/staff";

test.describe("JAGUAR SPK /staff Performance & Asset Regression", () => {
  test("SSR HTML, modulepreload count, initial JS budget, and WebP chrome asset", async ({
    page,
    request,
  }) => {
    const ssrRes = await request.get(TARGET_URL);
    expect(ssrRes.status()).toBe(200);
    const html = await ssrRes.text();

    const modulePreloads = html.match(/<link[^>]+rel=["']modulepreload["'][^>]*>/gi) ?? [];
    expect(modulePreloads.length).toBeLessThanOrEqual(15);

    const grokRequests: string[] = [];
    let initialJsBytes = 0;

    page.on("request", (req) => {
      if (req.url().includes("grok.com")) grokRequests.push(req.url());
    });
    page.on("response", async (res) => {
      const url = res.url();
      if (url.endsWith(".js") || res.headers()["content-type"]?.includes("javascript")) {
        const buf = await res.body().catch(() => null);
        if (buf) initialJsBytes += buf.byteLength;
      }
    });

    await page.goto(TARGET_URL, { waitUntil: "networkidle" });
    expect(grokRequests).toEqual([]);
    expect(initialJsBytes).toBeLessThanOrEqual(550 * 1024);

    const baseOrigin = new URL(TARGET_URL).origin;
    const webpRes = await request.get(`${baseOrigin}/assets/ui-chrome/btn-primary-cyber.webp`);
    expect(webpRes.status()).toBe(200);
    expect(webpRes.headers()["content-type"]).toContain("image/webp");
  });
});
