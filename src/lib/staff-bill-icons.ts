import { MENU, type MenuCat } from "./catalog.ts";
import {
  isProtectedRealProductPhoto,
  normalizeJaguarProductName,
  staffOpsDisplayText,
  staffProductDisplayName,
} from "./asset-map.ts";
import { ECO_CATEGORIES } from "./ecosystem-filter.ts";
import { BRAND_ASSETS } from "./brand-assets.ts";
import { STAFF_REFERENCE_ICONS as REF } from "./staff-reference-icons.ts";
import type { FeedItem } from "./ledger-api.ts";
import type { BillHistoryGroupId } from "./bill-history-groups.ts";

type StaffBillIconView = {
  memberName: string | null;
  paymentGroup: "cash" | "transfer" | "expense" | "other";
};

/** Staff bill screens: receipt, cash, QR, member, bottle, jar, pack — never leaf/flower/herb sheet icons. */
export const STAFF_BILL_SAFE_ICONS = {
  receipt: "/icons/3d/ledger/ui-new-bill.webp",
  cash: REF.cash,
  qr: REF.qr,
  member: REF.member,
  expense: REF.expense,
  safe: REF.safe,
  stock: REF.stock,
  pot: REF.pot,
  ice: REF.ice,
  mixer: REF.mixer,
  bottles: "/icons/3d/ledger/raw-bottles.webp",
  jar: BRAND_ASSETS.real_icons.jar_3g,
  combo: BRAND_ASSETS.real_icons.combo_150,
  cigarette: BRAND_ASSETS.real_icons.mini.cigarette_pack,
  bottleRed: BRAND_ASSETS.real_icons.formula_red_1l,
  bottleSilver: BRAND_ASSETS.real_icons.formula_silver_1l,
  bottleKai: BRAND_ASSETS.real_icons.formula_strong_1l,
  palm: BRAND_ASSETS.real_icons.ice_palm,
  generic: "/icons/minicons/product-generic-fallback.webp",
} as const;

const UNSAFE_STAFF_BILL_ICON =
  /(?:cannabis|kratom|craft-bud|herb-leaf|herb-gram|kratom-leaf|leaf-of-gold|flower-|cnb-|kraft-herb|mini-kratom-leaf|mini-craft-bud|ic-cannabis|leaf)/i;

export function isUnsafeStaffBillIcon(src: string): boolean {
  return UNSAFE_STAFF_BILL_ICON.test(src);
}

function catalogItem(nameOrId: string, id?: string) {
  if (id) {
    const byId = MENU.find((item) => item.id === id);
    if (byId) return byId;
  }
  const normalized = normalizeJaguarProductName(nameOrId);
  return MENU.find(
    (item) =>
      normalized.includes(item.name) ||
      item.name.includes(normalized) ||
      normalized.includes(staffProductDisplayName(item.name)),
  );
}

/** The shop category of a bill line, or null for something not on the menu. */
export function staffBillCategory(name: string, id?: string): { id: MenuCat; label: string } | null {
  const item = id || name.trim() ? catalogItem(name, id) : undefined;
  const label = item && ECO_CATEGORIES.find((category) => category.id === item.cat)?.label;
  return item && label ? { id: item.cat, label } : null;
}

function keepSafeRealPhoto(src: string | undefined): string | null {
  if (!src) return null;
  if (isUnsafeStaffBillIcon(src)) return null;
  if (isProtectedRealProductPhoto(src) || src.startsWith("/brand/menu/")) return src;
  return null;
}

export function resolveStaffBillMiniIcon(nameOrNote: string, id?: string): string {
  if (isProtectedRealProductPhoto(nameOrNote) && !isUnsafeStaffBillIcon(nameOrNote)) {
    return nameOrNote;
  }

  const item = catalogItem(nameOrNote, id);
  if (item) {
    if (item.id === "red") return STAFF_BILL_SAFE_ICONS.bottleRed;
    if (item.id === "silver") return STAFF_BILL_SAFE_ICONS.bottleSilver;
    if (item.id === "kai") return STAFF_BILL_SAFE_ICONS.bottleKai;
    if (item.cat === "flower") return STAFF_BILL_SAFE_ICONS.jar;
    if (item.cat === "smoke") return keepSafeRealPhoto(item.image) ?? STAFF_BILL_SAFE_ICONS.cigarette;
    if (item.cat === "promo_gy") return keepSafeRealPhoto(item.image) ?? STAFF_BILL_SAFE_ICONS.combo;
    if (item.id === "palm-fresh") return keepSafeRealPhoto(item.image) ?? STAFF_BILL_SAFE_ICONS.palm;
    const safePhoto = keepSafeRealPhoto(item.image);
    if (safePhoto) return safePhoto;
  }

  const s = staffProductDisplayName(nameOrNote).toLowerCase();
  if (/ฝาแดง|สูตรแดง/.test(s)) return STAFF_BILL_SAFE_ICONS.bottleRed;
  if (/ฝาเงิน|สูตรเงิน/.test(s)) return STAFF_BILL_SAFE_ICONS.bottleSilver;
  if (/ฝาไก่|สูตรไก่|ฝาทอง/.test(s)) return STAFF_BILL_SAFE_ICONS.bottleKai;
  if (/น้ำแข็ง|ไอซ์|ค่าน้ำแข็ง|กระสอบ|\bice\b/.test(s)) return STAFF_BILL_SAFE_ICONS.ice;
  if (/กรองทิพย์|vess|บุหรี่|texas|ซอง/.test(s)) return STAFF_BILL_SAFE_ICONS.cigarette;
  if (/โมชิ|คิง|ไมอามี่|ซุปเปอร์บูฟ|ทริม|ดอก|กรัม/.test(s)) return STAFF_BILL_SAFE_ICONS.jar;
  if (/น้ำตาลสด/.test(s)) return STAFF_BILL_SAFE_ICONS.palm;
  if (/แคปซูล|ฟาเทค|เขียว-เหลือง/.test(s)) return STAFF_BILL_SAFE_ICONS.combo;
  if (/คอมโบ|ชุดโปร|เซต/.test(s)) return STAFF_BILL_SAFE_ICONS.combo;
  if (/หม้อ|ต้ม|jg01|\bboil\b/.test(s)) return STAFF_BILL_SAFE_ICONS.pot;
  if (/มิกเซอร์|ไซรัป|syrup|\bmixer\b/.test(s)) return STAFF_BILL_SAFE_ICONS.mixer;
  if (/qr|โอน|สลิป/.test(s)) return STAFF_BILL_SAFE_ICONS.qr;
  if (/สมาชิก|vip/.test(s)) return STAFF_BILL_SAFE_ICONS.member;
  if (/ปิดกะ|เซฟ|safe/.test(s)) return STAFF_BILL_SAFE_ICONS.safe;
  if (/สต๊อก|สต็อก|stock/.test(s)) return STAFF_BILL_SAFE_ICONS.stock;
  if (/เบิก|จ่าย|รายจ่าย/.test(s)) return STAFF_BILL_SAFE_ICONS.expense;
  return STAFF_BILL_SAFE_ICONS.generic;
}

export function resolveStaffBillRowIcon(
  item: FeedItem,
  bill: StaffBillIconView,
  groupId: BillHistoryGroupId | "other",
): string {
  if (bill.memberName) return STAFF_BILL_SAFE_ICONS.member;
  if (groupId === "qr" || bill.paymentGroup === "transfer") return STAFF_BILL_SAFE_ICONS.qr;
  if (groupId === "other" || bill.paymentGroup === "other") return STAFF_BILL_SAFE_ICONS.receipt;
  if (groupId === "cash") return STAFF_BILL_SAFE_ICONS.cash;
  if (groupId === "beverage") return STAFF_BILL_SAFE_ICONS.bottles;
  if (groupId === "expense") {
    const ice = /น้ำแข็ง|ไอซ์|\bice\b/.test(`${item.category ?? ""} ${item.label} ${item.sub}`);
    return ice ? STAFF_BILL_SAFE_ICONS.ice : STAFF_BILL_SAFE_ICONS.expense;
  }
  if (groupId === "shift") return STAFF_BILL_SAFE_ICONS.safe;
  if (groupId === "stock_boil") return STAFF_BILL_SAFE_ICONS.pot;
  if (item.kind === "expense") return STAFF_BILL_SAFE_ICONS.receipt;
  return STAFF_BILL_SAFE_ICONS.receipt;
}

export function staffBillDisplayText(raw: string | null | undefined): string {
  return staffOpsDisplayText(raw ?? "");
}
