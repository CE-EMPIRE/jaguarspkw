import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Calendar, ChevronDown, ChevronUp, ClipboardCopy, Clock, Loader2 } from "lucide-react";
import {
  DEFAULT_ANALYSIS_SCHEDULE,
  WEEKDAY_TH,
  formatSalesAnalysisReport,
  sortProductSales,
  type AnalysisCategory,
  type AnalysisPeriod,
  type AnalysisScheduleConfig,
  type AnalysisSort,
  type ProductSalesRow,
  type SalesAnalysisResult,
} from "@/lib/sales-analysis";
import {
  staffSalesAnalysis,
  staffSaveAnalysisSchedule,
  staffSendAnalysisTelegram,
} from "@/lib/analysis-api";
import { BadgeIcon, GreenYellowChips, productBadgeIconName } from "@/components/ui/badge-icon";
import type { BadgeIconName } from "@/lib/badge-icons";
import { playSfx, unlockSfx } from "@/lib/sfx";

export type AnalysisToast = { msg: string; error?: boolean } | null;

type CategoryFilter = "all" | AnalysisCategory;

const PERIOD_OPTIONS: Array<{ id: AnalysisPeriod; label: string }> = [
  { id: "daily", label: "รายวัน" },
  { id: "weekly", label: "รายสัปดาห์" },
  { id: "monthly", label: "รายเดือน" },
  { id: "custom", label: "กำหนดเอง" },
];

const SHIFT_PRESETS: Array<{ id: string; label: string; start: string; end: string }> = [
  { id: "all-day", label: "ทั้งวัน", start: "00:00", end: "23:59" },
  { id: "day-shift", label: "กะเช้า 06–18", start: "06:00", end: "18:00" },
  { id: "night-shift", label: "กะดึก 18–06", start: "18:00", end: "06:00" },
];

const CAT_FILTER_OPTIONS: Array<{ id: CategoryFilter; label: string; icon: BadgeIconName; gy?: boolean }> = [
  { id: "all", label: "ทั้งหมด", icon: "ui-list" },
  { id: "bottle", label: "ขวด 1L", icon: "krt-red" },
  { id: "promo_gy", label: "โปรเขียว-เหลือง", icon: "pro-cat-gy", gy: true },
  { id: "flower", label: "ดอกกัญชา (G)", icon: "cnb-cat" },
  { id: "smoke", label: "บุหรี่ (ซอง)", icon: "smk-vess-red" },
  { id: "combo", label: "ชุดเซต", icon: "set-combo150" },
];

function todayBkkYmd(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function fmtBaht(n: number): string {
  return `฿${Math.round(n).toLocaleString("th-TH")}`;
}

function fmtQty(n: number): string {
  return Number.isInteger(n) ? n.toLocaleString("th-TH") : n.toFixed(1);
}

function unitBadgeTone(unitKind: ProductSalesRow["unitKind"]): string {
  if (unitKind === "bottle") return "border-emerald-500/40 bg-emerald-50 text-emerald-800";
  if (unitKind === "gram") return "border-violet-400/45 bg-violet-50 text-violet-800";
  if (unitKind === "pack") return "border-orange-400/45 bg-orange-50 text-orange-800";
  return "border-sky-400/45 bg-sky-50 text-sky-800";
}

export function SalesAnalysisPanel({
  token,
  isOwner = true,
  setToast,
  onError,
}: {
  token: string;
  isOwner?: boolean;
  setToast?: (t: AnalysisToast) => void;
  onError?: (e: unknown) => void;
}) {
  const today = useMemo(() => todayBkkYmd(), []);
  const [period, setPeriod] = useState<AnalysisPeriod>("daily");
  const [fromDate, setFromDate] = useState<string>(today);
  const [toDate, setToDate] = useState<string>(today);
  const [startTime, setStartTime] = useState<string>("00:00");
  const [endTime, setEndTime] = useState<string>("23:59");

  const [analysis, setAnalysis] = useState<SalesAnalysisResult | null>(null);
  const [schedule, setSchedule] = useState<AnalysisScheduleConfig>(DEFAULT_ANALYSIS_SCHEDULE);
  const [loading, setLoading] = useState<boolean>(true);
  const [sendingTg, setSendingTg] = useState<boolean>(false);
  const [savingSched, setSavingSched] = useState<boolean>(false);
  const [showDateControls, setShowDateControls] = useState<boolean>(false);
  const [showSchedule, setShowSchedule] = useState<boolean>(false);
  const [showTrendChart, setShowTrendChart] = useState<boolean>(false);

  const [sortBy, setSortBy] = useState<AnalysisSort>("qty_desc");
  const [catFilter, setCatFilter] = useState<CategoryFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadAnalysis = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await staffSalesAnalysis({
        data: {
          token,
          period,
          fromDate,
          toDate,
          startTime,
          endTime,
        },
      });
      setAnalysis(res.analysis);
      setSchedule(res.schedule);
    } catch (e) {
      onError?.(e);
    } finally {
      setLoading(false);
    }
  }, [token, period, fromDate, toDate, startTime, endTime, onError]);

  useEffect(() => {
    void loadAnalysis();
  }, [loadAnalysis]);

  const handleSelectPeriod = (next: AnalysisPeriod) => {
    unlockSfx();
    playSfx("filter");
    setPeriod(next);
    if (next === "custom") {
      setShowDateControls(true);
    } else if (next === "daily") {
      setFromDate(today);
      setToDate(today);
    } else if (next === "weekly" || next === "monthly") {
      setToDate(today);
    }
  };

  const handleShiftPreset = (start: string, end: string) => {
    unlockSfx();
    playSfx("tap");
    setStartTime(start);
    setEndTime(end);
  };

  const handleCopyReport = async () => {
    if (!analysis) return;
    unlockSfx();
    try {
      await navigator.clipboard.writeText(formatSalesAnalysisReport(analysis));
      playSfx("save");
      setToast?.({ msg: "คัดลอกสรุปวิเคราะห์ยอดขายแล้ว พร้อมวางส่ง LINE" });
    } catch {
      playSfx("error");
      setToast?.({ msg: "คัดลอกไม่สำเร็จ", error: true });
    }
  };

  const handleSendTelegram = async () => {
    if (!token || sendingTg) return;
    unlockSfx();
    playSfx("tap");
    setSendingTg(true);
    try {
      const res = await staffSendAnalysisTelegram({
        data: { token, period, fromDate, toDate, startTime, endTime },
      });
      if (res.sent) {
        playSfx("save");
        setToast?.({ msg: "ส่งสรุปวิเคราะห์ยอดขายเข้า Telegram แล้ว" });
      } else {
        await navigator.clipboard.writeText(res.text).catch(() => {});
        playSfx("save");
        setToast?.({ msg: "ยังไม่ได้เชื่อม Telegram Bot · คัดลอกรายงานให้แล้ว" });
      }
    } catch (e) {
      onError?.(e);
    } finally {
      setSendingTg(false);
    }
  };

  const handleSaveSchedule = async () => {
    if (!token || !isOwner || savingSched) return;
    unlockSfx();
    setSavingSched(true);
    try {
      const saved = await staffSaveAnalysisSchedule({
        data: {
          token,
          dailyEnabled: schedule.dailyEnabled,
          dailyTime: schedule.dailyTime,
          weeklyEnabled: schedule.weeklyEnabled,
          weeklyDay: schedule.weeklyDay,
          weeklyTime: schedule.weeklyTime,
        },
      });
      setSchedule(saved);
      playSfx("save");
      setToast?.({
        msg: `บันทึกตารางส่งสรุปแล้ว (รายวัน ${saved.dailyTime} น. · รายสัปดาห์วัน${WEEKDAY_TH[saved.weeklyDay]} ${saved.weeklyTime} น.)`,
      });
      setShowSchedule(false);
    } catch (e) {
      onError?.(e);
    } finally {
      setSavingSched(false);
    }
  };

  const visibleProducts = useMemo(() => {
    const list = analysis?.products ?? [];
    const filtered = catFilter === "all" ? list : list.filter((p) => p.cat === catFilter);
    return sortProductSales(filtered, sortBy);
  }, [analysis?.products, catFilter, sortBy]);

  const maxBucketRev = useMemo(() => {
    const arr = analysis?.timeline ?? [];
    return Math.max(1, ...arr.map((b) => b.revenue));
  }, [analysis?.timeline]);

  const cashRev = analysis?.channels.cash.revenue ?? 0;
  const qrRev = analysis?.channels.qr.revenue ?? 0;
  const deliveryRev = analysis?.channels.delivery.revenue ?? 0;
  const transferAndDeliveryRev = qrRev + deliveryRev;
  const cashPct = analysis?.channels.cash.pct ?? 0;
  const qrPct = analysis?.channels.qr.pct ?? 0;
  const deliveryPct = analysis?.channels.delivery.pct ?? 0;
  const showPickers = period === "custom" || showDateControls;

  return (
    <section
      id="sales-analysis-panel"
      aria-label="วิเคราะห์ยอดขายตามช่วงเวลาและรายสินค้า"
      className="grid min-w-0 grid-cols-1 gap-3"
    >
      {/* 1. Prominent Clean Time-Range Selector Bar (Matches Mobile Mockup 1 & 2) */}
      <div className="rounded-2xl border border-[#00A651]/28 bg-[#0D1F10] p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Period Capsule: รายวัน / รายสัปดาห์ / รายเดือน / กำหนดเอง */}
          <div
            role="tablist"
            aria-label="เลือกช่วงเวลาวิเคราะห์ยอดขาย"
            className="grid w-full grid-cols-4 gap-1 rounded-xl border border-[#00A651]/25 bg-[#050816] p-1 sm:inline-flex sm:w-auto"
          >
            {PERIOD_OPTIONS.map((opt) => {
              const active = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  id={`analysis-period-${opt.id}`}
                  aria-selected={active}
                  onClick={() => handleSelectPeriod(opt.id)}
                  className={`min-h-[38px] rounded-lg px-2.5 text-xs font-extrabold whitespace-nowrap transition active:scale-95 sm:px-4 ${
                    active
                      ? "bg-[#A6FF00] text-[#050816]"
                      : "text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Compact Action Strip */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              id="analysis-date-toggle"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setShowDateControls((v) => !v);
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition active:scale-95 ${
                showPickers
                  ? "border-[#A6FF00]/55 bg-[#112615] text-[#A6FF00]"
                  : "border-[#00A651]/25 bg-[#0A160D] text-[#94A3B8] hover:text-white"
              }`}
            >
              <Calendar size={13} />
              <span>วัน/เวลากะ</span>
            </button>

            <button
              type="button"
              id="analysis-schedule-toggle"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setShowSchedule((v) => !v);
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition active:scale-95 ${
                showSchedule
                  ? "border-[#FFC400]/55 bg-[#112615] text-[#FFC400]"
                  : "border-[#00A651]/25 bg-[#0A160D] text-[#94A3B8] hover:text-white"
              }`}
            >
              <Clock size={13} />
              <span>ตั้งเวลา</span>
            </button>

            <button
              type="button"
              id="analysis-send-telegram"
              disabled={sendingTg || !analysis}
              onClick={() => void handleSendTelegram()}
              aria-label="ส่งสรุปเข้า Telegram"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#00A651]/25 bg-[#0A160D] px-2.5 text-xs font-bold text-white transition hover:border-[#00A651]/55 active:scale-95 disabled:opacity-45"
            >
              {sendingTg ? <Loader2 size={14} className="animate-spin" /> : <BadgeIcon name="ui-telegram" size="2xs" />}
              <span className="hidden sm:inline">Telegram</span>
            </button>

            <button
              type="button"
              id="analysis-copy-line"
              disabled={!analysis}
              onClick={() => void handleCopyReport()}
              aria-label="คัดลอกสรุปส่ง LINE"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#00A651]/25 bg-[#0A160D] px-2.5 text-xs font-bold text-white transition hover:border-[#00A651]/55 active:scale-95 disabled:opacity-45"
            >
              <ClipboardCopy size={13} />
              <span className="hidden sm:inline">LINE</span>
            </button>

            <button
              type="button"
              id="analysis-refresh"
              aria-label="รีเฟรชข้อมูลวิเคราะห์"
              onClick={() => {
                unlockSfx();
                playSfx("refresh");
                void loadAnalysis();
              }}
              disabled={loading}
              className="grid size-9 place-items-center rounded-xl border border-[#00A651]/25 bg-[#0A160D] transition hover:border-[#00A651]/55 active:scale-95"
            >
              <BadgeIcon name="ui-refresh" size="xs" className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Active Window Label + Quick Shift Pills */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[#94A3B8]" id="analysis-window-label">
            {analysis ? analysis.window.label : "กำลังโหลดข้อมูลยอดขาย..."}
          </span>
          <div className="flex flex-wrap items-center gap-1" aria-label="ช่วงเวลากะด่วน">
            {SHIFT_PRESETS.map((preset) => {
              const active = startTime === preset.start && endTime === preset.end;
              return (
                <button
                  key={preset.id}
                  type="button"
                  id={`analysis-shift-${preset.id}`}
                  onClick={() => handleShiftPreset(preset.start, preset.end)}
                  className={`min-h-[30px] rounded-lg border px-2 text-[11px] font-bold transition active:scale-95 ${
                    active
                      ? "border-[#00A651]/60 bg-[#00A651]/18 text-[#A6FF00]"
                      : "border-[#00A651]/20 bg-[#050816] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible Date + HH:MM Time Picker Row (Auto-open on 'กำหนดเอง') */}
        {showPickers && (
          <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-[#00A651]/20 pt-2.5 sm:grid-cols-4">
            {period === "daily" && (
              <label className="col-span-2 grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
                <span>วันที่ต้องการดู</span>
                <input
                  id="analysis-from-date"
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    const v = e.target.value || today;
                    setFromDate(v);
                    setToDate(v);
                  }}
                  className="min-h-[42px] rounded-xl border border-[#00A651]/28 bg-[#050816] px-3 font-mono text-base font-bold text-white focus:border-[#A6FF00] focus:outline-none sm:text-xs"
                />
              </label>
            )}

            {(period === "weekly" || period === "monthly") && (
              <label className="col-span-2 grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
                <span>{period === "weekly" ? "สิ้นสุด 7 วันถึงวันที่" : "สิ้นสุด 30 วันถึงวันที่"}</span>
                <input
                  id="analysis-to-date"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value || today)}
                  className="min-h-[42px] rounded-xl border border-[#00A651]/28 bg-[#050816] px-3 font-mono text-base font-bold text-white focus:border-[#A6FF00] focus:outline-none sm:text-xs"
                />
              </label>
            )}

            {period === "custom" && (
              <>
                <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
                  <span>วันเริ่มต้น</span>
                  <input
                    id="analysis-from-date"
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value || today)}
                    className="min-h-[42px] rounded-xl border border-[#00A651]/28 bg-[#050816] px-3 font-mono text-base font-bold text-white focus:border-[#A6FF00] focus:outline-none sm:text-xs"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
                  <span>วันสิ้นสุด</span>
                  <input
                    id="analysis-to-date"
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value || today)}
                    className="min-h-[42px] rounded-xl border border-[#00A651]/28 bg-[#050816] px-3 font-mono text-base font-bold text-white focus:border-[#A6FF00] focus:outline-none sm:text-xs"
                  />
                </label>
              </>
            )}

            <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
              <span>เวลาเริ่มต้น</span>
              <input
                id="analysis-start-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value || "00:00")}
                className="min-h-[42px] rounded-xl border border-[#00A651]/28 bg-[#050816] px-3 font-mono text-base font-bold text-white focus:border-[#A6FF00] focus:outline-none sm:text-xs"
              />
            </label>
            <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
              <span>เวลาสิ้นสุด</span>
              <input
                id="analysis-end-time"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value || "23:59")}
                className="min-h-[42px] rounded-xl border border-[#00A651]/28 bg-[#050816] px-3 font-mono text-base font-bold text-white focus:border-[#A6FF00] focus:outline-none sm:text-xs"
              />
            </label>
          </div>
        )}

        {/* Collapsible Auto-Report Schedule Panel */}
        {showSchedule && (
          <div
            id="analysis-schedule-panel"
            className="mt-2.5 grid gap-2.5 rounded-xl border border-[#FFC400]/28 bg-[#050816] p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#FFC400]">
                ตั้งเวลาส่งสรุปอัตโนมัติ (รายวัน / รายสัปดาห์)
              </p>
              <span className="text-[11px] text-[#94A3B8]">เวลาไทย (UTC+7)</span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#00A651]/25 bg-[#0D1F10] px-3 py-2">
                <label className="flex items-center gap-2 text-xs font-bold text-white">
                  <input
                    type="checkbox"
                    checked={schedule.dailyEnabled}
                    disabled={!isOwner}
                    onChange={(e) => setSchedule((s) => ({ ...s, dailyEnabled: e.target.checked }))}
                    className="size-4 accent-[#A6FF00]"
                  />
                  <span>รายวันทุกเวลา</span>
                </label>
                <input
                  type="time"
                  value={schedule.dailyTime}
                  disabled={!isOwner}
                  onChange={(e) => setSchedule((s) => ({ ...s, dailyTime: e.target.value || "06:00" }))}
                  className="min-h-[38px] rounded-lg border border-[#00A651]/25 bg-[#050816] px-2 font-mono text-base font-bold text-white sm:text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00A651]/25 bg-[#0D1F10] px-3 py-2">
                <label className="flex items-center gap-2 text-xs font-bold text-white">
                  <input
                    type="checkbox"
                    checked={schedule.weeklyEnabled}
                    disabled={!isOwner}
                    onChange={(e) => setSchedule((s) => ({ ...s, weeklyEnabled: e.target.checked }))}
                    className="size-4 accent-[#A6FF00]"
                  />
                  <span>รายสัปดาห์</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={schedule.weeklyDay}
                    disabled={!isOwner}
                    onChange={(e) => setSchedule((s) => ({ ...s, weeklyDay: Number(e.target.value) }))}
                    className="min-h-[38px] rounded-lg border border-[#00A651]/25 bg-[#050816] px-2 text-base font-bold text-white sm:text-xs"
                  >
                    {WEEKDAY_TH.map((dayName, idx) => (
                      <option key={dayName} value={idx}>
                        วัน{dayName}
                      </option>
                    ))}
                  </select>
                  <input
                    type="time"
                    value={schedule.weeklyTime}
                    disabled={!isOwner}
                    onChange={(e) => setSchedule((s) => ({ ...s, weeklyTime: e.target.value || "09:00" }))}
                    className="min-h-[38px] rounded-lg border border-[#00A651]/25 bg-[#050816] px-2 font-mono text-base font-bold text-white sm:text-xs"
                  />
                </div>
              </div>
            </div>

            {isOwner && (
              <div className="flex justify-end">
                <button
                  type="button"
                  id="analysis-schedule-save"
                  disabled={savingSched}
                  onClick={() => void handleSaveSchedule()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95 disabled:opacity-45"
                >
                  {savingSched && <Loader2 size={13} className="animate-spin" />}
                  <span>บันทึกเวลาส่งสรุป</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Compact 2x2 Summary KPI Strip (Net Sales, Units Sold, Cash, Transfer/QR) */}
      <div
        id="sales-analysis-kpis"
        className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-[#00A651]/28 bg-[#0D1F10] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#94A3B8]">ยอดขายสุทธิช่วงนี้</span>
            <BadgeIcon name="ui-crown" size="xs" />
          </div>
          <p className="mt-1 font-mono text-xl font-black tabular-nums text-[#FFC400] sm:text-2xl" id="analysis-kpi-revenue">
            {fmtBaht(analysis?.totalRevenue ?? 0)}
          </p>
          <p className="mt-0.5 truncate text-[10px] text-[#94A3B8]">
            {analysis?.orderCount ?? 0} บิล · กำไรขั้นต้น{" "}
            <b className="text-[#A6FF00]">{fmtBaht(analysis?.totalGrossProfit ?? 0)}</b> ({analysis?.grossMarginPct ?? 0}%)
          </p>
        </div>

        <div className="rounded-2xl border border-[#00A651]/28 bg-[#0D1F10] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#94A3B8]">เงินสดรับเข้า</span>
            <BadgeIcon name="ui-cash" size="xs" />
          </div>
          <p className="mt-1 font-mono text-xl font-black tabular-nums text-[#00A651] sm:text-2xl" id="analysis-kpi-cash">
            {fmtBaht(cashRev)}
          </p>
          <p className="mt-0.5 text-[10px] text-[#94A3B8]">
            {analysis?.channels.cash.orders ?? 0} บิล · สัดส่วน {cashPct}%
          </p>
        </div>

        <div className="rounded-2xl border border-[#00A651]/28 bg-[#0D1F10] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#94A3B8]">โอนเงิน / QR</span>
            <BadgeIcon name="ui-qr-scan" size="xs" />
          </div>
          <p className="mt-1 font-mono text-xl font-black tabular-nums text-[#38BDF8] sm:text-2xl" id="analysis-kpi-qr">
            {fmtBaht(transferAndDeliveryRev)}
          </p>
          <p className="mt-0.5 truncate text-[10px] text-[#94A3B8]">
            โอน {fmtBaht(qrRev)} ({qrPct}%){deliveryRev > 0 ? ` · ส่ง ${fmtBaht(deliveryRev)}` : ""}
          </p>
        </div>

        <div className="rounded-2xl border border-[#00A651]/28 bg-[#0D1F10] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#94A3B8]">สรุปจำนวนขายออก</span>
            <BadgeIcon name="raw-bottles" size="xs" />
          </div>
          <p className="mt-1 font-mono text-xl font-black tabular-nums text-white sm:text-2xl" id="analysis-kpi-bottles">
            {(analysis?.totalBottles ?? 0).toLocaleString("th-TH")}{" "}
            <span className="font-sans text-xs font-bold text-[#A6FF00]">ขวด</span>
          </p>
          <p className="mt-0.5 truncate text-[10px] text-[#94A3B8]">
            ดอก <b className="font-mono text-violet-300">{fmtQty(analysis?.totalGrams ?? 0)}G</b> · บุหรี่{" "}
            <b className="font-mono text-orange-300">{analysis?.totalSmokePacks ?? 0}</b> ซอง ·{" "}
            <b className="font-mono text-white">{analysis?.distinctSkuCount ?? 0}</b> อย่าง
          </p>
        </div>
      </div>

      {/* 3. Main Card: ยอดขายแยกตามจำนวน (ขวด / กรัม / ซอง / ชิ้น) — Directly Visible on Mobile */}
      <div
        id="sales-analysis-table"
        className="rounded-2xl border border-[#00A651]/28 bg-[#0D1F10] p-3.5 sm:p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-extrabold text-white sm:text-base">
              ยอดขายแยกตามจำนวน (ขวด / แผง / กรัม / ซอง / ชุด)
            </h2>
            <p className="text-[11px] text-[#94A3B8]">
              แตะรายการเพื่อดูยอดเงินสดหน้าร้าน เงินโอน ต้นทุน/กำไร และสต็อกคงเหลือจริง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center gap-1 rounded-xl border border-[#00A651]/25 bg-[#050816] p-0.5">
              <button
                type="button"
                id="analysis-sort-qty"
                onClick={() => {
                  unlockSfx();
                  playSfx("filter");
                  setSortBy("qty_desc");
                }}
                className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-extrabold transition ${
                  sortBy === "qty_desc"
                    ? "bg-[#A6FF00] text-[#050816]"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                จำนวนมากสุด
              </button>
              <button
                type="button"
                id="analysis-sort-rev"
                onClick={() => {
                  unlockSfx();
                  playSfx("filter");
                  setSortBy("rev_desc");
                }}
                className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-extrabold transition ${
                  sortBy === "rev_desc"
                    ? "bg-[#FFC400] text-[#050816]"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                ยอดเงินสูงสุด
              </button>
            </div>

            <button
              type="button"
              id="analysis-toggle-chart"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setShowTrendChart((v) => !v);
              }}
              className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition active:scale-95 ${
                showTrendChart
                  ? "border-[#A6FF00]/55 bg-[#112615] text-[#A6FF00]"
                  : "border-[#00A651]/25 bg-[#050816] text-[#94A3B8] hover:text-white"
              }`}
            >
              <BarChart3 size={13} />
              <span>{showTrendChart ? "ซ่อนกราฟ" : "กราฟแนวโน้ม"}</span>
            </button>
          </div>
        </div>

        {/* Formula Quick Summary Strip + Category Filter Chips with 3D Mini Icons */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {CAT_FILTER_OPTIONS.map((c) => {
            const active = catFilter === c.id;
            return (
              <button
                key={c.id}
                type="button"
                id={`analysis-cat-${c.id}`}
                onClick={() => {
                  unlockSfx();
                  playSfx("filter");
                  setCatFilter(c.id);
                }}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-extrabold transition active:scale-95 ${
                  active
                    ? "border-[#00A651] bg-[#A6FF00] text-[#050816]"
                    : "border-[#00A651]/20 bg-[#050816] text-[#94A3B8] hover:text-white"
                }`}
              >
                <BadgeIcon name={c.icon} size="2xs" />
                <span>{c.label}</span>
                {c.gy && <GreenYellowChips size="xs" />}
              </button>
            );
          })}
        </div>

        {/* Collapsible Trend Chart & Formula Breakdown */}
        {showTrendChart && (
          <div
            id="sales-analysis-timeline"
            className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-[#00A651]/22 bg-[#050816] p-3 lg:grid-cols-12"
          >
            <div className="grid content-between gap-2.5 lg:col-span-5">
              <div>
                <p className="text-xs font-extrabold text-white">สัดส่วนช่องทางชำระเงินหน้าร้าน</p>
                <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-[#0D1F10]">
                  {cashPct > 0 && <div style={{ width: `${cashPct}%` }} className="h-full bg-[#00A651]" />}
                  {qrPct > 0 && <div style={{ width: `${qrPct}%` }} className="h-full bg-[#38BDF8]" />}
                  {deliveryPct > 0 && <div style={{ width: `${deliveryPct}%` }} className="h-full bg-[#FFC400]" />}
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] font-bold">
                  <span className="text-[#00A651]">เงินสดหน้าร้าน {cashPct}%</span>
                  <span className="text-[#38BDF8]">เงินโอน/QR {qrPct}%</span>
                  {deliveryPct > 0 && <span className="text-[#FFC400]">บิลเดิม {deliveryPct}%</span>}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 border-t border-[#00A651]/18 pt-2.5">
                {(analysis?.bottlesByFormula ?? []).slice(0, 3).map((f) => (
                  <div
                    key={f.id}
                    className="flex flex-col items-center gap-0.5 rounded-lg border border-[#00A651]/20 bg-[#0D1F10] px-2 py-2 text-center"
                  >
                    <BadgeIcon name={productBadgeIconName(f.id, "bottle")} size="xs" />
                    <span className="truncate text-[10px] font-semibold text-[#94A3B8]">
                      {f.name.replace(" 1L", "")}
                    </span>
                    <span className="font-mono text-xs font-black text-white">
                      {f.bottles} <span className="text-[10px] text-[#A6FF00]">ขวด</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between lg:col-span-7">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-white">
                  กราฟยอดขาย{analysis && analysis.window.fromDate === analysis.window.toDate ? "รายชั่วโมง" : "รายวัน"}
                </span>
                <span className="font-mono text-[#94A3B8]">รวม {analysis?.totalUnitsSold ?? 0} รายการ</span>
              </div>
              <div className="mt-3 flex h-28 items-end gap-1.5 overflow-x-auto pb-1">
                {(analysis?.timeline ?? []).slice(-14).map((b) => {
                  const totalH = b.revenue > 0 ? Math.max(10, Math.round((b.revenue / maxBucketRev) * 100)) : 4;
                  const cashRatio = b.revenue > 0 ? (b.cashRevenue / b.revenue) * 100 : 0;
                  const qrRatio = b.revenue > 0 ? (b.qrRevenue / b.revenue) * 100 : 0;
                  const delivRatio = b.revenue > 0 ? Math.max(0, 100 - cashRatio - qrRatio) : 0;
                  return (
                    <div
                      key={b.key}
                      title={`${b.label}: ${fmtBaht(b.revenue)} (${b.orders} บิล · ${b.bottles} ขวด)`}
                      className="flex min-w-[34px] flex-1 flex-col items-center gap-1"
                    >
                      <span className="font-mono text-[9px] font-bold tabular-nums text-[#94A3B8]">
                        {b.revenue > 0 ? `฿${Math.round(b.revenue)}` : "—"}
                      </span>
                      <div className="flex h-20 w-full max-w-[26px] flex-col justify-end overflow-hidden rounded-t-md bg-[#0D1F10]">
                        {b.revenue > 0 ? (
                          <div style={{ height: `${totalH}%` }} className="flex w-full flex-col justify-end">
                            {delivRatio > 0 && <div style={{ height: `${delivRatio}%` }} className="w-full bg-[#FFC400]" />}
                            {qrRatio > 0 && <div style={{ height: `${qrRatio}%` }} className="w-full bg-[#38BDF8]" />}
                            {cashRatio > 0 && <div style={{ height: `${cashRatio}%` }} className="w-full bg-[#00A651]" />}
                          </div>
                        ) : (
                          <div className="h-[2px] w-full bg-white/10" />
                        )}
                      </div>
                      <span className="truncate text-[9px] font-semibold text-[#94A3B8]">{b.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Clean Single-Divider Product Rows (Zero Double Borders, Matches Mobile Mockup) */}
        {loading && !analysis ? (
          <div className="flex items-center justify-center py-8 text-[#94A3B8]">
            <Loader2 className="animate-spin" size={20} />
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-7 text-center">
            <img
              src="/brand/mascot/3064.png"
              alt="ยังไม่มีรายการขาย"
              width={900}
              height={900}
              loading="lazy"
              decoding="async"
              className="size-16 object-contain"
            />
            <p className="text-xs font-bold text-white">ยังไม่มีรายการขายในช่วงเวลาที่เลือก</p>
            <p className="text-[11px] text-[#94A3B8]">ลองสลับเป็น รายสัปดาห์ หรือ รายเดือน</p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-[#00A651]/18" id="analysis-product-list">
            {visibleProducts.map((row) => {
              const isOpen = expandedId === row.id;
              const rowRev = Math.max(1, row.revenue);
              const chList = [
                {
                  key: "cash",
                  label: "หน้าร้าน (เงินสด)",
                  units: row.channels.cash.units,
                  revenue: row.channels.cash.revenue,
                  orders: row.channels.cash.orders,
                  pct: Math.round((row.channels.cash.revenue / rowRev) * 100),
                  textCls: "text-[#00A651]",
                  barCls: "bg-[#00A651]",
                },
                {
                  key: "qr",
                  label: "หน้าร้าน (โอน / QR)",
                  units: row.channels.qr.units,
                  revenue: row.channels.qr.revenue,
                  orders: row.channels.qr.orders,
                  pct: Math.round((row.channels.qr.revenue / rowRev) * 100),
                  textCls: "text-[#38BDF8]",
                  barCls: "bg-[#38BDF8]",
                },
                ...(row.channels.delivery.revenue > 0
                  ? [
                      {
                        key: "delivery",
                        label: "บิลเดิม",
                        units: row.channels.delivery.units,
                        revenue: row.channels.delivery.revenue,
                        orders: row.channels.delivery.orders,
                        pct: Math.round((row.channels.delivery.revenue / rowRev) * 100),
                        textCls: "text-[#FFC400]",
                        barCls: "bg-[#FFC400]",
                      },
                    ]
                  : []),
              ];

              return (
                <li key={row.id} data-product-row={row.id} className="py-2 first:pt-0.5 last:pb-0.5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      setExpandedId(isOpen ? null : row.id);
                    }}
                    className="flex min-h-[52px] w-full items-center justify-between gap-2.5 rounded-xl px-1.5 py-1.5 text-left transition hover:bg-emerald-500/10"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <BadgeIcon name={productBadgeIconName(row.id, row.cat)} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-white sm:text-sm">
                            {row.name}
                          </span>
                          {row.cat === "promo_gy" && <GreenYellowChips size="xs" />}
                          <span
                            className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums ${unitBadgeTone(row.unitKind)}`}
                          >
                            {fmtQty(row.displayQty)} {row.unitLabel}
                            {row.packGrams > 1 && (
                              <span className="ml-1 font-sans text-[10px] opacity-85">
                                ({row.rawQty}×{row.packGrams}G)
                              </span>
                            )}
                          </span>
                          {row.stockQty !== null && (
                            <span
                              className={`hidden rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold sm:inline-block ${
                                row.stockLow
                                  ? "border-amber-400/40 bg-amber-500/12 text-amber-300"
                                  : "border-[#00A651]/22 bg-[#050816] text-[#94A3B8]"
                              }`}
                            >
                              คลัง {fmtQty(row.stockQty)} {row.unitLabel}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#050816] sm:w-36">
                            <div
                              style={{ width: `${Math.min(100, Math.max(5, row.pctOfRevenue))}%` }}
                              className="h-full rounded-full bg-[#00A651]"
                            />
                          </div>
                          <span className="text-[10px] text-[#94A3B8]">
                            {row.orderCount} บิล · {row.pctOfRevenue}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-sm font-black tabular-nums text-[#FFC400] sm:text-base">
                        {fmtBaht(row.revenue)}
                      </span>
                      <span className="text-[#94A3B8]">
                        {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div
                      data-product-detail={row.id}
                      className="mt-1.5 grid gap-2 rounded-xl border border-[#00A651]/22 bg-[#050816] p-3"
                    >
                      <div className={`grid grid-cols-1 gap-2 ${chList.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
                        {chList.map((ch) => (
                          <div
                            key={ch.key}
                            className="rounded-lg border border-[#00A651]/18 bg-[#0D1F10] p-2.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-bold text-white">{ch.label}</span>
                              <span className={`font-mono font-extrabold ${ch.textCls}`}>{ch.pct}%</span>
                            </div>
                            <div className="mt-1 flex items-baseline justify-between gap-2">
                              <span className="font-mono text-sm font-black tabular-nums text-white">
                                {fmtQty(ch.units)} {row.unitLabel}
                              </span>
                              <span className={`font-mono text-xs font-bold tabular-nums ${ch.textCls}`}>
                                {fmtBaht(ch.revenue)}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#050816]">
                              <div
                                style={{ width: `${ch.revenue > 0 ? Math.max(4, ch.pct) : 0}%` }}
                                className={`h-full rounded-full ${ch.barCls}`}
                              />
                            </div>
                            <p className="mt-1 text-[10px] text-[#94A3B8]">{ch.orders} บิล</p>
                          </div>
                        ))}
                      </div>

                      {/* Synced Stock & Cost/Margin Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#00A651]/18 pt-2 text-[11px] text-[#94A3B8]">
                        <span>
                          ต้นทุนต่อหน่วย:{" "}
                          <b className="font-mono text-white">
                            ฿{row.unitCost.toLocaleString("th-TH")}/{row.unitLabel}
                          </b>{" "}
                          · ต้นทุนรวม <b className="font-mono text-white">{fmtBaht(row.totalCogs)}</b>
                        </span>
                        <span>
                          กำไรขั้นต้น:{" "}
                          <b className="font-mono text-[#A6FF00]">
                            +{fmtBaht(row.grossProfit)} ({row.marginPct}%)
                          </b>
                          {row.stockQty !== null && (
                            <>
                              {" "}
                              · คลังคงเหลือ{" "}
                              <b className={`font-mono ${row.stockLow ? "text-amber-300" : "text-white"}`}>
                                {fmtQty(row.stockQty)} {row.unitLabel}
                              </b>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
