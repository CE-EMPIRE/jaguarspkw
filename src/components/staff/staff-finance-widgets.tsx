import React from "react";
import { classifyOrderPayment } from "@/lib/sales-totals";
import { BRAND_ASSETS } from "@/lib/brand-assets";

const baht = (n: number): string => `฿${Math.round(n).toLocaleString("th-TH")}`;

const CHANNEL_CLASS = {
  cash: "dash-income",
  transfer: "dash-info",
  other: "dash-gold",
} as const;

const CHANNEL_FILL = {
  cash: "is-income",
  transfer: "is-info",
  other: "is-gold",
} as const;

const CHANNEL_LABEL = { cash: "เงินสด", transfer: "โอน", other: "อื่นๆ" } as const;

/** Conditional alert strip: renders nothing when there is no problem to report. */
export function StaffAlertStrip({ items }: { items: { severity: "error" | "warn"; text: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div id="staff-discrepancy-alert" role="alert" className="flex flex-col gap-2">
      {items.map((item, i) => (
        <div
          key={i}
          className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold leading-relaxed ${
            item.severity === "error" ? "dash-alert" : "dash-alert-warn"
          }`}
        >
          <span
            aria-hidden="true"
            className="mt-1.5 size-2 shrink-0 rounded-full"
            style={{ backgroundColor: "currentColor" }}
          />
          <span>{item.text}</span>
        </div>
      ))}
    </div>
  );
}

export interface KpiBentoCard {
  id: string;
  title: string;
  valueThb: number | null;
  /** Timeframe label matching the real data: วันนี้ / 7 วัน / สะสม / กะปัจจุบัน */
  periodLabel: string;
  description?: string;
  footer?: string;
  tone?: "lime" | "gold" | "sky" | "emerald";
  channelBar?: { cash: number; transfer: number; other: number; total: number };
  sparklinePoints?: number[];
}

const TONE_CLASS: Record<NonNullable<KpiBentoCard["tone"]>, string> = {
  lime: "is-accent",
  gold: "is-gold",
  sky: "is-info",
  emerald: "is-income",
};

function MiniSparkline({ points }: { points: number[] }) {
  const data = points.length > 0 ? points : [0];
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = Math.max(max - min, 1);
  const w = 120;
  const h = 34;
  const coords = data.map((v, i) => [
    (i / Math.max(data.length - 1, 1)) * (w - 8) + 4,
    h - 4 - ((v - min) / span) * (h - 8),
  ] as const);
  const d = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-1 h-9 w-full" aria-hidden="true">
      <path
        d={d}
        fill="none"
        stroke="var(--dash-accent)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 2×2 Bento KPI grid. Every card carries a period label that matches its real data. */
export function KpiBentoGrid({ cards }: { cards: KpiBentoCard[] }) {
  return (
    <div id="staff-kpi-bento" className="grid grid-cols-2 gap-2.5">
      {cards.map((card) => {
        const toneCls = TONE_CLASS[card.tone ?? "lime"];
        const barTotal = card.channelBar?.total ?? 0;
        return (
          <section key={card.id} className="dash-kpi !p-3.5" aria-label={card.title}>
            <div className="flex items-start justify-between gap-2">
              <p className="dash-kpi-label leading-snug">{card.title}</p>
              <span className="dash-chip dash-chip-static shrink-0 !min-h-0 !px-2 !py-0.5 !text-[11px]">
                {card.periodLabel}
              </span>
            </div>
            <p className={`dash-kpi-value !text-[1.25rem] ${toneCls}`}>
              {card.valueThb == null ? "—" : baht(card.valueThb)}
            </p>
            {card.description && <p className="dash-kpi-sub !text-[11px]">{card.description}</p>}
            {card.channelBar && barTotal > 0 && (
              <div className="mt-1">
                <div className="dash-track flex !h-1.5">
                  {(["cash", "transfer", "other"] as const).map((ch) => {
                    const part = card.channelBar![ch];
                    if (part <= 0) return null;
                    return (
                      <span
                        key={ch}
                        className={`dash-fill !rounded-none ${CHANNEL_FILL[ch]}`}
                        style={{ width: `${(part / barTotal) * 100}%` }}
                      />
                    );
                  })}
                </div>
                <div className="dash-sub mt-1.5 flex flex-wrap gap-x-2.5 gap-y-0.5 !text-[11px]">
                  {(["cash", "transfer", "other"] as const).map((ch) => (
                    <span key={ch} className="inline-flex items-center gap-1">
                      <span
                        aria-hidden="true"
                        className={`size-1.5 rounded-full ${CHANNEL_CLASS[ch]}`}
                        style={{ backgroundColor: "currentColor" }}
                      />
                      {CHANNEL_LABEL[ch]} {baht(card.channelBar![ch])}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {card.sparklinePoints && <MiniSparkline points={card.sparklinePoints} />}
            {card.footer && <p className="dash-kpi-sub !text-[11px]">{card.footer}</p>}
          </section>
        );
      })}
    </div>
  );
}

/** Thumb-friendly quick actions: 4 short labels, never truncated. */
export function QuickActionsRow({
  onNavigate,
}: {
  onNavigate: (view: "pos" | "ledger" | "stock" | "shift") => void;
}) {
  const actions = [
    { view: "pos" as const, label: "ขาย/POS", icon: BRAND_ASSETS.ops_modern.pos_tablet, primary: true },
    { view: "ledger" as const, label: "ลงจ่าย", icon: BRAND_ASSETS.ops_modern.expense_out, primary: false },
    { view: "stock" as const, label: "ซื้อของ", icon: BRAND_ASSETS.ops_modern.stock_crate, primary: false },
    { view: "shift" as const, label: "ปิดกะ", icon: BRAND_ASSETS.ops_modern.shift_safe, primary: false },
  ];
  return (
    <div id="staff-quick-actions" className="grid grid-cols-4 gap-2">
      {actions.map((a) => (
        <button
          key={a.view}
          type="button"
          onClick={() => onNavigate(a.view)}
          className={`dash-quick-action ${a.primary ? "dash-btn-primary" : ""}`}
        >
          <img
            src={a.icon}
            alt=""
            aria-hidden="true"
            width={24}
            height={24}
            loading="lazy"
            decoding="async"
            className="size-6 shrink-0 object-contain"
          />
          <span>{a.label}</span>
        </button>
      ))}
    </div>
  );
}

export interface BillTicketItem {
  code: string;
  total: number;
  area?: string | null;
  at?: string;
}

/** Recent bills as a clean list; channel dot colors match the KPI channel bar. */
export function BillTicketList({ bills, onViewAll }: { bills: BillTicketItem[]; onViewAll: () => void }) {
  return (
    <section id="staff-bill-ticket-list" className="dash-card !p-3.5" aria-label="บิลล่าสุด">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="dash-title">บิลล่าสุด</h3>
        <button type="button" onClick={onViewAll} className="dash-btn dash-btn-sm dash-btn-ghost">
          ดูทั้งหมด
        </button>
      </div>
      {bills.length === 0 ? (
        <p className="dash-inset border-dashed px-4 py-5 text-center text-xs font-semibold dash-muted">
          ยังไม่มีบิล
        </p>
      ) : (
        <ul className="grid gap-2">
          {bills.map((bill) => {
            const channel = classifyOrderPayment(bill.area);
            return (
              <li key={bill.code} className="dash-row !min-h-12 !bg-[var(--dash-inset)]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full ${CHANNEL_CLASS[channel]}`}
                    style={{ backgroundColor: "currentColor" }}
                  />
                  <div className="min-w-0">
                    <p className="dash-num truncate text-[13px] font-bold">{bill.code}</p>
                    <p className="dash-sub !text-[11px]">{CHANNEL_LABEL[channel]}</p>
                  </div>
                </div>
                <p className="dash-num shrink-0 text-sm font-extrabold">{baht(bill.total)}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export interface ShiftCashReconcileProps {
  openingFloat: number;
  cashSalesIn: number;
  cashExpensesOut: number;
  counterWithdrawalsOut: number;
  /** expected cash computed by the server */
  cashExpected: number;
}

/**
 * closingCash = openingCash + cashSales + manualCashIn(included in cashSalesIn)
 *               - cashExpenses - withdrawals
 * Compares the shared equation against the server value and flags any mismatch.
 */
export function ShiftCashReconcile(p: ShiftCashReconcileProps) {
  const expected =
    p.openingFloat + p.cashSalesIn - p.cashExpensesOut - p.counterWithdrawalsOut;
  const discrepancy = Math.round(expected - p.cashExpected);
  const rows: [string, string][] = [
    ["ยอดเปิดเก๊ะ", baht(p.openingFloat)],
    ["+ รับเงินสดหน้าร้าน", baht(p.cashSalesIn)],
    ["- รายจ่ายเงินสด", baht(p.cashExpensesOut)],
    ["- เบิกเงินสดเคาน์เตอร์", baht(p.counterWithdrawalsOut)],
  ];
  return (
    <section id="staff-shift-cash-reconcile" className="dash-card !p-3.5" aria-label="กระทบยอดเงินสดปิดกะ">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="dash-title">กระทบยอดเงินสดกะปัจจุบัน</h3>
        <span className="dash-chip dash-chip-static !min-h-0 !px-2 !py-0.5 !text-[11px]">กะปัจจุบัน</span>
      </div>
      <dl className="grid gap-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-2">
            <dt className="dash-sub">{label}</dt>
            <dd className="dash-num text-[13px] font-bold">{value}</dd>
          </div>
        ))}
        <div className="dash-divider my-1" role="presentation" />
        <div className="flex items-center justify-between gap-2">
          <dt className="text-[13px] font-bold">เงินสดตามระบบควรมี</dt>
          <dd className="dash-num dash-income text-base font-extrabold">{baht(expected)}</dd>
        </div>
      </dl>
      {discrepancy !== 0 && (
        <p role="alert" className="dash-alert mt-3 rounded-lg px-2.5 py-2 text-xs font-semibold">
          ยอดไม่ตรงกับเซิร์ฟเวอร์ {discrepancy > 0 ? "+" : ""}
          {discrepancy.toLocaleString("th-TH")} บาท — กรุณาตรวจสอบ
        </p>
      )}
    </section>
  );
}
