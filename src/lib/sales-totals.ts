/**
 * Single source of truth for sales totals shown across /staff
 * (Orders strip, Shift close cards, Dashboard channels).
 *
 * Every card that shows "cash", "transfer" and "net" must be computed from
 * the same classifier so the numbers visibly add up:
 *   net = cash + transfer + other
 * "other" covers delivery-on-credit / staff quota / unclassified channels and
 * is surfaced as a note whenever it is non-zero.
 */

export type PaymentChannel = "cash" | "transfer" | "other";

const CASH_TH = /เงินสด/;
const TRANSFER_RE = /qr|โอน|สลิป|promptpay|พร้อมเพย์/i;
const CASH_EN = /\bcash\b/i;

/** Classify an order's payment channel from its free-text `area` string. */
export function classifyOrderPayment(area: string | null | undefined): PaymentChannel {
  const a = (area ?? "").trim();
  if (!a) return "other";
  if (CASH_TH.test(a)) return "cash";
  if (TRANSFER_RE.test(a)) return "transfer";
  if (CASH_EN.test(a)) return "cash";
  return "other";
}

export interface OrderLike {
  area?: string | null;
  total: number;
  status?: string | null;
}

export interface OrderTotals {
  cash: number;
  transfer: number;
  other: number;
  /** cash + transfer + other (non-cancelled only) */
  net: number;
  /** non-cancelled order count */
  count: number;
  cancelledCount: number;
  cancelledTotal: number;
}

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function summarizeOrderTotals(orders: readonly OrderLike[]): OrderTotals {
  const out: OrderTotals = {
    cash: 0,
    transfer: 0,
    other: 0,
    net: 0,
    count: 0,
    cancelledCount: 0,
    cancelledTotal: 0,
  };
  for (const o of orders) {
    const t = num(o.total);
    if (o.status === "cancelled") {
      out.cancelledCount += 1;
      out.cancelledTotal += t;
      continue;
    }
    out.count += 1;
    out[classifyOrderPayment(o.area)] += t;
  }
  out.net = out.cash + out.transfer + out.other;
  return out;
}

export interface ShiftTotalsInput {
  /** cash taken at the counter this shift (POS cash + other cash-ledger income) */
  cashSalesIn?: number | null;
  qrTotal?: number | null;
  deliveryTotal?: number | null;
  /** POS cash + QR + delivery (sales only) */
  grandTotal?: number | null;
}

export interface ShiftBreakdown {
  /** cash coming from sales (POS / chat-POS) */
  posCash: number;
  /** extra cash income recorded in the ledger (not a sale) */
  otherCashIn: number;
  transfer: number;
  /** delivery / unclassified sales */
  other: number;
  /** posCash + transfer + other === grandTotal */
  net: number;
  /** everything that physically entered the drawer as cash */
  cashIn: number;
}

/**
 * Reconcile the shift cards so "cash + transfer (+ other) = net sales".
 * Works for both the live summary and a stored closed-shift record.
 */
export function shiftSalesBreakdown(input: ShiftTotalsInput): ShiftBreakdown {
  const transfer = Math.max(0, num(input.qrTotal));
  const other = Math.max(0, num(input.deliveryTotal));
  const cashSalesIn = Math.max(0, num(input.cashSalesIn));
  const hasGrand = input.grandTotal !== null && input.grandTotal !== undefined;
  const grand = hasGrand ? Math.max(0, num(input.grandTotal)) : cashSalesIn + transfer + other;
  const posCash = Math.max(0, grand - transfer - other);
  const otherCashIn = Math.max(0, cashSalesIn - posCash);
  return {
    posCash,
    otherCashIn,
    transfer,
    other,
    net: posCash + transfer + other,
    cashIn: posCash + otherCashIn,
  };
}

export const fmtBaht = (n: number): string => `฿${Math.round(num(n)).toLocaleString("th-TH")}`;
