import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, ClipboardCopy, Clock, Loader2 } from "lucide-react";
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
import { BadgeIcon, productBadgeIconName } from "@/components/ui/badge-icon";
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

const CAT_FILTER_OPTIONS: Array<{ id: CategoryFilter; label: string }> = [
  { id: "all", label: "ทั้งหมด" },
  { id: "bottle", label: "ขวด 1L" },
  { id: "flower", label: "ดอกกัญชา (G)" },
  { id: "smoke", label: "บุหรี่ (ซอง)" },
  { id: "addon", label: "มิกเซอร์" },
  { id: "combo", label: "ชุดเซต" },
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
  if (unitKind === "bottle") return "border-emerald-400/30 bg-emerald-500/12 text-emerald-300";
  if (unitKind === "gram") return "border-violet-400/30 bg-violet-500/12 text-violet-300";
  if (unitKind === "pack") return "border-orange-400/30 bg-orange-500/12 text-orange-300";
  return "border-sky-400/30 bg-sky-500/12 text-sky-300";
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
  const [showSchedule, setShowSchedule] = useState<boolean>(false);

  const [sortBy, setSortBy] = useState<AnalysisSort>("rev_desc");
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
    if (next === "daily") {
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

  return (
    <section
      id="sales-analysis-panel"
      aria-label="วิเคราะห์ยอดขายตามช่วงเวลาและรายสินค้า"
      className="grid min-w-0 grid-cols-1 gap-3.5"
    >
      {/* 1. Clean Matte Filter & Time-Range Card */}
      <div className="rounded-2xl border border-white/10 bg-[#131C20] p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-emerald-400/25 bg-[#192429]">
              <BadgeIcon name="ui-chart" size="sm" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-sm font-extrabold text-[#F8FAFC] sm:text-base">
                วิเคราะห์ยอดขายตามช่วงเวลา &amp; รายสินค้า
              </h2>
              <p className="truncate text-[11px] text-[#94A3B8]" id="analysis-window-label">
                {analysis ? analysis.window.label : "กำลังโหลดข้อมูลยอดขาย..."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              id="analysis-schedule-toggle"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setShowSchedule((v) => !v);
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition active:scale-95 ${
                showSchedule
                  ? "border-[#FFC400]/50 bg-[#FFC400]/14 text-[#FFC400]"
                  : "border-white/10 bg-[#192429] text-[#CBD5E1] hover:border-white/20 hover:text-white"
              }`}
            >
              <Clock size={14} />
              <span>ตั้งเวลาสรุป</span>
            </button>
            <button
              type="button"
              id="analysis-send-telegram"
              disabled={sendingTg || !analysis}
              onClick={() => void handleSendTelegram()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#192429] px-3 text-xs font-bold text-[#F8FAFC] transition hover:border-sky-400/45 active:scale-95 disabled:opacity-45"
            >
              {sendingTg ? <Loader2 size={14} className="animate-spin" /> : <BadgeIcon name="ui-telegram" size="2xs" />}
              <span className="hidden sm:inline">ส่ง Telegram</span>
            </button>
            <button
              type="button"
              id="analysis-copy-line"
              disabled={!analysis}
              onClick={() => void handleCopyReport()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#192429] px-3 text-xs font-bold text-[#F8FAFC] transition hover:border-emerald-400/45 active:scale-95 disabled:opacity-45"
            >
              <ClipboardCopy size={13} />
              <span className="hidden sm:inline">คัดลอก LINE</span>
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
              className="grid size-[38px] place-items-center rounded-xl border border-white/10 bg-[#192429] transition hover:border-white/25 active:scale-95"
            >
              <BadgeIcon name="ui-refresh" size="xs" className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Period Segmented Tabs + Date & Time Inputs */}
        <div className="mt-3 flex flex-col gap-2.5 border-t border-white/8 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="เลือกช่วงเวลาวิเคราะห์ยอดขาย"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-[#0E1518] p-1"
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
                    className={`min-h-[36px] rounded-lg px-3.5 text-xs font-extrabold transition active:scale-95 ${
                      active
                        ? "bg-[#A6FF00] text-[#050816]"
                        : "text-[#94A3B8] hover:bg-white/6 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Quick Shift Time Presets */}
            <div className="flex flex-wrap items-center gap-1" aria-label="ช่วงเวลากะด่วน">
              {SHIFT_PRESETS.map((preset) => {
                const active = startTime === preset.start && endTime === preset.end;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    id={`analysis-shift-${preset.id}`}
                    onClick={() => handleShiftPreset(preset.start, preset.end)}
                    className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold transition active:scale-95 ${
                      active
                        ? "border-emerald-400/55 bg-emerald-500/16 text-emerald-300"
                        : "border-white/8 bg-[#0E1518] text-[#94A3B8] hover:border-white/20 hover:text-white"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date + Start/End Time Picker Row */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {period === "daily" && (
              <label className="col-span-2 grid gap-1 text-[11px] font-semibold text-[#94A3B8] sm:col-span-2">
                <span>วันที่</span>
                <input
                  id="analysis-from-date"
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    const v = e.target.value || today;
                    setFromDate(v);
                    setToDate(v);
                  }}
                  className="min-h-[40px] rounded-xl border border-white/10 bg-[#0E1518] px-3 font-mono text-xs font-bold text-[#F8FAFC] focus:border-[#A6FF00] focus:outline-none"
                />
              </label>
            )}

            {(period === "weekly" || period === "monthly") && (
              <label className="col-span-2 grid gap-1 text-[11px] font-semibold text-[#94A3B8] sm:col-span-2">
                <span>{period === "weekly" ? "สิ้นสุด 7 วันถึงวันที่" : "สิ้นสุด 30 วันถึงวันที่"}</span>
                <input
                  id="analysis-to-date"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value || today)}
                  className="min-h-[40px] rounded-xl border border-white/10 bg-[#0E1518] px-3 font-mono text-xs font-bold text-[#F8FAFC] focus:border-[#A6FF00] focus:outline-none"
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
                    className="min-h-[40px] rounded-xl border border-white/10 bg-[#0E1518] px-3 font-mono text-xs font-bold text-[#F8FAFC] focus:border-[#A6FF00] focus:outline-none"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
                  <span>วันสิ้นสุด</span>
                  <input
                    id="analysis-to-date"
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value || today)}
                    className="min-h-[40px] rounded-xl border border-white/10 bg-[#0E1518] px-3 font-mono text-xs font-bold text-[#F8FAFC] focus:border-[#A6FF00] focus:outline-none"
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
                className="min-h-[40px] rounded-xl border border-white/10 bg-[#0E1518] px-3 font-mono text-xs font-bold text-[#F8FAFC] focus:border-[#A6FF00] focus:outline-none"
              />
            </label>
            <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
              <span>เวลาสิ้นสุด</span>
              <input
                id="analysis-end-time"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value || "23:59")}
                className="min-h-[40px] rounded-xl border border-white/10 bg-[#0E1518] px-3 font-mono text-xs font-bold text-[#F8FAFC] focus:border-[#A6FF00] focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Collapsible Auto-Report Schedule Panel */}
        {showSchedule && (
          <div
            id="analysis-schedule-panel"
            className="mt-3 grid gap-3 rounded-xl border border-[#FFC400]/25 bg-[#0E1518] p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#FFC400]">
                ตั้งเวลาส่งสรุปยอดขายอัตโนมัติ (รายวัน / รายสัปดาห์)
              </p>
              <span className="text-[11px] text-[#94A3B8]">เขตเวลาประเทศไทย (UTC+7)</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#131C20] px-3 py-2.5">
                <label className="flex items-center gap-2 text-xs font-bold text-[#F8FAFC]">
                  <input
                    type="checkbox"
                    checked={schedule.dailyEnabled}
                    disabled={!isOwner}
                    onChange={(e) => setSchedule((s) => ({ ...s, dailyEnabled: e.target.checked }))}
                    className="size-4 accent-[#A6FF00]"
                  />
                  <span>สรุปรายวันทุกวันเวลา</span>
                </label>
                <input
                  type="time"
                  value={schedule.dailyTime}
                  disabled={!isOwner}
                  onChange={(e) => setSchedule((s) => ({ ...s, dailyTime: e.target.value || "06:00" }))}
                  className="min-h-[36px] rounded-lg border border-white/10 bg-[#0E1518] px-2.5 font-mono text-xs font-bold text-[#F8FAFC]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#131C20] px-3 py-2.5">
                <label className="flex items-center gap-2 text-xs font-bold text-[#F8FAFC]">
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
                    className="min-h-[36px] rounded-lg border border-white/10 bg-[#0E1518] px-2 text-xs font-bold text-[#F8FAFC]"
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
                    className="min-h-[36px] rounded-lg border border-white/10 bg-[#0E1518] px-2 font-mono text-xs font-bold text-[#F8FAFC]"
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
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95 disabled:opacity-45"
                >
                  {savingSched && <Loader2 size={13} className="animate-spin" />}
                  <span>บันทึกเวลาส่งสรุป</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. 4 Clean Matte Summary KPI Cards */}
      <div
        id="sales-analysis-kpis"
        className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
      >
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#131C20] p-3.5 sm:p-4">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#FFC400]" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#94A3B8]">ยอดขายรวมช่วงนี้</span>
            <BadgeIcon name="ui-crown" size="xs" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black tabular-nums text-[#FFC400]" id="analysis-kpi-revenue">
            {fmtBaht(analysis?.totalRevenue ?? 0)}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            {analysis?.orderCount ?? 0} บิล · เฉลี่ย {fmtBaht(analysis?.avgBill ?? 0)}/บิล
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#131C20] p-3.5 sm:p-4">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#A6FF00]" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#94A3B8]">ขายได้ทั้งหมด (แยกหน่วย)</span>
            <BadgeIcon name="raw-bottles" size="xs" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black tabular-nums text-[#F8FAFC]" id="analysis-kpi-bottles">
            {(analysis?.totalBottles ?? 0).toLocaleString("th-TH")}{" "}
            <span className="font-sans text-xs font-bold text-emerald-400">ขวด</span>
          </p>
          <p className="mt-1 truncate text-[11px] text-[#94A3B8]">
            ดอก <b className="font-mono text-violet-300">{fmtQty(analysis?.totalGrams ?? 0)}G</b> · บุหรี่{" "}
            <b className="font-mono text-orange-300">{analysis?.totalSmokePacks ?? 0}</b> ซอง ·{" "}
            <b className="font-mono text-[#F8FAFC]">{analysis?.distinctSkuCount ?? 0}</b> อย่าง
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#131C20] p-3.5 sm:p-4">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-emerald-400" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#94A3B8]">เงินสดหน้าร้าน</span>
            <BadgeIcon name="ui-cash" size="xs" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black tabular-nums text-emerald-400" id="analysis-kpi-cash">
            {fmtBaht(cashRev)}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            {analysis?.channels.cash.orders ?? 0} บิล · สัดส่วน {cashPct}%
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#131C20] p-3.5 sm:p-4">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-sky-400" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#94A3B8]">โอน / QR &amp; เดลิเวอรี่</span>
            <BadgeIcon name="ui-qr-scan" size="xs" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black tabular-nums text-sky-400" id="analysis-kpi-qr">
            {fmtBaht(transferAndDeliveryRev)}
          </p>
          <p className="mt-1 truncate text-[11px] text-[#94A3B8]">
            โอน {fmtBaht(qrRev)} ({qrPct}%) · ส่ง {fmtBaht(deliveryRev)} ({deliveryPct}%)
          </p>
        </div>
      </div>

      {/* 3. Formula Bottle Breakdown + Channel Ratio + Timeline Bar Chart */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Channel Ratio & Formula Bottle Chips */}
        <div className="grid content-between gap-3 rounded-2xl border border-white/10 bg-[#131C20] p-4 lg:col-span-5">
          <div>
            <p className="text-xs font-extrabold text-[#F8FAFC]">สัดส่วนรับเงิน (สด / โอน / เดลิเวอรี่)</p>
            <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-[#0E1518]">
              {cashPct > 0 && <div style={{ width: `${cashPct}%` }} className="h-full bg-emerald-400" />}
              {qrPct > 0 && <div style={{ width: `${qrPct}%` }} className="h-full bg-sky-400" />}
              {deliveryPct > 0 && <div style={{ width: `${deliveryPct}%` }} className="h-full bg-[#FFC400]" />}
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-xl border border-white/8 bg-[#0E1518] p-2">
                <span className="flex items-center gap-1 text-[10px] font-bold text-[#94A3B8]">
                  <span className="size-2 rounded-full bg-emerald-400" />
                  เงินสด
                </span>
                <p className="mt-0.5 font-mono text-sm font-extrabold text-emerald-400">{cashPct}%</p>
              </div>
              <div className="rounded-xl border border-white/8 bg-[#0E1518] p-2">
                <span className="flex items-center gap-1 text-[10px] font-bold text-[#94A3B8]">
                  <span className="size-2 rounded-full bg-sky-400" />
                  โอน / QR
                </span>
                <p className="mt-0.5 font-mono text-sm font-extrabold text-sky-400">{qrPct}%</p>
              </div>
              <div className="rounded-xl border border-white/8 bg-[#0E1518] p-2">
                <span className="flex items-center gap-1 text-[10px] font-bold text-[#94A3B8]">
                  <span className="size-2 rounded-full bg-[#FFC400]" />
                  เดลิเวอรี่
                </span>
                <p className="mt-0.5 font-mono text-sm font-extrabold text-[#FFC400]">{deliveryPct}%</p>
              </div>
            </div>
          </div>

          <div className="border-t border-white/8 pt-3">
            <p className="text-xs font-extrabold text-[#F8FAFC]">ยอดขายน้ำสมุนไพร 1L แยกสูตร</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(analysis?.bottlesByFormula ?? []).slice(0, 3).map((f) => (
                <div
                  key={f.id}
                  className="flex flex-col items-center gap-1 rounded-xl border border-white/8 bg-[#0E1518] px-2 py-2.5 text-center"
                >
                  <BadgeIcon name={productBadgeIconName(f.id, "bottle")} size="sm" />
                  <span className="truncate text-[10px] font-bold text-[#94A3B8]">
                    {f.name.replace(" 1L", "")}
                  </span>
                  <span className="font-mono text-sm font-black tabular-nums text-[#F8FAFC]">
                    {f.bottles} <span className="font-sans text-[10px] font-semibold text-emerald-400">ขวด</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Clean Timeline Bar Chart */}
        <div
          id="sales-analysis-timeline"
          className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#131C20] p-4 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-[#F8FAFC]">
                กราฟยอดขาย{analysis && analysis.window.fromDate === analysis.window.toDate ? "แยกช่วงชั่วโมง" : "รายวัน"}
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                แยกสีแท่งกราฟ: เขียว = เงินสด · ฟ้า = โอน/QR · ทอง = เดลิเวอรี่
              </p>
            </div>
            <span className="rounded-lg border border-white/8 bg-[#0E1518] px-2.5 py-1 font-mono text-[11px] font-bold text-[#CBD5E1]">
              รวม {analysis?.totalUnitsSold ?? 0} รายการ
            </span>
          </div>

          <div className="mt-4 flex h-36 items-end gap-1.5 overflow-x-auto pb-1">
            {(analysis?.timeline ?? []).slice(-14).map((b) => {
              const totalH = b.revenue > 0 ? Math.max(10, Math.round((b.revenue / maxBucketRev) * 100)) : 4;
              const cashRatio = b.revenue > 0 ? (b.cashRevenue / b.revenue) * 100 : 0;
              const qrRatio = b.revenue > 0 ? (b.qrRevenue / b.revenue) * 100 : 0;
              const delivRatio = b.revenue > 0 ? Math.max(0, 100 - cashRatio - qrRatio) : 0;
              return (
                <div
                  key={b.key}
                  title={`${b.label}: ${fmtBaht(b.revenue)} (${b.orders} บิล · ${b.bottles} ขวด)`}
                  className="flex min-w-[36px] flex-1 flex-col items-center gap-1"
                >
                  <span className="font-mono text-[10px] font-bold tabular-nums text-[#94A3B8]">
                    {b.revenue > 0 ? `฿${Math.round(b.revenue)}` : "—"}
                  </span>
                  <div className="flex h-24 w-full max-w-[30px] flex-col justify-end overflow-hidden rounded-t-lg bg-[#0E1518]">
                    {b.revenue > 0 ? (
                      <div style={{ height: `${totalH}%` }} className="flex w-full flex-col justify-end">
                        {delivRatio > 0 && <div style={{ height: `${delivRatio}%` }} className="w-full bg-[#FFC400]" />}
                        {qrRatio > 0 && <div style={{ height: `${qrRatio}%` }} className="w-full bg-sky-400" />}
                        {cashRatio > 0 && <div style={{ height: `${cashRatio}%` }} className="w-full bg-emerald-400" />}
                      </div>
                    ) : (
                      <div className="h-[3px] w-full bg-white/10" />
                    )}
                  </div>
                  <span className="truncate text-[10px] font-semibold text-[#94A3B8]">{b.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Per-Product Native Unit Sales Table (ขวด / กรัม / ซอง / ชิ้น + Expandable Channel Breakdown) */}
      <div
        id="sales-analysis-table"
        className="rounded-2xl border border-white/10 bg-[#131C20] p-3.5 sm:p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/8 pb-3">
          <div>
            <h3 className="font-display text-sm font-extrabold text-[#F8FAFC]">
              ยอดขายแยกตามสินค้า (ขวด / กรัม / ซอง / ชิ้น)
            </h3>
            <p className="text-[11px] text-[#94A3B8]">
              แตะที่รายการสินค้าเพื่อดูยอดแยกตามช่องทาง (หน้าร้านเงินสด / โอน-QR / เดลิเวอรี่)
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0E1518] p-1">
            <button
              type="button"
              id="analysis-sort-qty"
              onClick={() => {
                unlockSfx();
                playSfx("filter");
                setSortBy("qty_desc");
              }}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition ${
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
              className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition ${
                sortBy === "rev_desc"
                  ? "bg-[#FFC400] text-[#050816]"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              ยอดเงินสูงสุด
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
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
                className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold transition active:scale-95 ${
                  active
                    ? "border-emerald-400/60 bg-emerald-500/18 text-emerald-200"
                    : "border-white/8 bg-[#0E1518] text-[#94A3B8] hover:border-white/20 hover:text-white"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        {/* Product Rows */}
        {loading && !analysis ? (
          <div className="flex items-center justify-center py-10 text-[#94A3B8]">
            <Loader2 className="animate-spin" size={20} />
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <img
              src="/brand/mascot/3064.png"
              alt="ยังไม่มีรายการขาย"
              width={900}
              height={900}
              loading="lazy"
              decoding="async"
              className="size-20 object-contain"
            />
            <p className="text-xs font-bold text-[#CBD5E1]">ไม่พบรายการขายในช่วงเวลาที่เลือก</p>
            <p className="text-[11px] text-[#94A3B8]">ลองเปลี่ยนเป็น รายสัปดาห์ / รายเดือน หรือขยายช่วงเวลา</p>
          </div>
        ) : (
          <ul className="mt-3 grid gap-2" id="analysis-product-list">
            {visibleProducts.map((row, idx) => {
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
                  textCls: "text-emerald-400",
                  barCls: "bg-emerald-400",
                },
                {
                  key: "qr",
                  label: "โอน / QR",
                  units: row.channels.qr.units,
                  revenue: row.channels.qr.revenue,
                  orders: row.channels.qr.orders,
                  pct: Math.round((row.channels.qr.revenue / rowRev) * 100),
                  textCls: "text-sky-400",
                  barCls: "bg-sky-400",
                },
                {
                  key: "delivery",
                  label: "เดลิเวอรี่",
                  units: row.channels.delivery.units,
                  revenue: row.channels.delivery.revenue,
                  orders: row.channels.delivery.orders,
                  pct: Math.round((row.channels.delivery.revenue / rowRev) * 100),
                  textCls: "text-[#FFC400]",
                  barCls: "bg-[#FFC400]",
                },
              ];

              return (
                <li
                  key={row.id}
                  data-product-row={row.id}
                  className="overflow-hidden rounded-xl border border-white/8 bg-[#0E1518] transition hover:border-white/18"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      setExpandedId(isOpen ? null : row.id);
                    }}
                    className="flex min-h-[60px] w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span className="w-5 shrink-0 font-mono text-[11px] font-bold text-[#64748B]">
                        #{idx + 1}
                      </span>
                      <BadgeIcon name={productBadgeIconName(row.id, row.cat)} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-[#F8FAFC] sm:text-sm">
                            {row.name}
                          </span>
                          <span className="rounded-md border border-white/10 bg-[#192429] px-1.5 py-0.5 text-[10px] font-semibold text-[#94A3B8]">
                            {row.catLabel}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/8 sm:w-28">
                            <div
                              style={{ width: `${Math.min(100, Math.max(4, row.pctOfRevenue))}%` }}
                              className="h-full rounded-full bg-emerald-400"
                            />
                          </div>
                          <span className="text-[10px] text-[#94A3B8]">
                            {row.orderCount} บิล · {row.pctOfRevenue}% ของยอดรวม
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                      <span
                        className={`rounded-lg border px-2 py-1 font-mono text-xs font-extrabold tabular-nums ${unitBadgeTone(row.unitKind)}`}
                      >
                        {fmtQty(row.displayQty)} {row.unitLabel}
                        {row.packGrams > 1 && (
                          <span className="ml-1 font-sans text-[10px] opacity-80">
                            ({row.rawQty}×{row.packGrams}G)
                          </span>
                        )}
                      </span>
                      <div className="text-right">
                        <p className="font-mono text-sm font-black tabular-nums text-[#FFC400]">
                          {fmtBaht(row.revenue)}
                        </p>
                      </div>
                      <span className="text-[#94A3B8]">
                        {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div
                      data-product-detail={row.id}
                      className="grid grid-cols-1 gap-2 border-t border-white/8 bg-[#131C20] p-3 sm:grid-cols-3"
                    >
                      {chList.map((ch) => (
                        <div
                          key={ch.key}
                          className="rounded-xl border border-white/8 bg-[#0E1518] p-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-[#CBD5E1]">{ch.label}</span>
                            <span className={`font-mono font-extrabold ${ch.textCls}`}>{ch.pct}%</span>
                          </div>
                          <div className="mt-1 flex items-baseline justify-between gap-2">
                            <span className="font-mono text-sm font-black tabular-nums text-[#F8FAFC]">
                              {fmtQty(ch.units)} {row.unitLabel}
                            </span>
                            <span className={`font-mono text-xs font-bold tabular-nums ${ch.textCls}`}>
                              {fmtBaht(ch.revenue)}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/8">
                            <div
                              style={{ width: `${ch.revenue > 0 ? Math.max(4, ch.pct) : 0}%` }}
                              className={`h-full rounded-full ${ch.barCls}`}
                            />
                          </div>
                          <p className="mt-1 text-[10px] text-[#94A3B8]">{ch.orders} บิลในช่องทางนี้</p>
                        </div>
                      ))}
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
