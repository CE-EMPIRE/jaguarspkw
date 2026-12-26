/** Staff-only lounge icons. Customer storefront assets stay untouched. */
export const STAFF_VIBRANT_ICONS = {
  pos: "/assets/ui/user-style/fintech-ops/ops-pos-lounge.webp",
  orders: "/assets/ui/user-style/fintech-ops/ops-orders-lounge.webp",
  stock: "/assets/ui/user-style/fintech-ops/ops-stock-lounge.webp",
  album: "/assets/ui/user-style/fintech-ops/ops-files-album-vibrant.webp",
} as const;

export const STAFF_LOUNGE_BG = {
  desktop: "/assets/staff-atmosphere/bg-lounge-desktop.webp",
  mobile: "/assets/staff-atmosphere/bg-lounge-mobile.webp",
} as const;

export type StaffVibrantIconName = keyof typeof STAFF_VIBRANT_ICONS;
