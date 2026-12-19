import { JAGUAR_MINI_ICONS } from "./iconMap.ts";

export const BADGE_ICON_NAMES = [
  // 826.png (1x4)
  "smk-vess-red",
  "smk-krongthip",
  "smk-vess-green",
  "smk-texas-blue",
  // 827.png (2x4)
  "ui-back",
  "ui-plus",
  "ui-menu",
  "ui-close",
  "ui-crown",
  "ui-verify",
  "ui-unlock",
  "ui-ledger",
  // 828.png (2x4)
  "ui-export",
  "ui-list",
  "ui-table",
  "ui-edit",
  "ui-trash-red",
  "ui-refresh",
  "ui-search",
  "ui-qr-scan",
  // 829.png (2x4)
  "pt-plus-gold",
  "pt-plus-neon",
  "ui-stamp",
  "ui-eye",
  "ui-shift",
  "ui-sound",
  "ui-telegram",
  "ui-logout-red",
  // 830.png (2x4)
  "krt-red",
  "krt-silver",
  "krt-gold-fire",
  "raw-leaf",
  "pot-boil",
  "raw-ice",
  "raw-syrup",
  "raw-bottles",
  // 831.png (2x4)
  "cnb-cat",
  "cnb-top-bud",
  "cnb-3g-jar",
  "cnb-trim-tray",
  "cnb-scale",
  "cnb-preroll",
  "set-combo150",
  "badge-20plus",
  // 2026-12 back-office function set (same medallion style)
  "ui-cash",
  "ui-slip",
  "ui-hourglass",
  "ui-delivery",
  "ui-calendar",
  "ui-clock",
  "ui-chart",
  "ui-chat",
  "ui-keypad",
  "ui-gear",
  "ui-store",
  "ui-globe",
  "ui-cancel",
  "ui-box-in",
  "ui-radar",
  "ui-bell",
  "staff-cashbox",
  "staff-chart",
  "staff-pos",
  "staff-delivery",
  // 2026-12 expense category & owner safe medallions
  "exp-labor",
  "exp-rent",
  "exp-utility",
  "exp-marketing",
  "exp-misc",
  "exp-safe",
  // 2026-12 clean brand promo_gy & self-service financial control medallions
  "pro-cap-gy",
  "pro-fatech",
  "pro-set-150",
  "pro-set-200",
  "pro-cat-gy",
  "fin-safe-edit",
  "fin-safe-in",
  "fin-safe-out",
  "fin-reserve",
  "fin-cashier",
  "fin-transfer",
  "fin-setup",
] as const;

export type BadgeIconName = (typeof BADGE_ICON_NAMES)[number];
export type BadgeIconSize = "2xs" | "xs" | "sm" | "md" | "lg" | "xl";

/** Maps every catalog SKU & combo to its matching 3D gold-neon medallion in `/icons/3d/*.webp`. */
export const PRODUCT_BADGE_ICON: Record<string, BadgeIconName> = {
  red: "krt-red",
  silver: "krt-silver",
  kai: "krt-gold-fire",
  king: "cnb-top-bud",
  superboof: "cnb-3g-jar",
  superboof1: "cnb-top-bud",
  mochi: "cnb-top-bud",
  miami: "cnb-top-bud",
  trim: "cnb-trim-tray",
  "vess-red": "smk-vess-red",
  "vess-green": "smk-vess-green",
  kruengthip: "smk-krongthip",
  "texas-blue": "smk-texas-blue",
  "ice-cup": "raw-ice",
  "palm-fresh": "raw-syrup",
  "roll-kit": "cnb-preroll",
  "cap-gy": "pro-cap-gy",
  "fatech-syrup": "pro-fatech",
  "set-150-cap2fa1": "pro-set-150",
  "set-200-cap3fa1": "pro-set-200",
  "combo-150": "set-combo150",
  "pos-trio-mix": "raw-bottles",
  "combo-120": "set-combo150",
};

export function badgeIconSrc(name: BadgeIconName): string {
  if (name === "raw-ice") return JAGUAR_MINI_ICONS.ICE_CUBE;
  if (name === "raw-syrup") return JAGUAR_MINI_ICONS.BAR_MIXER_SET;
  if (name === "raw-leaf") return JAGUAR_MINI_ICONS.KRAFT_HERB_BAG;
  return `/icons/3d/${name}.webp`;
}

export function productBadgeIconName(itemId: string, cat?: string): BadgeIconName {
  if (PRODUCT_BADGE_ICON[itemId]) return PRODUCT_BADGE_ICON[itemId];
  if (cat === "promo_gy") return "pro-cat-gy";
  if (cat === "bottle") return "krt-red";
  if (cat === "flower") return "cnb-top-bud";
  if (cat === "smoke") return "smk-vess-red";
  if (cat === "addon") return "raw-ice";
  return "ui-crown";
}

/** Maps any Thai expense category (or note keyword) to its exact 3D medallion icon (never uses cash banknote for non-cash items). */
export function expenseCategoryIcon(category?: string | null, note?: string | null): BadgeIconName {
  const s = `${category ?? ""} ${note ?? ""}`.toLowerCase();
  if (s.includes("น้ำแข็ง")) return "raw-ice";
  if (s.includes("ใบ") || s.includes("แก๊ส") || s.includes("ท่อม")) return "raw-leaf";
  if (s.includes("มิกเซอร์") || s.includes("ไซรัป") || s.includes("น้ำตาล") || s.includes("ติ่งฟง") || s.includes("syrup")) return "raw-syrup";
  if (s.includes("ฟาเทค")) return "pro-fatech";
  if (s.includes("แคปซูล")) return "pro-cap-gy";
  if (s.includes("เซฟ")) return "fin-safe-edit";
  if (s.includes("สำรองทุน") || s.includes("พักทุน")) return "fin-reserve";
  if (s.includes("แคชเชียร์") || s.includes("เงินทอน")) return "fin-cashier";
  if (s.includes("หม้อ") || s.includes("ต้ม")) return "pot-boil";
  if (s.includes("ขวด")) return "raw-bottles";
  if (s.includes("ค่าของ") || s.includes("สต๊อก") || s.includes("สต๊อก") || s.includes("วัตถุดิบ") || s.includes("บรรจุภัณฑ์")) return "ui-box-in";
  if (s.includes("ขนส่ง") || s.includes("ค่าส่ง") || s.includes("ไรเดอร์") || s.includes("น้ำมันรถ")) return "staff-delivery";
  if (s.includes("พนักงานเบิก") || s.includes("เบิก")) return "ui-shift";
  if (s.includes("ค่าแรง")) return "exp-labor";
  if (s.includes("ค่าเช่า")) return "exp-rent";
  if (s.includes("น้ำ-ไฟ") || s.includes("ค่าไฟ") || s.includes("ค่าน้ำ") || s.includes("เน็ต")) return "exp-utility";
  if (s.includes("การตลาด") || s.includes("โฆษณา") || s.includes("ยิงแอด")) return "exp-marketing";
  return "exp-misc";
}
