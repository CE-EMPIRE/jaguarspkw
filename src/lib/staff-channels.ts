/**
 * 6-channel "Instant Visual Access" color system for the `/staff` backoffice.
 * Each high-frequency staff task owns ONE signature color + frameless real-product
 * icon so staff can recognise the workspace at a glance (drawer tiles, header bar).
 *
 * Pure module (no React / DOM) so it can be unit-tested with node:test.
 */
import { BRAND_ASSETS } from "./brand-assets.ts";
import type { LegacyOwnerView } from "./staff-views.ts";

const master = BRAND_ASSETS.master_3d;

export type StaffChannelId = "pos" | "ocr" | "vault" | "expense" | "boil" | "history";

export interface StaffChannel {
  id: StaffChannelId;
  /** Short Thai label shown on the tile. */
  label: string;
  /** One-line hint for what the tile does next. */
  hint: string;
  /** Signature color (hex). */
  color: string;
  icon: string;
  /** View to open; `history` opens the unified history hub instead. */
  targetView?: LegacyOwnerView;
  /** Window event dispatched after the view switch (e.g. open OCR scanner). */
  postEvent?: string;
  action?: "history";
}

export const STAFF_CHANNELS: readonly StaffChannel[] = [
  {
    id: "pos",
    label: "POS ขาย",
    hint: "ขาย · ปั๊มแต้ม",
    color: "#A6FF00",
    icon: master.pos_terminal,
    targetView: "pos",
  },
  {
    id: "ocr",
    label: "สแกนสลิป",
    hint: "AI OCR ยอดโอน",
    color: "#00D4FF",
    icon: master.scan_gun,
    targetView: "ledger",
    postEvent: "jg-open-slip-ocr",
  },
  {
    id: "vault",
    label: "ตู้เซฟ",
    hint: "ฝาก · ถอนเงิน",
    color: "#FFC400",
    icon: master.safe_dial,
    targetView: "vault",
  },
  {
    id: "expense",
    label: "ลงรายจ่าย",
    hint: "จ่ายออกด่วน",
    color: "#FF5A5F",
    icon: BRAND_ASSETS.ops_modern.expense_out,
    targetView: "ledger",
    postEvent: "jg-focus-expense",
  },
  {
    id: "boil",
    label: "ต้ม/ผลิต",
    hint: "บันทึกหม้อ JG01",
    color: "#FF9F1C",
    icon: master.brew_pot,
    targetView: "boil",
  },
  {
    id: "history",
    label: "ประวัติ",
    hint: "รวมทุกรายการ",
    color: "#B266FF",
    icon: BRAND_ASSETS.ops_modern.pos_tablet,
    action: "history",
  },
] as const;

const VIEW_TO_CHANNEL: Partial<Record<LegacyOwnerView, StaffChannelId>> = {
  pos: "pos",
  orders: "pos",
  stamp: "pos",
  perks: "pos",
  staffbuy: "pos",
  ledger: "expense",
  vault: "vault",
  shift: "vault",
  boil: "boil",
  stock: "boil",
  menu: "boil",
  logs: "history",
};

/** Channel that "owns" the given view (used to tint the header accent bar). */
export function channelForView(view: LegacyOwnerView | null | undefined): StaffChannel | null {
  if (!view) return null;
  const id = VIEW_TO_CHANNEL[view];
  return id ? (STAFF_CHANNELS.find((c) => c.id === id) ?? null) : null;
}
