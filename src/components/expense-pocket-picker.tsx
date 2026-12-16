import { useState } from "react";
import { ArrowLeftRight, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  ADVANCE_PAYERS,
  EXPENSE_POCKETS,
  advancePayerStyle,
  availableInPocket,
  computePocketSplit,
  pocketMeta,
  type ExpensePocket,
  type PocketBalances,
} from "@/lib/batch-constants";
import { BadgeIcon, type BadgeIconName } from "@/components/ui/badge-icon";
import { playSfx, unlockSfx } from "@/lib/sfx";

const baht = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;

export const EMPTY_POCKETS: PocketBalances = {
  counterCash: { available: 0, todayCashIn: 0, openingFloat: 0, todaySpent: 0 },
  workingCapital: {
    available: 0,
    totalFunded: 0,
    totalSpent: 0,
    transferInTotal: 0,
    transferInToday: 0,
    manualFunded: 0,
    sweepIn: 0,
    sweepDeducted: 0,
    transferSince: "",
  },
  advance: {
    pendingReimburse: 0,
    todayAdvance: 0,
    clearedTotal: 0,
    byPayer: [
      { payer: "นอต", pending: 0, today: 0, cleared: 0, count: 0 },
      { payer: "หนอน", pending: 0, today: 0, cleared: 0, count: 0 },
    ],
  },
};

export function ExpensePocketPicker({
  amount,
  balances,
  pocket1,
  pocket2,
  customP1,
  advancedBy = "นอต",
  onAdvancedByChange,
  onChange,
  compact = false,
}: {
  amount: number;
  balances: PocketBalances;
  pocket1: ExpensePocket;
  pocket2: ExpensePocket | null;
  customP1: string;
  advancedBy?: string;
  onAdvancedByChange?: (payer: string) => void;
  onChange: (next: { pocket1: ExpensePocket; pocket2: ExpensePocket | null; customP1: string }) => void;
  compact?: boolean;
}) {
  const [customPayerMode, setCustomPayerMode] = useState(
    Boolean(advancedBy && !(ADVANCE_PAYERS as readonly string[]).includes(advancedBy)),
  );
  const p1Parsed = customP1.trim() !== "" ? Number(customP1) : null;
  const split = computePocketSplit(amount, pocket1, pocket2, balances, p1Parsed);
  const avail1 = availableInPocket(pocket1, balances);
  const isSplitOn = pocket2 !== null;
  const usesAdvance = pocket1 === "advance" || pocket2 === "advance";

  const suggestSplit = () => {
    const fallback2: ExpensePocket =
      pocket1 === "counter_cash"
        ? balances.workingCapital.available >= Math.max(0, amount - avail1)
          ? "working_capital"
          : "advance"
        : pocket1 === "working_capital"
          ? balances.counterCash.available >= Math.max(0, amount - avail1)
            ? "counter_cash"
            : "advance"
          : "counter_cash";
    const capP1 = Number.isFinite(avail1) ? Math.min(amount || 0, avail1) : Math.round((amount || 0) / 2);
    onChange({
      pocket1,
      pocket2: fallback2,
      customP1: capP1 > 0 ? String(capP1) : "",
    });
  };

  return (
    <div
      className={`grid gap-2.5 rounded-2xl border border-[#00A651]/30 bg-[#07100B] ${compact ? "p-3" : "p-3.5"}`}
      id="expense-pocket-picker"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[11px] font-extrabold text-white">
          2. เลือกกระเป๋าเงินที่จ่าย (สัมพันธ์ตามยอดที่มีจริง)
        </span>
        <button
          type="button"
          id="toggle-dual-pocket"
          onClick={() => {
            unlockSfx();
            playSfx("filter");
            if (isSplitOn) {
              onChange({ pocket1, pocket2: null, customP1: "" });
            } else {
              suggestSplit();
            }
          }}
          className={`inline-flex min-h-[32px] items-center gap-1 rounded-xl border px-2.5 py-0.5 text-[11px] font-extrabold transition active:scale-95 ${
            isSplitOn
              ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
              : "border-[#FFC400]/40 bg-[#14231A] text-[#FFC400] hover:border-[#FFC400]/75 hover:bg-[#1B3024]"
          }`}
        >
          <ArrowLeftRight size={11} /> {isSplitOn ? "กำลังจ่ายผสม 2 ส่วน" : "จ่ายผสม 2 ส่วน"}
        </button>
      </div>

      {/* Pocket 1 Segmented Pills */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {EXPENSE_POCKETS.map((p) => {
          const on = pocket1 === p.key;
          const avail = availableInPocket(p.key, balances);
          const availTxt =
            p.key === "advance" ? `ค้าง ${baht(balances.advance.pendingReimburse)}` : `มี ${baht(avail)}`;
          return (
            <button
              key={p.key}
              type="button"
              id={`pocket1-${p.key}`}
              onClick={() => {
                unlockSfx();
                playSfx("filter");
                const nextP2 =
                  pocket2 === p.key ? (p.key === "counter_cash" ? "working_capital" : "counter_cash") : pocket2;
                onChange({ pocket1: p.key, pocket2: nextP2, customP1: "" });
              }}
              className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-extrabold transition active:scale-[0.98] ${
                on
                  ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                  : "border-[#00A651]/30 bg-[#14231A] text-white hover:border-[#00A651]/65 hover:bg-[#1B3024]"
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <BadgeIcon name={p.icon as BadgeIconName} size="xs" />
                <span className="truncate">{p.short}</span>
              </span>
              <span
                className={`shrink-0 font-mono text-[10px] tabular-nums ${on ? "font-black text-[#050816]" : "text-[#94A3B8]"}`}
              >
                {availTxt}
              </span>
            </button>
          );
        })}
      </div>

      {/* Advance Payer Selector (นอต vs หนอน) whenever สำรองจ่าย is chosen */}
      {usesAdvance && onAdvancedByChange && (
        <div
          id="advance-payer-selector"
          className="grid gap-2 rounded-xl border border-[#38BDF8]/40 bg-[#081722] p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#7DD3FC]">
              <BadgeIcon name="ui-verify" size="xs" />
              เลือกผู้สำรองจ่าย (แยกชัดเจนเพื่อตามคืนย้อนหลัง)
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${advancePayerStyle(advancedBy).badgeCls}`}>
              โดย: {advancedBy?.trim() || "กรุณาเลือก"}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ADVANCE_PAYERS.map((payer) => {
              const active = !customPayerMode && advancedBy === payer;
              const stats = balances.advance.byPayer?.find((x) => x.payer === payer);
              const isNot = payer === "นอต";
              return (
                <button
                  key={payer}
                  type="button"
                  id={`advance-payer-${payer}`}
                  onClick={() => {
                    unlockSfx();
                    playSfx("filter");
                    setCustomPayerMode(false);
                    onAdvancedByChange(payer);
                  }}
                  className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-2.5 py-1.5 text-center transition active:scale-[0.98] ${
                    active
                      ? isNot
                        ? "border-[#38BDF8] bg-[#38BDF8] text-[#050816]"
                        : "border-[#C084FC] bg-[#C084FC] text-[#050816]"
                      : isNot
                        ? "border-[#38BDF8]/40 bg-[#0D2231] text-[#7DD3FC] hover:bg-[#133045]"
                        : "border-[#C084FC]/40 bg-[#1E132B] text-[#E9D5FF] hover:bg-[#2A1B3D]"
                  }`}
                >
                  <span className="text-xs font-black">สำรองโดย {payer}</span>
                  <span className={`font-sans text-[10px] tabular-nums ${active ? "font-extrabold text-[#050816]" : "opacity-80"}`}>
                    ค้าง {baht(stats?.pending ?? 0)}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              id="advance-payer-custom-toggle"
              onClick={() => {
                unlockSfx();
                playSfx("filter");
                setCustomPayerMode(true);
                if ((ADVANCE_PAYERS as readonly string[]).includes(advancedBy)) {
                  onAdvancedByChange("");
                }
              }}
              className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition active:scale-[0.98] ${
                customPayerMode
                  ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
                  : "border-white/15 bg-[#14231A] text-[#94A3B8] hover:text-white"
              }`}
            >
              <span>ชื่ออื่น</span>
              <span className={`text-[10px] ${customPayerMode ? "text-[#050816]" : "text-[#94A3B8]"}`}>พิมพ์เอง</span>
            </button>
          </div>
          {customPayerMode && (
            <input
              type="text"
              id="advance-payer-custom-input"
              value={advancedBy}
              onChange={(e) => onAdvancedByChange(e.target.value)}
              placeholder="ระบุชื่อผู้สำรองจ่าย..."
              maxLength={40}
              className="min-h-[40px] rounded-xl border border-[#FFC400]/50 bg-[#060B08] px-3 text-sm font-bold text-white focus:border-[#A6FF00] focus:outline-none"
            />
          )}
        </div>
      )}

      {/* Dual-Pocket Split Controls */}
      {isSplitOn && (
        <div className="grid gap-2.5 rounded-xl border border-[#FFC400]/35 bg-[#0C1510] p-3 text-xs">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="grid gap-1 text-[11px] font-bold text-[#94A3B8]">
              <span>
                ส่วนที่ 1: {pocketMeta(pocket1).label} (สูงสุด{" "}
                {Number.isFinite(avail1) ? baht(split.maxPocket1) : baht(amount)})
              </span>
              <input
                type="number"
                min={0}
                max={split.maxPocket1}
                id="pocket1-split-amount"
                value={customP1 !== "" ? customP1 : String(split.pocket1Amount)}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === "") {
                    onChange({ pocket1, pocket2, customP1: "" });
                    return;
                  }
                  const n = Math.max(0, Math.min(split.maxPocket1, Number(raw) || 0));
                  onChange({ pocket1, pocket2, customP1: String(n) });
                }}
                className="min-h-10 rounded-lg border border-[var(--fy-border)] bg-[#060B08] px-2.5 font-mono text-base font-extrabold text-[#FFC400] focus:border-[#A6FF00] focus:outline-none sm:text-xs"
              />
            </label>

            <div className="grid gap-1 text-[11px] font-bold text-[#94A3B8]">
              <span>
                ส่วนที่ 2 (ยอดส่วนต่างอัตโนมัติ): <b className="font-sans tabular-nums text-[#FFC400]">{baht(split.pocket2Amount)}</b>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_POCKETS.filter((p) => p.key !== pocket1).map((p) => {
                  const on = pocket2 === p.key;
                  const av = availableInPocket(p.key, balances);
                  return (
                    <button
                      key={p.key}
                      type="button"
                      id={`pocket2-${p.key}`}
                      onClick={() => onChange({ pocket1, pocket2: p.key, customP1 })}
                      className={`min-h-[38px] flex-1 rounded-lg border px-2.5 py-2 text-[11px] font-extrabold transition ${
                        on
                          ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
                          : "border-[#00A651]/25 bg-[#14231A] text-white"
                      }`}
                    >
                      {p.short} {Number.isFinite(av) ? `(${baht(av)})` : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Correlated Balance Math Readout */}
      {amount > 0 && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
            split.isValid
              ? "bg-emerald-500/12 text-emerald-200"
              : "bg-rose-500/15 text-rose-200"
          }`}
        >
          <span className="inline-flex items-center gap-1">
            {split.isValid ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {split.isValid ? (
              split.pocket2 ? (
                <>
                  สัมพันธ์ยอดจ่าย {baht(amount)}: {pocketMeta(split.pocket1).short} {baht(split.pocket1Amount)} +{" "}
                  {pocketMeta(split.pocket2).short} {baht(split.pocket2Amount)}
                  {usesAdvance && advancedBy ? ` (สำรองโดย ${advancedBy})` : ""}
                </>
              ) : (
                <>
                  หัก {pocketMeta(split.pocket1).label} {baht(split.pocket1Amount)}
                  {split.pocket1 === "advance" && advancedBy ? ` · สำรองโดย ${advancedBy}` : ""} · คงเหลือหลังจ่าย{" "}
                  {split.pocket1 === "advance" ? `ค้างคืน ${baht(split.avail1After)}` : baht(split.avail1After)}
                </>
              )
            ) : (
              <>
                ยอด{pocketMeta(split.pocket2 ?? split.pocket1).label}ไม่พอจ่าย (ขาดอีก {baht(split.shortfall)})
              </>
            )}
          </span>
          {!split.isValid && (
            <button
              type="button"
              onClick={suggestSplit}
              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-rose-700"
            >
              แบ่งจ่ายผสม 2 ส่วนให้พอดี
            </button>
          )}
        </div>
      )}
    </div>
  );
}
