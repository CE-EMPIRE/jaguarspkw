import type { BillTicketItem } from "@/components/staff/staff-finance-widgets";

/** Local review hash. Never written to the ledger. */
export const STAFF_BILL_LAYOUT_PREVIEW_HASH = "layout-preview";

export const STAFF_BILL_LAYOUT_PREVIEW_NOTE = "ตัวอย่างเลย์เอาต์ · ไม่ใช่บิลร้านจริง";

/**
 * Review-only rows for the บิลล่าสุด layout. These stay in the browser,
 * are not shop orders, and must never be saved.
 */
export const STAFF_BILL_LAYOUT_PREVIEW: BillTicketItem[] = [
  {
    code: "LAYOUT-CASH-1",
    total: 100,
    area: "เงินสด",
    at: "2026-12-25T14:10:00.000Z",
    note: "สมาชิก พรีวิว · รับที่เคาน์เตอร์",
    staffLabel: "พรีวิว",
    vipTag: "ทอง",
    seqNo: 3,
    items: [
      { id: "mochi", name: "โมชิ (Moshi) 1G", qty: 2, price: 30 },
      { id: "silver", name: "สูตรเงิน 1L", qty: 1, price: 40 },
    ],
  },
  {
    code: "LAYOUT-QR-1",
    total: 50,
    area: "โอน",
    at: "2026-12-25T13:42:00.000Z",
    note: "สลิปตัวอย่างเลย์เอาต์",
    staffLabel: "พรีวิว",
    seqNo: 2,
    items: [{ id: "silver", name: "สูตรเงิน 1L", qty: 1, price: 50 }],
  },
  {
    code: "LAYOUT-CASH-2",
    total: 35,
    area: "เงินสด",
    at: "2026-12-25T12:05:00.000Z",
    staffLabel: "พรีวิว",
    seqNo: 1,
    items: [{ id: "kruengthip", name: "บุหรี่กรองทิพย์", qty: 1, price: 35 }],
  },
];

export function isStaffBillLayoutPreview(
  hostname = typeof window === "undefined" ? "" : window.location.hostname,
  hash = typeof window === "undefined" ? "" : window.location.hash,
): boolean {
  if (hostname !== "127.0.0.1" && hostname !== "localhost") return false;
  return hash.replace(/^#/, "") === STAFF_BILL_LAYOUT_PREVIEW_HASH;
}
