// public/icons/iconMap.ts — JAGUAR SPK Backoffice Icon Resolver
export type PosIconKey =
  | 'bottle-gold'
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
  'bottle-gold': '/icons/bottle-gold.png',
  'bottle-red': '/icons/bottle-red.png',
  'cigarette-pack': '/icons/cigarette-pack.png',
  'herb-gram': '/icons/herb-gram.png',
  'combo-set': '/icons/combo-set.png',
  'tx-cash': '/icons/tx-cash.png',
  'tx-qr': '/icons/tx-qr.png',
  'tx-expense': '/icons/tx-expense.png',
  'tx-staff-quota': '/icons/tx-staff-quota.png',
  'wallet-counter': '/icons/wallet-counter.png',
  'wallet-gold-reserve': '/icons/wallet-gold-reserve.png',
  'wallet-safe': '/icons/wallet-safe.png',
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
  return POS_ICON_PATHS['bottle-gold'];
}
