import { Fragment, useMemo, useState, type CSSProperties } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock3,
  Download,
  ExternalLink,
  Layers,
  MapPin,
  Pencil,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "@/components/staff/StaffLucide3DBridge";
import { BRAND_ASSETS, getModernProductIcon } from "@/lib/brand-assets";
import { readStaffSession } from "@/components/staff-gate";
import { StaffCyberDivider } from "@/components/staff-layout";
import { StaffMemberPulse } from "@/components/staff/staff-member-pulse";
import { CyberLiveRadarGif } from "@/components/ui/cyber-motion-badges";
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
import type { LegacyOwnerView, OwnerView } from "@/lib/staff-views";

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
  accentCls: string;
}[] = [
  {
    key: "bottle",
    label: "ขวด",
    title: "น้ำสมุนไพร (1L)",
    icon: BRAND_ASSETS.products_modern.bottle_1l,
    accentCls: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  },
  {
    key: "gram",
    label: "กรัม",
    title: "ดอกกัญชาคัดเกรด",
    icon: BRAND_ASSETS.products_modern.flower_jar,
    accentCls: "text-lime-300 border-lime-500/30 bg-lime-500/10",
  },
  {
    key: "pack",
    label: "ซอง",
    title: "บุหรี่ซอง",
    icon: BRAND_ASSETS.products_modern.cigarettes,
    accentCls: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  },
  {
    key: "piece",
    label: "ชุด",
    title: "โปรเขียว-เหลือง / คอมโบ",
    icon: BRAND_ASSETS.products_modern.unit_combo_set,
    accentCls: "text-amber-400 border-amber-500/30 bg-amber-500/10",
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

export function JaguarOwnerExecutive({
  isOwner = true,
  theme = "dark",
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
  const isDark = theme === "dark";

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

  const cardSurface = isDark
    ? "border border-white/10 bg-[#131C20] text-[#F1F6F4]"
    : "border border-[#0B1114]/10 bg-white text-[#0B1114]";
  const subSurface = isDark
    ? "border border-white/8 bg-[#0B1114] text-[#F1F6F4]"
    : "border border-[#0B1114]/8 bg-[#F6FAF7] text-[#0B1114]";
  const mutedText = isDark ? "text-[#9AB0A8]" : "text-[#40544B]";
  const goldText = isDark ? "text-amber-300" : "text-amber-700";
  const emeraldText = isDark ? "text-emerald-400" : "text-emerald-700";
  const crimsonText = isDark ? "text-rose-400" : "text-rose-600";

  return (
    <div className="grid grid-cols-1 min-w-0 gap-3" data-overview-root="true">
      {/* 1. 3D JAGUAR SPK Executive Command Banner (Branch & Live Status + Master Collapse Toggle) */}
      <section
        aria-label="แถบสาขาและสถานะสด"
        data-smart-section="สถานะสาขา"
        className={`jg-3d-banner relative flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3 sm:px-4 ${cardSurface}`}
        style={{
          borderColor: isDark ? "rgba(0, 230, 118, 0.36)" : "rgba(5, 150, 105, 0.28)",
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-[58%] select-none overflow-hidden sm:w-[46%]"
        >
          <img
            src={BRAND_ASSETS.layouts_3d.sales}
            alt=""
            width={640}
            height={360}
            decoding="async"
            className="h-full w-full object-cover object-right opacity-55 saturate-125"
          />
          <div
            className="absolute inset-0"
            style={{
              background: isDark
                ? "linear-gradient(90deg, #101A20 0%, rgba(16,26,32,0.82) 38%, rgba(16,26,32,0.2) 78%, transparent 100%)"
                : "linear-gradient(90deg, #FFFFFF 0%, rgba(255,255,255,0.88) 42%, rgba(255,255,255,0.28) 80%, transparent 100%)",
            }}
          />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#00E676] via-[#A6FF00] to-[#FFC400]"
        />

        <div className="relative z-10 flex min-w-0 items-center gap-2.5">
          <div className="jg-mini-icon-pod jg-3d-tile grid size-9.5 shrink-0 place-items-center rounded-xl border border-emerald-400/45 bg-gradient-to-br from-emerald-500/25 to-emerald-500/5">
            <img
              src={BRAND_ASSETS.extra_ops.live_status}
              alt=""
              aria-hidden="true"
              width={24}
              height={24}
              decoding="async"
              className="jg-mini-icon-img jg-medallion-float size-5.5 shrink-0 object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <CyberLiveRadarGif label="LIVE 24 ชม." accent="#00E676" />
              <span className="rounded-full border border-[#FFC400]/45 bg-[#FFC400]/15 px-2 py-0.5 text-[10px] font-black text-[#FFC400]">
                JAGUAR SPK
              </span>
            </div>
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs font-extrabold sm:text-sm">
              <MapPin size={13} className={`shrink-0 ${emeraldText}`} />
              <span className="truncate">สาขา ซอยบุญศิริ 6 · ปากน้ำ สมุทรปราการ</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => onViewChange("orders")}
            onMouseEnter={() => effectiveToken && prefetchStaffTab("orders", effectiveToken)}
            className={`jg-action-spring inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-extrabold backdrop-blur-xs ${
              pendingOrdersCount > 0
                ? isDark
                  ? "jg-step-cta-beacon border-amber-400/70 bg-amber-500/24 text-amber-200 shadow-sm"
                  : "jg-step-cta-beacon border-amber-600/55 bg-amber-500/20 text-amber-900"
                : `${subSurface} ${mutedText}`
            }`}
          >
            <img
              src={BRAND_ASSETS.ops_modern.orders_list}
              alt=""
              aria-hidden="true"
              width={18}
              height={18}
              decoding="async"
              className="jg-mini-icon-img size-4.5 shrink-0 object-contain"
            />
            <span>บิลรอทำ {pendingOrdersCount}</span>
          </button>
          <span className={`inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold backdrop-blur-xs ${subSurface}`}>
            <Sparkles size={12} className="text-[#FFC400]" />
            แต้ม +{dash?.todayStamps ?? 0}
          </span>
          <button
            type="button"
            id="overview-collapse-all-btn"
            onClick={toggleAllSections}
            className={`jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold backdrop-blur-xs ${subSurface}`}
          >
            {allExecCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
            <span>{allExecCollapsed ? "กางทั้งหมด" : "ย่อทั้งหมด"}</span>
          </button>
        </div>
      </section>

      {(analysisQuery.isError || ledgerQuery.isError || pocketsQuery.isError) && (
        <div
          role="alert"
          id="overview-query-error"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-500/45 bg-rose-500/10 px-3 py-2 text-xs font-bold ${
            isDark ? "text-rose-300" : "text-rose-700"
          }`}
        >
          <span>โหลดข้อมูลภาพรวมไม่ครบ บางตัวเลขอาจไม่เป็นปัจจุบัน</span>
          <button
            type="button"
            onClick={() => {
              void analysisQuery.refetch();
              void ledgerQuery.refetch();
              void pocketsQuery.refetch();
            }}
            className="inline-flex min-h-8 items-center rounded-lg border border-rose-400/50 bg-rose-500/15 px-2.5 text-[11px] font-extrabold"
          >
            ลองโหลดใหม่
          </button>
        </div>
      )}

      {/* 2. 2-Tier Time Filter (Collapsible) */}
      <section
        aria-label="ตัวกรองเวลา 2 ชั้น"
        data-smart-section="ตัวกรองเวลา"
        className={`grid gap-2 rounded-2xl p-2.5 sm:p-3 ${cardSurface}`}
      >
        {/* Tier 1 + Collapse Button */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-[var(--fy-border)] bg-[var(--fy-bg)] p-0.5">
            {(
              [
                { id: "day", label: "รายวัน", icon: BRAND_ASSETS.extra_ops.today_daily },
                { id: "week", label: "รายสัปดาห์", icon: BRAND_ASSETS.extra_ops.weekly_7d },
                { id: "month", label: "รายเดือน", icon: BRAND_ASSETS.extra_ops.monthly_30d },
              ] as const
            ).map((opt) => {
              const active = tier1 === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  id={`overview-t1-${opt.id}`}
                  onClick={() => handleSelectTier1(opt.id)}
                  className={`inline-flex min-h-7.5 items-center gap-1.5 rounded-lg px-2.5 text-xs font-extrabold transition ${
                    active
                      ? "bg-[#00E676] text-[#05110B]"
                      : `${mutedText} hover:opacity-100`
                  }`}
                >
                  <img
                    src={opt.icon}
                    alt=""
                    aria-hidden="true"
                    width={18}
                    height={18}
                    decoding="async"
                    className="jg-mini-icon-img size-4.5 shrink-0 object-contain"
                  />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${mutedText}`}>
              <Clock3 size={12} />
              {analysis?.window.label ?? eco.range.label}
            </span>
            <button
              type="button"
              aria-expanded={!collapsedSections.time}
              onClick={() => toggleSection("time")}
              className={`inline-flex min-h-7 items-center gap-0.5 rounded-lg px-2 text-[10.5px] font-bold ${subSurface}`}
            >
              {collapsedSections.time ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
              <span>{collapsedSections.time ? "กาง" : "ย่อ"}</span>
            </button>
          </div>
        </div>

        {/* Tier 2 */}
        {!collapsedSections.time && (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "today", label: "วันนี้", icon: BRAND_ASSETS.extra_ops.today_daily },
                  { id: "yesterday", label: "เมื่อวาน", icon: undefined },
                  { id: "7d", label: "7 วัน", icon: BRAND_ASSETS.extra_ops.weekly_7d },
                  { id: "30d", label: "30 วัน", icon: BRAND_ASSETS.extra_ops.monthly_30d },
                  { id: "custom", label: "กำหนดเอง HH:MM", icon: undefined },
                ] as const
              ).map((opt) => {
                const active = tier2 === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    id={`overview-t2-${opt.id}`}
                    onClick={() => handleSelectTier2(opt.id)}
                    className={`inline-flex min-h-7.5 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold transition ${
                      active
                        ? isDark
                          ? "border-amber-400/60 bg-amber-400/20 text-amber-300"
                          : "border-amber-600/50 bg-amber-500/18 text-amber-800"
                        : `${subSurface} ${mutedText}`
                    }`}
                  >
                    {opt.icon && (
                      <img
                        src={opt.icon}
                        alt=""
                        aria-hidden="true"
                        width={18}
                        height={18}
                        decoding="async"
                        className="jg-mini-icon-img size-4.5 shrink-0 object-contain"
                      />
                    )}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {tier2 === "custom" && (
              <div className={`grid grid-cols-2 gap-2 rounded-xl p-2 sm:grid-cols-4 ${subSurface}`}>
                <label className="grid gap-1 text-[11px] font-bold">
                  <span className={mutedText}>จากวันที่</span>
                  <input
                    type="date"
                    value={customFromDate}
                    onChange={(e) => {
                      setCustomFromDate(e.target.value);
                      eco.set({ preset: "custom", from: e.target.value, to: customToDate });
                    }}
                    className="min-h-9 rounded-lg border px-2 text-base font-semibold sm:text-xs"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-bold">
                  <span className={mutedText}>เวลาเริ่ม (HH:MM)</span>
                  <input
                    type="time"
                    value={customStartTime}
                    onChange={(e) => setCustomStartTime(e.target.value)}
                    className="min-h-9 rounded-lg border px-2 text-base font-semibold sm:text-xs"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-bold">
                  <span className={mutedText}>ถึงวันที่</span>
                  <input
                    type="date"
                    value={customToDate}
                    onChange={(e) => {
                      setCustomToDate(e.target.value);
                      eco.set({ preset: "custom", from: customFromDate, to: e.target.value });
                    }}
                    className="min-h-9 rounded-lg border px-2 text-base font-semibold sm:text-xs"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-bold">
                  <span className={mutedText}>ถึงเวลา (HH:MM)</span>
                  <input
                    type="time"
                    value={customEndTime}
                    onChange={(e) => setCustomEndTime(e.target.value)}
                    className="min-h-9 rounded-lg border px-2 text-base font-semibold sm:text-xs"
                  />
                </label>
              </div>
            )}
          </>
        )}
      </section>

      {/* 3. Hero Finance Card 2 ฝั่ง (Collapsible + Compact High-Clarity Metrics) */}
      <section
        aria-label="สรุปการเงินร้าน"
        data-smart-section="สรุปการเงิน"
        className={`jg-3d-banner grid grid-cols-1 gap-2.5 p-3 sm:p-4 ${cardSurface}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            <span className={emeraldText}>รายรับ {baht(periodIncome)}</span>
            {revenueDeltaPct !== null && (
              <span
                title="เปรียบเทียบยอดบิลวันนี้กับเมื่อวาน (จากข้อมูลจริง)"
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-black tabular-nums ${
                  revenueDeltaPct >= 0
                    ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-300"
                    : "border-rose-400/45 bg-rose-500/15 text-rose-300"
                }`}
              >
                {revenueDeltaPct >= 0 ? "▲" : "▼"} {Math.abs(revenueDeltaPct)}% vs เมื่อวาน
              </span>
            )}
            <span className="opacity-40">·</span>
            <span className={crimsonText}>รายจ่าย {baht(periodExpense)}</span>
            <span className="opacity-40">·</span>
            <span className={goldText}>กำไรสุทธิ {baht(periodNet)}</span>
            <span
              title="Single Source of Truth — สรุปจากบิลและรายการจริงทั้งหมด"
              className="rounded-full border border-white/15 bg-white/5 px-1.5 py-px text-[9px] font-bold tracking-wider text-white/50"
            >
              SSOT
            </span>
          </div>
          <button
            type="button"
            id="overview-toggle-finance"
            aria-expanded={!collapsedSections.finance}
            onClick={() => toggleSection("finance")}
            className={`inline-flex min-h-7 shrink-0 items-center gap-0.5 rounded-lg px-2 text-[10.5px] font-bold ${subSurface}`}
          >
            {collapsedSections.finance ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
            <span>{collapsedSections.finance ? "กาง" : "ย่อ"}</span>
          </button>
        </div>

        {!collapsedSections.finance && (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* Left side: Income Green + Expense Red + Mini Donut */}
            <div className="grid gap-2.5 lg:col-span-7 sm:grid-cols-12">
              <div className="grid gap-2.5 sm:col-span-7">
                <div className="jg-3d-emerald rounded-[22px] border border-emerald-400/45 bg-[linear-gradient(155deg,rgba(16,42,32,0.85),rgba(8,20,14,0.92))] p-3">
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex items-center gap-2 text-xs font-extrabold ${emeraldText}`}>
                      <span className="jg-mini-icon-pod grid size-7.5 shrink-0 place-items-center rounded-lg border border-emerald-400/40 p-0.5">
                        <img
                          src={BRAND_ASSETS.extra_ops.total_revenue}
                          alt=""
                          aria-hidden="true"
                          width={24}
                          height={24}
                          decoding="async"
                          className="jg-mini-icon-img size-6 shrink-0 object-contain"
                        />
                      </span>
                      <span>รายรับรวมช่วงนี้</span>
                    </span>
                    <span className={`font-sans tabular-nums text-[11px] font-bold ${emeraldText}`}>
                      {analysis?.orderCount ?? ledger?.orderCount ?? 0} บิล
                    </span>
                  </div>
                  <p className={`mt-1 font-sans text-xl font-black tabular-nums sm:text-2xl ${emeraldText}`}>
                    {baht(periodIncome)}
                  </p>
                  <p className={`mt-0.5 text-[11px] font-semibold ${mutedText}`}>
                    สด {baht(periodCashIn)} · โอน/QR {baht(periodQrIn)}
                  </p>
                </div>

                <div className="jg-3d-crimson rounded-[22px] border border-rose-400/45 bg-[linear-gradient(155deg,rgba(42,20,26,0.85),rgba(20,8,12,0.92))] p-3">
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex items-center gap-2 text-xs font-extrabold ${crimsonText}`}>
                      <span className="jg-mini-icon-pod grid size-7.5 shrink-0 place-items-center rounded-lg border border-rose-400/40 p-0.5">
                        <img
                          src={BRAND_ASSETS.extra_ops.total_expenses}
                          alt=""
                          aria-hidden="true"
                          width={24}
                          height={24}
                          decoding="async"
                          className="jg-mini-icon-img size-6 shrink-0 object-contain"
                        />
                      </span>
                      <span>รายจ่ายรวม</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onViewChange("ledger");
                        if (typeof window !== "undefined") {
                          window.setTimeout(() => window.dispatchEvent(new CustomEvent("jg-focus-expense")), 60);
                        }
                      }}
                      className={`text-[11px] font-bold underline decoration-rose-400/50 underline-offset-2 ${crimsonText}`}
                    >
                      ดูรายการ
                    </button>
                  </div>
                  <p className={`mt-1 font-sans text-lg font-black tabular-nums sm:text-xl ${crimsonText}`}>
                    {baht(periodExpense)}
                  </p>
                  <p className={`mt-0.5 text-[11px] font-semibold ${mutedText}`}>
                    ต้นทุนขายสินค้า (COGS): {baht(analysis?.totalCogs ?? 0)}
                  </p>
                </div>
              </div>

              {/* Mini Donut Ring */}
              <div className={`jg-3d-tile flex flex-col items-center justify-center rounded-2xl p-2.5 sm:col-span-5 ${subSurface}`}>
                <JaguarDonutChart
                  slices={donutSlices}
                  centerTitle="สัดส่วนเงิน"
                  unitPrefix="฿"
                  id="overview-mini-donut"
                />
              </div>
            </div>

            {/* Right side: 3D Gold Vault Net Profit / Working Capital */}
            <div className="jg-3d-gold relative flex flex-col justify-between gap-2.5 overflow-hidden rounded-2xl border border-amber-400/55 bg-gradient-to-br from-amber-500/22 via-amber-500/10 to-transparent p-3.5 lg:col-span-5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-[62%] select-none overflow-hidden"
              >
                <img
                  src={BRAND_ASSETS.layouts_3d.finance}
                  alt=""
                  width={640}
                  height={360}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-right opacity-38 saturate-125"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: isDark
                      ? "linear-gradient(90deg, rgba(16,26,32,0.92) 0%, rgba(16,26,32,0.62) 48%, rgba(16,26,32,0.18) 100%)"
                      : "linear-gradient(90deg, rgba(255,251,235,0.95) 0%, rgba(255,251,235,0.75) 52%, rgba(255,251,235,0.25) 100%)",
                  }}
                />
              </div>
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex items-center gap-2 text-xs font-extrabold ${goldText}`}>
                    <span className="jg-mini-icon-pod grid size-7.5 shrink-0 place-items-center rounded-lg border border-amber-400/40 p-0.5">
                      <img
                        src={BRAND_ASSETS.extra_ops.pending_capital}
                        alt=""
                        aria-hidden="true"
                        width={24}
                        height={24}
                        decoding="async"
                        className="jg-mini-icon-img size-6 shrink-0 object-contain"
                      />
                    </span>
                    <span>กำไรสุทธิ &amp; เงินพักทุน</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isOwner) setFinanceModalTab("safe");
                      else onOpenQuickWorkingCapital?.();
                    }}
                    className={`inline-flex items-center gap-1 rounded-full border border-amber-500/45 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold transition active:scale-95 ${goldText}`}
                  >
                    จัดการกระเป๋า <ExternalLink size={11} />
                  </button>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div className={`rounded-xl p-2 ${subSurface}`}>
                    <p className={`text-[10.5px] font-bold ${mutedText}`}>กำไรสุทธิ (หักทุน+จ่าย)</p>
                    <p className={`mt-0.5 font-sans text-lg font-black tabular-nums sm:text-xl ${goldText}`}>
                      {baht(periodNet)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenQuickWorkingCapital?.()}
                    className={`rounded-xl p-2 text-left transition hover:border-amber-400/60 ${subSurface}`}
                  >
                    <p className={`inline-flex items-center gap-1 text-[10.5px] font-bold ${mutedText}`}>
                      <img
                        src={BRAND_ASSETS.extra_ops.pending_capital}
                        alt=""
                        aria-hidden="true"
                        width={14}
                        height={14}
                        loading="lazy"
                        decoding="async"
                        className="size-3.5 shrink-0 object-contain"
                      />
                      <span>เงินพักทุนสีทอง</span>
                    </p>
                    <p className={`mt-0.5 font-sans text-lg font-black tabular-nums sm:text-xl ${goldText}`}>
                      {baht(workingCapital)}
                    </p>
                  </button>
                </div>
              </div>

              <div className="relative z-10 grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onViewChange("shift")}
                  onMouseEnter={() => effectiveToken && prefetchStaffTab("shift", effectiveToken)}
                  className={`jg-3d-tile jg-action-spring flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 font-bold backdrop-blur-xs ${subSurface}`}
                >
                  <span className={`inline-flex items-center gap-1.5 ${mutedText}`}>
                    <img
                      src={BRAND_ASSETS.extra_ops.cash_in_hand}
                      alt=""
                      aria-hidden="true"
                      width={16}
                      height={16}
                      loading="lazy"
                      decoding="async"
                      className="size-4 shrink-0 object-contain"
                    />
                    <span>{pocketMeta("counter_cash").short}</span>
                  </span>
                  <span className={`font-sans tabular-nums ${goldText}`}>{baht(counterCash)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onViewChange("vault")}
                  onMouseEnter={() => effectiveToken && prefetchStaffTab("vault", effectiveToken)}
                  className={`jg-3d-tile jg-action-spring flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 font-bold backdrop-blur-xs ${subSurface}`}
                >
                  <span className={`inline-flex items-center gap-1.5 ${mutedText}`}>
                    <img
                      src={BRAND_ASSETS.ops_modern.shift_safe}
                      alt=""
                      aria-hidden="true"
                      width={16}
                      height={16}
                      loading="lazy"
                      decoding="async"
                      className="size-4 shrink-0 object-contain"
                    />
                    <span>ตู้เซฟ</span>
                  </span>
                  <span className={`font-sans tabular-nums ${emeraldText}`}>{baht(safeBalance)}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <StaffCyberDivider />

      {/* 5. Real-Unit Sales Breakdown Table (ขวด / กรัม / ซอง / ชุด แตะแถวกางดู % ช่องทางได้ + Collapsible) */}
      <section
        aria-label="ตารางวิเคราะห์หน่วยขายจริง"
        data-smart-section="วิเคราะห์หน่วยขาย"
        className={`rounded-2xl p-3 sm:p-3.5 ${cardSurface}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-extrabold sm:text-sm">
              วิเคราะห์หน่วยขายจริง (ขวด · กรัม · ซอง · ชุด)
            </h2>
            <p className={`text-[10.5px] font-semibold ${mutedText}`}>
              แตะที่แต่ละแถวเพื่อกางดูสัดส่วน % ช่องทางขาย (เงินสด / โอน QR / เดลิเวอรี่)
            </p>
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
                  onClick={() => setUnitFilter(t.id)}
                  className={`min-h-7 rounded-full border px-2 text-[11px] font-bold transition ${
                    unitFilter === t.id
                      ? isDark
                        ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-300"
                        : "border-emerald-600/50 bg-emerald-500/15 text-emerald-800"
                      : `${subSurface} ${mutedText}`
                  }`}
                >
                  {t.label}
                </button>
              ))}
            <button
              type="button"
              id="overview-toggle-units"
              aria-expanded={!collapsedSections.units}
              onClick={() => toggleSection("units")}
              className={`inline-flex min-h-7 items-center gap-0.5 rounded-lg px-2 text-[10.5px] font-bold ${subSurface}`}
            >
              {collapsedSections.units ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
              <span>{collapsedSections.units ? "กาง" : "ย่อ"}</span>
            </button>
          </div>
        </div>

        {!collapsedSections.units && (
          <>
            {/* 4 Aggregate Unit Rows (Always expandable for instant channel % split) */}
            <div className="mt-2.5 grid gap-1.5">
              {unitGroups
                .filter((g) => unitFilter === "all" || g.key === unitFilter)
                .map((grp) => {
                  const rowKey = `unit-${grp.key}`;
                  const expanded = expandedRowId === rowKey;
                  return (
                    <div key={grp.key} className={`overflow-hidden rounded-xl ${subSurface}`}>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          setExpandedRowId((cur) => (cur === rowKey ? null : rowKey));
                        }}
                        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition hover:opacity-95"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="jg-mini-icon-pod grid size-8 shrink-0 place-items-center rounded-lg border border-white/15 p-0.5">
                            <img
                              src={grp.icon}
                              alt=""
                              aria-hidden="true"
                              width={24}
                              height={24}
                              loading="lazy"
                              decoding="async"
                              className="jg-mini-icon-img size-6 shrink-0 object-contain"
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold sm:text-sm">
                              {grp.label} · {grp.title}
                            </p>
                            <p className={`text-[10.5px] font-semibold ${mutedText}`}>
                              {grp.skuCount} รายการ · สด {grp.channels.cash.pct}% · โอน {grp.channels.qr.pct}%
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2.5 text-right">
                          <div>
                            <p className="font-sans text-xs font-black tabular-nums sm:text-sm">
                              {grp.qty.toLocaleString("th-TH")} {grp.label}
                            </p>
                            <p className={`font-sans tabular-nums text-[11px] font-bold ${emeraldText}`}>
                              {baht(grp.revenue)}
                            </p>
                          </div>
                          {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </div>
                      </button>

                      {expanded && (
                        <div className="border-t border-[var(--fy-border)] px-2.5 py-2 text-xs">
                          <div className="grid gap-2 sm:grid-cols-3">
                            <div className={`rounded-lg p-2 ${cardSurface}`}>
                              <div className="flex justify-between font-bold">
                                <span className={emeraldText}>เงินสดหน้าร้าน</span>
                                <span className="font-mono">{grp.channels.cash.pct}%</span>
                              </div>
                              <p className={`mt-0.5 font-sans tabular-nums text-[11px] ${mutedText}`}>
                                {grp.channels.cash.units.toLocaleString("th-TH")} {grp.label} · {baht(grp.channels.cash.revenue)}
                              </p>
                              <div className={`mt-1.5 h-1.5 w-full overflow-hidden rounded-full ${isDark ? "bg-white/10" : "bg-black/10"}`}>
                                <div className="h-full bg-emerald-400" style={{ width: `${grp.channels.cash.pct}%` }} />
                              </div>
                            </div>
                            <div className={`rounded-lg p-2 ${cardSurface}`}>
                              <div className="flex justify-between font-bold">
                                <span className="text-[#0284C7] dark:text-sky-400">โอน / QR</span>
                                <span className="font-mono">{grp.channels.qr.pct}%</span>
                              </div>
                              <p className={`mt-0.5 font-sans tabular-nums text-[11px] ${mutedText}`}>
                                {grp.channels.qr.units.toLocaleString("th-TH")} {grp.label} · {baht(grp.channels.qr.revenue)}
                              </p>
                              <div className={`mt-1.5 h-1.5 w-full overflow-hidden rounded-full ${isDark ? "bg-white/10" : "bg-black/10"}`}>
                                <div className="h-full bg-sky-400" style={{ width: `${grp.channels.qr.pct}%` }} />
                              </div>
                            </div>
                            <div className={`rounded-lg p-2 ${cardSurface}`}>
                              <div className="flex justify-between font-bold">
                                <span className={goldText}>เดลิเวอรี่ / อื่นๆ</span>
                                <span className="font-mono">{grp.channels.delivery.pct}%</span>
                              </div>
                              <p className={`mt-0.5 font-sans tabular-nums text-[11px] ${mutedText}`}>
                                {grp.channels.delivery.units.toLocaleString("th-TH")} {grp.label} · {baht(grp.channels.delivery.revenue)}
                              </p>
                              <div className={`mt-1.5 h-1.5 w-full overflow-hidden rounded-full ${isDark ? "bg-white/10" : "bg-black/10"}`}>
                                <div className="h-full bg-amber-400" style={{ width: `${grp.channels.delivery.pct}%` }} />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            {/* Individual SKU Breakdown Table inside Unit Table */}
            {visibleProductRows.length > 0 && (
              <div className="mt-2.5 overflow-x-auto rounded-xl border border-[var(--fy-border)]">
                <table className="w-full min-w-[320px] border-collapse text-left text-xs">
                  <thead>
                    <tr className={`border-b border-[var(--fy-border)] ${subSurface} ${mutedText}`}>
                      <th className="px-3 py-1.5 font-bold">สินค้า</th>
                      <th className="px-2 py-1.5 text-right font-bold">จำนวนจริง</th>
                      <th className="px-3 py-1.5 text-right font-bold">ยอดขาย</th>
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
                            className="cursor-pointer border-b border-[var(--fy-border)] transition hover:bg-white/[0.03]"
                          >
                            <td className="px-3 py-1.5 font-bold">
                              <div className="flex items-center gap-1.5">
                                {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} className="opacity-55" />}
                                <span className="jg-mini-icon-pod grid size-6 shrink-0 place-items-center rounded-md border border-white/15 p-0.5">
                                  <img
                                    src={getModernProductIcon(row.id)}
                                    alt=""
                                    aria-hidden="true"
                                    width={18}
                                    height={18}
                                    loading="lazy"
                                    decoding="async"
                                    className="jg-mini-icon-img size-4.5 shrink-0 object-contain"
                                  />
                                </span>
                                <span className="truncate">{row.name}</span>
                              </div>
                            </td>
                            <td className="px-2 py-1.5 text-right font-sans font-bold tabular-nums">
                              {row.displayQty.toLocaleString("th-TH")} {row.unitLabel}
                            </td>
                            <td className="px-3 py-1.5 text-right font-sans font-extrabold tabular-nums text-emerald-400">
                              {baht(row.revenue)}
                            </td>
                          </tr>
                          {isOpen && (
                            <tr key={`${row.id}-detail`} className={`border-b border-[var(--fy-border)] ${subSurface}`}>
                              <td colSpan={3} className="px-3 py-1.5 text-[11px]">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-emerald-400 font-bold">สด {cashP}% ({baht(row.channels.cash.revenue)})</span>
                                  <span className="text-sky-400 font-bold">โอน QR {qrP}% ({baht(row.channels.qr.revenue)})</span>
                                  {delP > 0 && (
                                    <span className="text-amber-300 font-bold">อื่นๆ {delP}% ({baht(row.channels.delivery.revenue)})</span>
                                  )}
                                  <span className={mutedText}>กำไรขั้นต้น {baht(row.grossProfit)}</span>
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

      {/* 5b. 7-Day Sales Trend + Member / Stamp Pulse (member & weekly data from staffDashboard) */}
      <section
        aria-label="แนวโน้มยอดขาย 7 วันและกิจกรรมสมาชิก"
        data-smart-section="แนวโน้ม 7 วัน & สมาชิก"
        className={`rounded-2xl p-3 sm:p-3.5 ${cardSurface}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-extrabold sm:text-sm">แนวโน้ม 7 วัน &amp; กิจกรรมสมาชิก VIP</h2>
            <p className={`text-[10.5px] font-semibold ${mutedText}`}>
              ยอดขายรายวันย้อนหลัง 7 วัน · แต้มวันนี้ · แตะชื่อสมาชิกเพื่อเปิดบัตรและตอกแต้ม
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${subSurface}`}>
              จัดส่งวันนี้ {dash?.todayDelivered ?? 0} สำเร็จ · รอส่ง {dash?.activeOrders ?? 0} · ปิดแล้ว {completionPct}%
            </span>
            <button
              type="button"
              id="overview-toggle-trend"
              aria-expanded={!collapsedSections.trend}
              onClick={() => toggleSection("trend")}
              className={`inline-flex min-h-7 items-center gap-0.5 rounded-lg px-2 text-[10.5px] font-bold ${subSurface}`}
            >
              {collapsedSections.trend ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
              <span>{collapsedSections.trend ? "กาง" : "ย่อ"}</span>
            </button>
          </div>
        </div>

        {!collapsedSections.trend && (
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className={`min-w-0 rounded-2xl p-3 lg:col-span-7 ${subSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold">ยอดขาย 7 วันล่าสุด</h3>
                <span className={`font-mono text-[10.5px] font-bold tabular-nums ${mutedText}`}>
                  รวม {baht(weekTotals.revenue)} · {weekTotals.orders} บิล · แต้ม +{weekTotals.stamps}
                </span>
              </div>
              {weeklyBars.length === 0 ? (
                <p className={`mt-3 rounded-xl border border-dashed border-[var(--fy-border)] px-3 py-4 text-center text-[11px] font-semibold ${mutedText}`}>
                  ยังไม่มีข้อมูลยอดขายย้อนหลัง
                </p>
              ) : (
                <div className="mt-3 flex items-end gap-1.5 sm:gap-2" role="list" aria-label="ยอดขายรายวัน 7 วันล่าสุด">
                  {weeklyBars.map((bar, i) => {
                    const isToday = i === weeklyBars.length - 1;
                    const pct = Math.min(100, Math.round(((bar.revenue || 0) / barMax) * 100));
                    return (
                      <div
                        key={bar.full}
                        role="listitem"
                        title={`${bar.full}: ${baht(bar.revenue)} · ${bar.orders} บิล · ${bar.stamps} แต้ม`}
                        className="flex min-w-0 flex-1 flex-col items-center gap-1"
                      >
                        <span
                          className={`font-mono text-[9.5px] font-bold tabular-nums ${
                            isToday ? "text-[#A6FF00]" : mutedText
                          }`}
                        >
                          {compactBaht(bar.revenue)}
                        </span>
                        <div
                          aria-hidden="true"
                          className="flex h-24 w-full items-end justify-center rounded-lg bg-[var(--fy-muted)] p-1"
                        >
                          <div
                            className={`w-full max-w-7 rounded-md ${
                              isToday
                                ? "bg-gradient-to-t from-[#00A651] to-[#A6FF00]"
                                : "bg-gradient-to-t from-[#0F766E] to-[#34D399]"
                            }`}
                            style={{ height: `${Math.max(bar.revenue > 0 ? 6 : 2, pct)}%` }}
                          />
                        </div>
                        <span
                          className={`max-w-full truncate text-[10.5px] font-bold ${
                            isToday ? "text-[#A6FF00]" : mutedText
                          }`}
                        >
                          {isToday ? "วันนี้" : bar.day}
                        </span>
                        <span className="font-mono text-[9.5px] tabular-nums text-[var(--fy-fg-m)]">
                          {bar.orders} บิล
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div className={`min-w-0 rounded-2xl p-3 lg:col-span-5 ${subSurface}`}>
              <StaffMemberPulse
                dash={dash}
                onPickMember={onPickMember}
                onOpenMembers={() => onViewChange("stamp")}
              />
            </div>
          </div>
        )}
      </section>

      {/* 6. Desktop 2-col Bottom Summary & Space-Action Bill List */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        <div className="min-w-0 space-y-2 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className={`text-xs font-extrabold ${mutedText}`}>
              กิจกรรมบิลล่าสุด · หรือดูแยกครบทั้ง 9 หมวดใน 1 เมนู
            </span>
            <OpenUnifiedHistoryButton
              id="overview-bills-open-history"
              category="orders"
              label="ดูในเมนูประวัติรวม (9 หมวด)"
              onViewChange={onViewChange}
            />
          </div>
          <TransactionHistoryList
            items={quickTxFeed}
            canEdit={isOwner}
            onEdit={onEditOrder}
            title="รายการบิล"
            emptyText="ยังไม่มีรายการบิลในช่วงเวลานี้"
          />
        </div>
        <div className={`flex flex-col justify-between gap-3 rounded-2xl p-4 lg:col-span-4 ${cardSurface}`}>
          <div>
            <h3 className="text-sm font-extrabold">สรุปด่วน &amp; ศูนย์รวมประวัติ</h3>
            <p className={`mt-1 text-xs ${mutedText}`}>
              เปิดดูประวัติรวมทุกประเภทใน 1 เมนู บันทึกยอด CSV หรือตรวจนับเงินสดปิดกะ
            </p>
          </div>
          <div className="grid gap-2">
            <button
              type="button"
              id="overview-open-unified-history"
              onClick={() => {
                unlockSfx();
                playSfx("filter");
                requestOpenUnifiedHistory("all", onViewChange);
              }}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#00D4FF]/50 bg-gradient-to-r from-[#00D4FF]/20 via-[#00E676]/12 to-[#B266FF]/16 px-3 text-xs font-extrabold text-[#00D4FF] transition hover:brightness-110 active:scale-[0.99]"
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
              <span>ศูนย์รวมประวัติทั้งหมด (9 หมวดใน 1 เมนู)</span>
            </button>
            {onExportCsv && (
              <button
                type="button"
                onClick={onExportCsv}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-extrabold transition hover:border-emerald-400/50 ${subSurface}`}
              >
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
            <button
              type="button"
              onClick={() => onViewChange("shift")}
              className="jg-staff-btn-gold-cyber min-h-11 px-3 text-xs"
            >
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
        </div>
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
