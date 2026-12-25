import "@/styles/staff-dashboard.css";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock3,
  ExternalLink,
  MapPin,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "@/components/staff/StaffLucide3DBridge";
import { BRAND_ASSETS, getModernProductIcon } from "@/lib/brand-assets";
import { readStaffSession } from "@/components/staff-gate";
import { StaffMemberPulse } from "@/components/staff/staff-member-pulse";
import { FinanceControlModal, type FinanceControlTab } from "@/components/ui/lazy-staff-modules";
import { JaguarDonutChart } from "@/components/ui/jaguar-donut-chart";
import { TransactionHistoryList, type TxEditPayload } from "@/components/ui/transaction-history";
import { OpenUnifiedHistoryButton } from "@/components/ui/open-unified-history-button";
import { requestOpenUnifiedHistory } from "@/lib/history-hub";
import { staffSalesAnalysis } from "@/lib/analysis-api";
import { staffQuickPocketsSnapshot } from "@/lib/batch-api";
import { pocketMeta, type PocketBalances } from "@/lib/batch-constants";
import type { DatePreset, Granularity } from "@/lib/date-range";
import { useEcosystemFilter } from "@/lib/ecosystem-filter";
import { staffLedgerSummary, type FeedItem } from "@/lib/ledger-api";
import type { OrderView, StaffDashboardData } from "@/lib/ops-api";
import type { AnalysisPeriod, AnalysisUnitKind, ProductSalesRow } from "@/lib/sales-analysis";
import { playSfx, unlockSfx } from "@/lib/sfx";
import {
  invalidateStaffGroups,
  prefetchStaffTab,
  STAFF_GC_MS,
  STAFF_QUERY_KEYS,
  STAFF_STALE_MS,
} from "@/lib/staff-query";
import type { LegacyOwnerView } from "@/lib/staff-views";

export interface JaguarOwnerExecutiveProps {
  isOwner?: boolean;
  theme?: "dark" | "light";
  dash: StaffDashboardData | null;
  orders: OrderView[];
  completionPct?: number;
  maxBar?: number;
  pockets?: PocketBalances | null;
  onOpenQuickWorkingCapital?: () => void;
  onPocketsUpdated?: (p?: PocketBalances) => void;
  onViewChange: (v: LegacyOwnerView) => void;
  onPickMember?: (code: string) => void;
  onExportCsv?: () => void;
  onRequestOwnerUnlock?: (nextView?: LegacyOwnerView) => void;
  onEditOrder?: (payload: TxEditPayload) => Promise<void>;
  token?: string;
  staffName?: string;
  setToast?: (t: { msg: string; error?: boolean } | null) => void;
  onError?: (e: unknown) => void;
}

type TimeTier1 = "day" | "week" | "month";
type TimeTier2 = "today" | "yesterday" | "7d" | "30d" | "custom";
type UnitTab = "all" | AnalysisUnitKind;

const UNIT_META: {
  key: AnalysisUnitKind;
  label: string;
  title: string;
  icon: string;
}[] = [
  {
    key: "bottle",
    label: "ขวด",
    title: "น้ำสมุนไพร (1L)",
    icon: BRAND_ASSETS.products_modern.bottle_1l,
  },
  {
    key: "gram",
    label: "กรัม",
    title: "ดอกคัดเกรด",
    icon: BRAND_ASSETS.products_modern.flower_jar,
  },
  {
    key: "pack",
    label: "ซอง",
    title: "บุหรี่ซอง",
    icon: BRAND_ASSETS.products_modern.cigarettes,
  },
  {
    key: "piece",
    label: "ชุด",
    title: "โปรเขียว-เหลือง / คอมโบ",
    icon: BRAND_ASSETS.products_modern.unit_combo_set,
  },
];

function todayBkkIso(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function addDaysIso(isoDate: string, delta: number): string {
  const ms = Date.parse(`${isoDate}T12:00:00Z`) + delta * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

function baht(n: number): string {
  return `฿${Math.round(Number(n) || 0).toLocaleString("th-TH")}`;
}

function compactBaht(n: number): string {
  const v = Math.round(Number(n) || 0);
  if (Math.abs(v) >= 1_000_000) return `฿${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 100_000) return `฿${Math.round(v / 1000)}k`;
  if (Math.abs(v) >= 1_000) return `฿${(v / 1000).toFixed(1)}k`;
  return `฿${v.toLocaleString("th-TH")}`;
}

function CollapseButton({
  id,
  expanded,
  onToggle,
}: {
  id?: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <button type="button" id={id} aria-expanded={expanded} onClick={onToggle} className="sf-section-toggle">
      {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      <span>{expanded ? "ย่อ" : "ขยาย"}</span>
    </button>
  );
}

function SummaryCard({
  label,
  value,
  tone = "neutral",
  icon,
  sub,
  footer,
}: {
  label: string;
  value: string;
  tone?: "income" | "expense" | "gold" | "info" | "neutral";
  icon: string;
  sub?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <article
      className="dash-kpi"
      data-zone={
        tone === "gold" ? "finance" : tone === "info" ? "ops" : tone === "income" ? "sales" : tone === "expense" ? "expense" : "system"
      }
    >
      <p className="dash-kpi-label">
        <span className="dash-pod" style={{ width: 28, height: 28 }}>
          <img
            src={icon}
            alt=""
            aria-hidden="true"
            width={18}
            height={18}
            loading="lazy"
            decoding="async"
            className="size-4.5 shrink-0 object-contain"
          />
        </span>
        <span className="min-w-0 truncate">{label}</span>
      </p>
      <p className={`dash-kpi-value ${tone === "neutral" ? "" : `is-${tone}`}`}>{value}</p>
      {sub ? <p className="dash-kpi-sub">{sub}</p> : null}
      {footer ? <div className="mt-1">{footer}</div> : null}
    </article>
  );
}

export function JaguarOwnerExecutive({
  isOwner = true,
  dash,
  orders,
  completionPct = 0,
  maxBar,
  pockets: propPockets,
  onOpenQuickWorkingCapital,
  onPocketsUpdated,
  onViewChange,
  onPickMember,
  onExportCsv,
  onEditOrder,
  token,
  staffName = "พนักงานหน้าร้าน",
  setToast,
}: JaguarOwnerExecutiveProps) {
  const sessionToken = useMemo(() => {
    if (token) return token;
    return readStaffSession()?.token ?? "";
  }, [token]);
  const effectiveToken = token || sessionToken;

  const eco = useEcosystemFilter();
  const [tier1, setTier1] = useState<TimeTier1>(() =>
    eco.granularity === "week" ? "week" : eco.granularity === "month" ? "month" : "day",
  );
  const [tier2, setTier2] = useState<TimeTier2>(() => {
    if (eco.preset === "yesterday" || eco.preset === "7d" || eco.preset === "30d" || eco.preset === "custom") {
      return eco.preset;
    }
    return "today";
  });

  const todayIso = useMemo(() => todayBkkIso(), []);
  const [customFromDate, setCustomFromDate] = useState<string>(todayIso);
  const [customToDate, setCustomToDate] = useState<string>(todayIso);
  const [customStartTime, setCustomStartTime] = useState<string>("00:00");
  const [customEndTime, setCustomEndTime] = useState<string>("23:59");

  const [unitFilter, setUnitFilter] = useState<UnitTab>("all");
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [financeModalTab, setFinanceModalTab] = useState<FinanceControlTab | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  const ALL_EXEC_SECTIONS = ["time", "finance", "units", "trend"] as const;
  const allExecCollapsed = ALL_EXEC_SECTIONS.every((k) => Boolean(collapsedSections[k]));
  const toggleSection = (key: string) => {
    unlockSfx();
    playSfx("tap");
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const toggleAllSections = () => {
    unlockSfx();
    playSfx("tap");
    if (allExecCollapsed) {
      setCollapsedSections({});
    } else {
      setCollapsedSections({ time: true, finance: true, units: true, trend: true });
    }
  };

  const handleSelectTier1 = (next: TimeTier1) => {
    unlockSfx();
    playSfx("filter");
    setTier1(next);
    const gran: Granularity = next;
    let nextPreset: DatePreset = eco.preset;
    if (next === "week" && tier2 === "today") {
      setTier2("7d");
      nextPreset = "7d";
    } else if (next === "month" && (tier2 === "today" || tier2 === "yesterday" || tier2 === "7d")) {
      setTier2("30d");
      nextPreset = "30d";
    } else if (next === "day" && (tier2 === "7d" || tier2 === "30d")) {
      setTier2("today");
      nextPreset = "today";
    }
    eco.set({ granularity: gran, preset: nextPreset });
  };

  const handleSelectTier2 = (next: TimeTier2) => {
    unlockSfx();
    playSfx("filter");
    setTier2(next);
    if (next === "custom") {
      eco.set({ preset: "custom", from: customFromDate, to: customToDate });
    } else {
      eco.set({
        preset: next,
        from: null,
        to: null,
        granularity: next === "30d" ? "month" : next === "7d" ? "week" : "day",
      });
      if (next === "30d") setTier1("month");
      else if (next === "7d") setTier1("week");
      else setTier1("day");
    }
  };

  const analysisFilter = useMemo(() => {
    if (tier2 === "custom") {
      return {
        period: "custom" as AnalysisPeriod,
        fromDate: customFromDate,
        toDate: customToDate,
        startTime: customStartTime,
        endTime: customEndTime,
      };
    }
    if (tier2 === "yesterday") {
      const y = addDaysIso(todayIso, -1);
      return {
        period: "custom" as AnalysisPeriod,
        fromDate: y,
        toDate: y,
        startTime: "00:00",
        endTime: "23:59",
      };
    }
    if (tier2 === "7d" || tier1 === "week") {
      return { period: "weekly" as AnalysisPeriod, fromDate: null, toDate: null, startTime: null, endTime: null };
    }
    if (tier2 === "30d" || tier1 === "month") {
      return { period: "monthly" as AnalysisPeriod, fromDate: null, toDate: null, startTime: null, endTime: null };
    }
    return { period: "daily" as AnalysisPeriod, fromDate: null, toDate: null, startTime: null, endTime: null };
  }, [tier1, tier2, todayIso, customFromDate, customToDate, customStartTime, customEndTime]);

  const ledgerFilter = useMemo(
    () => ({
      preset: (tier2 === "custom" ? "custom" : tier2) as DatePreset,
      from: tier2 === "custom" ? customFromDate : null,
      to: tier2 === "custom" ? customToDate : null,
      granularity: tier1 as Granularity,
    }),
    [tier1, tier2, customFromDate, customToDate],
  );

  // SWR React Query: 0ms from cache + background stale refresh
  const pocketsQuery = useQuery({
    queryKey: STAFF_QUERY_KEYS.pockets(),
    queryFn: () => staffQuickPocketsSnapshot({ data: { token: effectiveToken, preset: "today" } }),
    enabled: Boolean(effectiveToken),
    staleTime: STAFF_STALE_MS,
    gcTime: STAFF_GC_MS,
    placeholderData: keepPreviousData,
  });

  const analysisQuery = useQuery({
    queryKey: STAFF_QUERY_KEYS.salesAnalysis(analysisFilter),
    queryFn: () =>
      staffSalesAnalysis({
        data: {
          token: effectiveToken,
          period: analysisFilter.period,
          fromDate: analysisFilter.fromDate,
          toDate: analysisFilter.toDate,
          startTime: analysisFilter.startTime,
          endTime: analysisFilter.endTime,
        },
      }),
    enabled: Boolean(effectiveToken),
    staleTime: STAFF_STALE_MS,
    gcTime: STAFF_GC_MS,
    placeholderData: keepPreviousData,
  });

  const ledgerQuery = useQuery({
    queryKey: STAFF_QUERY_KEYS.ledger(ledgerFilter),
    queryFn: () =>
      staffLedgerSummary({
        data: {
          token: effectiveToken,
          preset: ledgerFilter.preset,
          from: ledgerFilter.from,
          to: ledgerFilter.to,
          granularity: ledgerFilter.granularity,
        },
      }),
    enabled: Boolean(effectiveToken),
    staleTime: STAFF_STALE_MS,
    gcTime: STAFF_GC_MS,
    placeholderData: keepPreviousData,
  });

  const pockets: PocketBalances | null =
    pocketsQuery.data?.pockets ?? propPockets ?? ledgerQuery.data?.pockets ?? null;
  const analysis = analysisQuery.data?.analysis ?? null;
  const ledger = ledgerQuery.data ?? null;

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === "received" || o.status === "delivering").length,
    [orders],
  );

  const periodIncome = Math.round(ledger?.income ?? analysis?.totalRevenue ?? dash?.todayRevenue ?? 0);
  const periodCashIn = Math.round(ledger?.incomeByMethod.cash ?? analysis?.channels.cash.revenue ?? 0);
  const periodQrIn = Math.round(ledger?.incomeByMethod.qr ?? analysis?.channels.qr.revenue ?? 0);
  const periodExpense = Math.round(ledger?.expense ?? 0);
  const periodNet = Math.round(
    analysis
      ? periodIncome - periodExpense - Math.max(0, analysis.totalCogs ?? 0)
      : periodIncome - periodExpense,
  );
  const counterCash = Math.round(pockets?.counterCash.available ?? 0);
  const workingCapital = Math.round(pockets?.workingCapital.available ?? 0);
  const safeBalance = Math.round(pockets?.safe?.available ?? 0);

  const revenueDeltaPct = useMemo(() => {
    if (tier2 !== "today") return null;
    const bars = dash?.weeklyBars;
    const todayRevenue = dash?.todayRevenue;
    if (!bars || bars.length < 2 || todayRevenue == null) return null;
    const yesterdayRevenue = bars[bars.length - 2].revenue;
    if (!yesterdayRevenue || yesterdayRevenue <= 0) return null;
    return Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 1000) / 10;
  }, [dash, tier2]);

  const donutSlices = useMemo(() => {
    return [
      { id: "cash", label: "เงินสด", value: Math.max(0, periodCashIn), color: "#10B981" },
      { id: "qr", label: "โอน QR", value: Math.max(0, periodQrIn), color: "#38BDF8" },
      { id: "expense", label: "รายจ่าย", value: Math.max(0, periodExpense), color: "#F43F5E" },
    ];
  }, [periodCashIn, periodQrIn, periodExpense]);

  // Real-unit summary (ขวด / กรัม / ซอง / ชุด) + expandable channel % breakdown
  const unitGroups = useMemo(() => {
    const products = analysis?.products ?? [];
    return UNIT_META.map((u) => {
      const skus = products.filter((p) => p.unitKind === u.key);
      const qty =
        u.key === "bottle"
          ? analysis?.totalBottles ?? skus.reduce((s, r) => s + r.displayQty, 0)
          : u.key === "gram"
            ? analysis?.totalGrams ?? skus.reduce((s, r) => s + r.displayQty, 0)
            : u.key === "pack"
              ? analysis?.totalSmokePacks ?? skus.reduce((s, r) => s + r.displayQty, 0)
              : analysis?.totalOtherPieces ?? skus.reduce((s, r) => s + r.displayQty, 0);
      const rev = skus.reduce((s, r) => s + r.revenue, 0);
      const cashRev = skus.reduce((s, r) => s + r.channels.cash.revenue, 0);
      const qrRev = skus.reduce((s, r) => s + r.channels.qr.revenue, 0);
      const delRev = skus.reduce((s, r) => s + r.channels.delivery.revenue, 0);
      const cashUnits = skus.reduce((s, r) => s + r.channels.cash.units, 0);
      const qrUnits = skus.reduce((s, r) => s + r.channels.qr.units, 0);
      const delUnits = skus.reduce((s, r) => s + r.channels.delivery.units, 0);
      const totalChRev = Math.max(1, cashRev + qrRev + delRev);
      return {
        ...u,
        qty,
        revenue: Math.round(rev),
        skuCount: skus.length,
        skus,
        channels: {
          cash: { pct: Math.round((cashRev / totalChRev) * 100), revenue: Math.round(cashRev), units: cashUnits },
          qr: { pct: Math.round((qrRev / totalChRev) * 100), revenue: Math.round(qrRev), units: qrUnits },
          delivery: { pct: Math.round((delRev / totalChRev) * 100), revenue: Math.round(delRev), units: delUnits },
        },
      };
    });
  }, [analysis]);

  const visibleProductRows: ProductSalesRow[] = useMemo(() => {
    const all = analysis?.products ?? [];
    if (unitFilter === "all") return all;
    return all.filter((r) => r.unitKind === unitFilter);
  }, [analysis, unitFilter]);

  const weeklyBars = useMemo(() => dash?.weeklyBars ?? [], [dash]);
  const weekTotals = useMemo(
    () =>
      weeklyBars.reduce(
        (acc, bar) => ({
          revenue: acc.revenue + (bar.revenue || 0),
          orders: acc.orders + (bar.orders || 0),
          stamps: acc.stamps + (bar.stamps || 0),
        }),
        { revenue: 0, orders: 0, stamps: 0 },
      ),
    [weeklyBars],
  );
  const barMax = Math.max(1, maxBar ?? 0, ...weeklyBars.map((bar) => bar.revenue || 0));

  const quickTxFeed: FeedItem[] = useMemo(() => {
    if (ledger?.feed?.length) return ledger.feed.slice(0, 12);
    return orders.slice(0, 10).map<FeedItem>((o) => {
      const itemsText = o.items.map((it) => `${it.name}×${it.qty}`).join(", ");
      const isQr = (o.area ?? "").includes("QR") || (o.area ?? "").includes("โอน");
      return {
        key: `ord-${o.orderCode}`,
        id: o.id,
        kind: "income",
        src: "order",
        amount: o.total,
        label: `บิล ${o.orderCode}`,
        sub: [itemsText || "ขายหน้าร้าน", o.area].filter(Boolean).join(" · "),
        category: "ยอดขาย POS",
        method: isQr ? "qr" : "cash",
        vipTag: o.vipTag,
        note: o.note,
        area: o.area,
        staffLabel: o.staffLabel,
        items: o.items,
        at: o.createdAt,
        counted: o.status !== "cancelled",
        orderCode: o.orderCode,
      };
    });
  }, [ledger, orders]);

  const rangeLabel = analysis?.window.label ?? eco.range.label;
  const orderCount = analysis?.orderCount ?? ledger?.orderCount ?? 0;
  const cogs = Math.round(analysis?.totalCogs ?? 0);
  const profitMarginPct = periodIncome > 0 ? Math.round((periodNet / periodIncome) * 100) : null;
  const hasQueryError = analysisQuery.isError || ledgerQuery.isError || pocketsQuery.isError;

  const openExpenseLedger = () => {
    onViewChange("ledger");
    if (typeof window !== "undefined") {
      window.setTimeout(() => window.dispatchEvent(new CustomEvent("jg-focus-expense")), 60);
    }
  };

  const openPocketManager = () => {
    if (isOwner) setFinanceModalTab("safe");
    else onOpenQuickWorkingCapital?.();
  };

  return (
    <div className="jg-exec grid min-w-0 grid-cols-1 gap-4" data-overview-root="true">
      {/* 1. Branch & live status */}
      <header className="dash-card" aria-label="แถบสาขาและสถานะสด" data-smart-section="สถานะสาขา">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="dash-pod" style={{ width: 40, height: 40 }}>
              <img
                src={BRAND_ASSETS.extra_ops.live_status}
                alt=""
                aria-hidden="true"
                width={24}
                height={24}
                decoding="async"
                className="size-6 shrink-0 object-contain"
              />
            </span>
            <div className="min-w-0">
              <p className="dash-eyebrow">JAGUAR SPK · ภาพรวมร้าน</p>
              <h1 className="mt-0.5 flex min-w-0 items-center gap-1.5 text-base font-extrabold leading-snug text-[var(--dash-text)] sm:text-lg">
                <MapPin size={16} className="dash-income shrink-0" />
                <span className="truncate">สาขา ซอยบุญศิริ 6 · ปากน้ำ สมุทรปราการ</span>
              </h1>
              <p className="dash-sub mt-0.5">
                {staffName || "พนักงานหน้าร้าน"} · {isOwner ? "เจ้าของร้าน" : "พนักงาน"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="dash-chip dash-chip-static">
              <span className="dash-live-dot" aria-hidden="true" />
              เปิดร้าน · LIVE
            </span>
            <button
              type="button"
              onClick={() => onViewChange("orders")}
              onMouseEnter={() => effectiveToken && prefetchStaffTab("orders", effectiveToken)}
              className="dash-chip is-tone-sky"
            >
              <img
                src={BRAND_ASSETS.ops_modern.orders_list}
                alt=""
                aria-hidden="true"
                width={16}
                height={16}
                decoding="async"
                className="size-4 shrink-0 object-contain"
              />
              <span>บิลรอทำ {pendingOrdersCount}</span>
            </button>
            <button
              type="button"
              onClick={() => onViewChange("stamp")}
              className="dash-chip is-tone-violet"
            >
              <Sparkles size={14} className="dash-gold" />
              <span>แต้มวันนี้ +{dash?.todayStamps ?? 0}</span>
            </button>
            <button
              type="button"
              id="overview-collapse-all-btn"
              onClick={toggleAllSections}
              className="sf-section-toggle"
            >
              {allExecCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
              <span>{allExecCollapsed ? "ขยายทั้งหมด" : "ย่อทั้งหมด"}</span>
            </button>
          </div>
        </div>
      </header>

      {hasQueryError && (
        <div
          role="alert"
          id="overview-query-error"
          className="dash-alert flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold"
        >
          <span>โหลดข้อมูลภาพรวมไม่ครบ บางตัวเลขอาจไม่เป็นปัจจุบัน</span>
          <button
            type="button"
            onClick={() => {
              void analysisQuery.refetch();
              void ledgerQuery.refetch();
              void pocketsQuery.refetch();
            }}
            className="dash-btn dash-btn-sm"
          >
            ลองโหลดใหม่
          </button>
        </div>
      )}

      {/* 2. Period filter */}
      <section className="dash-card" aria-label="ตัวกรองช่วงเวลา" data-smart-section="ตัวกรองเวลา">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="dash-seg" role="group" aria-label="ระดับช่วงเวลา">
              {(
                [
                  { id: "day", label: "รายวัน", icon: BRAND_ASSETS.extra_ops.today_daily },
                  { id: "week", label: "รายสัปดาห์", icon: BRAND_ASSETS.extra_ops.weekly_7d },
                  { id: "month", label: "รายเดือน", icon: BRAND_ASSETS.extra_ops.monthly_30d },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  id={`overview-t1-${opt.id}`}
                  aria-pressed={tier1 === opt.id}
                  onClick={() => handleSelectTier1(opt.id)}
                  className="dash-seg-btn"
                >
                  <img
                    src={opt.icon}
                    alt=""
                    aria-hidden="true"
                    width={16}
                    height={16}
                    decoding="async"
                    className="size-4 shrink-0 object-contain"
                  />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="ช่วงเวลาที่เลือก">
              {(
                [
                  { id: "today", label: "วันนี้" },
                  { id: "yesterday", label: "เมื่อวาน" },
                  { id: "7d", label: "7 วัน" },
                  { id: "30d", label: "30 วัน" },
                  { id: "custom", label: "กำหนดเอง" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  id={`overview-t2-${opt.id}`}
                  aria-pressed={tier2 === opt.id}
                  onClick={() => handleSelectTier2(opt.id)}
                  className="dash-chip"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="dash-sub inline-flex items-center gap-1.5">
              <Clock3 size={14} />
              {rangeLabel}
            </span>
            <CollapseButton expanded={!collapsedSections.time} onToggle={() => toggleSection("time")} />
          </div>
        </div>

        {!collapsedSections.time && tier2 === "custom" && (
          <div className="dash-panel mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                { label: "จากวันที่", type: "date", value: customFromDate, onChange: (v: string) => { setCustomFromDate(v); eco.set({ preset: "custom", from: v, to: customToDate }); } },
                { label: "เวลาเริ่ม", type: "time", value: customStartTime, onChange: setCustomStartTime },
                { label: "ถึงวันที่", type: "date", value: customToDate, onChange: (v: string) => { setCustomToDate(v); eco.set({ preset: "custom", from: customFromDate, to: v }); } },
                { label: "ถึงเวลา", type: "time", value: customEndTime, onChange: setCustomEndTime },
              ] as const
            ).map((field) => (
              <label key={field.label} className="grid gap-1.5">
                <span className="dash-label">{field.label}</span>
                <input
                  type={field.type}
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  className="min-h-10 rounded-lg border border-[var(--dash-border-strong)] bg-[var(--dash-card)] px-2.5 text-base font-semibold text-[var(--dash-text)] sm:text-sm"
                />
              </label>
            ))}
          </div>
        )}
      </section>

      {/* 3. Finance summary */}
      <section className="dash-card" aria-label="สรุปการเงินร้าน" data-smart-section="สรุปการเงิน">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="dash-title">สรุปการเงิน</h2>
            <p className="dash-sub mt-0.5">ตัวเลขจากบิลและรายการจริง · {rangeLabel}</p>
          </div>
          <div className="flex items-center gap-2">
            {revenueDeltaPct !== null && (
              <span
                className={`dash-delta ${revenueDeltaPct >= 0 ? "is-up" : "is-down"}`}
                title="เทียบยอดขายวันนี้กับเมื่อวาน (จากข้อมูลจริง)"
              >
                {revenueDeltaPct >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                {Math.abs(revenueDeltaPct)}% vs เมื่อวาน
              </span>
            )}
            <CollapseButton
              id="overview-toggle-finance"
              expanded={!collapsedSections.finance}
              onToggle={() => toggleSection("finance")}
            />
          </div>
        </div>

        {!collapsedSections.finance && (
          <div className="mt-4 flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <SummaryCard
                label="รายรับรวมช่วงนี้"
                value={baht(periodIncome)}
                tone="income"
                icon={BRAND_ASSETS.extra_ops.total_revenue}
                sub={`สด ${baht(periodCashIn)} · โอน/QR ${baht(periodQrIn)}`}
                footer={<p className="dash-sub">{orderCount} บิลในช่วงนี้</p>}
              />
              <SummaryCard
                label="รายจ่ายรวม"
                value={baht(periodExpense)}
                tone="expense"
                icon={BRAND_ASSETS.extra_ops.total_expenses}
                sub={`ต้นทุนขาย (COGS) ${baht(cogs)}`}
                footer={
                  <button
                    type="button"
                    onClick={openExpenseLedger}
                    className="dash-btn dash-btn-sm is-tone-amber"
                  >
                    ดูรายการจ่าย
                    <ChevronRight size={13} />
                  </button>
                }
              />
              <SummaryCard
                label="กำไรสุทธิ"
                value={baht(periodNet)}
                tone="gold"
                icon={BRAND_ASSETS.extra_ops.wallet}
                sub="หลังหักต้นทุนขายและรายจ่าย"
                footer={
                  <p className="dash-sub">
                    {profitMarginPct === null ? "ยังไม่มียอดขายในช่วงนี้" : `อัตรากำไร ${profitMarginPct}%`}
                  </p>
                }
              />
              <SummaryCard
                label="เงินพักทุน"
                value={baht(workingCapital)}
                tone="info"
                icon={BRAND_ASSETS.extra_ops.pending_capital}
                sub="เงินพักทุนสีทองพร้อมใช้"
                footer={
                  <button
                    type="button"
                    onClick={() => onOpenQuickWorkingCapital?.()}
                    className="dash-btn dash-btn-sm is-tone-amber"
                  >
                    ดูเงินพักทุน
                    <ChevronRight size={13} />
                  </button>
                }
              />
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="dash-panel flex min-w-0 flex-col lg:col-span-7">
                <h3 className="dash-label text-[var(--dash-text)]">สัดส่วนการรับ-จ่ายในช่วงนี้</h3>
                <div className="mt-3 flex min-h-0 flex-1">
                  <JaguarDonutChart
                    slices={donutSlices}
                    centerTitle="สัดส่วนเงิน"
                    unitPrefix="฿"
                    id="overview-mini-donut"
                  />
                </div>
              </div>

              <div className="dash-panel flex min-w-0 flex-col gap-2.5 lg:col-span-5">
                <h3 className="dash-label text-[var(--dash-text)]">เงินสดในร้านตอนนี้</h3>
                <button
                  type="button"
                  onClick={() => onViewChange("shift")}
                  onMouseEnter={() => effectiveToken && prefetchStaffTab("shift", effectiveToken)}
                  className="dash-row"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="dash-pod">
                      <img
                        src={BRAND_ASSETS.extra_ops.cash_in_hand}
                        alt=""
                        aria-hidden="true"
                        width={20}
                        height={20}
                        loading="lazy"
                        decoding="async"
                        className="size-5 shrink-0 object-contain"
                      />
                    </span>
                    <span className="min-w-0 text-left">
                      <span className="block truncate text-[13px] font-bold">{pocketMeta("counter_cash").short}</span>
                      <span className="dash-sub block truncate">เงินสดหน้าร้านกะปัจจุบัน</span>
                    </span>
                  </span>
                  <span className="dash-num shrink-0 text-sm font-extrabold">{baht(counterCash)}</span>
                </button>

                <div className="dash-row">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="dash-pod">
                      <img
                        src={BRAND_ASSETS.extra_ops.pending_capital}
                        alt=""
                        aria-hidden="true"
                        width={20}
                        height={20}
                        loading="lazy"
                        decoding="async"
                        className="size-5 shrink-0 object-contain"
                      />
                    </span>
                    <span className="min-w-0 text-left">
                      <span className="block truncate text-[13px] font-bold">เงินพักทุน</span>
                      <span className="dash-sub block truncate">เงินทุนสำรองของร้าน</span>
                    </span>
                  </span>
                  <span className="dash-num dash-gold shrink-0 text-sm font-extrabold">{baht(workingCapital)}</span>
                </div>

                <button
                  type="button"
                  onClick={() => onViewChange("vault")}
                  onMouseEnter={() => effectiveToken && prefetchStaffTab("vault", effectiveToken)}
                  className="dash-row"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="dash-pod">
                      <img
                        src={BRAND_ASSETS.ops_modern.shift_safe}
                        alt=""
                        aria-hidden="true"
                        width={20}
                        height={20}
                        loading="lazy"
                        decoding="async"
                        className="size-5 shrink-0 object-contain"
                      />
                    </span>
                    <span className="min-w-0 text-left">
                      <span className="block truncate text-[13px] font-bold">ตู้เซฟ</span>
                      <span className="dash-sub block truncate">ยอดสะสมในตู้เซฟร้าน</span>
                    </span>
                  </span>
                  <span className="dash-num dash-income shrink-0 text-sm font-extrabold">{baht(safeBalance)}</span>
                </button>

                <button type="button" onClick={openPocketManager} className="dash-btn dash-btn-primary dash-btn-block mt-auto">
                  <span>จัดการกระเป๋าเงิน</span>
                  <ExternalLink size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 4. Real-unit sales analysis */}
      <section className="dash-card" aria-label="ตารางวิเคราะห์หน่วยขายจริง" data-smart-section="วิเคราะห์หน่วยขาย">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="dash-title">วิเคราะห์หน่วยขายจริง</h2>
            <p className="dash-sub mt-0.5">ขวด · กรัม · ซอง · ชุด — แตะแต่ละรายการเพื่อดูสัดส่วนช่องทางขาย</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {!collapsedSections.units &&
              (
                [
                  { id: "all", label: "ทั้งหมด" },
                  { id: "bottle", label: "ขวด" },
                  { id: "gram", label: "กรัม" },
                  { id: "pack", label: "ซอง" },
                  { id: "piece", label: "ชุด" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={unitFilter === t.id}
                  onClick={() => setUnitFilter(t.id)}
                  className="dash-chip"
                >
                  {t.label}
                </button>
              ))}
            <CollapseButton
              id="overview-toggle-units"
              expanded={!collapsedSections.units}
              onToggle={() => toggleSection("units")}
            />
          </div>
        </div>

        {!collapsedSections.units && (
          <>
            <div className="mt-4 grid gap-2">
              {unitGroups
                .filter((g) => unitFilter === "all" || g.key === unitFilter)
                .map((grp) => {
                  const rowKey = `unit-${grp.key}`;
                  const expanded = expandedRowId === rowKey;
                  return (
                    <div key={grp.key} className="dash-panel overflow-hidden !p-0">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          setExpandedRowId((cur) => (cur === rowKey ? null : rowKey));
                        }}
                        className="flex min-h-14 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--dash-card)]"
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="dash-pod">
                            <img
                              src={grp.icon}
                              alt=""
                              aria-hidden="true"
                              width={22}
                              height={22}
                              loading="lazy"
                              decoding="async"
                              className="size-5.5 shrink-0 object-contain"
                            />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-bold sm:text-sm">
                              {grp.label} · {grp.title}
                            </span>
                            <span className="dash-sub block truncate">
                              {grp.skuCount} รายการ · สด {grp.channels.cash.pct}% · โอน {grp.channels.qr.pct}%
                            </span>
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-3 text-right">
                          <span className="grid gap-0.5">
                            <span className="dash-num text-sm font-extrabold">
                              {grp.qty.toLocaleString("th-TH")} {grp.label}
                            </span>
                            <span className="dash-num dash-income text-xs font-bold">{baht(grp.revenue)}</span>
                          </span>
                          {expanded ? <ChevronDown size={16} className="dash-muted" /> : <ChevronRight size={16} className="dash-muted" />}
                        </span>
                      </button>

                      {expanded && (
                        <div className="border-t border-[var(--dash-border)] px-3.5 py-3">
                          <div className="grid gap-2 sm:grid-cols-3">
                            {(
                              [
                                { key: "cash", label: "เงินสดหน้าร้าน", tone: "is-income", text: "dash-income" },
                                { key: "qr", label: "โอน / QR", tone: "is-info", text: "dash-info" },
                                { key: "delivery", label: "เดลิเวอรี่ / อื่นๆ", tone: "is-gold", text: "dash-gold" },
                              ] as const
                            ).map((ch) => (
                              <div key={ch.key} className="dash-inset p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <span className={`text-xs font-bold ${ch.text}`}>{ch.label}</span>
                                  <span className="dash-num text-xs font-extrabold">{grp.channels[ch.key].pct}%</span>
                                </div>
                                <p className="dash-sub dash-num mt-1">
                                  {grp.channels[ch.key].units.toLocaleString("th-TH")} {grp.label} ·{" "}
                                  {baht(grp.channels[ch.key].revenue)}
                                </p>
                                <div className="dash-track mt-2">
                                  <div
                                    className={`dash-fill ${ch.tone}`}
                                    style={{ width: `${grp.channels[ch.key].pct}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            {visibleProductRows.length > 0 && (
              <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--dash-border)]">
                <table className="dash-table min-w-[320px]">
                  <thead>
                    <tr>
                      <th scope="col">สินค้า</th>
                      <th scope="col" className="is-num">จำนวนจริง</th>
                      <th scope="col" className="is-num">ยอดขาย</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProductRows.slice(0, 14).map((row) => {
                      const key = `sku-${row.id}`;
                      const isOpen = expandedRowId === key;
                      const rowRev = Math.max(1, row.revenue);
                      const cashP = Math.round((row.channels.cash.revenue / rowRev) * 100);
                      const qrP = Math.round((row.channels.qr.revenue / rowRev) * 100);
                      const delP = Math.max(0, 100 - cashP - qrP);
                      return (
                        <Fragment key={row.id}>
                          <tr
                            onClick={() => setExpandedRowId((cur) => (cur === key ? null : key))}
                            className="is-clickable"
                          >
                            <td>
                              <div className="flex min-w-0 items-center gap-2">
                                <button
                                  type="button"
                                  aria-expanded={isOpen}
                                  aria-label={`ดูรายละเอียดช่องทางขายของ ${row.name}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedRowId((cur) => (cur === key ? null : key));
                                  }}
                                  className="inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-lg"
                                >
                                  {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} className="dash-muted" />}
                                </button>
                                <span className="dash-pod" style={{ width: 28, height: 28 }}>
                                  <img
                                    src={getModernProductIcon(row.id)}
                                    alt=""
                                    aria-hidden="true"
                                    width={18}
                                    height={18}
                                    loading="lazy"
                                    decoding="async"
                                    className="size-4.5 shrink-0 object-contain"
                                  />
                                </span>
                                <span className="truncate font-bold">{row.name}</span>
                              </div>
                            </td>
                            <td className="is-num font-bold">
                              {row.displayQty.toLocaleString("th-TH")} {row.unitLabel}
                            </td>
                            <td className="is-num dash-income font-extrabold">{baht(row.revenue)}</td>
                          </tr>
                          {isOpen && (
                            <tr>
                              <td colSpan={3} className="!bg-[var(--dash-inset)] text-xs">
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                  <span className="dash-income font-bold">
                                    สด {cashP}% ({baht(row.channels.cash.revenue)})
                                  </span>
                                  <span className="dash-info font-bold">
                                    โอน QR {qrP}% ({baht(row.channels.qr.revenue)})
                                  </span>
                                  {delP > 0 && (
                                    <span className="dash-gold font-bold">
                                      อื่นๆ {delP}% ({baht(row.channels.delivery.revenue)})
                                    </span>
                                  )}
                                  <span className="dash-muted font-semibold">
                                    กำไรขั้นต้น {baht(row.grossProfit)}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {/* 5. 7-day trend & member pulse */}
      <section className="dash-card" aria-label="แนวโน้มยอดขาย 7 วันและกิจกรรมสมาชิก" data-smart-section="แนวโน้ม 7 วัน & สมาชิก">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="dash-title">แนวโน้ม 7 วัน &amp; กิจกรรมสมาชิก VIP</h2>
            <p className="dash-sub mt-0.5">
              ยอดขายรายวันย้อนหลัง 7 วัน · แต้มวันนี้ · แตะชื่อสมาชิกเพื่อเปิดบัตรและตอกแต้ม
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="dash-chip dash-chip-static">
              รับแล้ววันนี้ {dash?.todayDelivered ?? 0} · รอรับ {dash?.activeOrders ?? 0} · ปิดแล้ว {completionPct}%
            </span>
            <CollapseButton
              id="overview-toggle-trend"
              expanded={!collapsedSections.trend}
              onToggle={() => toggleSection("trend")}
            />
          </div>
        </div>

        {!collapsedSections.trend && (
          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="dash-panel min-w-0 lg:col-span-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="dash-label text-[var(--dash-text)]">ยอดขาย 7 วันล่าสุด</h3>
                <span className="dash-sub dash-num">
                  รวม {baht(weekTotals.revenue)} · {weekTotals.orders} บิล · แต้ม +{weekTotals.stamps}
                </span>
              </div>
              {weeklyBars.length === 0 ? (
                <p className="dash-inset mt-3 border-dashed px-3 py-6 text-center text-xs font-semibold dash-muted">
                  ยังไม่มีข้อมูลยอดขายย้อนหลัง
                </p>
              ) : (
                <div className="mt-4 flex items-end gap-1.5 sm:gap-2" role="list" aria-label="ยอดขายรายวัน 7 วันล่าสุด">
                  {weeklyBars.map((bar, i) => {
                    const isToday = i === weeklyBars.length - 1;
                    const pct = Math.min(100, Math.round(((bar.revenue || 0) / barMax) * 100));
                    return (
                      <div
                        key={bar.full}
                        role="listitem"
                        aria-label={`${bar.full}: ${baht(bar.revenue)}, ${bar.orders} บิล, ${bar.stamps} แต้ม`}
                        className="dash-bar-col"
                      >
                        <span className={`dash-num text-[11px] font-bold ${isToday ? "dash-income" : "dash-muted"}`}>
                          {compactBaht(bar.revenue)}
                        </span>
                        <div className="dash-bar-area" aria-hidden="true">
                          <div
                            className={`dash-bar ${isToday ? "is-today" : ""}`}
                            style={{ height: `${Math.max(bar.revenue > 0 ? 6 : 2, pct)}%` }}
                          />
                        </div>
                        <span className={`max-w-full truncate text-[11px] font-bold ${isToday ? "dash-income" : "dash-muted"}`}>
                          {isToday ? "วันนี้" : bar.day}
                        </span>
                        <span className="dash-num dash-muted text-[11px]">{bar.orders} บิล</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="dash-panel min-w-0 lg:col-span-5">
              <StaffMemberPulse
                dash={dash}
                onPickMember={onPickMember}
                onOpenMembers={() => onViewChange("stamp")}
              />
            </div>
          </div>
        )}
      </section>

      {/* 6. Recent bills & shortcuts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-2.5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <h2 className="dash-title">กิจกรรมบิลล่าสุด</h2>
            <OpenUnifiedHistoryButton
              id="overview-bills-open-history"
              category="orders"
              label="ดูในเมนูประวัติรวม (9 หมวด)"
              onViewChange={onViewChange}
            />
          </div>
          <TransactionHistoryList
            items={quickTxFeed}
            sequenceFrom={ledger?.feed?.length ? ledger.feed : quickTxFeed}
            canEdit={isOwner}
            onEdit={onEditOrder}
            title="รายการบิล"
            emptyText="ยังไม่มีรายการบิลในช่วงเวลานี้"
          />
        </div>

        <aside className="dash-card flex flex-col gap-4 lg:col-span-4" aria-label="ทางลัดและสรุปด่วน">
          <div>
            <h2 className="dash-title">ทางลัด</h2>
            <p className="dash-sub mt-1">เปิดประวัติรวมทุกประเภท บันทึกยอด CSV หรือตรวจนับเงินสดปิดกะ</p>
          </div>
          <div className="mt-auto grid gap-2">
            <button
              type="button"
              id="overview-open-unified-history"
              onClick={() => {
                unlockSfx();
                playSfx("filter");
                requestOpenUnifiedHistory("all", onViewChange);
              }}
              className="dash-btn dash-btn-primary dash-btn-block"
            >
              <img
                src={BRAND_ASSETS.extra_ops.overview}
                alt=""
                aria-hidden="true"
                width={18}
                height={18}
                loading="lazy"
                decoding="async"
                className="size-4.5 shrink-0 object-contain"
              />
              <span>ศูนย์รวมประวัติทั้งหมด</span>
            </button>
            {onExportCsv && (
              <button type="button" onClick={onExportCsv} className="dash-btn dash-btn-block is-tone-sky">
                <img
                  src={BRAND_ASSETS.extra_ops.export_csv}
                  alt=""
                  aria-hidden="true"
                  width={18}
                  height={18}
                  loading="lazy"
                  decoding="async"
                  className="size-4.5 shrink-0 object-contain"
                />
                <span>ดาวน์โหลดรายงานยอดขาย CSV</span>
              </button>
            )}
            <button type="button" onClick={() => onViewChange("shift")} className="dash-btn dash-btn-block is-tone-amber">
              <img
                src={BRAND_ASSETS.ops_modern.shift_safe}
                alt=""
                aria-hidden="true"
                width={18}
                height={18}
                loading="lazy"
                decoding="async"
                className="size-4.5 shrink-0 object-contain"
              />
              <span>ปิดกะ &amp; ตัดยอดเข้าเซฟ</span>
            </button>
          </div>
        </aside>
      </div>

      {financeModalTab && (
        <FinanceControlModal
          open={Boolean(financeModalTab)}
          initialTab={financeModalTab}
          onClose={() => setFinanceModalTab(null)}
          token={effectiveToken}
          isOwner={isOwner}
          staffName={staffName}
          pockets={pockets}
          onUpdated={(next) => {
            onPocketsUpdated?.(next);
            void invalidateStaffGroups(["pockets", "ledger", "vault", "dashboard"]);
          }}
          setToast={setToast}
        />
      )}
    </div>
  );
}
