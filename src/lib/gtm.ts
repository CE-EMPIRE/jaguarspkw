/**
 * Google Tag Manager (GTM) & GA4 Ecommerce dataLayer helper for JAGUAR SPK.
 *
 * Privacy contract:
 *  - Never emits events during SSR (`typeof window === "undefined"`) or when
 *    `VITE_GTM_ID` is unset / invalid.
 *  - Never forwards customer phone numbers, staff PINs, passwords, tokens, or PII.
 */

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

export type GtmPageSection = "storefront" | "track" | "staff";

export type GtmEcommerceItem = {
  item_id: string;
  item_name: string;
  item_category: string;
  price: number;
  quantity: number;
};

const GTM_ID_PATTERN = /^GTM-[A-Z0-9_-]{3,24}$/i;
const SENSITIVE_KEY_PATTERN = /^(phone|tel|mobile|pin|password|pass|token|secret|auth|otp)$/i;
const SENSITIVE_QUERY_KEY_PATTERN =
  /^(pick|member|phone|tel|mobile|pin|password|pass|token|secret|auth|otp)$/i;
const PHONE_OR_PIN_VALUE_PATTERN = /^(0\d{8,9}|\+?66\d{8,9}|\d{4,12})$/;

function readEnvGtmId(): string | undefined {
  try {
    return (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
      ?.VITE_GTM_ID;
  } catch {
    return undefined;
  }
}

/**
 * Returns a validated uppercase GTM container ID (e.g. `GTM-XXXXXXX`) or `""` when unset/invalid.
 */
export function getGtmId(overrideId?: string): string {
  const raw = (overrideId !== undefined ? overrideId : readEnvGtmId()) ?? "";
  const trimmed = String(raw).trim();
  if (!trimmed || !GTM_ID_PATTERN.test(trimmed)) return "";
  return trimmed.toUpperCase();
}

/**
 * Official Google Tag Manager inline `<head>` bootstrap snippet.
 */
export function buildGtmHeadScript(gtmId?: string): string {
  const cleanId = getGtmId(gtmId);
  if (!cleanId) return "";
  return `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${cleanId}');`;
}

/**
 * Official Google Tag Manager `<noscript>` iframe HTML placed immediately after `<body>`.
 */
export function buildGtmNoscriptHtml(gtmId?: string): string {
  const cleanId = getGtmId(gtmId);
  if (!cleanId) return "";
  return `<iframe src="https://www.googletagmanager.com/ns.html?id=${cleanId}" height="0" width="0" style="display:none;visibility:hidden"></iframe>`;
}

export function resolveGtmPageSection(pathname: string): GtmPageSection {
  if (pathname.startsWith("/staff")) return "staff";
  if (pathname.startsWith("/track")) return "track";
  return "storefront";
}

/**
 * Sanitizes SPA `pathname + searchStr` before pushing `page_view` so phone numbers,
 * member lookup keys, and PINs never leak via URL query strings.
 */
export function sanitizeGtmPagePath(pathname: string, searchStr = ""): string {
  const cleanPath = pathname || "/";
  const rawQuery = searchStr.startsWith("?") ? searchStr.slice(1) : searchStr;
  if (!rawQuery) return cleanPath;

  const incoming = new URLSearchParams(rawQuery);
  const safe = new URLSearchParams();
  for (const [k, v] of incoming.entries()) {
    if (SENSITIVE_QUERY_KEY_PATTERN.test(k)) continue;
    const trimmedVal = v.trim();
    if (k !== "page" && PHONE_OR_PIN_VALUE_PATTERN.test(trimmedVal)) continue;
    if (k === "page" && trimmedVal.length >= 4 && PHONE_OR_PIN_VALUE_PATTERN.test(trimmedVal)) {
      continue;
    }
    safe.append(k, trimmedVal);
  }
  const qs = safe.toString();
  return qs ? `${cleanPath}?${qs}` : cleanPath;
}

export function sanitizeGtmParams(params?: Record<string, unknown>): Record<string, unknown> {
  if (!params) return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || SENSITIVE_KEY_PATTERN.test(key)) continue;
    out[key] = value;
  }
  return out;
}

export function toGtmItem(
  product: { id: string; name: string; price: number; cat?: string; category?: string },
  quantity = 1,
): GtmEcommerceItem {
  return {
    item_id: product.id,
    item_name: product.name,
    item_category: product.category ?? product.cat ?? "combo",
    price: product.price,
    quantity,
  };
}

/**
 * Safely pushes an event payload into `window.dataLayer`.
 * No-ops during SSR or whenever `VITE_GTM_ID` is empty.
 */
export function pushDataLayer(
  event: string,
  params?: Record<string, unknown>,
  overrideGtmId?: string,
): void {
  if (typeof window === "undefined") return;
  const gtmId = getGtmId(overrideGtmId);
  if (!gtmId) return;
  const cleanEvent = event.trim();
  if (!cleanEvent) return;

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: cleanEvent,
    ...sanitizeGtmParams(params),
  });
}
