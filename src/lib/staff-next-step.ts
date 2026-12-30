import type { LegacyOwnerView } from "./staff-views.ts";
import { canonicalStaffWorkspaceView } from "./staff-workspaces.ts";

export interface StaffNextStep {
  view: LegacyOwnerView;
  /** Short enough for a phone tab. */
  label: string;
  /** Why this is next, shown where there is room for it. */
  reason: string;
}

export interface StaffShopState {
  activeOrders?: number;
  lowStockCount?: number;
}

const SELL: StaffNextStep = { view: "pos", label: "ขายต่อ", reason: "กลับไปเปิดบิลขาย" };
const OVERVIEW: StaffNextStep = { view: "dash", label: "ภาพรวม", reason: "ดูยอดรวมของร้าน" };

/** Where the work goes once the task on each screen is done. */
const AFTER: Partial<Record<LegacyOwnerView, StaffNextStep>> = {
  orders: SELL,
  shift: { view: "vault", label: "ตู้เซฟ", reason: "นับเงินแล้ว เก็บเข้าตู้เซฟ" },
  vault: OVERVIEW,
  ledger: OVERVIEW,
  stock: SELL,
  boil: { view: "stock", label: "สต็อก", reason: "เช็กยอดขวดหลังต้มเสร็จ" },
  menu: SELL,
  stamp: SELL,
  perks: SELL,
  staffbuy: { view: "shift", label: "ปิดกะ", reason: "รวมยอดก่อนจบกะ" },
  logs: OVERVIEW,
  bot: OVERVIEW,
  settings: OVERVIEW,
  media: { view: "menu", label: "เมนูสินค้า", reason: "เอารูปไปใส่สินค้า" },
};

/**
 * The one screen staff should open next. Waiting orders come first, then
 * stock that is running out, then the normal order of a shift.
 */
export function nextStaffStep(
  activeView: LegacyOwnerView,
  { activeOrders = 0, lowStockCount = 0 }: StaffShopState = {},
): StaffNextStep {
  const view = canonicalStaffWorkspaceView(activeView);
  if (activeOrders > 0 && view !== "orders") {
    return { view: "orders", label: "ออเดอร์", reason: `มีออเดอร์รออยู่ ${activeOrders} บิล` };
  }
  if (view === "pos") {
    return lowStockCount > 0
      ? { view: "stock", label: "สต็อก", reason: `สินค้าใกล้หมด ${lowStockCount} รายการ` }
      : { view: "shift", label: "ปิดกะ", reason: "ขายครบแล้ว นับเงินจบกะ" };
  }
  if (view === "dash") return { ...SELL, label: "เริ่มขาย", reason: "เปิดบิลขายใหม่" };
  return AFTER[view] ?? OVERVIEW;
}
