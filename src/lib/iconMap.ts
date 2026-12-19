// public/icons/iconMap.ts — JAGUAR SPK Backoffice Icon Resolver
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
  | 'wallet-safe';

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
};

/**
 * Resolves the right product PNG icon even when staff quota / cost-price bills
 * embed full Thai notes like "นอต ซื้อ Vess แดง ×1 (฿20)"
 */
export function resolveProductIcon(nameOrNote: string, unit?: string): string {
  const s = (nameOrNote || '').toLowerCase();
  if (unit === 'ซอง' || /กรองทิพย์|vess|บุหรี่|ซอง/.test(s)) {
    return POS_ICON_PATHS['cigarette-pack'];
  }
  if (/ฝาแดง/.test(s)) {
    return POS_ICON_PATHS['bottle-red'];
  }
  if (/ฝาไก่|ขวด|1l/.test(s) || unit === 'ขวด') {
    return POS_ICON_PATHS['bottle-gold'];
  }
  if (unit === 'กรัม' || /กรัม|ดอก|กัญชา/.test(s)) {
    return POS_ICON_PATHS['herb-gram'];
  }
  if (unit === 'ชุด' || /ชุด|โปร|คอมโบ/.test(s)) {
    return POS_ICON_PATHS['combo-set'];
  }
  return POS_ICON_PATHS['bottle-silver'];
}
