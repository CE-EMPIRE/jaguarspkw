import {
  JAGUAR_MINI_ICONS as CANONICAL_MINI_ICONS,
  resolveJaguarMiniIcon as resolveCanonicalMiniIcon,
  type ResolveJaguarMiniIconOptions,
} from "./jaguar-mini-icons.ts";

export const JAGUAR_MINI_ICONS = {
  ICE_CUBE: CANONICAL_MINI_ICONS["ice-cube"],
  CLEAR_GLASS: CANONICAL_MINI_ICONS["glass-tumbler"],
  KRAFT_HERB_BAG: CANONICAL_MINI_ICONS["bag-kraft"],
  BAR_MIXER_SET: CANONICAL_MINI_ICONS["mixer-syrup"],
  GENERIC_FALLBACK: CANONICAL_MINI_ICONS["product-generic"],
} as const;

export type PosIconKey =
  | "bottle-gold"
  | "bottle-silver"
  | "bottle-red"
  | "cigarette-pack"
  | "herb-gram"
  | "combo-set"
  | "tx-cash"
  | "tx-qr"
  | "tx-expense"
  | "tx-staff-quota"
  | "wallet-counter"
  | "wallet-gold-reserve"
  | "wallet-safe"
  | "ice-cube"
  | "glass-tumbler"
  | "bag-kraft"
  | "mixer-syrup"
  | "product-generic";

export const POS_ICON_PATHS: Record<PosIconKey, string> = {
  "bottle-gold": CANONICAL_MINI_ICONS["bottle-gold"],
  "bottle-silver": CANONICAL_MINI_ICONS["bottle-silver"],
  "bottle-red": CANONICAL_MINI_ICONS["bottle-red"],
  "cigarette-pack": CANONICAL_MINI_ICONS["cigarette-pack"],
  "herb-gram": CANONICAL_MINI_ICONS["herb-gram"],
  "combo-set": CANONICAL_MINI_ICONS["combo-set"],
  "tx-cash": CANONICAL_MINI_ICONS["tx-cash"],
  "tx-qr": CANONICAL_MINI_ICONS["tx-qr"],
  "tx-expense": CANONICAL_MINI_ICONS["tx-expense"],
  "tx-staff-quota": CANONICAL_MINI_ICONS["tx-staff-quota"],
  "wallet-counter": CANONICAL_MINI_ICONS["wallet-counter"],
  "wallet-gold-reserve": CANONICAL_MINI_ICONS["wallet-gold-reserve"],
  "wallet-safe": CANONICAL_MINI_ICONS["wallet-safe"],
  "ice-cube": CANONICAL_MINI_ICONS["ice-cube"],
  "glass-tumbler": CANONICAL_MINI_ICONS["glass-tumbler"],
  "bag-kraft": CANONICAL_MINI_ICONS["bag-kraft"],
  "mixer-syrup": CANONICAL_MINI_ICONS["mixer-syrup"],
  "product-generic": CANONICAL_MINI_ICONS["product-generic"],
};

type LegacyResolveOptions = ResolveJaguarMiniIconOptions & {
  productPhotoUrl?: string | null;
};

export function resolveJaguarMiniIcon(
  nameOrNote: string,
  unitOrOptions?: string | LegacyResolveOptions,
  options: ResolveJaguarMiniIconOptions = {},
): string {
  if (unitOrOptions && typeof unitOrOptions === "object") {
    const { productPhotoUrl, ...legacyOptions } = unitOrOptions;
    if (productPhotoUrl) return productPhotoUrl;
    return resolveCanonicalMiniIcon(nameOrNote, undefined, { ...options, ...legacyOptions });
  }
  return resolveCanonicalMiniIcon(nameOrNote, unitOrOptions, options);
}

export function resolveProductIcon(nameOrNote: string, unit?: string): string {
  return resolveJaguarMiniIcon(nameOrNote, unit, { context: "product" });
}
