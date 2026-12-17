/**
 * JAGUAR SPK · Unified 51-Icon 3D UI Asset Map & Semantic Design Tokens (v2026.2.5)
 *
 * CRITICAL RULE (DO NOT VIOLATE):
 * - NEVER use this map to replace, crop, modify, or intercept any of the 19 real product photos
 *   on the storefront or POS product cards (`/products/*`, `ฝาแดง 1L`, `ฝาเงิน 1L`, `สูตรไก่`, `น้ำตาลสด`,
 *   `ดอกคัดเกรด`, `กรองทิพย์`, `ชุดคอมโบ`, etc.).
 * - Use strictly for UI navigation, Center FAB orbs, POS/Backoffice actions, category filter pills,
 *   status badges, wallet/safe widgets, and 60fps micro-interactions.
 */

export type JaguarUiGroup =
  | "nav"
  | "actions"
  | "categories"
  | "wallets"
  | "badges";

export type JaguarZone = "staff" | "member" | "shared";

/**
 * Thai-familiar 6-color + amber semantic system for 0.1-second mobile recognition
 */
export type JaguarSemanticTone =
  | "emerald" // #00B14F / #A6FF00 — POS Sale, Cash In, Quick Cart, Live 24h
  | "cyan"    // #0088FF / #00E5FF — PromptPay QR, AI OCR Slip, History, Telegram, Express Rider
  | "amber"   // #F59E0B           — Clear-PET 1L Herbal Tea & Fresh Palm Sugar Categories
  | "gold"    // #FFC400           — Safe Vault, Cash Drawer, VIP Crown, Free Gift Voucher
  | "coral"   // #FF453A           — Expense Payout, Low-Stock Alert, 20+ Compliance
  | "purple"  // #A855F7           — Stock Inventory, JG01 Brewing, Craft Flower / 3G
  | "slate";  // #94A3B8           — Shift Lock, Sound, Refresh, System Settings

export type JaguarPackFolder =
  | "01_ops_emerald_gold"
  | "02_storefront_promo"
  | "03_product_brewing"
  | "04_center_fab_and_semantic_menu";

export type JaguarMotionFxClass =
  | "fx-add-to-cart"
  | "fx-vip-stamp"
  | "fx-slip-ocr-beam"
  | "fx-free-reward"
  | "fx-shift-close"
  | "fx-low-stock"
  | "fx-telegram-dispatch";

export interface JaguarSemanticToneStyle {
  hex: string;
  glowRgba: string;
  wellBgClass: string;
  wellBorderClass: string;
  textClass: string;
}

export const JAGUAR_TONE_STYLES: Record<JaguarSemanticTone, JaguarSemanticToneStyle> = {
  emerald: {
    hex: "#A6FF00",
    glowRgba: "rgba(166, 255, 0, 0.34)",
    wellBgClass: "bg-[#00B14F]/15",
    wellBorderClass: "border-[#A6FF00]/35",
    textClass: "text-[#A6FF00]",
  },
  cyan: {
    hex: "#0088FF",
    glowRgba: "rgba(0, 136, 255, 0.34)",
    wellBgClass: "bg-[#0088FF]/15",
    wellBorderClass: "border-[#0088FF]/35",
    textClass: "text-[#38BDF8]",
  },
  amber: {
    hex: "#F59E0B",
    glowRgba: "rgba(245, 158, 11, 0.34)",
    wellBgClass: "bg-[#F59E0B]/15",
    wellBorderClass: "border-[#F59E0B]/35",
    textClass: "text-[#FBBF24]",
  },
  gold: {
    hex: "#FFC400",
    glowRgba: "rgba(255, 196, 0, 0.36)",
    wellBgClass: "bg-[#FFC400]/15",
    wellBorderClass: "border-[#FFC400]/40",
    textClass: "text-[#FFC400]",
  },
  coral: {
    hex: "#FF453A",
    glowRgba: "rgba(255, 69, 58, 0.34)",
    wellBgClass: "bg-[#FF453A]/15",
    wellBorderClass: "border-[#FF453A]/35",
    textClass: "text-[#FF6B6B]",
  },
  purple: {
    hex: "#A855F7",
    glowRgba: "rgba(168, 85, 247, 0.34)",
    wellBgClass: "bg-[#A855F7]/15",
    wellBorderClass: "border-[#A855F7]/35",
    textClass: "text-[#C084FC]",
  },
  slate: {
    hex: "#94A3B8",
    glowRgba: "rgba(148, 163, 184, 0.28)",
    wellBgClass: "bg-white/[0.06]",
    wellBorderClass: "border-white/[0.14]",
    textClass: "text-slate-300",
  },
};

/**
 * Guard utility ensuring existing real product photos are NEVER replaced or modified.
 */
const PROTECTED_PRODUCT_PATH_PATTERNS: readonly RegExp[] = [
  /\/products?\//i,
  /product-kratom/i,
  /product-cannabis/i,
  /real-product/i,
  /menu-photo/i,
];

export function isProtectedRealProductPhoto(src: string | null | undefined): boolean {
  if (!src) return false;
  return PROTECTED_PRODUCT_PATH_PATTERNS.some((re) => re.test(src));
}

/**
 * Exact 51 Canonical 3D Icon IDs from `jaguar-spk-master-51-ui-icons-pack.zip`
 */
export const JAGUAR_ICON_IDS = [
  // Group 01: Emerald-Gold 3D Operations & Controls (13)
  "pos-terminal",
  "vip-crown-card",
  "qr-slip-scanner",
  "herbal-bottle-1l",
  "vault-safe-dial",
  "telegram-dispatch",
  "stock-glass-cube",
  "gold-coins-revenue",
  "shift-padlock",
  "sound-alert-toggle",
  "data-refresh-sync",
  "export-csv-sheet",
  "return-10-bottles-crate",

  // Group 02: Storefront, Promo & Member Badges (12)
  "chilled-green-bottle",
  "cannabis-gold-leaf",
  "combo-3bottles-ribbon",
  "fast-delivery-scooter",
  "vip-emerald-crown",
  "qr-verified-check",
  "mint-ice-cube",
  "age-20plus-badge",
  "emerald-glass-bag",
  "late-night-promo",
  "chilled-fresh-palm-sugar",
  "free-1bottle-gift-voucher",

  // Group 03: Product Categories, Brewing & Store Equipment (12)
  "formula-red-bottle",
  "formula-gold-bottle",
  "fresh-herbal-leaf",
  "jg01-brewing-pot",
  "craft-flower-bud",
  "jar-3g-gold-lid",
  "digital-gram-scale",
  "red-gold-pack-box",
  "crystal-ice-cube",
  "emerald-gold-scooter",
  "royal-crown-emblem",
  "mobile-qr-scan",

  // Group 04: Center FAB Orbs & 6-Color Semantic Backoffice Menu (14)
  "fab-staff-pos-orb",
  "fab-member-cart-orb",
  "menu-sales-overview",
  "menu-delivery-orders",
  "menu-qr-ocr-check",
  "menu-history-9cats",
  "menu-safe-vault",
  "menu-cash-drawer",
  "menu-expense-log",
  "menu-vip-stamp",
  "menu-stock-crate",
  "menu-jg01-cauldron",
  "menu-telegram-alert",
  "menu-system-shift-lock",
] as const;

export type JaguarIconId = (typeof JAGUAR_ICON_IDS)[number];

export interface JaguarIconEntry {
  id: JaguarIconId;
  labelTh: string;
  packFolder: JaguarPackFolder;
  uiGroup: JaguarUiGroup;
  zone: JaguarZone;
  tone: JaguarSemanticTone;
  fallbackGlyph:
    | "pos"
    | "qr"
    | "crown"
    | "safe"
    | "telegram"
    | "cube"
    | "coins"
    | "lock"
    | "sound"
    | "refresh"
    | "csv"
    | "crate"
    | "bottle"
    | "leaf"
    | "scooter"
    | "ice"
    | "shield20"
    | "bag"
    | "moon"
    | "voucher"
    | "pot"
    | "scale"
    | "chart"
    | "folder"
    | "expense";
  defaultMotionFx?: JaguarMotionFxClass;
}

export const JAGUAR_ICON_MAP: Record<JaguarIconId, JaguarIconEntry> = {
  // ── 01_ops_emerald_gold (13) ──────────────────────────────────────────────
  "pos-terminal": {
    id: "pos-terminal",
    labelTh: "POS ขาย / เครื่องคิดเงิน",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "actions",
    zone: "staff",
    tone: "emerald",
    fallbackGlyph: "pos",
  },
  "vip-crown-card": {
    id: "vip-crown-card",
    labelTh: "บัตรสมาชิก VIP ชิปมงกุฎทอง",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "badges",
    zone: "shared",
    tone: "gold",
    fallbackGlyph: "crown",
    defaultMotionFx: "fx-vip-stamp",
  },
  "qr-slip-scanner": {
    id: "qr-slip-scanner",
    labelTh: "สแกนสลิป QR / บาร์โค้ด",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "actions",
    zone: "staff",
    tone: "cyan",
    fallbackGlyph: "qr",
    defaultMotionFx: "fx-slip-ocr-beam",
  },
  "herbal-bottle-1l": {
    id: "herbal-bottle-1l",
    labelTh: "ขวดสมุนไพร 1 ลิตร",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "categories",
    zone: "shared",
    tone: "amber",
    fallbackGlyph: "bottle",
  },
  "vault-safe-dial": {
    id: "vault-safe-dial",
    labelTh: "ตู้เซฟ / ปิดกะ",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "wallets",
    zone: "staff",
    tone: "gold",
    fallbackGlyph: "safe",
    defaultMotionFx: "fx-shift-close",
  },
  "telegram-dispatch": {
    id: "telegram-dispatch",
    labelTh: "ส่งแจ้งเตือน Telegram",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "actions",
    zone: "staff",
    tone: "cyan",
    fallbackGlyph: "telegram",
    defaultMotionFx: "fx-telegram-dispatch",
  },
  "stock-glass-cube": {
    id: "stock-glass-cube",
    labelTh: "คลังสต็อก / นับของ",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "actions",
    zone: "staff",
    tone: "purple",
    fallbackGlyph: "cube",
  },
  "gold-coins-revenue": {
    id: "gold-coins-revenue",
    labelTh: "ยอดเงินสด / รายได้",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "wallets",
    zone: "staff",
    tone: "gold",
    fallbackGlyph: "coins",
  },
  "shift-padlock": {
    id: "shift-padlock",
    labelTh: "ล็อกกะ / ความปลอดภัย",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "actions",
    zone: "staff",
    tone: "slate",
    fallbackGlyph: "lock",
  },
  "sound-alert-toggle": {
    id: "sound-alert-toggle",
    labelTh: "ปุ่มเสียงแจ้งเตือน",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "actions",
    zone: "staff",
    tone: "emerald",
    fallbackGlyph: "sound",
  },
  "data-refresh-sync": {
    id: "data-refresh-sync",
    labelTh: "ปุ่มรีเฟรชข้อมูล",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "actions",
    zone: "shared",
    tone: "emerald",
    fallbackGlyph: "refresh",
  },
  "export-csv-sheet": {
    id: "export-csv-sheet",
    labelTh: "ปุ่มส่งออก CSV",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "actions",
    zone: "staff",
    tone: "cyan",
    fallbackGlyph: "csv",
  },
  "return-10-bottles-crate": {
    id: "return-10-bottles-crate",
    labelTh: "ปุ่มคืนขวด 10 ขวด",
    packFolder: "01_ops_emerald_gold",
    uiGroup: "actions",
    zone: "shared",
    tone: "emerald",
    fallbackGlyph: "crate",
  },

  // ── 02_storefront_promo (12) ──────────────────────────────────────────────
  "chilled-green-bottle": {
    id: "chilled-green-bottle",
    labelTh: "ขวดแช่เย็นสดชื่น",
    packFolder: "02_storefront_promo",
    uiGroup: "categories",
    zone: "member",
    tone: "amber",
    fallbackGlyph: "bottle",
  },
  "cannabis-gold-leaf": {
    id: "cannabis-gold-leaf",
    labelTh: "หมวดสมุนไพรคัดเกรด",
    packFolder: "02_storefront_promo",
    uiGroup: "categories",
    zone: "member",
    tone: "purple",
    fallbackGlyph: "leaf",
  },
  "combo-3bottles-ribbon": {
    id: "combo-3bottles-ribbon",
    labelTh: "ชุดคอมโบ 3 ขวด ส่งฟรี",
    packFolder: "02_storefront_promo",
    uiGroup: "categories",
    zone: "member",
    tone: "gold",
    fallbackGlyph: "bottle",
  },
  "fast-delivery-scooter": {
    id: "fast-delivery-scooter",
    labelTh: "ไรเดอร์ส่งด่วน 24 ชม.",
    packFolder: "02_storefront_promo",
    uiGroup: "badges",
    zone: "member",
    tone: "cyan",
    fallbackGlyph: "scooter",
  },
  "vip-emerald-crown": {
    id: "vip-emerald-crown",
    labelTh: "มงกุฎสมาชิก VIP",
    packFolder: "02_storefront_promo",
    uiGroup: "nav",
    zone: "member",
    tone: "gold",
    fallbackGlyph: "crown",
    defaultMotionFx: "fx-vip-stamp",
  },
  "qr-verified-check": {
    id: "qr-verified-check",
    labelTh: "ตรวจสลิป QR ผ่านอัตโนมัติ",
    packFolder: "02_storefront_promo",
    uiGroup: "badges",
    zone: "shared",
    tone: "cyan",
    fallbackGlyph: "qr",
  },
  "mint-ice-cube": {
    id: "mint-ice-cube",
    labelTh: "แช่เย็นจัดทุกหยด",
    packFolder: "02_storefront_promo",
    uiGroup: "badges",
    zone: "member",
    tone: "cyan",
    fallbackGlyph: "ice",
  },
  "age-20plus-badge": {
    id: "age-20plus-badge",
    labelTh: "เหรียญตราเฉพาะ 20+",
    packFolder: "02_storefront_promo",
    uiGroup: "badges",
    zone: "shared",
    tone: "coral",
    fallbackGlyph: "shield20",
  },
  "emerald-glass-bag": {
    id: "emerald-glass-bag",
    labelTh: "ตะกร้า / ถุงสั่งซื้อ",
    packFolder: "02_storefront_promo",
    uiGroup: "actions",
    zone: "member",
    tone: "emerald",
    fallbackGlyph: "bag",
    defaultMotionFx: "fx-add-to-cart",
  },
  "late-night-promo": {
    id: "late-night-promo",
    labelTh: "หมวดโปรโมชันรอบดึก",
    packFolder: "02_storefront_promo",
    uiGroup: "categories",
    zone: "member",
    tone: "gold",
    fallbackGlyph: "moon",
  },
  "chilled-fresh-palm-sugar": {
    id: "chilled-fresh-palm-sugar",
    labelTh: "น้ำตาลสดแท้แช่เย็น",
    packFolder: "02_storefront_promo",
    uiGroup: "categories",
    zone: "member",
    tone: "amber",
    fallbackGlyph: "bottle",
  },
  "free-1bottle-gift-voucher": {
    id: "free-1bottle-gift-voucher",
    labelTh: "บัตรของขวัญแลกฟรี 1 ขวด",
    packFolder: "02_storefront_promo",
    uiGroup: "badges",
    zone: "member",
    tone: "gold",
    fallbackGlyph: "voucher",
    defaultMotionFx: "fx-free-reward",
  },

  // ── 03_product_brewing (12) ───────────────────────────────────────────────
  "formula-red-bottle": {
    id: "formula-red-bottle",
    labelTh: "ไอคอนหมวดสูตรแดง",
    packFolder: "03_product_brewing",
    uiGroup: "categories",
    zone: "shared",
    tone: "amber",
    fallbackGlyph: "bottle",
  },
  "formula-gold-bottle": {
    id: "formula-gold-bottle",
    labelTh: "ไอคอนหมวดสูตรทอง/ออริจินัล",
    packFolder: "03_product_brewing",
    uiGroup: "categories",
    zone: "shared",
    tone: "amber",
    fallbackGlyph: "bottle",
  },
  "fresh-herbal-leaf": {
    id: "fresh-herbal-leaf",
    labelTh: "ใบสมุนไพรสดคัดพิเศษ",
    packFolder: "03_product_brewing",
    uiGroup: "categories",
    zone: "shared",
    tone: "emerald",
    fallbackGlyph: "leaf",
  },
  "jg01-brewing-pot": {
    id: "jg01-brewing-pot",
    labelTh: "หม้อต้มสูตร JG01",
    packFolder: "03_product_brewing",
    uiGroup: "actions",
    zone: "staff",
    tone: "purple",
    fallbackGlyph: "pot",
  },
  "craft-flower-bud": {
    id: "craft-flower-bud",
    labelTh: "ไอคอนหมวดดอกคัดเกรด",
    packFolder: "03_product_brewing",
    uiGroup: "categories",
    zone: "shared",
    tone: "purple",
    fallbackGlyph: "leaf",
  },
  "jar-3g-gold-lid": {
    id: "jar-3g-gold-lid",
    labelTh: "โหลแก้วโปร 3G",
    packFolder: "03_product_brewing",
    uiGroup: "categories",
    zone: "shared",
    tone: "purple",
    fallbackGlyph: "cube",
  },
  "digital-gram-scale": {
    id: "digital-gram-scale",
    labelTh: "ตาชั่งดิจิทัลมาตรฐาน",
    packFolder: "03_product_brewing",
    uiGroup: "actions",
    zone: "staff",
    tone: "slate",
    fallbackGlyph: "scale",
  },
  "red-gold-pack-box": {
    id: "red-gold-pack-box",
    labelTh: "ไอคอนหมวดซองแดงลายทอง",
    packFolder: "03_product_brewing",
    uiGroup: "categories",
    zone: "shared",
    tone: "coral",
    fallbackGlyph: "cube",
  },
  "crystal-ice-cube": {
    id: "crystal-ice-cube",
    labelTh: "น้ำแข็งคริสตัลใส",
    packFolder: "03_product_brewing",
    uiGroup: "badges",
    zone: "shared",
    tone: "cyan",
    fallbackGlyph: "ice",
  },
  "emerald-gold-scooter": {
    id: "emerald-gold-scooter",
    labelTh: "รถสกู๊ตเตอร์เดลิเวอรี่",
    packFolder: "03_product_brewing",
    uiGroup: "nav",
    zone: "member",
    tone: "emerald",
    fallbackGlyph: "scooter",
  },
  "royal-crown-emblem": {
    id: "royal-crown-emblem",
    labelTh: "มงกุฎทองประดับมรกต",
    packFolder: "03_product_brewing",
    uiGroup: "badges",
    zone: "shared",
    tone: "gold",
    fallbackGlyph: "crown",
  },
  "mobile-qr-scan": {
    id: "mobile-qr-scan",
    labelTh: "สแกนจ่ายพร้อมเพย์บนมือถือ",
    packFolder: "03_product_brewing",
    uiGroup: "wallets",
    zone: "member",
    tone: "cyan",
    fallbackGlyph: "qr",
  },

  // ── 04_center_fab_and_semantic_menu (14) ──────────────────────────────────
  "fab-staff-pos-orb": {
    id: "fab-staff-pos-orb",
    labelTh: "ปุ่มกลาง Center FAB: POS ขาย",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "nav",
    zone: "staff",
    tone: "emerald",
    fallbackGlyph: "pos",
  },
  "fab-member-cart-orb": {
    id: "fab-member-cart-orb",
    labelTh: "ปุ่มกลาง Center FAB: ตะกร้าสินค้า",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "nav",
    zone: "member",
    tone: "gold",
    fallbackGlyph: "bag",
    defaultMotionFx: "fx-add-to-cart",
  },
  "menu-sales-overview": {
    id: "menu-sales-overview",
    labelTh: "ภาพรวมยอดขาย",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "nav",
    zone: "staff",
    tone: "emerald",
    fallbackGlyph: "chart",
  },
  "menu-delivery-orders": {
    id: "menu-delivery-orders",
    labelTh: "ออเดอร์จัดส่ง",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "nav",
    zone: "staff",
    tone: "emerald",
    fallbackGlyph: "scooter",
  },
  "menu-qr-ocr-check": {
    id: "menu-qr-ocr-check",
    labelTh: "ตรวจสลิป QR OCR",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "actions",
    zone: "staff",
    tone: "cyan",
    fallbackGlyph: "qr",
    defaultMotionFx: "fx-slip-ocr-beam",
  },
  "menu-history-9cats": {
    id: "menu-history-9cats",
    labelTh: "ศูนย์รวมประวัติ 9 หมวด",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "actions",
    zone: "staff",
    tone: "cyan",
    fallbackGlyph: "folder",
  },
  "menu-safe-vault": {
    id: "menu-safe-vault",
    labelTh: "ตู้เซฟเก็บเงิน",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "wallets",
    zone: "staff",
    tone: "gold",
    fallbackGlyph: "safe",
    defaultMotionFx: "fx-shift-close",
  },
  "menu-cash-drawer": {
    id: "menu-cash-drawer",
    labelTh: "เก๊ะเงินสด / เงินทอน",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "wallets",
    zone: "staff",
    tone: "gold",
    fallbackGlyph: "coins",
  },
  "menu-expense-log": {
    id: "menu-expense-log",
    labelTh: "ลงรายจ่าย",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "actions",
    zone: "staff",
    tone: "coral",
    fallbackGlyph: "expense",
  },
  "menu-vip-stamp": {
    id: "menu-vip-stamp",
    labelTh: "ปั๊มแต้มสมาชิก VIP",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "actions",
    zone: "staff",
    tone: "gold",
    fallbackGlyph: "crown",
    defaultMotionFx: "fx-vip-stamp",
  },
  "menu-stock-crate": {
    id: "menu-stock-crate",
    labelTh: "สต็อก / นับของ",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "actions",
    zone: "staff",
    tone: "purple",
    fallbackGlyph: "crate",
  },
  "menu-jg01-cauldron": {
    id: "menu-jg01-cauldron",
    labelTh: "สูตรต้ม JG01",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "actions",
    zone: "staff",
    tone: "purple",
    fallbackGlyph: "pot",
  },
  "menu-telegram-alert": {
    id: "menu-telegram-alert",
    labelTh: "แจ้งเตือน Telegram",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "actions",
    zone: "staff",
    tone: "cyan",
    fallbackGlyph: "telegram",
    defaultMotionFx: "fx-telegram-dispatch",
  },
  "menu-system-shift-lock": {
    id: "menu-system-shift-lock",
    labelTh: "ตั้งค่าระบบ / ล็อกกะ",
    packFolder: "04_center_fab_and_semantic_menu",
    uiGroup: "actions",
    zone: "staff",
    tone: "slate",
    fallbackGlyph: "lock",
  },
};

/**
 * Convenience aliases for clean JSX and legacy code migration without duplicating asset files
 */
export const JAGUAR_ICON_ALIASES = {
  pos: "pos-terminal",
  "pos-fab": "fab-staff-pos-orb",
  "cart-fab": "fab-member-cart-orb",
  overview: "menu-sales-overview",
  orders: "menu-delivery-orders",
  qr: "menu-qr-ocr-check",
  ocr: "qr-slip-scanner",
  history: "menu-history-9cats",
  safe: "menu-safe-vault",
  "shift-close": "vault-safe-dial",
  drawer: "menu-cash-drawer",
  cash: "gold-coins-revenue",
  expense: "menu-expense-log",
  vip: "menu-vip-stamp",
  "vip-card": "vip-crown-card",
  "vip-crown": "vip-emerald-crown",
  stock: "menu-stock-crate",
  jg01: "jg01-brewing-pot",
  brewing: "jg01-brewing-pot",
  telegram: "telegram-dispatch",
  csv: "export-csv-sheet",
  refresh: "data-refresh-sync",
  sound: "sound-alert-toggle",
  "return-10": "return-10-bottles-crate",
  lock: "menu-system-shift-lock",
  "20+": "age-20plus-badge",
  combo: "combo-3bottles-ribbon",
  "late-night": "late-night-promo",
  "palm-sugar": "chilled-fresh-palm-sugar",
  voucher: "free-1bottle-gift-voucher",
  cart: "emerald-glass-bag",
  scooter: "fast-delivery-scooter",
  ice: "crystal-ice-cube",
} as const satisfies Record<string, JaguarIconId>;

export type JaguarIconAlias = keyof typeof JAGUAR_ICON_ALIASES;
export type JaguarIconName = JaguarIconId | JaguarIconAlias;

export type JaguarAssetLayoutMode = "pack" | "canonical-flat";

export interface ResolvedJaguarIcon extends JaguarIconEntry {
  webpSrc: string;
  pngSrc: string;
  toneStyle: JaguarSemanticToneStyle;
}

/**
 * Resolves any `JaguarIconId` or `JaguarIconAlias` to full `.webp` + `.png` URLs and semantic styles.
 *
 * - `layoutMode = "pack"` (default): matches `jaguar-spk-master-51-ui-icons-pack.zip` extracted under `public/ui/`
 *   -> `/ui/01_ops_emerald_gold/webp/pos-terminal.webp`
 * - `layoutMode = "canonical-flat"`: matches flat `public/assets/ui/<uiGroup>/<id>.webp`
 *   -> `/assets/ui/actions/pos-terminal.webp`
 */
export function resolveJaguarIcon(
  name: JaguarIconName,
  options?: {
    basePath?: string;
    layoutMode?: JaguarAssetLayoutMode;
  }
): ResolvedJaguarIcon {
  const canonicalId: JaguarIconId =
    name in JAGUAR_ICON_MAP
      ? (name as JaguarIconId)
      : JAGUAR_ICON_ALIASES[name as JaguarIconAlias];

  const entry = JAGUAR_ICON_MAP[canonicalId] ?? JAGUAR_ICON_MAP["pos-terminal"];
  const layoutMode = options?.layoutMode ?? "pack";

  let webpSrc: string;
  let pngSrc: string;

  if (layoutMode === "canonical-flat") {
    const root = (options?.basePath ?? "/assets/ui").replace(/\/+$/, "");
    webpSrc = `${root}/${entry.uiGroup}/${entry.id}.webp`;
    pngSrc = webpSrc;
  } else {
    const root = (options?.basePath ?? "/ui").replace(/\/+$/, "");
    webpSrc = `${root}/icons/${entry.id}.webp`;
    pngSrc = webpSrc;
  }

  return {
    ...entry,
    webpSrc,
    pngSrc,
    toneStyle: JAGUAR_TONE_STYLES[entry.tone],
  };
}

/**
 * Helper to filter icons by functional UI group or staff/member zone
 */
export function getJaguarIconsByGroup(
  uiGroup: JaguarUiGroup,
  zone?: JaguarZone
): JaguarIconEntry[] {
  return JAGUAR_ICON_IDS.map((id) => JAGUAR_ICON_MAP[id]).filter(
    (item) =>
      item.uiGroup === uiGroup &&
      (!zone || item.zone === zone || item.zone === "shared")
  );
}

/**
 * Locked 5-Slot Notched Center FAB Navigation Definitions (Strict `/staff` vs `/` separation)
 */
export interface JaguarNavSlot {
  key: string;
  labelTh: string;
  href: string;
  icon: JaguarIconName;
  isCenterFab?: boolean;
  isActionSheetTrigger?: boolean;
}

export const STAFF_CENTER_FAB_NAV_ITEMS: readonly JaguarNavSlot[] = [
  { key: "overview", labelTh: "ภาพรวม", href: "/staff?tab=overview", icon: "menu-sales-overview" },
  { key: "orders", labelTh: "ออเดอร์", href: "/staff?tab=orders", icon: "menu-delivery-orders" },
  { key: "pos", labelTh: "POS ขาย", href: "/staff?tab=pos", icon: "fab-staff-pos-orb", isCenterFab: true },
  { key: "shift", labelTh: "ปิดกะ/เงิน", href: "/staff?tab=shift", icon: "vault-safe-dial" },
  { key: "menu", labelTh: "เมนู", href: "#staff-action-sheet", icon: "stock-glass-cube", isActionSheetTrigger: true },
] as const;

export const MEMBER_CENTER_FAB_NAV_ITEMS: readonly JaguarNavSlot[] = [
  { key: "store", labelTh: "หน้าร้าน", href: "/", icon: "herbal-bottle-1l" },
  { key: "promo", labelTh: "โปรโมชัน", href: "/#promo", icon: "late-night-promo" },
  { key: "cart", labelTh: "ตะกร้า", href: "/cart", icon: "fab-member-cart-orb", isCenterFab: true },
  { key: "track", labelTh: "ออเดอร์ฉัน", href: "/track", icon: "fast-delivery-scooter" },
  { key: "vip", labelTh: "สมาชิก VIP", href: "/card", icon: "vip-emerald-crown" },
] as const;

/**
 * Locked Staff Spring Bottom Action Sheet — Deduplicated 9 Core Actions across 3 Semantic Groups
 */
export interface JaguarActionSheetGroup {
  groupKey: "sales" | "finance" | "ops";
  titleTh: string;
  tone: JaguarSemanticTone;
  items: ReadonlyArray<{
    key: string;
    labelTh: string;
    sublabelTh: string;
    icon: JaguarIconId;
    secondaryIcon?: JaguarIconId;
  }>;
}

export const STAFF_ACTION_SHEET_3_GROUPS: readonly JaguarActionSheetGroup[] = [
  {
    groupKey: "sales",
    titleTh: "งานขาย & ออเดอร์",
    tone: "emerald",
    items: [
      { key: "qr-scan", labelTh: "สแกนสลิป QR", sublabelTh: "ตรวจยอด AI OCR", icon: "menu-qr-ocr-check" },
      { key: "history-9", labelTh: "ศูนย์รวมประวัติ", sublabelTh: "ครบทั้ง 9 หมวด", icon: "menu-history-9cats" },
      { key: "vip-stamp", labelTh: "สมาชิก VIP", sublabelTh: "ปั๊มแต้ม 10 แถม 1", icon: "menu-vip-stamp" },
    ],
  },
  {
    groupKey: "finance",
    titleTh: "การเงิน & ปิดกะ",
    tone: "gold",
    items: [
      { key: "expense", labelTh: "ลงรายจ่าย", sublabelTh: "บันทึกบิลเงินออก", icon: "menu-expense-log" },
      { key: "safe-drawer", labelTh: "ตู้เซฟ / จัดการเก๊ะ", sublabelTh: "ยอดเงินสด & เงินทอน", icon: "menu-safe-vault" },
      { key: "export-summary", labelTh: "ส่งออกสรุป", sublabelTh: "Telegram / ไฟล์ CSV", icon: "export-csv-sheet", secondaryIcon: "telegram-dispatch" },
    ],
  },
  {
    groupKey: "ops",
    titleTh: "สต็อก • สูตรต้ม • ระบบ",
    tone: "purple",
    items: [
      { key: "stock-count", labelTh: "สต็อก / นับของ", sublabelTh: "เช็กคลัง & คืนขวด 10", icon: "menu-stock-crate", secondaryIcon: "return-10-bottles-crate" },
      { key: "jg01-recipe", labelTh: "สูตรต้ม JG01", sublabelTh: "มาตรฐาน 26–28 ขวด", icon: "jg01-brewing-pot" },
      { key: "shift-lock", labelTh: "ล็อกกะ / ตั้งค่าระบบ", sublabelTh: "PIN 6 หลัก & เสียงเตือน", icon: "menu-system-shift-lock" },
    ],
  },
] as const;


/**
 * Canonical Product Display Name Normalizer (UI display only — NEVER mutates DB IDs or product image URLs).
 * Unifies legacy "ฝาเทา 1L" / "สูตรฝาเทา" display labels to canonical "ฝาเงิน 1L" across POS & Bill History.
 */
export function normalizeJaguarProductName(rawName: string | null | undefined): string {
  if (!rawName) return "";
  return rawName
    .replace(/ฝาเทา\s*1\s*[lLลิตร.]*\s*\(\s*ฝาเงิน\s*\)/g, "ฝาเงิน 1L")
    .replace(/ฝาเทา\s*1\s*[lLลิตร.]*/g, "ฝาเงิน 1L")
    .replace(/สูตรเทา/g, "สูตรเงิน")
    .replace(/ฝาเทา/g, "ฝาเงิน");
}
