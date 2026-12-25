import type { FeedItem } from "./ledger-api.ts";
import type { StructuredBillView } from "./bill-format.ts";
import type { BadgeIconName } from "./badge-icons.ts";

export const BILL_HISTORY_GROUPS = [
  { id: "cash", title: "01 · ขายเงินสดหน้าร้าน", shortTitle: "เงินสด", color: "var(--jg-pos-emerald)", icon: "staff-pos" },
  { id: "qr", title: "02 · โอน / PromptPay QR", shortTitle: "โอน QR", color: "var(--jg-qr-blue)", icon: "ui-qr-scan" },
  { id: "beverage", title: "03 · เครื่องดื่ม & ขวดใส", shortTitle: "เครื่องดื่ม", color: "var(--jg-amber-tea)", icon: "raw-bottles" },
  { id: "expense", title: "04 · รายจ่าย & ค่าน้ำแข็ง", shortTitle: "รายจ่าย/น้ำแข็ง", color: "var(--jg-danger-coral)", icon: "raw-ice" },
  { id: "shift", title: "05 · ปิดกะ & ตู้เซฟ", shortTitle: "ปิดกะ/เซฟ", color: "var(--jg-safe-gold)", icon: "exp-safe" },
  { id: "stock_boil", title: "06 · สต๊อก & หม้อต้ม JG01", shortTitle: "สต๊อก/JG01", color: "var(--jg-stock-purple)", icon: "pot-boil" },
] as const satisfies readonly { id: string; title: string; shortTitle: string; color: string; icon: BadgeIconName }[];

export type BillHistoryGroupId = (typeof BILL_HISTORY_GROUPS)[number]["id"];

export function sortBillHistoryRows<T extends { item: { at: string; key: string }; seqNo: number }>(
  rows: readonly T[],
): T[] {
  return [...rows].sort((a, b) => {
    const byTime = b.item.at.localeCompare(a.item.at);
    if (byTime !== 0) return byTime;
    if (b.seqNo !== a.seqNo) return b.seqNo - a.seqNo;
    return a.item.key.localeCompare(b.item.key);
  });
}

export function classifyBillHistoryRow(item: FeedItem, bill: StructuredBillView): BillHistoryGroupId {
  const text = `${item.category ?? ""} ${item.label ?? ""} ${item.sub ?? ""} ${item.note ?? ""}`.toLowerCase();
  if (/ปิดกะ|ตู้เซฟ|เซฟ|ถอนเงิน|\bsafe\b/.test(text)) return "shift";
  if (/สต๊อก|สต็อก|หม้อต้ม|jg01|วัตถุดิบ|\bboil\b|\bstock\b/.test(text)) return "stock_boil";
  if (item.kind === "expense") return "expense";
  if (item.kind === "income" && item.src === "order" && bill.paymentGroup === "cash") return "cash";
  if (bill.paymentGroup === "transfer") return "qr";
  if (item.kind === "income" && item.src === "order") return "beverage";
  return "cash";
}
