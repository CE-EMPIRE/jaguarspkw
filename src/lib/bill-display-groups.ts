import { classifyOrderPayment, summarizeOrderTotals, type OrderLike } from "./sales-totals.ts";

export const SALES_BILL_GROUPS = [
  { id: "received", label: "รอรับออเดอร์", note: "รายการใหม่ที่ยังรอดำเนินการ", icon: "ui-hourglass" },
  { id: "delivering", label: "กำลังเตรียม / จัดส่ง", note: "ติดตามงานที่กำลังดำเนินการ", icon: "staff-delivery" },
  { id: "cash", label: "ขายเงินสด", note: "บิลสำเร็จที่ระบุช่องทางเงินสด", icon: "ui-cash" },
  { id: "transfer", label: "โอน / PromptPay QR", note: "บิลสำเร็จที่ระบุช่องทางโอน", icon: "ui-qr-scan" },
  { id: "other", label: "ช่องทางอื่น / ยังไม่ระบุ", note: "ไม่เหมารวมเป็นเงินสดหรือเงินโอน", icon: "ui-list" },
  { id: "cancelled", label: "บิลยกเลิก", note: "แยกออกจากยอดขายรวม", icon: "ui-cancel" },
] as const;

/** Display-only buckets: each bill appears exactly once; no amounts are mutated. */
export function groupSalesBills<T extends OrderLike>(orders: readonly T[]) {
  return SALES_BILL_GROUPS.map((group) => {
    const rows = orders.filter((order) => {
      const key = order.status === "cancelled" ? "cancelled"
        : order.status === "received" ? "received"
        : order.status === "delivering" ? "delivering"
        : classifyOrderPayment(order.area);
      return key === group.id;
    });
    return { ...group, rows, totals: summarizeOrderTotals(rows) };
  }).filter((group) => group.rows.length > 0);
}
