import { BRAND_ASSETS } from "./brand-assets.ts";

/** Reference artwork for small topic/row icons, not directional UI controls.
 * The three material renders are optimized copies of the user's supplied PNGs.
 * Other renders already exist in the 51-icon master pack. */
export const STAFF_REFERENCE_ICONS = {
  ice: "/assets/icons/reference-mini/ice-cube.webp",
  herbs: "/assets/icons/reference-mini/kraft-herb-bag.webp",
  mixer: "/assets/icons/reference-mini/bar-mixer-set.webp",
  pot: BRAND_ASSETS.master_3d.brew_pot,
  pos: BRAND_ASSETS.master_3d.pos_terminal,
  qr: BRAND_ASSETS.master_3d.qr_phone,
  scanner: BRAND_ASSETS.master_3d.scan_gun,
  member: BRAND_ASSETS.master_3d.vip_card,
  crown: BRAND_ASSETS.master_3d.crown_royal,
  coins: BRAND_ASSETS.master_3d.coins_stack,
  lock: BRAND_ASSETS.master_3d.padlock_shift,
  reserve: BRAND_ASSETS.master_3d.bottle_amber_reserve,
  scale: BRAND_ASSETS.master_3d.gram_scale,
  stock: "/assets/ui/user-style/fintech-ops/ops-stock-pallet-purple.webp",
  safe: "/assets/ui/user-style/fintech-ops/ops-safe-box-24k.webp",
  cash: "/assets/ui/user-style/fintech-ops/ops-cash-drawer-thai.webp",
  expense: "/assets/ui/user-style/fintech-ops/ops-expense-red-arrow.webp",
  history: "/assets/ui/user-style/fintech-ops/ops-folder-audit-blue.webp",
  chart: "/assets/ui/user-style/fintech-ops/ops-chart-emerald-glass.webp",
  delivery: "/assets/ui/user-style/fintech-ops/ops-scooter-delivery.webp",
  telegram: "/assets/ui/user-style/fintech-ops/ops-telegram-bell.webp",
  settings: "/assets/ui/user-style/fintech-ops/ops-settings-gear-lock.webp",
} as const;
