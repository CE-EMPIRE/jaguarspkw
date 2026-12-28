import { isCategoryGroup } from "./category-normalization.ts";
import type { OrderTotals } from "./sales-totals.ts";

export interface SalesSplit {
  /** Whole percentages; they always add up to 100 when there are sales, otherwise all 0. */
  cash: number;
  transfer: number;
  other: number;
}

/** Share of today's net sales per payment channel, rounded without losing the 100% total. */
export function salesSplit(totals: Pick<OrderTotals, "cash" | "transfer" | "other">): SalesSplit {
  const keys = ["cash", "transfer", "other"] as const;
  const safe = keys.map((k) => Math.max(0, totals[k]));
  const sum = safe.reduce((a, b) => a + b, 0);
  if (sum <= 0) return { cash: 0, transfer: 0, other: 0 };
  const exact = safe.map((v) => (v / sum) * 100);
  const pct = exact.map(Math.floor);
  let rest = 100 - pct.reduce((a, b) => a + b, 0);
  // Largest remainder first, so the biggest rounding error is corrected first.
  for (const i of [0, 1, 2].sort((a, b) => exact[b] - pct[b] - (exact[a] - pct[a]))) {
    if (rest <= 0) break;
    pct[i] += 1;
    rest -= 1;
  }
  return { cash: pct[0], transfer: pct[1], other: pct[2] };
}

/** "฿1,234", "-฿1,234" for negatives, or "—" while the figure has not been loaded. */
export function formatOverviewBaht(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const n = Math.round(value);
  return `${n < 0 ? "-" : ""}฿${Math.abs(n).toLocaleString("th-TH")}`;
}

/** Splits the day's expense categories into shop expenses and staff withdrawals. */
export function splitDailyOutflow(rows: readonly { cat: string; amount: number }[]): {
  expenses: number;
  withdrawals: number;
} {
  const out = { expenses: 0, withdrawals: 0 };
  for (const r of rows) out[isCategoryGroup(r.cat, "draw") ? "withdrawals" : "expenses"] += r.amount;
  return out;
}
