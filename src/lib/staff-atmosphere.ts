import type { LegacyOwnerView } from "./staff-views.ts";

const ROOT = "/assets/staff-atmosphere/";
export const STAFF_ATMOSPHERES = {
  overview: "bg-01-hero-storefront-24h",
  herbal: "bg-02-herbal-menu-amber-ice",
  craft: "bg-03-craft-selection-amethyst-vault",
  member: "bg-04-vip-card-24k-crown-pass",
  payment: "bg-05-cart-promptpay-ocr-checkout",
  command: "bg-06-staff-pos-command-grid",
  finance: "bg-07-owner-finance-ledger-audit",
  delivery: "bg-08-local-seo-delivery-footer-20plus",
} as const;
type Atmosphere = keyof typeof STAFF_ATMOSPHERES;
const VIEW_ATMOSPHERE: Record<LegacyOwnerView, Atmosphere> = {
  dash: "overview", pos: "command", orders: "delivery", ledger: "payment",
  vault: "finance", shift: "finance", stock: "craft", boil: "herbal", menu: "herbal",
  stamp: "member", perks: "member", freebie: "member", quota: "command",
  staffbuy: "payment", logs: "finance", bot: "delivery", settings: "command",
};
export function staffAtmosphere(view: LegacyOwnerView) {
  const key = VIEW_ATMOSPHERE[view] ?? "command";
  const basename = STAFF_ATMOSPHERES[key];
  return { key, desktop: `${ROOT}${basename}.webp`, mobile: `${ROOT}${basename}-mobile.webp` };
}
export const STAFF_AMBIENT_FX = {
  silk: `${ROOT}bg-obsidian-24k-silk.webp`,
  shimmer: `${ROOT}fx-skeleton-glass-shimmer.webp`,
} as const;
