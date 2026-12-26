import type { LegacyOwnerView } from "./staff-views.ts";

const ROOT = "/assets/staff-atmosphere/";
export const STAFF_ATMOSPHERES = {
  overview: "bg-lounge",
  herbal: "bg-lounge",
  craft: "bg-lounge",
  member: "bg-lounge",
  payment: "bg-lounge",
  command: "bg-lounge",
  finance: "bg-lounge",
  delivery: "bg-lounge",
} as const;
type Atmosphere = keyof typeof STAFF_ATMOSPHERES;
const VIEW_ATMOSPHERE: Record<LegacyOwnerView, Atmosphere> = {
  dash: "overview", pos: "command", orders: "delivery", ledger: "payment",
  vault: "finance", shift: "finance", stock: "craft", boil: "herbal", menu: "herbal",
  stamp: "member", perks: "member", freebie: "member", quota: "command",
  staffbuy: "payment", logs: "finance", bot: "delivery", settings: "command", media: "payment",
};
export function staffAtmosphere(view: LegacyOwnerView) {
  const key = VIEW_ATMOSPHERE[view] ?? "command";
  return {
    key,
    desktop: `${ROOT}bg-lounge-desktop.webp`,
    mobile: `${ROOT}bg-lounge-mobile.webp`,
  };
}
export const STAFF_AMBIENT_FX = {
  silk: `${ROOT}bg-obsidian-24k-silk.webp`,
  shimmer: `${ROOT}fx-skeleton-glass-shimmer.webp`,
} as const;
