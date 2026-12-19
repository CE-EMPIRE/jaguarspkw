import { normalizeJaguarProductName } from "./asset-map.ts";

// public/icons/iconMap.ts — JAGUAR SPK Backoffice Icon Resolver
export const JAGUAR_MINI_ICONS = {
  ICE_CUBE: "/icons/minicons/ice-cube.png",
  CLEAR_GLASS: "/icons/minicons/clear-glass-tumbler.png",
  KRAFT_HERB_BAG: "/icons/minicons/kraft-herb-bag.png",
  BAR_MIXER_SET: "/icons/minicons/bar-mixer-set.png",
  GENERIC_FALLBACK: "/icons/minicons/product-generic-fallback.png",
} as const;

export function resolveJaguarMiniIcon(
  name: string,
  opts?: { productPhotoUrl?: string | null },
): string {
  if (opts?.productPhotoUrl) return opts.productPhotoUrl;
  const normalized = normalizeJaguarProductName(name).trim().toLowerCase();
  if (/(น้ำแข็ง|ค่าน้ำแข็ง|กระสอบ|\bice\b)/i.test(normalized)) {
    return JAGUAR_MINI_ICONS.ICE_CUBE;
  }
  if (/(แก้วใส|แก้วน้ำแข็ง|แก้ว|\btumbler\b|\bcup\b)/i.test(normalized)) {
    return JAGUAR_MINI_ICONS.CLEAR_GLASS;
  }
  if (/(สมุนไพร|ใบชา|ถุงคราฟต์|วัตถุดิบ|\bherb\b|\btea\s*bag\b)/i.test(normalized)) {
    return JAGUAR_MINI_ICONS.KRAFT_HERB_BAG;
  }
  if (/(อุปกรณ์|มิกเซอร์|หม้อต้ม|jg01|\bmixer\b|\bboil\b)/i.test(normalized)) {
    return JAGUAR_MINI_ICONS.BAR_MIXER_SET;
  }
  return JAGUAR_MINI_ICONS.GENERIC_FALLBACK;
}

export type PosIconKey =
  | 'bottle-gold'
  | 'bottle-silver'
  | 'bottle-red'
  | 'cigarette-pack'
  | 'herb-gram'
  | 'combo-set'
  | 'tx-cash'
  | 'tx-qr'
  | 'tx-expense'
  | 'tx-staff-quota'
  | 'wallet-counter'
  | 'wallet-gold-reserve'
  | 'wallet-safe'
  | 'ice-cube'
  | 'glass-tumbler'
  | 'bag-kraft'
  | 'mixer-syrup'
  | 'product-generic';

export const POS_ICON_PATHS: Record<PosIconKey, string> = {
  'bottle-gold': '/icons/motion_apng_256/bottle-gold.png',
  'bottle-silver': '/icons/3d/krt-silver.webp',
  'bottle-red': '/icons/motion_apng_256/bottle-red.png',
  'cigarette-pack': '/icons/motion_apng_256/cigarette-pack.png',
  'herb-gram': '/icons/motion_apng_256/herb-gram.png',
  'combo-set': '/icons/motion_apng_256/combo-set.png',
  'tx-cash': '/icons/motion_apng_256/tx-cash.png',
  'tx-qr': '/icons/motion_apng_256/tx-qr.png',
  'tx-expense': '/icons/motion_apng_256/tx-expense.png',
  'tx-staff-quota': '/icons/motion_apng_256/tx-staff-quota.png',
  'wallet-counter': '/icons/motion_apng_256/wallet-counter.png',
  'wallet-gold-reserve': '/icons/motion_apng_256/wallet-gold-reserve.png',
  'wallet-safe': '/icons/motion_apng_256/wallet-safe.png',
  'ice-cube': JAGUAR_MINI_ICONS.ICE_CUBE,
  'glass-tumbler': JAGUAR_MINI_ICONS.CLEAR_GLASS,
  'bag-kraft': JAGUAR_MINI_ICONS.KRAFT_HERB_BAG,
  'mixer-syrup': JAGUAR_MINI_ICONS.BAR_MIXER_SET,
  'product-generic': JAGUAR_MINI_ICONS.GENERIC_FALLBACK,
};

/**
 * Resolves the right product PNG icon even when staff quota / cost-price bills
 * embed full Thai notes like "นอต ซื้อ Vess แดง ×1 (฿20)"
 */
export function resolveProductIcon(nameOrNote: string, unit?: string): string {
  const miniIcon = resolveJaguarMiniIcon(nameOrNote);
  if (miniIcon !== JAGUAR_MINI_ICONS.GENERIC_FALLBACK) return miniIcon;
  const s = (nameOrNote || '').toLowerCase();
  if (unit === 'ซอง' || /กรองทิพย์|vess|บุหรี่|ซอง/.test(s)) {
    return POS_ICON_PATHS['cigarette-pack'];
  }
  if (/ฝาแดง/.test(s)) {
    return POS_ICON_PATHS['bottle-red'];
  }
  // Only the specific "ฝาไก่" variant maps to the gold bottle. Generic "ขวด"/"1L"
  // and unknown items must never fall back to bottle-gold.
  if (/ฝาไก่/.test(s)) {
    return POS_ICON_PATHS['bottle-gold'];
  }
  if (/น้ำแข็ง|ไอซ์|\bice\b/.test(s)) {
    return POS_ICON_PATHS['ice-cube'];
  }
  if (/แก้ว|\bglass\b|tumbler/.test(s)) {
    return POS_ICON_PATHS['glass-tumbler'];
  }
  if (/ถุง|\bbag\b|kraft/.test(s)) {
    return POS_ICON_PATHS['bag-kraft'];
  }
  if (/มิกเซอร์|ไซรัป|syrup|เชคเกอร์|shaker/.test(s)) {
    return POS_ICON_PATHS['mixer-syrup'];
  }
  if (unit === 'กรัม' || /กรัม|ดอก|กัญชา|สมุนไพร|วัตถุดิบ/.test(s)) {
    return POS_ICON_PATHS['herb-gram'];
  }
  if (unit === 'ชุด' || /ชุด|โปร|คอมโบ/.test(s)) {
    return POS_ICON_PATHS['combo-set'];
  }
  return JAGUAR_MINI_ICONS.GENERIC_FALLBACK;
}
