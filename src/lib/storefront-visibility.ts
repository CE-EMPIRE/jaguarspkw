import type { MenuCat } from "./catalog.ts";

export const VALID_MENU_CATS: readonly MenuCat[] = [
  "bottle",
  "promo_gy",
  "flower",
  "smoke",
  "addon",
] as const;

export interface StorefrontVisibilityConfig {
  /** โปรชุดคอมโบ ฿150 (ปุ่ม Hero + แบนเนอร์สไลด์ + การ์ดในตารางเมนู + โซนจับคู่คอมโบด้านล่าง) — ปิดเป็นค่าเริ่มต้น */
  showComboPromo: boolean;
  /** แบนเนอร์โปรโมชันด้านบน (VIP 10 แถม 1) */
  showPromoBanner: boolean;
  /** แถบผู้ช่วย AI จัดเซต & โปรด่วน */
  showAiConciergeBar: boolean;
  /** โซนวิธีแวะรับหน้าร้าน 3 ขั้นตอน */
  showHowItWorks: boolean;
  /** โซนคลับสมาชิกบัตรสะสมแต้ม VIP 10+1 */
  showVipClub: boolean;
  /** โซนแผนที่ร้าน & พิกัดซอยบุญศิริ 6 */
  showStoreMap: boolean;
  /** หมวดสินค้าที่ซ่อนจากหน้าเว็บ (แต่ยังขายในหลังบ้าน POS ได้ตามปกติ) */
  hiddenCategories: MenuCat[];
  /** รหัสสินค้า (SKU) ที่ซ่อนจากหน้าเว็บเฉพาะรายการ (แต่ยังขายใน POS ได้ตามปกติ) */
  hiddenItemIds: string[];
}

export const DEFAULT_STOREFRONT_VISIBILITY: StorefrontVisibilityConfig = {
  showComboPromo: false,
  showPromoBanner: true,
  showAiConciergeBar: true,
  showHowItWorks: true,
  showVipClub: true,
  showStoreMap: true,
  hiddenCategories: [],
  hiddenItemIds: [],
};

export const STOREFRONT_SECTION_TOGGLES: readonly {
  key: keyof Pick<
    StorefrontVisibilityConfig,
    | "showComboPromo"
    | "showPromoBanner"
    | "showAiConciergeBar"
    | "showHowItWorks"
    | "showVipClub"
    | "showStoreMap"
  >;
  label: string;
  sub: string;
}[] = [
  {
    key: "showComboPromo",
    label: "โปรชุดคอมโบ ฿150",
    sub: "ปุ่มคอมโบ แบนเนอร์ และโซนจับคู่คอมโบหน้าเว็บ",
  },
  {
    key: "showPromoBanner",
    label: "แบนเนอร์โปรโมชันด้านบน",
    sub: "แสดงเมื่อเปิดโปรคอมโบ หรือเมื่อซ่อนโซนบัตรสะสมแต้ม (ไม่ให้ซ้ำกัน)",
  },
  {
    key: "showAiConciergeBar",
    label: "แถบ AI จัดเซต & โปรด่วน",
    sub: "แถบแนะนำเซตตามงบและปุ่มชวนเพื่อน",
  },
  {
    key: "showVipClub",
    label: "โซนบัตรสะสมแต้ม VIP 10+1",
    sub: "แสดงตัวอย่างบัตรน้ำสมุนไพร & บัตรดอกคัดเกรดหน้าเว็บ",
  },
  {
    key: "showHowItWorks",
    label: "ขั้นตอนแวะรับหน้าร้าน",
    sub: "คู่มือรับของง่าย 3 ขั้นตอนสำหรับลูกค้าใหม่",
  },
  {
    key: "showStoreMap",
    label: "แผนที่ร้านซอยบุญศิริ 6",
    sub: "แผนที่พิกัดร้านและปุ่มนำทาง Google Maps",
  },
] as const;

export function normalizeStorefrontVisibility(raw: unknown): StorefrontVisibilityConfig {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_STOREFRONT_VISIBILITY,
      hiddenCategories: [],
      hiddenItemIds: [],
    };
  }
  const obj = raw as Partial<Record<keyof StorefrontVisibilityConfig, unknown>>;
  const boolOr = (val: unknown, fallback: boolean): boolean =>
    typeof val === "boolean" ? val : fallback;

  const hiddenCategories = Array.isArray(obj.hiddenCategories)
    ? Array.from(
        new Set(
          obj.hiddenCategories.filter((c): c is MenuCat =>
            typeof c === "string" && (VALID_MENU_CATS as readonly string[]).includes(c),
          ),
        ),
      )
    : [];

  const hiddenItemIds = Array.isArray(obj.hiddenItemIds)
    ? Array.from(
        new Set(
          obj.hiddenItemIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => id.trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32))
            .filter(Boolean),
        ),
      ).slice(0, 200)
    : [];

  return {
    showComboPromo: boolOr(obj.showComboPromo, DEFAULT_STOREFRONT_VISIBILITY.showComboPromo),
    showPromoBanner: boolOr(obj.showPromoBanner, DEFAULT_STOREFRONT_VISIBILITY.showPromoBanner),
    showAiConciergeBar: boolOr(obj.showAiConciergeBar, DEFAULT_STOREFRONT_VISIBILITY.showAiConciergeBar),
    showHowItWorks: boolOr(obj.showHowItWorks, DEFAULT_STOREFRONT_VISIBILITY.showHowItWorks),
    showVipClub: boolOr(obj.showVipClub, DEFAULT_STOREFRONT_VISIBILITY.showVipClub),
    showStoreMap: boolOr(obj.showStoreMap, DEFAULT_STOREFRONT_VISIBILITY.showStoreMap),
    hiddenCategories,
    hiddenItemIds,
  };
}

export function parseStorefrontVisibilityJson(jsonStr: string | null | undefined): StorefrontVisibilityConfig {
  if (!jsonStr) return normalizeStorefrontVisibility(null);
  try {
    return normalizeStorefrontVisibility(JSON.parse(jsonStr));
  } catch {
    return normalizeStorefrontVisibility(null);
  }
}

export function isItemVisibleOnStorefront(
  item: { id: string; cat: MenuCat },
  cfg: StorefrontVisibilityConfig,
): boolean {
  if (cfg.hiddenCategories.includes(item.cat)) return false;
  if (cfg.hiddenItemIds.includes(item.id)) return false;
  return true;
}

/** Whether a menu tab is worth showing: "all" always, the rest only with something to sell. */
export function isStorefrontFilterShown(
  id: "all" | "hot" | MenuCat,
  itemCount: number,
  cfg: StorefrontVisibilityConfig,
): boolean {
  if (id === "all") return true;
  if (id !== "hot" && cfg.hiddenCategories.includes(id)) return false;
  return itemCount > 0;
}
