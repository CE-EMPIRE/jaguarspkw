import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Download,
  RefreshCw,
  Search,
  Send,
  X,
} from "lucide-react";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import type { DomainId } from "@/lib/domain-colors";
import {
  buildUnifiedHistoryCsv,
  computeHistoryCategoryKpis,
  countHistoryByCategory,
  filterHistoryItems,
  getHistoryCategoryMeta,
  HISTORY_CATEGORIES,
  HISTORY_OPEN_EVENT,
  HISTORY_PERIOD_OPTIONS,
  normalizeHistoryCategory,
  requestOpenUnifiedHistory,
  type HistoryCategoryId,
  type HistoryPeriodPreset,
  type HistoryTone,
  type UnifiedHistoryItem,
} from "@/lib/history-hub";
import { staffUnifiedHistory } from "@/lib/history-hub-api";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { STAFF_QUERY_KEYS, STAFF_STALE_MS } from "@/lib/staff-query";
import type { LegacyOwnerView } from "@/lib/staff-views";

interface UnifiedHistoryWorkspaceProps {
  token: string;
  initialCategory?: HistoryCategoryId;
  onNavigateView?: (view: LegacyOwnerView) => void;
  /** Compact embedded mode when rendered inside Settings sub-tab */
  embedded?: boolean;
}

function resolveCategoryDomain(cat: HistoryCategoryId): DomainId {
  switch (cat) {
    case "orders":
      return "sales";
    case "ledger":
    case "shift_vault":
      return "finance";
    case "stock":
      return "ops";
    case "boil":
      return "production";
    case "perks_draw":
    case "vip":
      return "people";
    case "telegram":
    case "all":
      return "system";
  }
}

function formatThaiHistoryTimestamp(iso: string): { time: string; date: string } {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return { time: "--:--", date: "" };
    const time = d.toLocaleTimeString("th-TH", {
      timeZone: "Asia/Bangkok",
      hour: "2-digit",
      minute: "2-digit",
    });
    const date = d.toLocaleDateString("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
    });
    return { time, date };
  } catch {
    return { time: "--:--", date: "" };
  }
}

const TONE_BADGE_STYLES: Record<
  HistoryTone,
  { pillBg: string; pillBorder: string; colorVar: string }
> = {
  emerald: {
    pillBg: "rgba(16, 185, 129, 0.14)",
    pillBorder: "rgba(16, 185, 129, 0.4)",
    colorVar: "var(--jg-emerald, #10B981)",
  },
  cyan: {
    pillBg: "rgba(14, 165, 233, 0.14)",
    pillBorder: "rgba(14, 165, 233, 0.4)",
    colorVar: "#0EA5E9",
  },
  crimson: {
    pillBg: "rgba(244, 63, 94, 0.14)",
    pillBorder: "rgba(244, 63, 94, 0.42)",
    colorVar: "#F43F5E",
  },
  amber: {
    pillBg: "rgba(245, 158, 11, 0.15)",
    pillBorder: "rgba(245, 158, 11, 0.42)",
    colorVar: "#F59E0B",
  },
  gold: {
    pillBg: "rgba(234, 179, 8, 0.15)",
    pillBorder: "rgba(234, 179, 8, 0.42)",
    colorVar: "var(--jg-gold, #EAB308)",
  },
  purple: {
    pillBg: "rgba(168, 85, 247, 0.15)",
    pillBorder: "rgba(168, 85, 247, 0.42)",
    colorVar: "#A855F7",
  },
  neutral: {
    pillBg: "rgba(148, 163, 184, 0.15)",
    pillBorder: "rgba(148, 163, 184, 0.35)",
    colorVar: "var(--fy-fg)",
  },
};

export function UnifiedHistoryWorkspace({
  token,
  initialCategory,
  onNavigateView,
  embedded = false,
}: UnifiedHistoryWorkspaceProps) {
  const [activeCat, setActiveCat] = useState<HistoryCategoryId>(() => {
    if (initialCategory) return initialCategory;
    if (typeof window !== "undefined") {
      try {
        const stored = sessionStorage.getItem("jg-history-active-cat");
        if (stored) return normalizeHistoryCategory(stored);
      } catch {
        /* ignore */
      }
    }
    return "all";
  });

  const [preset, setPreset] = useState<HistoryPeriodPreset>("today");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyAttention, setOnlyAttention] = useState(false);
  const [kpiCollapsed, setKpiCollapsed] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [visibleLimit, setVisibleLimit] = useState(60);

  // Listen for 0ms cross-module category jump requests (`requestOpenUnifiedHistory`)
  useEffect(() => {
    const readStoredCat = () => {
      try {
        const stored = sessionStorage.getItem("jg-history-active-cat");
        if (stored) {
          setActiveCat(normalizeHistoryCategory(stored));
        }
      } catch {
        /* ignore */
      }
    };
    readStoredCat();

    const onOpenCat = (ev: Event) => {
      const detail = (ev as CustomEvent<HistoryCategoryId>).detail;
      if (detail) {
        setActiveCat(normalizeHistoryCategory(detail));
        setVisibleLimit(60);
      } else {
        readStoredCat();
      }
    };
    window.addEventListener(HISTORY_OPEN_EVENT, onOpenCat);
    return () => window.removeEventListener(HISTORY_OPEN_EVENT, onOpenCat);
  }, []);

  const historyQuery = useQuery({
    queryKey: STAFF_QUERY_KEYS.unifiedHistory(preset),
    queryFn: () => staffUnifiedHistory({ data: { token, preset } }),
    enabled: Boolean(token),
    staleTime: STAFF_STALE_MS,
    placeholderData: keepPreviousData,
  });

  const allItems = historyQuery.data?.items ?? [];

  const categoryCounts = useMemo(() => countHistoryByCategory(allItems), [allItems]);

  const filteredItems = useMemo(
    () =>
      filterHistoryItems(allItems, {
        category: activeCat,
        onlyAttention,
        query: searchQuery,
      }),
    [allItems, activeCat, onlyAttention, searchQuery],
  );

  const kpis = useMemo(
    () => computeHistoryCategoryKpis(filteredItems, activeCat),
    [filteredItems, activeCat],
  );

  const activeMeta = getHistoryCategoryMeta(activeCat);
  const periodLabel = HISTORY_PERIOD_OPTIONS.find((p) => p.id === preset)?.label ?? "วันนี้";
  const attentionTotalInCat = useMemo(
    () =>
      filterHistoryItems(allItems, { category: activeCat }).filter((it) => it.level !== "info")
        .length,
    [allItems, activeCat],
  );

  const handleSelectCategory = (catId: HistoryCategoryId) => {
    unlockSfx();
    playSfx("tap");
    setActiveCat(catId);
    setVisibleLimit(60);
    try {
      sessionStorage.setItem("jg-history-active-cat", catId);
    } catch {
      /* ignore */
    }
  };

  const handleSelectPeriod = (nextPreset: HistoryPeriodPreset) => {
    unlockSfx();
    playSfx("tap");
    setPreset(nextPreset);
    setVisibleLimit(60);
  };

  const handleToggleExpand = (id: string) => {
    unlockSfx();
    playSfx("tap");
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExportCsv = () => {
    unlockSfx();
    playSfx("export");
    const csv = buildUnifiedHistoryCsv(filteredItems);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jaguar-spk-history-${activeCat}-${preset}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const visibleItems = filteredItems.slice(0, visibleLimit);

  return (
    <section
      id="unified-history-hub"
      className="space-y-3"
      aria-label="ศูนย์รวมประวัติทั้งหมด JAGUAR SPK"
    >
      {/* 1. Sleek 3D Panoramic Workspace Header */}
      {!embedded && (
        <MedallionSectionHeader
          id="unified-history-header"
          icon={activeMeta.iconSrc}
          domain={resolveCategoryDomain(activeCat)}
          title="ศูนย์รวมประวัติทั้งหมด"
          subtitle={`${activeMeta.label} — ${activeMeta.description}`}
          badge={`${filteredItems.length.toLocaleString("th-TH")} รายการ · ${periodLabel}`}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              {onNavigateView && activeCat !== "all" && (
                <button
                  id="history-jump-module-btn"
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    onNavigateView(activeMeta.jumpView);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-extrabold transition hover:brightness-110"
                  style={{
                    borderColor: `${activeMeta.accentHex}70`,
                    background: `${activeMeta.accentHex}20`,
                    color: "var(--fy-fg)",
                  }}
                >
                  <span>{activeMeta.jumpLabel}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" style={{ color: activeMeta.accentHex }} />
                </button>
              )}
              <button
                id="history-export-csv-btn"
                type="button"
                disabled={filteredItems.length === 0}
                onClick={handleExportCsv}
                className="fy-ghost-btn inline-flex !min-h-8 items-center gap-1.5 rounded-lg !px-2.5 !py-1 !text-xs font-bold disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV ({filteredItems.length})</span>
              </button>
              <button
                id="history-refresh-btn"
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  void historyQuery.refetch();
                }}
                className="fy-ghost-btn inline-flex !min-h-8 items-center gap-1 rounded-lg !px-2.5 !py-1 !text-xs font-bold"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${historyQuery.isFetching ? "animate-spin text-[#0EA5E9]" : ""}`}
                />
                <span>รีเฟรช</span>
              </button>
            </div>
          }
        />
      )}

      {/* 2. Unified 1-Menu Control Deck: Period Strip + 9-Category Grid + Search */}
      <div
        data-smart-section="เลือกหมวดประวัติ"
        className="fy-card space-y-3 p-3 sm:p-4"
      >
        {/* Top Row: Period Preset Chips + Attention Filter + Embedded Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="ตัวกรองช่วงเวลาประวัติ"
            className="flex flex-wrap items-center gap-1.5"
          >
            {HISTORY_PERIOD_OPTIONS.map((opt) => {
              const active = preset === opt.id;
              return (
                <button
                  key={opt.id}
                  id={`history-period-${opt.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectPeriod(opt.id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-extrabold transition ${
                    active
                      ? "border-[#00D4FF] bg-[#00D4FF] text-[#050816] shadow-sm"
                      : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)] hover:border-[#00D4FF]/55"
                  }`}
                >
                  <img
                    src={opt.iconSrc}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-3.5 w-3.5 object-contain"
                  />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              id="history-attention-toggle"
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setOnlyAttention((v) => !v);
              }}
              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-extrabold transition ${
                onlyAttention
                  ? "border-rose-500 bg-rose-500 text-white shadow-sm"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)] hover:border-rose-500/55"
              }`}
            >
              <AlertTriangle className={`h-3.5 w-3.5 ${onlyAttention ? "text-white" : "text-rose-500"}`} />
              <span>ต้องตรวจ ({attentionTotalInCat})</span>
            </button>

            {embedded && (
              <>
                <button
                  type="button"
                  disabled={filteredItems.length === 0}
                  onClick={handleExportCsv}
                  className="fy-ghost-btn inline-flex !min-h-8 items-center gap-1 rounded-lg !px-2.5 !py-1 !text-xs font-bold disabled:opacity-45"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => void historyQuery.refetch()}
                  className="fy-ghost-btn inline-flex !min-h-8 items-center gap-1 rounded-lg !px-2.5 !py-1 !text-xs font-bold"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${historyQuery.isFetching ? "animate-spin text-[#0EA5E9]" : ""}`}
                  />
                </button>
              </>
            )}
          </div>
        </div>

        {/* 9-Category Single-Menu Selector Grid (3×3 on mobile 390px, 9×1 on desktop — 0ms switch, 0 horizontal overflow) */}
        <div
          id="unified-history-cat-grid"
          role="tablist"
          aria-label="เลือกหมวดหมู่ประวัติใน 1 เมนู"
          className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-9"
        >
          {HISTORY_CATEGORIES.map((cat) => {
            const isActive = activeCat === cat.id;
            const count = categoryCounts[cat.id] ?? 0;
            return (
              <button
                key={cat.id}
                id={`history-cat-${cat.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectCategory(cat.id)}
                className={`group relative flex min-w-0 flex-col items-start justify-between gap-1.5 rounded-xl border p-2 text-left transition-all ${
                  isActive
                    ? "bg-[var(--fy-card)] shadow-md"
                    : "border-[var(--fy-border)] bg-[var(--fy-muted)] hover:bg-[var(--fy-card)]"
                }`}
                style={
                  isActive
                    ? ({
                        borderColor: cat.accentHex,
                        boxShadow: `0 0 0 1px ${cat.accentHex}55, 0 10px 22px -12px ${cat.accentHex}75`,
                      } as CSSProperties)
                    : undefined
                }
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span
                    className="jg-mini-icon-pod flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-lg border"
                    style={{
                      borderColor: isActive ? `${cat.accentHex}80` : "var(--fy-border)",
                      background: isActive ? `${cat.accentHex}22` : "var(--fy-card)",
                    }}
                  >
                    <img
                      src={cat.iconSrc}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-4.5 w-4.5 object-contain"
                    />
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-black tabular-nums ${
                      isActive
                        ? ""
                        : count > 0
                          ? "border border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg)]"
                          : "text-[var(--fy-fg-m)]"
                    }`}
                    style={
                      isActive
                        ? { background: cat.accentHex, color: "#050816" }
                        : undefined
                    }
                  >
                    {count.toLocaleString("th-TH")}
                  </span>
                </div>
                <span
                  className={`w-full truncate text-[11.5px] font-extrabold leading-tight ${
                    isActive ? "text-[var(--fy-fg)]" : "text-[var(--fy-fg)] opacity-90 group-hover:opacity-100"
                  }`}
                >
                  {cat.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Instant Search Input */}
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--fy-fg-m)]" />
          <input
            id="history-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleLimit(60);
            }}
            placeholder={`ค้นหาในหมวด "${activeMeta.shortLabel}" (รหัสบิล, ชื่อพนักงาน, สินค้า, สลิป, สมาชิก VIP)...`}
            className="h-9.5 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-9 text-xs font-medium text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[#00D4FF] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="ล้างคำค้นหา"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 rounded-md p-1 text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Context-Aware 4-Card KPI Summary Strip (Collapsible) */}
      <div
        data-smart-section="สรุปยอดหมวดนี้"
        className="fy-card p-3 sm:p-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: activeMeta.accentHex, boxShadow: `0 0 8px ${activeMeta.accentHex}` }}
            />
            <h3 className="truncate text-xs font-extrabold tracking-wide text-[var(--fy-fg)]">
              สรุปภาพรวมหมวด: {activeMeta.label} ({periodLabel})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setKpiCollapsed((v) => !v)}
            className="fy-ghost-btn inline-flex !min-h-7 shrink-0 items-center gap-1 rounded-lg !px-2.5 !py-1 !text-[11px] font-bold"
          >
            <span>{kpiCollapsed ? "กางสรุป" : "ย่อสรุป"}</span>
            {kpiCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>

        {!kpiCollapsed && (
          <div className="mt-2.5 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {kpis.map((card) => (
              <div
                key={card.label}
                className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-2.5"
                style={{ borderLeftWidth: "3px", borderLeftColor: card.accentHex }}
              >
                <div className="truncate text-[11px] font-bold text-[var(--fy-fg-m)]">
                  {card.label}
                </div>
                <div className="mt-0.5 truncate font-mono text-base font-black tabular-nums text-[var(--fy-fg)] sm:text-lg">
                  {card.value}
                </div>
                <div className="mt-0.5 truncate text-[10.5px] font-medium text-[var(--fy-fg-m)]">
                  {card.sub}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Space-Action Hierarchical History Timeline */}
      <div
        id="unified-history-timeline"
        data-smart-section="รายการประวัติ"
        className="fy-card overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--fy-border)] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <img
              src={activeMeta.iconSrc}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-4 w-4 object-contain"
            />
            <span className="text-xs font-extrabold text-[var(--fy-fg)]">
              ไทม์ไลน์รายการ · {activeMeta.shortLabel}
            </span>
            <span className="rounded-full border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2 py-0.5 font-mono text-[11px] font-extrabold tabular-nums text-[var(--fy-fg)]">
              {filteredItems.length.toLocaleString("th-TH")} รายการ
            </span>
          </div>

          {onNavigateView && activeCat !== "all" && (
            <button
              type="button"
              onClick={() => onNavigateView(activeMeta.jumpView)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 py-1 text-xs font-extrabold text-[var(--fy-fg)] transition hover:brightness-105"
            >
              <span>{activeMeta.jumpLabel}</span>
              <ArrowUpRight className="h-3.5 w-3.5" style={{ color: activeMeta.accentHex }} />
            </button>
          )}
        </div>

        {historyQuery.isLoading && allItems.length === 0 ? (
          <div className="space-y-2 p-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-16 animate-pulse rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)]"
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
            <img
              src={BRAND_ASSETS.screens_staff.state_shift_done}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-14 w-14 object-contain opacity-90"
            />
            <p className="text-sm font-extrabold text-[var(--fy-fg)]">
              ยังไม่มีประวัติในหมวด &ldquo;{activeMeta.shortLabel}&rdquo; สำหรับช่วง{periodLabel}
            </p>
            <p className="max-w-md text-xs text-[var(--fy-fg-m)]">
              ลองสลับช่วงเวลาด้านบนเป็น &ldquo;7 วัน&rdquo; หรือ &ldquo;ทั้งหมดล่าสุด&rdquo; หรือเลือกหมวดอื่นในเมนูนี้ได้ทันทีโดยไม่ต้องโหลดหน้าใหม่
            </p>
            {preset !== "all" && (
              <button
                type="button"
                onClick={() => handleSelectPeriod("all")}
                className="mt-1 inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[#00D4FF] bg-[#00D4FF] px-3.5 text-xs font-extrabold text-[#050816]"
              >
                <span>ดูประวัติทั้งหมดล่าสุด</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[var(--fy-border)]">
            {visibleItems.map((item, idx) => (
              <UnifiedHistoryRow
                key={item.id}
                item={item}
                seqNumber={filteredItems.length - idx}
                showCategoryTag={activeCat === "all" || activeCat === "telegram"}
                expanded={expandedIds.has(item.id)}
                onToggleExpand={() => handleToggleExpand(item.id)}
                onJump={onNavigateView ? () => onNavigateView(item.jumpView) : undefined}
              />
            ))}

            {filteredItems.length > visibleLimit && (
              <div className="p-3 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + 60)}
                  className="fy-ghost-btn inline-flex !min-h-9 items-center gap-1.5 rounded-xl !px-4 !text-xs font-extrabold"
                >
                  <span>
                    แสดงเพิ่มอีก ({Math.min(60, filteredItems.length - visibleLimit)} จากที่เหลือ{" "}
                    {(filteredItems.length - visibleLimit).toLocaleString("th-TH")} รายการ)
                  </span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function UnifiedHistoryRow({
  item,
  seqNumber,
  showCategoryTag,
  expanded,
  onToggleExpand,
  onJump,
}: {
  item: UnifiedHistoryItem;
  seqNumber: number;
  showCategoryTag: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  onJump?: () => void;
}) {
  const { time, date } = formatThaiHistoryTimestamp(item.at);
  const catMeta = getHistoryCategoryMeta(item.category);
  const toneStyle = TONE_BADGE_STYLES[item.tone] ?? TONE_BADGE_STYLES.neutral;
  const hasDetails = Boolean((item.details && item.details.length > 0) || onJump);

  return (
    <div
      className={`px-3.5 py-3 transition hover:bg-[var(--fy-muted)]/60 ${
        item.level === "error"
          ? "bg-rose-500/[0.06]"
          : item.level === "warn"
            ? "bg-amber-500/[0.05]"
            : ""
      }`}
    >
      {/* Space-Action Top Hierarchy Bar: #Seq + Time + Category + Actor + Channel Pill */}
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center rounded-md border border-[var(--fy-border)] bg-[var(--fy-muted)] px-1.5 py-0.5 font-mono text-[10px] font-black text-[var(--fy-fg)]">
            รายการที่ #{seqNumber}
          </span>
          <span className="font-mono text-[11px] font-bold text-[var(--fy-fg-m)]">
            {time}
            {date ? ` · ${date}` : ""}
          </span>

          {showCategoryTag && (
            <span
              className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--fy-fg)]"
              style={{
                borderColor: `${catMeta.accentHex}70`,
                background: `${catMeta.accentHex}22`,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: catMeta.accentHex }}
              />
              {catMeta.shortLabel}
            </span>
          )}

          {item.actor && (
            <span className="inline-flex max-w-[165px] truncate rounded-md border border-[var(--fy-border)] bg-[var(--fy-muted)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--fy-fg)]">
              ผู้ทำรายการ: {item.actor}
            </span>
          )}

          {item.viaTelegram && (
            <span className="inline-flex items-center gap-0.5 rounded-md border border-[#0EA5E9]/50 bg-[#0EA5E9]/16 px-1.5 py-0.5 text-[10px] font-extrabold text-[#0EA5E9]">
              <Send className="h-2.5 w-2.5" />
              <span>TG</span>
            </span>
          )}
        </div>

        {item.channelBadge && (
          <span
            className="inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-extrabold"
            style={{
              background: toneStyle.pillBg,
              borderColor: toneStyle.pillBorder,
              color: toneStyle.colorVar,
            }}
          >
            {item.channelBadge}
          </span>
        )}
      </div>

      {/* Main Content Row: Crisp Mini-Icon + Clear Title/Subtitle + Prominent Value */}
      <div className="flex items-start justify-between gap-2.5">
        <button
          type="button"
          onClick={hasDetails ? onToggleExpand : undefined}
          className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
        >
          <span
            className="jg-mini-icon-pod mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
            style={{
              borderColor: `${catMeta.accentHex}55`,
              background: `${catMeta.accentHex}18`,
            }}
          >
            <img
              src={item.iconSrc}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-6 w-6 object-contain"
            />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[13px] font-extrabold leading-snug text-[var(--fy-fg)] sm:text-sm">
                {item.title}
              </span>
              {item.refCode && !item.title.includes(item.refCode) && (
                <span className="rounded border border-[var(--fy-border)] bg-[var(--fy-muted)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--fy-fg-m)]">
                  {item.refCode}
                </span>
              )}
            </div>
            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[var(--fy-fg-m)]">
              {item.subtitle}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <span
            className="font-mono text-sm font-black tabular-nums sm:text-base"
            style={{ color: toneStyle.colorVar }}
          >
            {item.primaryValue}
          </span>
          {hasDetails && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
            >
              <span>{expanded ? "ซ่อน" : "ดูเพิ่ม"}</span>
              {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          )}
        </div>
      </div>

      {/* Expandable Detail Drawer */}
      {expanded && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-2 text-xs">
          <div className="space-y-1 text-[var(--fy-fg)]">
            {item.details && item.details.length > 0 ? (
              item.details.map((line, i) => (
                <div key={i} className="text-xs leading-relaxed">
                  • {line}
                </div>
              ))
            ) : (
              <div className="text-xs text-[var(--fy-fg-m)]">{item.subtitle}</div>
            )}
          </div>
          {onJump && (
            <button
              type="button"
              onClick={onJump}
              className="inline-flex h-7.5 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-extrabold text-[var(--fy-fg)] transition hover:brightness-110"
              style={{
                borderColor: `${catMeta.accentHex}75`,
                background: `${catMeta.accentHex}22`,
              }}
            >
              <span>{catMeta.jumpLabel}</span>
              <ArrowUpRight className="h-3 w-3" style={{ color: catMeta.accentHex }} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Reusable 1-tap pill button placed on individual modules (Overview, Stock, Boil, Vault, Shift, Ledger, Orders)
 * so staff can jump straight into the Unified History Hub pre-filtered to that exact category in 0ms.
 */
export function OpenUnifiedHistoryButton({
  category,
  label = "ดูในเมนูประวัติรวม",
  onClickOpen,
  onViewChange,
  id,
  className = "",
}: {
  category: HistoryCategoryId;
  label?: string;
  onClickOpen?: () => void;
  onViewChange?: (v: LegacyOwnerView) => void;
  id?: string;
  className?: string;
}) {
  const meta = getHistoryCategoryMeta(category);
  return (
    <button
      id={id}
      type="button"
      onClick={() => {
        unlockSfx();
        playSfx("tap");
        if (onClickOpen) {
          onClickOpen();
        } else {
          requestOpenUnifiedHistory(category, onViewChange);
        }
      }}
      className={`inline-flex h-7.5 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-extrabold text-[var(--fy-fg)] transition hover:brightness-110 active:scale-95 ${className}`}
      style={{
        borderColor: `${meta.accentHex}66`,
        background: `${meta.accentHex}1A`,
      }}
    >
      <img
        src={meta.iconSrc}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-3.5 w-3.5 object-contain"
      />
      <span>{label}</span>
      <ArrowUpRight className="h-3 w-3" style={{ color: meta.accentHex }} />
    </button>
  );
}
