import React, { type CSSProperties } from "react";
import { ChevronRight } from "@/components/staff/StaffLucide3DBridge";
import { classifyOrderPayment } from "@/lib/sales-totals";
import { AnimatedMoney } from "@/components/ui/animated-money";
import { StaffLiveEmpty } from "@/components/staff/staff-live-empty";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { fmtBillDateTime, parseStructuredBill } from "@/lib/bill-format";
import { classifyBillHistoryRow } from "@/lib/bill-history-groups";
import { resolveStaffBillMiniIcon, staffBillCategory } from "@/lib/staff-bill-icons";
import { BillMark } from "@/components/staff/bill-mark";
import { staffOpsDisplayText } from "@/lib/asset-map";
import type { FeedItem } from "@/lib/ledger-api";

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
  /** 3D mini icon from the brand pack that names the money bucket. */
  icon?: string;
  /** When set, the whole card acts as a themed button that triggers this action. */
  onSelect?: () => void;
}

const TONE_CLASS: Record<NonNullable<KpiBentoCard["tone"]>, string> = {
  lime: "is-accent",
  gold: "is-gold",
  sky: "is-info",
  emerald: "is-income",
};

const TONE_ZONE: Record<NonNullable<KpiBentoCard["tone"]>, string> = {
  lime: "sales",
  gold: "finance",
  sky: "ops",
  emerald: "finance",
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
  const hasData = data.some((v) => v > 0);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-1 h-9 w-full" aria-hidden="true">
      <path
        className={hasData ? "sf-spark-path" : "sf-spark-idle"}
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
      {cards.map((card, i) => {
        const toneCls = TONE_CLASS[card.tone ?? "lime"];
        const barTotal = card.channelBar?.total ?? 0;
        const cardTone = card.tone === "gold" ? "amber" : "emerald";
        return (
          <section
            key={card.id}
            className={`dash-kpi sf-reveal !p-3.5 ${card.onSelect ? "staff-hover-lift cursor-pointer transition duration-150 hover:border-[var(--dash-accent)] active:scale-[0.98]" : ""}`}
            data-tone={cardTone}
            data-zone={TONE_ZONE[card.tone ?? "lime"]}
            style={{ "--i": i } as CSSProperties}
            aria-label={card.title}
            {...(card.onSelect
              ? {
                  role: "button" as const,
                  tabIndex: 0,
                  onClick: card.onSelect,
                  onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      card.onSelect?.();
                    }
                  },
                }
              : {})}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="dash-kpi-label leading-snug">{card.title}</p>
              <span className="flex shrink-0 items-center gap-1">
                <span className="dash-chip dash-chip-static !min-h-0 !px-2 !py-0.5 !text-[11px]">
                  {card.periodLabel}
                </span>
                {card.onSelect && (
                  <ChevronRight size={14} aria-hidden="true" className="text-[var(--dash-accent)]" />
                )}
              </span>
            </div>
            <div className="sf-kpi-value-row">
              <p className={`dash-kpi-value !text-[1.25rem] ${toneCls}`}>
                {card.valueThb == null ? "—" : <AnimatedMoney value={card.valueThb} />}
              </p>
              {card.icon && (
                <img
                  src={card.icon}
                  alt=""
                  aria-hidden="true"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="sf-kpi-ico"
                />
              )}
            </div>
            {card.description && <p className="dash-kpi-sub !text-[11px]">{card.description}</p>}
            {card.channelBar &&
              (barTotal > 0 ? (
                <div className="mt-1">
                  <div className="dash-track flex !h-1.5">
                    {(["cash", "transfer", "other"] as const).map((ch, ci) => {
                      const part = card.channelBar![ch];
                      if (part <= 0) return null;
                      return (
                        <span
                          key={ch}
                          className={`dash-fill sf-bar-fill !rounded-none ${CHANNEL_FILL[ch]}`}
                          style={{ width: `${(part / barTotal) * 100}%`, "--i": ci } as CSSProperties}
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
              ) : (
                <div className="mt-1.5 grid gap-1.5">
                  <div className="dash-track !h-1.5">
                    <span className="sf-track-idle" />
                  </div>
                  <p className="dash-sub !text-[11px]">รอรับยอดแรกของกะ</p>
                </div>
              ))}
            {card.sparklinePoints && <MiniSparkline points={card.sparklinePoints} />}
            {card.footer && <p className="dash-kpi-sub !text-[11px]">{card.footer}</p>}
          </section>
        );
      })}
    </div>
  );
}

export interface BillTicketItem {
  code: string;
  total: number;
  area?: string | null;
  at?: string;
  note?: string | null;
  staffLabel?: string | null;
  vipTag?: string | null;
  items?: { id?: string; name: string; qty: number; price?: number }[];
  seqNo?: number;
}

function ticketFeedItem(bill: BillTicketItem): FeedItem {
  const channel = classifyOrderPayment(bill.area);
  const itemLine = (bill.items ?? [])
    .map((line) => `${line.name} ×${line.qty}`)
    .join(", ");
  return {
    key: bill.code,
    id: null,
    orderCode: bill.code,
    kind: "income",
    src: "order",
    amount: bill.total,
    label: `บิล ${bill.code}`,
    sub: [bill.area, itemLine || null, bill.note, bill.staffLabel ? `โดย ${bill.staffLabel}` : null]
      .filter(Boolean)
      .join(" · "),
    area: bill.area,
    note: bill.note,
    staffLabel: bill.staffLabel,
    vipTag: bill.vipTag,
    method: channel === "transfer" ? "qr" : channel === "cash" ? "cash" : "other",
    items: bill.items,
    at: bill.at ?? new Date(0).toISOString(),
    counted: true,
  };
}

/** Newest bills first. The coloured mark on each row says how it was paid. */
export function BillTicketList({
  bills,
  onViewAll,
  id = "staff-bill-ticket-list",
  layoutPreview = false,
}: {
  bills: BillTicketItem[];
  onViewAll: () => void;
  id?: string;
  layoutPreview?: boolean;
}) {
  const rows = bills
    .map((bill) => {
      const item = ticketFeedItem(bill);
      const parsed = parseStructuredBill(item);
      return { bill, parsed, kind: classifyBillHistoryRow(item, parsed) };
    })
    .sort(
      (a, b) =>
        (b.bill.at ?? "").localeCompare(a.bill.at ?? "") ||
        (b.bill.seqNo ?? 0) - (a.bill.seqNo ?? 0) ||
        a.bill.code.localeCompare(b.bill.code),
    );
  const today = (fmtBillDateTime(new Date().toISOString()) ?? "").split(" · ")[0];
  const open = () => {
    unlockSfx();
    playSfx("tap");
    onViewAll();
  };

  return (
    <section id={id} className="dash-card sf-latest-bills !p-3.5" aria-label="บิลล่าสุด">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="dash-title">บิลล่าสุด</h3>
        <button type="button" onClick={open} className="dash-btn dash-btn-sm dash-btn-ghost">
          ดูทั้งหมด
        </button>
      </div>
      {layoutPreview && (
        <p className="sf-latest-bill-preview-note" role="note">
          ตัวอย่างเลย์เอาต์ · ไม่ใช่บิลร้านจริง
        </p>
      )}
      {rows.length === 0 ? (
        <StaffLiveEmpty
          variant="ticket"
          title="ยังไม่มีบิลในกะนี้"
          hint="ปิดการขายครั้งแรกแล้วบิลจะไหลเข้าที่นี่ทันที"
        />
      ) : (
        <ul className="bm-list">
          {rows.map(({ bill, parsed, kind }) => {
            const [day, time] = (fmtBillDateTime(bill.at) ?? "").split(" · ");
            const categories = new Map(
              parsed.lines.flatMap((line) => {
                const category = staffBillCategory(line.rawName, line.id);
                return category ? [[category.id, category.label] as const] : [];
              }),
            );
            const facts = [
              parsed.actorName,
              parsed.memberName && `สมาชิก ${staffOpsDisplayText(parsed.memberName)}`,
              parsed.vipTag && `VIP ${staffOpsDisplayText(parsed.vipTag)}`,
              parsed.cleanRemark && staffOpsDisplayText(parsed.cleanRemark),
            ].filter(Boolean);
            return (
              <li key={bill.code}>
                <button type="button" className="bm-row" data-bill={kind} onClick={open}>
                  <BillMark kind={kind} />
                  <span className="bm-body">
                    {time && (
                      <span className="bm-when">
                        <b>{time}</b> {day === today ? `วันนี้ ${day.replace(/ \d{4}$/, "")}` : day}
                      </span>
                    )}
                    {categories.size > 0 && (
                      <span className="bm-cats">
                        {[...categories].map(([category, label]) => (
                          <span key={category} data-cat={category}>
                            {label}
                          </span>
                        ))}
                      </span>
                    )}
                    {parsed.lines.length === 0 && <span className="bm-item">{bill.code}</span>}
                    {parsed.lines.map((line, index) => (
                      <span key={`${line.rawName}-${index}`} className="bm-item">
                        <img
                          src={resolveStaffBillMiniIcon(line.rawName, line.id)}
                          alt=""
                          width={32}
                          height={32}
                          loading="lazy"
                          decoding="async"
                        />
                        <span>{staffOpsDisplayText(line.shortName)}</span>
                        <b>×{line.qty}</b>
                      </span>
                    ))}
                    <span className="bm-facts">{facts.join(" · ")}</span>
                  </span>
                  <span className="bm-sum">
                    <b>{baht(bill.total)}</b>
                    <small>{bill.seqNo ? `#${bill.seqNo}` : bill.code}</small>
                  </span>
                </button>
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
      <dl className="sf-reconcile grid gap-2">
        {rows.map(([label, value], i) => (
          <div
            key={label}
            className="sf-reveal flex items-center justify-between gap-2"
            style={{ "--i": i } as CSSProperties}
          >
            <dt className="dash-sub">{label}</dt>
            <dd className="dash-num text-[13px] font-bold">{value}</dd>
          </div>
        ))}
        <div className="dash-divider my-1" role="presentation" />
        <div
          className="sf-reveal flex items-center justify-between gap-2"
          style={{ "--i": rows.length } as CSSProperties}
        >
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
