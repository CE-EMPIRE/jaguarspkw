import { MENU, type MenuItem } from "./catalog.ts";
import { normalizeJaguarProductName } from "./asset-map.ts";
import type { HotSeller, MenuOverride } from "./ops-api.ts";
import type { PublicStock } from "./stock-api.ts";

export type LiveMenuItem = MenuItem & {
  inStock: boolean;
  isCustom?: boolean;
  isDeleted?: boolean;
  /** Remaining units when stock is tracked, otherwise undefined. */
  stockQty?: number;
  stockLow?: number;
  /** 1-based rank among top-selling items (1 = #1 Best Seller). */
  hotRank?: number;
  soldCount?: number;
};

const SMOKE_3D_IMAGES: Record<string, string> = {
  "vess-red": "/icons/3d/smk-vess-red.webp",
  "vess-green": "/icons/3d/smk-vess-green.webp",
  kruengthip: "/icons/3d/smk-krongthip.webp",
  "texas-blue": "/icons/3d/smk-texas-blue.webp",
};

const MODERN_BOTTLE_IMAGES: Record<string, string> = {
  red: "/brand/products_modern/kratom-red-1l-b2.webp",
  silver: "/brand/products_modern/kratom-silver-1l-b2.webp",
  kai: "/brand/products_modern/kratom-kai-black-1l-b2.webp",
};

export const RETIRED_SKU_IDS = new Set(["ice-cup", "roll-kit"]);

/** Display-only name cleanup. Photo paths and stored catalog rows stay unchanged. */
function withDisplayName<T extends { name: string }>(item: T): T {
  return { ...item, name: normalizeJaguarProductName(item.name) };
}

export function mergeMenuWithDeleted(
  overrides: MenuOverride[],
  stock: PublicStock,
  hot: HotSeller[],
): { active: LiveMenuItem[]; deleted: LiveMenuItem[] } {
  const byId = new Map(overrides.filter((o) => !RETIRED_SKU_IDS.has(o.id)).map((o) => [o.id, o]));
  const hotById = new Map(hot.map((h) => [h.id, h]));
  const active: LiveMenuItem[] = [];
  const deleted: LiveMenuItem[] = [];

  for (const item of MENU) {
    const ov = byId.get(item.id);
    if (!ov) {
      active.push(withDisplayName({ ...item, inStock: true, isCustom: false, isDeleted: false }));
      continue;
    }
    byId.delete(item.id);
    const nextImg =
      SMOKE_3D_IMAGES[item.id] && (!ov.image || ov.image.startsWith("/brand/menu/smoke-"))
        ? SMOKE_3D_IMAGES[item.id]
        : MODERN_BOTTLE_IMAGES[item.id] && (!ov.image || ov.image.startsWith("/brand/menu/kratom-"))
          ? MODERN_BOTTLE_IMAGES[item.id]
          : ov.image;
    const merged: LiveMenuItem = withDisplayName({
      ...ov,
      image: nextImg,
      isCustom: false,
      isDeleted: Boolean(ov.isDeleted),
    });
    if (merged.isDeleted) {
      deleted.push({ ...merged, inStock: false });
    } else {
      active.push(merged);
    }
  }

  for (const extra of byId.values()) {
    const merged: LiveMenuItem = withDisplayName({
      ...extra,
      isCustom: true,
      isDeleted: Boolean(extra.isDeleted),
    });
    if (merged.isDeleted) {
      deleted.push({ ...merged, inStock: false });
    } else {
      active.push(merged);
    }
  }

  const enrich = (m: LiveMenuItem): LiveMenuItem => {
    const st = stock[m.id];
    const h = hotById.get(m.id);
    return {
      ...m,
      ...(st && !m.isDeleted ? { stockQty: st.qty, stockLow: st.low, inStock: m.inStock && st.qty > 0 } : {}),
      ...(h && !m.isDeleted ? { hotRank: h.rank, soldCount: h.sold } : {}),
    };
  };

  return {
    active: active.map(enrich),
    deleted,
  };
}
