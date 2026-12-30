import { pocketMeta, type ExpensePocket } from "./batch-constants.ts";
import { BRAND_ASSETS } from "./brand-assets.ts";
import type { ConcreteHistoryCategory, UnifiedHistoryItem } from "./history-hub.ts";
import type { LegacyOwnerView } from "./staff-views.ts";

type Row = Record<string, unknown>;

export type AuditRow = {
  id: number;
  table_name: string;
  action: "update" | "delete";
  before: Row;
  after: Row | null;
  actor: string | null;
  created_at: string;
};

const TABLES: Record<string, { label: string; category: ConcreteHistoryCategory; jumpView: LegacyOwnerView }> = {
  orders: { label: "บิลขาย", category: "orders", jumpView: "orders" },
  ledger_entries: { label: "บัญชีรายรับ-จ่าย", category: "ledger", jumpView: "ledger" },
  pocket_adjustments: { label: "การปรับยอดกระเป๋าเงิน", category: "ledger", jumpView: "ledger" },
  staff_withdrawals: { label: "รายการเบิกเงิน", category: "perks_draw", jumpView: "ledger" },
  staff_perks: { label: "สิทธิ์พนักงาน/แจก-แถม", category: "perks_draw", jumpView: "perks" },
  boil_batches: { label: "หม้อต้ม", category: "boil", jumpView: "boil" },
  profit_sweeps: { label: "ยอดเก็บเข้าเซฟ", category: "shift_vault", jumpView: "vault" },
  shift_closes: { label: "ยอดปิดกะ", category: "shift_vault", jumpView: "shift" },
};

const money = (v: unknown) => {
  const n = Number(v) || 0;
  return `${n < 0 ? "-" : ""}฿${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
};
const text = (v: unknown) => (v == null || v === "" ? "ไม่มี" : String(v));
const ORDER_STATUS: Record<string, string> = {
  received: "รอจัดเตรียม",
  delivering: "แพ็กแล้ว",
  delivered: "รับของแล้ว",
  cancelled: "ยกเลิก",
};
const METHOD: Record<string, string> = { cash: "เงินสด", qr: "QR", transfer: "เงินโอน", deduct: "หักค่าแรง" };

/** Columns worth showing, in reading order. */
const FIELDS: [key: string, label: string, format: (v: unknown) => string][] = [
  ["amount", "ยอดเงิน", money],
  ["total", "ยอดบิล", money],
  ["delta", "ยอดปรับ", money],
  ["paid_amount", "ยอดที่จ่าย", money],
  ["total_cost", "ต้นทุน", money],
  ["cash_counted", "เงินสดที่นับ", money],
  ["safe_transfer_amount", "ยอดเข้าเซฟ", money],
  ["grand_total", "ยอดรวมกะ", money],
  ["status", "สถานะ", (v) => ORDER_STATUS[String(v)] ?? text(v)],
  ["qty", "จำนวน", text],
  ["bottles_yield", "จำนวนขวด", text],
  ["employee_name", "พนักงาน", text],
  ["category", "หมวด", text],
  ["method", "วิธีจ่าย", (v) => METHOD[String(v)] ?? text(v)],
  ["pay_method", "วิธีจ่าย", (v) => METHOD[String(v)] ?? text(v)],
  ["pocket", "กระเป๋าเงิน", (v) => (v ? pocketMeta(v as ExpensePocket).label : "ไม่มี")],
  ["destination", "ปลายทาง", text],
  ["note", "หมายเหตุ", text],
];

/** One warning line on the history screen for an edited or deleted record. */
export function auditHistoryItem(row: AuditRow): UnifiedHistoryItem | null {
  const table = TABLES[row.table_name];
  if (!table) return null;
  const { before, after } = row;
  // Changing the pocket from the bot first parks the expense with no pocket. Show only where it ended up.
  const parked = (r: Row | null) => r?.pocket === "advance" && Number(r.pocket_amount) === 0 && Number(r.amount) > 0;
  if (parked(after)) return null;
  const details = FIELDS.flatMap(([key, label, format]) => {
    if (!(key in before)) return [];
    if (!after) return before[key] == null || before[key] === "" ? [] : [`${label}: ${format(before[key])}`];
    if (key === "pocket" && parked(before)) return [`${label}: เปลี่ยนเป็น ${format(after[key])}`];
    return before[key] === after[key] ? [] : [`${label}: ${format(before[key])} → ${format(after[key])}`];
  });
  const refCode = (before.order_code ?? before.batch_code ?? null) as string | null;
  const verb = after ? "แก้ไข" : "ลบ";
  const viaTelegram = /^tg:/i.test(row.actor ?? "");
  return {
    id: `audit-${row.id}`,
    category: table.category,
    subKind: `audit_${row.action}`,
    level: "warn",
    tone: after ? "amber" : "crimson",
    title: `${verb}${table.label}`,
    subtitle: [refCode, details[0] ?? "แก้รายละเอียดอื่น"].filter(Boolean).join(" · "),
    details,
    primaryValue: verb,
    amountThb: 0,
    channelBadge: "ประวัติการแก้ไข",
    refCode,
    actor: row.actor ?? "ไม่ทราบผู้ทำ",
    iconSrc: BRAND_ASSETS.extra_ops.overview,
    at: row.created_at,
    viaTelegram,
    jumpView: table.jumpView,
  };
}
