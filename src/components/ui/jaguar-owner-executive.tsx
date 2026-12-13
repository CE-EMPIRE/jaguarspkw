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
import { FinanceControlModal, type FinanceControlTab } from "@/components/ui/finance-control-modal";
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
  onPocketsUpdated?: (p: PocketBalances) => void;
  onOpenQuickWorkingCapital?: () => void;
  onViewChange: (v: LegacyOwnerView) => void;
  onPickMember: (code: string) => void;
  onExportCsv: () => void;
  onRequestOwnerUnlock?: () => void;
  onEditOrder?: (payload: TxEditPayload) => Promise<void>;
  token?: string;
  staffName?: string;
  setToast?: (t: StaffToast) => void;
  onError?: (e: unknown) => void;
}

export function JaguarOwnerExecutive({
  isOwner = true,
  dash,
  orders,
  pockets: propPockets,
  onPocketsUpdated,
  onOpenQuickWorkingCapital,
  onViewChange,
  onExportCsv,
  onRequestOwnerUnlock,
  onEditOrder,
  token,
  staffName = "พนักงานหน้าร้าน",
  setToast,
  onError,
}: JaguarOwnerExecutiveProps) {
  const [fallbackToken, setFallbackToken] = useState<string>("");
  const [localPockets, setLocalPockets] = useState<PocketBalances | null>(propPockets ?? null);
  const [financeModalTab, setFinanceModalTab] = useState<FinanceControlTab | null>(null);
  const [shiftSum, setShiftSum] = useState<ShiftSummary | null>(null);
  const [quickCounted, setQuickCounted] = useState<string>("");
  const [quickSafe, setQuickSafe] = useState<string>("0");
  const [quickDenoms, setQuickDenoms] = useState<DenomCounts>({});
  const [showQuickDenoms, setShowQuickDenoms] = useState<boolean>(false);
  const [closingBusy, setClosingBusy] = useState<boolean>(false);

  useEffect(() => {
    if (propPockets) setLocalPockets(propPockets);
  }, [propPockets]);

  const pockets = localPockets ?? propPockets ?? null;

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

  const openFinance = (tab: FinanceControlTab) => {
    unlockSfx();
    playSfx("drawerOpen");
    setFinanceModalTab(tab);
  };

  const stdFloat = pockets?.config?.defaultOpeningFloat ?? shiftSum?.defaultOpeningFloat ?? 200;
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
          staffLabel: staffName,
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
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-amber-50/80 px-4 py-2.5 text-xs"
          id="dash-staff-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-900">
            <CheckCircle2 size={14} /> โหมดพนักงานหน้าร้าน · รับเงินสด–เงินโอน จัดการเซฟ สำรองทุน และแคชเชียร์ได้ครบในที่เดียว
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
              <Lock size={11} /> แก้ไขบิลย้อนหลังเฉพาะเจ้าของร้าน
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

      {/* Clean Compact Executive Header + Self-Service Finance Controls */}
      <MedallionSectionHeader
        domain="sales"
        icon="/icons/3d/staff-chart.webp"
        title="ภาพรวมหน้าร้าน & ศูนย์ควบคุมการเงิน JAGUAR SPK"
        subtitle={
          dash
            ? `ขายหน้าร้านวันนี้ ${dash.todayDelivered} บิล (รับเงินสด & เงินโอน)${dash.activeOrders > 0 ? ` · รอดำเนินการ ${dash.activeOrders} บิล` : ""} · สมาชิก ${dash.totalMembers.toLocaleString("th-TH")} คน`
            : "ธุรกิจหน้าร้านรับเฉพาะเงินสดและเงินโอน — ตั้งค่าเซฟ สำรองทุน และแคชเชียร์ได้เองตลอดเวลา"
        }
        actions={
          <>
            <button
              type="button"
              id="dash-open-finance-setup"
              onClick={() => openFinance("setup")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#00A651] bg-[#A6FF00] px-3.5 text-xs font-black text-[#0A1F14] shadow-2xs transition hover:brightness-105 active:scale-95"
            >
              <BadgeIcon name="fin-setup" size="xs" />
              <span>ตั้งต้น/แก้ยอดการเงิน</span>
            </button>
            <button
              type="button"
              id="dash-quick-close-shift"
              onClick={() => navigate("shift")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-100 px-3.5 text-xs font-extrabold text-amber-950 transition hover:bg-amber-200 active:scale-95"
            >
              <BadgeIcon name="staff-cashbox" size="xs" />
              <span>หน้าปิดกะ</span>
            </button>
            <button
              type="button"
              id="dash-goto-ledger"
              onClick={() => navigate("ledger")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-600/25 bg-white px-3 text-xs font-extrabold text-[#0A1F14] transition hover:border-emerald-600/60 active:scale-95"
            >
              <BadgeIcon name="ui-ledger" size="xs" />
              <span>บัญชีรับ–จ่าย</span>
            </button>
            <button
              type="button"
              id="dash-export-csv"
              onClick={() => {
                playSfx("save");
                onExportCsv();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-600/25 bg-white px-3 text-xs font-extrabold text-[#0A1F14] transition hover:border-emerald-600/60 active:scale-95"
            >
              <BadgeIcon name="ui-export" size="xs" />
              <span>ส่งออก CSV</span>
            </button>
          </>
        }
      />

      {/* 4 Self-Service Financial Cards: ตู้เซฟ · สำรองทุน · แคชเชียร์ · สำรองจ่าย */}
      {pockets && (
        <section
          id="dash-daily-pulse"
          aria-label="ศูนย์ควบคุมเงินในเซฟ สำรองทุน และแคชเชียร์หน้าร้าน"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4"
        >
          {/* 1. Owner Safe Card */}
          <div
            id="dash-pulse-safe"
            className="relative flex flex-col justify-between gap-2.5 overflow-hidden rounded-2xl border border-amber-400/50 bg-white p-3.5 pl-4 shadow-2xs"
          >
            <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-1.5 rounded-r-full bg-amber-500" />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800">
                  <BadgeIcon name="fin-safe-edit" size="2xs" />
                  เงินในเซฟเจ้าของ
                </span>
                <p className="mt-1 font-mono text-2xl font-black tabular-nums text-amber-900">
                  ฿{Math.round(pockets.safe?.available ?? 0).toLocaleString("th-TH")}
                </p>
                <span className="text-[11px] font-semibold text-slate-500">
                  ส่งเข้าเซฟสะสม ฿{Math.round(pockets.safe?.sweptIn ?? 0).toLocaleString("th-TH")}
                </span>
              </div>
              <BadgeIcon name="fin-safe-edit" size="md" />
            </div>
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
              <button
                type="button"
                id="dash-btn-safe-edit"
                onClick={() => openFinance("safe")}
                className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-amber-400 bg-amber-50 px-2.5 text-[11px] font-black text-amber-950 transition hover:bg-amber-100 active:scale-95"
              >
                <BadgeIcon name="fin-safe-edit" size="2xs" />
                <span>แก้ไขยอดในเซฟ</span>
              </button>
              <button
                type="button"
                onClick={() => openFinance("transfer")}
                className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-slate-200 bg-[#F6FAF7] px-2.5 text-[11px] font-extrabold text-slate-700 hover:border-amber-400 active:scale-95"
              >
                <BadgeIcon name="fin-transfer" size="2xs" />
                <span>โยก</span>
              </button>
            </div>
          </div>

          {/* 2. Working Capital Reserve Card */}
          <div
            id="dash-pulse-wc"
            className="relative flex flex-col justify-between gap-2.5 overflow-hidden rounded-2xl border border-emerald-500/35 bg-white p-3.5 pl-4 shadow-2xs"
          >
            <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-1.5 rounded-r-full bg-[#00A651]" />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                  <BadgeIcon name="fin-reserve" size="2xs" />
                  สำรองทุน / เงินโอนหน้าร้าน
                </span>
                <p className="mt-1 font-mono text-2xl font-black tabular-nums text-[#00A651]">
                  ฿{Math.round(pockets.workingCapital.available).toLocaleString("th-TH")}
                </p>
                <span className="text-[11px] font-semibold text-slate-500">
                  ลูกค้าโอนวันนี้ <b className="text-sky-700">+฿{Math.round(pockets.workingCapital.transferInToday).toLocaleString("th-TH")}</b>
                </span>
              </div>
              <BadgeIcon name="fin-reserve" size="md" />
            </div>
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
              <button
                type="button"
                id="dash-btn-reserve-edit"
                onClick={() => openFinance("reserve")}
                className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-emerald-500/50 bg-[#E8F8EE] px-2.5 text-[11px] font-black text-emerald-950 transition hover:bg-emerald-100 active:scale-95"
              >
                <BadgeIcon name="fin-reserve" size="2xs" />
                <span>ตั้งค่าสำรองทุน</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playSfx("drawerOpen");
                  if (onOpenQuickWorkingCapital) onOpenQuickWorkingCapital();
                  else navigate("ledger");
                }}
                className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-slate-200 bg-[#F6FAF7] px-2.5 text-[11px] font-extrabold text-slate-700 hover:border-emerald-400 active:scale-95"
              >
                ดูโอน
              </button>
            </div>
          </div>

          {/* 3. Cashier Drawer Card */}
          <div
            id="dash-pulse-cash"
            className="relative flex flex-col justify-between gap-2.5 overflow-hidden rounded-2xl border border-sky-400/45 bg-white p-3.5 pl-4 shadow-2xs"
          >
            <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-1.5 rounded-r-full bg-sky-500" />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-sky-800">
                  <BadgeIcon name="fin-cashier" size="2xs" />
                  เงินสดแคชเชียร์ (หน้าเก๊ะ)
                </span>
                <p className="mt-1 font-mono text-2xl font-black tabular-nums text-sky-900">
                  ฿{Math.round(pockets.counterCash.available).toLocaleString("th-TH")}
                </p>
                <span className="text-[11px] font-semibold text-slate-500">
                  เปิดเก๊ะ ฿{Math.round(pockets.counterCash.openingFloat).toLocaleString("th-TH")} · รับสด +฿{Math.round(pockets.counterCash.todayCashIn).toLocaleString("th-TH")}
                </span>
              </div>
              <BadgeIcon name="fin-cashier" size="md" />
            </div>
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
              <button
                type="button"
                id="dash-btn-cashier-edit"
                onClick={() => openFinance("cashier")}
                className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-sky-400 bg-sky-50 px-2.5 text-[11px] font-black text-sky-950 transition hover:bg-sky-100 active:scale-95"
              >
                <BadgeIcon name="fin-cashier" size="2xs" />
                <span>จัดการแคชเชียร์</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("shift")}
                className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-slate-200 bg-[#F6FAF7] px-2.5 text-[11px] font-extrabold text-slate-700 hover:border-sky-400 active:scale-95"
              >
                ปิดกะ
              </button>
            </div>
          </div>

          {/* 4. Advance Reimbursement Card */}
          <div
            id="dash-pulse-advance"
            className="relative flex flex-col justify-between gap-2.5 overflow-hidden rounded-2xl border border-purple-300 bg-white p-3.5 pl-4 shadow-2xs"
          >
            <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-1.5 rounded-r-full bg-purple-500" />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-purple-800">
                  <BadgeIcon name="ui-shift" size="2xs" />
                  สำรองจ่ายค้างคืน (นอต / หนอน)
                </span>
                <p className="mt-1 font-mono text-2xl font-black tabular-nums text-purple-900">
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
              <BadgeIcon name="ui-ledger" size="md" />
            </div>
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => navigate("ledger")}
                className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-purple-300 bg-purple-50 px-2.5 text-[11px] font-black text-purple-950 transition hover:bg-purple-100 active:scale-95"
              >
                <BadgeIcon name="ui-ledger" size="2xs" />
                <span>บันทึก/เคลียร์สำรองจ่าย</span>
              </button>
            </div>
          </div>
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

      {/* Compact Quick Shift-Closing Box */}
      {effectiveToken && (
        <form
          onSubmit={handleQuickCloseSubmit}
          id="dash-quick-shift-box"
          className="grid gap-3 rounded-2xl border border-emerald-600/25 bg-white p-3.5 shadow-2xs sm:p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BadgeIcon name="staff-cashbox" size="sm" />
              <div>
                <h2 className="font-display text-sm font-black text-[#0A1F14]">
                  สรุปปิดกะ &amp; นับเงินสดหน้าเก๊ะด่วน
                </h2>
                <p className="text-[11px] font-medium text-slate-600">
                  กระทบยอดเงินสดในเคาน์เตอร์ ตัดยอดเข้าเซฟเจ้าของ และตั้งเงินทอนกะถัดไปในคลิกเดียว
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openFinance("cashier")}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-2.5 text-[11px] font-extrabold text-sky-900"
              >
                <BadgeIcon name="fin-cashier" size="2xs" />
                <span>ตั้งค่าเงินทอน</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("shift")}
                className="min-h-[32px] rounded-lg border border-slate-200 bg-[#F6FAF7] px-2.5 text-[11px] font-extrabold text-slate-700 transition hover:border-emerald-500"
              >
                เปิดหน้าปิดกะเต็ม ›
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-emerald-600/20 bg-[#F6FAF7] p-2.5">
            <div>
              <span className="block text-[10px] font-bold text-slate-500">ตามระบบควรมี</span>
              <span className="font-mono text-base font-black tabular-nums text-[#0A1F14] sm:text-lg">
                ฿{expectedCash.toLocaleString("th-TH")}
              </span>
            </div>
            <label className="border-x border-emerald-600/15 px-2">
              <span className="block text-[10px] font-extrabold text-[#00A651]">นับได้จริง (฿)</span>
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
                className="mt-0.5 w-full rounded-lg border border-emerald-500/35 bg-white px-2 py-0.5 font-mono text-base font-black tabular-nums text-[#0A1F14] focus:outline-none sm:text-lg"
              />
            </label>
            <div className="pl-1">
              <span className="block text-[10px] font-bold text-slate-500">ส่วนต่าง</span>
              <span
                className={`font-mono text-sm font-black tabular-nums sm:text-base ${
                  cashDiff === 0
                    ? "text-[#00A651]"
                    : cashDiff > 0
                      ? "text-amber-700"
                      : "text-rose-600"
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
            className="flex min-h-[40px] w-full items-center justify-between rounded-xl border border-slate-200 bg-[#F6FAF7] px-3.5 text-xs font-extrabold text-[#0A1F14] transition hover:border-emerald-500/50"
          >
            <span className="inline-flex items-center gap-2">
              <Calculator size={14} className="text-[#00A651]" />
              <span>นับแบงก์ละเอียด (ธนบัตร/เหรียญ)</span>
            </span>
            {showQuickDenoms ? <ChevronUp size={15} className="text-slate-500" /> : <ChevronDown size={15} className="text-slate-500" />}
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
                  setQuickSafe(String(Math.max(0, countedCashNum - stdFloat)));
                }}
                className="min-h-[36px] rounded-lg border border-amber-400 bg-amber-50 px-2.5 text-[11px] font-black text-amber-950 transition hover:bg-amber-100"
              >
                เหลือทอน ฿{stdFloat.toLocaleString("th-TH")}
              </button>
              {stdFloat !== 500 && (
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setQuickSafe(String(Math.max(0, countedCashNum - 500)));
                  }}
                  className="min-h-[36px] rounded-lg border border-slate-200 bg-[#F6FAF7] px-2.5 text-[11px] font-extrabold text-slate-700 transition hover:border-emerald-500"
                >
                  เหลือทอน ฿500
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setQuickSafe("0");
                }}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-[#F6FAF7] px-2.5 text-[11px] font-bold text-slate-600 transition hover:text-[#0A1F14]"
              >
                ไม่ตัดเซฟ
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-emerald-600/20 bg-[#F6FAF7] px-3 py-2 text-xs sm:col-span-7">
              <div>
                <span className="block text-[10px] font-bold text-slate-500">นำส่งเซฟเจ้าของ</span>
                <span className="font-mono text-sm font-black tabular-nums text-amber-800">
                  ฿{safeTransferNum.toLocaleString("th-TH")}
                </span>
              </div>
              <div className="border-l border-emerald-600/15 pl-3">
                <span className="block text-[10px] font-bold text-slate-500">คงเหลือทอนกะถัดไป</span>
                <span className="font-mono text-sm font-black tabular-nums text-[#00A651]">
                  ฿{nextFloatNum.toLocaleString("th-TH")}
                </span>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={closingBusy}
            id="dash-quick-shift-submit"
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#00A651] bg-[#A6FF00] px-5 text-sm font-black text-[#0A1F14] shadow-2xs transition hover:brightness-105 active:scale-[0.99] disabled:opacity-45"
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
        title="ประวัติรายการขายหน้าร้านล่าสุด (เงินสด / เงินโอน)"
        emptyText="ยังไม่มีรายการบิลขายหน้าร้านในระบบ"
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

      {financeModalTab && effectiveToken && (
        <FinanceControlModal
          open={Boolean(financeModalTab)}
          initialTab={financeModalTab}
          onClose={() => setFinanceModalTab(null)}
          token={effectiveToken}
          isOwner={isOwner}
          staffName={staffName}
          pockets={pockets}
          setToast={setToast}
          onUpdated={(next) => {
            setLocalPockets(next);
            onPocketsUpdated?.(next);
            void loadQuickShift();
          }}
        />
      )}
    </div>
  );
}
