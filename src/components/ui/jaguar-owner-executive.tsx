import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Calculator, CheckCircle2, ChevronDown, ChevronUp, Loader2, Lock } from "lucide-react";
import {
  staffCloseShift,
  staffShiftSummary,
  type OrderView,
  type ShiftSummary,
  type StaffDashboardData,
} from "@/lib/ops-api";
import type { FeedItem } from "@/lib/ledger-api";
import type { LegacyOwnerView } from "@/lib/staff-views";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { readStaffSession, STAFF_EVENT } from "@/components/staff-gate";
import { TransactionHistoryList, type TxEditPayload } from "@/components/ui/transaction-history";
import { BrandPngButton } from "@/components/ui/brand-locked-assets";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import { SalesAnalysisPanel } from "@/components/ui/sales-analysis-panel";
import { FastCashCounter, type DenomCounts } from "@/components/ui/thai-cash";
import { advancePayerStyle, type PocketBalances } from "@/lib/batch-constants";

export type StaffToast = { msg: string; error?: boolean } | null;

export interface JaguarOwnerExecutiveProps {
  isOwner?: boolean;
  theme?: "dark" | "light";
  dash: StaffDashboardData | null;
  orders: OrderView[];
  completionPct: number;
  maxBar: number;
  pockets?: PocketBalances | null;
  onOpenQuickWorkingCapital?: () => void;
  onViewChange: (v: LegacyOwnerView) => void;
  onPickMember: (code: string) => void;
  onExportCsv: () => void;
  onRequestOwnerUnlock?: () => void;
  onEditOrder?: (payload: TxEditPayload) => Promise<void>;
  token?: string;
  setToast?: (t: StaffToast) => void;
  onError?: (e: unknown) => void;
}

export function JaguarOwnerExecutive({
  isOwner = true,
  dash,
  orders,
  pockets,
  onOpenQuickWorkingCapital,
  onViewChange,
  onExportCsv,
  onRequestOwnerUnlock,
  onEditOrder,
  token,
  setToast,
  onError,
}: JaguarOwnerExecutiveProps) {
  const [fallbackToken, setFallbackToken] = useState<string>("");
  const [shiftSum, setShiftSum] = useState<ShiftSummary | null>(null);
  const [quickCounted, setQuickCounted] = useState<string>("");
  const [quickSafe, setQuickSafe] = useState<string>("0");
  const [quickDenoms, setQuickDenoms] = useState<DenomCounts>({});
  const [showQuickDenoms, setShowQuickDenoms] = useState<boolean>(false);
  const [closingBusy, setClosingBusy] = useState<boolean>(false);

  useEffect(() => {
    if (token !== undefined) return;
    const sync = () => setFallbackToken(readStaffSession()?.token ?? "");
    sync();
    window.addEventListener(STAFF_EVENT, sync);
    return () => window.removeEventListener(STAFF_EVENT, sync);
  }, [token]);

  const effectiveToken = token !== undefined ? token : fallbackToken;

  const loadQuickShift = useCallback(async () => {
    if (!effectiveToken) return;
    try {
      const s = await staffShiftSummary({ data: { token: effectiveToken } });
      setShiftSum(s);
      setQuickCounted((cur) => (cur === "" ? String(s.cashExpected) : cur));
    } catch {
      /* non-fatal on overview */
    }
  }, [effectiveToken]);

  useEffect(() => {
    void loadQuickShift();
  }, [loadQuickShift]);

  const validOrders = useMemo(
    () => orders.filter((o) => o.status !== "cancelled"),
    [orders],
  );

  const navigate = (view: LegacyOwnerView) => {
    playSfx("tap");
    onViewChange(view);
  };

  const expectedCash = shiftSum?.cashExpected ?? Math.round(pockets?.counterCash.available ?? 0);
  const countedCashNum =
    quickCounted === "" ? expectedCash : Math.max(0, Math.floor(Number(quickCounted) || 0));
  const cashDiff = countedCashNum - expectedCash;
  const safeTransferNum = Math.min(countedCashNum, Math.max(0, Math.floor(Number(quickSafe) || 0)));
  const nextFloatNum = Math.max(0, countedCashNum - safeTransferNum);

  const handleQuickCloseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveToken || closingBusy) return;
    unlockSfx();
    setClosingBusy(true);
    try {
      const rec = await staffCloseShift({
        data: {
          token: effectiveToken,
          cashCounted: countedCashNum,
          safeTransferAmount: safeTransferNum,
        },
      });
      playSfx("shiftClose");
      setQuickDenoms({});
      setShowQuickDenoms(false);
      setQuickSafe("0");
      setToast?.({
        msg:
          rec.safeTransferAmount > 0
            ? `ปิดกะ #${rec.id} เรียบร้อย · ส่งเซฟ ฿${rec.safeTransferAmount.toLocaleString("th-TH")} · ตั้งต้นกะหน้า ฿${rec.nextOpeningFloat.toLocaleString("th-TH")}`
            : `ปิดกะ #${rec.id} เรียบร้อย · ตั้งต้นกะหน้า ฿${rec.nextOpeningFloat.toLocaleString("th-TH")}`,
      });
      const fresh = await staffShiftSummary({ data: { token: effectiveToken } });
      setShiftSum(fresh);
      setQuickCounted(String(fresh.cashExpected));
    } catch (err) {
      onError?.(err);
    } finally {
      setClosingBusy(false);
    }
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3.5" id="staff-dash-panel">
      {!isOwner && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FFC400]/28 bg-[#0D1F10] px-4 py-2.5 text-xs"
          id="dash-staff-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFC400]">
            <CheckCircle2 size={14} /> โหมดพนักงาน · ดูยอดขายและวิเคราะห์สต็อกได้ครบทุกหมวด
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[#94A3B8]">
              <Lock size={11} /> แก้ไขยอดบิลเฉพาะเจ้าของร้าน
            </span>
            {onRequestOwnerUnlock && (
              <BrandPngButton
                id="dash-enable-write-btn"
                asset="enable-write"
                size="xs"
                ariaLabel="ปลดล็อกสิทธิ์เจ้าของร้าน (ENABLE WRITE)"
                onClick={onRequestOwnerUnlock}
              />
            )}
          </div>
        </div>
      )}

      {/* Clean Compact Executive Header + 3 Primary Actions */}
      <MedallionSectionHeader
        domain="sales"
        icon="/icons/3d/staff-chart.webp"
        title="ภาพรวม & วิเคราะห์ยอดขาย JAGUAR SPK"
        subtitle={
          dash
            ? `ส่งสำเร็จ ${dash.todayDelivered} บิล${dash.activeOrders > 0 ? ` · ค้าง ${dash.activeOrders} บิล` : ""} · สมาชิก ${dash.totalMembers.toLocaleString("th-TH")} คน`
            : "สรุปกระเป๋าเงินสด พักทุน และยอดขายรายสินค้าแบบเรียลไทม์"
        }
        actions={
          <>
            <button
              type="button"
              id="dash-quick-close-shift"
              onClick={() => navigate("shift")}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FFC400] px-3.5 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95"
            >
              <BadgeIcon name="staff-cashbox" size="xs" />
              <span>หน้าปิดกะ</span>
            </button>
            <button
              type="button"
              id="dash-goto-ledger"
              onClick={() => navigate("ledger")}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#00A651]/28 bg-[#112615] px-3 text-xs font-bold text-white transition hover:border-[#00A651]/55 active:scale-95"
            >
              <BadgeIcon name="ui-ledger" size="xs" />
              <span>บัญชี &amp; พักทุน</span>
            </button>
            <button
              type="button"
              id="dash-export-csv"
              onClick={() => {
                playSfx("save");
                onExportCsv();
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#00A651]/28 bg-[#112615] px-3 text-xs font-bold text-white transition hover:border-[#00A651]/55 active:scale-95"
            >
              <BadgeIcon name="ui-export" size="xs" />
              <span>ส่งออก CSV</span>
            </button>
          </>
        }
      />

      {/* 3 Live Money Pockets (Flat #0D1F10 Cards with Subtle 1px Emerald Border) */}
      {pockets && (
        <section
          id="dash-daily-pulse"
          aria-label="สรุปกระเป๋าเงินประจำวันแบบด่วน"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
        >
          <button
            type="button"
            id="dash-pulse-cash"
            onClick={() => navigate("shift")}
            className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#00A651]/28 bg-[#0D1F10] p-3.5 pl-4 text-left transition hover:border-[#00A651]/60 active:scale-[0.99]"
          >
            <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-1 rounded-r-full bg-[#00A651]" />
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                <BadgeIcon name="ui-cash" size="2xs" />
                เงินสดในเก๊ะกะนี้
              </span>
              <p className="mt-1 font-mono text-2xl font-black tabular-nums text-[#00A651]">
                ฿{Math.round(pockets.counterCash.available).toLocaleString("th-TH")}
              </p>
              <span className="text-[10px] text-[#94A3B8]">
                เปิดเก๊ะ ฿{Math.round(pockets.counterCash.openingFloat).toLocaleString("th-TH")} · แตะเพื่อปิดกะ
              </span>
            </div>
            <BadgeIcon name="staff-cashbox" size="lg" />
          </button>

          <button
            type="button"
            id="dash-pulse-wc"
            onClick={() => {
              playSfx("drawerOpen");
              if (onOpenQuickWorkingCapital) onOpenQuickWorkingCapital();
              else navigate("ledger");
            }}
            className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#00A651]/28 bg-[#0D1F10] p-3.5 pl-4 text-left transition hover:border-[#FFC400]/55 active:scale-[0.99]"
          >
            <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-1 rounded-r-full bg-[#FFC400]" />
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#FFC400]">
                <BadgeIcon name="ui-qr-scan" size="2xs" />
                เงินพักทุน (โอนเข้าอัตโนมัติ)
              </span>
              <p className="mt-1 font-mono text-2xl font-black tabular-nums text-[#FFC400]">
                ฿{Math.round(pockets.workingCapital.available).toLocaleString("th-TH")}
              </p>
              <span className="text-[10px] text-[#94A3B8]">
                โอนวันนี้ <b className="text-[#38BDF8]">+฿{Math.round(pockets.workingCapital.transferInToday).toLocaleString("th-TH")}</b> · แตะดูรายการ
              </span>
            </div>
            <BadgeIcon name="ui-qr-scan" size="lg" />
          </button>

          <button
            type="button"
            id="dash-pulse-advance"
            onClick={() => navigate("ledger")}
            className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#00A651]/28 bg-[#0D1F10] p-3.5 pl-4 text-left transition hover:border-violet-400/55 active:scale-[0.99]"
          >
            <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-1 rounded-r-full bg-violet-400" />
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-violet-300">
                <BadgeIcon name="ui-ledger" size="2xs" />
                สำรองจ่ายค้างคืน (นอต / หนอน)
              </span>
              <p className="mt-1 font-mono text-2xl font-black tabular-nums text-violet-300">
                ฿{Math.round(pockets.advance.pendingReimburse).toLocaleString("th-TH")}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                {pockets.advance.byPayer.slice(0, 2).map((bp) => {
                  const st = advancePayerStyle(bp.payer);
                  return (
                    <span
                      key={bp.payer}
                      className={`rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-bold ${st.badgeCls}`}
                    >
                      {bp.payer}: ฿{Math.round(bp.pending).toLocaleString("th-TH")}
                    </span>
                  );
                })}
              </div>
            </div>
            <BadgeIcon name="ui-shift" size="lg" />
          </button>
        </section>
      )}

      {/* Centerpiece Time-Range Analytics & Native-Unit Product Breakdown */}
      {effectiveToken && (
        <SalesAnalysisPanel
          token={effectiveToken}
          isOwner={isOwner}
          setToast={setToast}
          onError={onError}
        />
      )}

      {/* Compact Quick Shift-Closing Box (Matches Mobile Mockup 2: Reconcile + Expandable Denom Counter + 1-Click #A6FF00 Confirm) */}
      {effectiveToken && (
        <form
          onSubmit={handleQuickCloseSubmit}
          id="dash-quick-shift-box"
          className="grid gap-3 rounded-2xl border border-[#00A651]/28 bg-[#0D1F10] p-3.5 sm:p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BadgeIcon name="staff-cashbox" size="sm" />
              <div>
                <h2 className="font-display text-sm font-extrabold text-white">
                  สรุปปิดกะ &amp; นับเงินสดด่วน
                </h2>
                <p className="text-[11px] text-[#94A3B8]">
                  กระทบยอดเงินสดในเก๊ะ ตัดยอดเข้าเซฟ และกดปิดกะได้ทันที
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("shift")}
              className="rounded-lg border border-[#00A651]/25 bg-[#050816] px-2.5 py-1 text-[11px] font-bold text-[#94A3B8] transition hover:text-white"
            >
              เปิดหน้าปิดกะเต็มรูปแบบ ›
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#00A651]/20 bg-[#050816] p-2.5">
            <div>
              <span className="block text-[10px] font-semibold text-[#94A3B8]">ตามระบบควรมี</span>
              <span className="font-mono text-base font-black tabular-nums text-white sm:text-lg">
                ฿{expectedCash.toLocaleString("th-TH")}
              </span>
            </div>
            <label className="border-x border-[#00A651]/18 px-2">
              <span className="block text-[10px] font-bold text-[#A6FF00]">นับได้จริง (฿)</span>
              <input
                type="number"
                min={0}
                max={1000000}
                aria-label="เงินสดที่นับได้จริงในเก๊ะ"
                value={quickCounted}
                onChange={(e) => {
                  setQuickCounted(e.target.value);
                  setQuickDenoms({});
                }}
                className="mt-0.5 w-full bg-transparent font-mono text-base font-black tabular-nums text-white focus:outline-none sm:text-lg"
              />
            </label>
            <div className="pl-1">
              <span className="block text-[10px] font-semibold text-[#94A3B8]">ส่วนต่าง</span>
              <span
                className={`font-mono text-sm font-black tabular-nums sm:text-base ${
                  cashDiff === 0
                    ? "text-[#00A651]"
                    : cashDiff > 0
                      ? "text-[#FFC400]"
                      : "text-rose-400"
                }`}
              >
                {cashDiff === 0
                  ? "฿0 / ลงตัว"
                  : cashDiff > 0
                    ? `+฿${cashDiff.toLocaleString("th-TH")}`
                    : `−฿${Math.abs(cashDiff).toLocaleString("th-TH")}`}
              </span>
            </div>
          </div>

          {/* Collapsible 'นับแบงก์ละเอียด (ธนบัตร/เหรียญ)' Bar */}
          <button
            type="button"
            aria-expanded={showQuickDenoms}
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              setShowQuickDenoms((v) => !v);
            }}
            className="flex min-h-[40px] w-full items-center justify-between rounded-xl border border-[#00A651]/25 bg-[#050816] px-3.5 text-xs font-bold text-white transition hover:border-[#00A651]/50"
          >
            <span className="inline-flex items-center gap-2">
              <Calculator size={14} className="text-[#A6FF00]" />
              <span>นับแบงก์ละเอียด (ธนบัตร/เหรียญ)</span>
            </span>
            {showQuickDenoms ? <ChevronUp size={15} className="text-[#94A3B8]" /> : <ChevronDown size={15} className="text-[#94A3B8]" />}
          </button>

          {showQuickDenoms && (
            <FastCashCounter
              counts={quickDenoms}
              targetAmount={expectedCash}
              title="คัดแบงก์ & เหรียญในเคาน์เตอร์"
              onChange={(next, sumBaht) => {
                setQuickDenoms(next);
                setQuickCounted(String(sumBaht));
              }}
            />
          )}

          {/* Safe Transfer vs Next Shift Float Row */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center">
            <div className="flex flex-wrap items-center gap-1.5 sm:col-span-5">
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setQuickSafe(String(Math.max(0, countedCashNum - 200)));
                }}
                className="min-h-[34px] rounded-lg border border-[#FFC400]/35 bg-[#050816] px-2.5 text-[11px] font-bold text-[#FFC400] transition hover:bg-[#112615]"
              >
                เหลือทอน ฿200
              </button>
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setQuickSafe(String(Math.max(0, countedCashNum - 500)));
                }}
                className="min-h-[34px] rounded-lg border border-[#00A651]/25 bg-[#050816] px-2.5 text-[11px] font-bold text-white transition hover:bg-[#112615]"
              >
                เหลือทอน ฿500
              </button>
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setQuickSafe("0");
                }}
                className="min-h-[34px] rounded-lg border border-[#00A651]/25 bg-[#050816] px-2.5 text-[11px] font-bold text-[#94A3B8] transition hover:text-white"
              >
                ไม่ตัดเซฟ
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#00A651]/20 bg-[#050816] px-3 py-2 text-xs sm:col-span-7">
              <div>
                <span className="block text-[10px] text-[#94A3B8]">นำส่งเซฟเจ้าของ</span>
                <span className="font-mono text-sm font-black tabular-nums text-[#FFC400]">
                  ฿{safeTransferNum.toLocaleString("th-TH")}
                </span>
              </div>
              <div className="border-l border-[#00A651]/18 pl-3">
                <span className="block text-[10px] text-[#94A3B8]">คงเหลือทอนกะถัดไป</span>
                <span className="font-mono text-sm font-black tabular-nums text-[#A6FF00]">
                  ฿{nextFloatNum.toLocaleString("th-TH")}
                </span>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={closingBusy}
            id="dash-quick-shift-submit"
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#A6FF00] px-5 text-sm font-extrabold text-[#050816] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-45"
          >
            {closingBusy ? <Loader2 size={16} className="animate-spin" /> : <BadgeIcon name="ui-verify" size="xs" />}
            <span>
              ยืนยันปิดกะ{safeTransferNum > 0 ? ` · ส่งเซฟ ฿${safeTransferNum.toLocaleString("th-TH")}` : ""}
            </span>
          </button>
        </form>
      )}

      {/* Clean Single-Border Recent Bills */}
      <TransactionHistoryList
        title="ประวัติรายการล่าสุด"
        emptyText="ยังไม่มีรายการบิลขายในระบบ"
        canEdit={isOwner}
        onEdit={isOwner ? onEditOrder : undefined}
        items={validOrders.slice(0, 20).map<FeedItem>((o) => ({
          key: `exec-o-${o.id}`,
          id: null,
          orderCode: o.orderCode,
          kind: "income",
          src: "order",
          amount: o.total,
          area: o.area,
          note: o.note,
          label: o.orderCode,
          sub: [
            o.items.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(", "),
            o.note ?? null,
            o.staffLabel ? `โดย ${o.staffLabel}` : null,
          ]
            .filter(Boolean)
            .join(" · "),
          at: o.createdAt,
          counted: true,
        }))}
      />
    </div>
  );
}
