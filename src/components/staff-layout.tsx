import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import {
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Compass,
  History,
  LayoutGrid,
  Moon,
  Pencil,
  RefreshCw,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { CyberLiveRadarGif, CyberSparkleGif } from "@/components/ui/cyber-motion-badges";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { requestOpenUnifiedHistory } from "@/lib/history-hub";
import { prefetchStaffTab } from "@/lib/staff-query";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { announceVoice, preloadHotVoices, useVoiceAnnouncer } from "@/lib/voice";
import type { LegacyOwnerView, OwnerView } from "@/lib/staff-views";
import "@/styles/backoffice-cyber.css";

export type BottomBarTabId = "dash" | "pos" | "orders" | "shift" | "menu";

export interface StaffBottomTabMeta {
  id: BottomBarTabId;
  label: string;
  short: string;
  icon: string;
  targetView?: LegacyOwnerView;
}

export const PRIMARY_5_NAV: readonly StaffBottomTabMeta[] = [
  {
    id: "dash",
    label: "ภาพรวม",
    short: "ภาพรวม",
    icon: BRAND_ASSETS.extra_ops.overview,
    targetView: "dash",
  },
  {
    id: "pos",
    label: "POS ขาย",
    short: "POS ขาย",
    icon: BRAND_ASSETS.ops_modern.pos_tablet,
    targetView: "pos",
  },
  {
    id: "orders",
    label: "ออเดอร์",
    short: "ออเดอร์",
    icon: BRAND_ASSETS.ops_modern.orders_list,
    targetView: "orders",
  },
  {
    id: "shift",
    label: "ปิดกะ/เงิน",
    short: "ปิดกะ/เงิน",
    icon: BRAND_ASSETS.ops_modern.shift_safe,
    targetView: "shift",
  },
  {
    id: "menu",
    label: "เมนู",
    short: "เมนู",
    icon: BRAND_ASSETS.extra_ops.settings,
  },
];

export interface StaffLayoutProps {
  isOwner: boolean;
  activeView: LegacyOwnerView;
  onViewChange: (v: LegacyOwnerView) => void;
  staffName: string;
  shiftRunning?: boolean;
  writeEnabled?: boolean;
  search?: string;
  onSearchChange?: (q: string) => void;
  loading?: boolean;
  onRefresh?: () => void;
  soundOn?: boolean;
  onToggleSound?: () => void;
  theme?: "dark" | "light";
  onToggleTheme?: () => void;
  token?: string;
  activeOrders?: number;
  lowStockCount?: number;
  todayRevenue?: number;
  todayStamps?: number;
  counterCashBalance?: number;
  workingCapitalBalance?: number;
  safeBalance?: number;
  onOpenQuickWorkingCapital?: () => void;
  onLogout: () => void;
  children: ReactNode;
}

export function StaffCyberDivider({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none select-none py-0.5 ${className}`} aria-hidden="true">
      <img
        src={BRAND_ASSETS.decor_staff.divider}
        alt=""
        width={1024}
        height={56}
        loading="lazy"
        decoding="async"
        className="mx-auto h-3.5 w-full max-w-4xl object-contain opacity-85"
      />
    </div>
  );
}

function resolveActiveBottomTab(view: LegacyOwnerView): BottomBarTabId {
  if (view === "dash") return "dash";
  if (view === "pos" || view === "perks" || view === "staffbuy") return "pos";
  if (view === "orders") return "orders";
  if (view === "shift") return "shift";
  return "menu";
}

interface SmartLandmark {
  label: string;
  el: HTMLElement;
}

export function StaffLayout({
  isOwner,
  activeView,
  onViewChange,
  staffName,
  shiftRunning = true,
  writeEnabled,
  search = "",
  onSearchChange,
  loading = false,
  onRefresh,
  soundOn = true,
  onToggleSound,
  theme = "dark",
  onToggleTheme,
  token = "",
  activeOrders = 0,
  lowStockCount = 0,
  counterCashBalance,
  workingCapitalBalance,
  safeBalance,
  onOpenQuickWorkingCapital,
  onLogout,
  children,
}: StaffLayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [compactHeader, setCompactHeader] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [smartNavOpen, setSmartNavOpen] = useState(false);
  const [landmarks, setLandmarks] = useState<SmartLandmark[]>([]);
  const { speakingText, voiceMuted, toggleVoice } = useVoiceAnnouncer();
  const activeBottomTab = drawerOpen ? "menu" : resolveActiveBottomTab(activeView);
  const isDark = theme === "dark";
  const isWriteOn = writeEnabled ?? (isOwner || shiftRunning);

  useEffect(() => {
    preloadHotVoices();
  }, []);

  // Auto-compact sticky header & show Scroll-to-Top button smoothly via passive rAF scroll listener
  useEffect(() => {
    if (typeof window === "undefined") return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY || 0;
        setCompactHeader((prev) => (y > 52 ? true : y < 20 ? false : prev));
        setShowScrollTop((prev) => (y > 220 ? true : y < 120 ? false : prev));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  // Scan visible [data-smart-section] landmarks inside the currently active (non-hidden) tab
  const refreshLandmarks = useCallback(() => {
    if (typeof document === "undefined") return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("main [data-smart-section]"));
    const seen = new Set<string>();
    const visible: SmartLandmark[] = [];
    for (const el of nodes) {
      if (el.offsetParent === null) continue;
      const label = (el.getAttribute("data-smart-section") ?? "").trim();
      if (!label || seen.has(label)) continue;
      seen.add(label);
      visible.push({ label, el });
    }
    setLandmarks(visible);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const t = window.setTimeout(refreshLandmarks, 90);
    return () => window.clearTimeout(t);
  }, [activeView, refreshLandmarks]);

  const showSearch =
    activeView === "pos" ||
    activeView === "stock" ||
    activeView === "menu" ||
    activeView === "orders" ||
    activeView === "stamp";

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const handleSelect = (view: LegacyOwnerView, postEvent?: string) => {
    unlockSfx();
    playSfx(view === "pos" ? "tap" : "filter");
    onViewChange(view);
    setDrawerOpen(false);
    if (postEvent && typeof window !== "undefined") {
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent(postEvent));
      }, 60);
    }
  };

  const handlePrefetch = (view?: LegacyOwnerView) => {
    if (!view || !token) return;
    prefetchStaffTab(view, token);
  };

  const handleTabTap = (tab: StaffBottomTabMeta) => {
    if (tab.id === "menu") {
      unlockSfx();
      playSfx("tap");
      setDrawerOpen((o) => !o);
      return;
    }
    if (tab.targetView) {
      handleSelect(tab.targetView);
    }
  };

  const cashDisplay = Math.round(
    counterCashBalance ?? workingCapitalBalance ?? 0,
  );

  const badgeForTab = (id: BottomBarTabId): number => {
    if (id === "orders") return activeOrders;
    if (id === "menu") return lowStockCount;
    return 0;
  };

  return (
    <div
      className={`fy-root min-h-dvh w-full ${isDark ? "fy-dark" : ""}`}
      data-staff-theme={theme}
      data-backoffice="true"
    >
      {/* ── Top Header Bar (Auto-Compacting on Scroll + Logo + Write Status Badge + 5 Desktop Tabs + Gold Cash Capsule + เมนู 4×2) ── */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md transition-all duration-150 ${
          isDark
            ? "border-white/10 bg-[#0B1114]/88 text-[#F1F6F4]"
            : "border-[#0B1114]/10 bg-[#F6FAF7]/86 text-[#0B1114]"
        }`}
      >
        {!compactHeader && (
          <div className="pointer-events-none h-1.5 w-full overflow-hidden opacity-85" aria-hidden="true">
            <img
              src={BRAND_ASSETS.decor_staff.header_ribbon}
              alt=""
              width={1024}
              height={106}
              decoding="async"
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div
          className={`mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 transition-all duration-150 sm:px-5 lg:px-6 ${
            compactHeader ? "py-1" : "py-1.5"
          }`}
        >
          {/* Left: Brand Logo + Write Mode Status Badge */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => handleSelect("dash")}
              className="flex min-w-0 items-center gap-2 rounded-xl text-left transition active:scale-[0.98]"
            >
              <img
                src="/brand/logo-hd-2026/logo-clean-2026.webp"
                alt="JAGUAR SPK"
                width={120}
                height={60}
                decoding="async"
                className={`w-auto shrink-0 object-contain transition-all ${compactHeader ? "h-6.5" : "h-7.5"}`}
              />
              <div className="hidden min-w-0 lg:block">
                <p className="truncate text-xs font-extrabold tracking-tight">
                  JAGUAR SPK · Backoffice
                </p>
                {!compactHeader && (
                  <p
                    className={`truncate text-[10px] font-semibold ${
                      isDark ? "text-[#9AB0A8]" : "text-[#40544B]"
                    }`}
                  >
                    {isOwner ? "เจ้าของร้าน" : "พนักงานกะ"} · {staffName}
                  </p>
                )}
              </div>
            </button>

            <img
              src={
                isWriteOn
                  ? BRAND_ASSETS.screens_staff.badge_write_on
                  : BRAND_ASSETS.screens_staff.badge_write_off
              }
              alt={isWriteOn ? "โหมดบันทึกข้อมูลเปิดอยู่ (WRITE ON)" : "โหมดอ่านอย่างเดียว (READ ONLY)"}
              width={110}
              height={26}
              decoding="async"
              id="staff-header-write-badge"
              className="h-4.5 w-auto shrink-0 select-none object-contain sm:h-5.5"
            />

            <CyberLiveRadarGif
              label="ซิงก์สด"
              accent={isWriteOn ? "#00E676" : "#FFC400"}
              className="hidden xl:inline-flex"
            />
          </div>

          {/* Center: Desktop 5-Tab Pill Dock */}
          <nav
            aria-label="แถบเมนูหลัก 5 หมวด"
            className="hidden items-center gap-1 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-1 md:flex"
          >
            {PRIMARY_5_NAV.map((tab) => {
              const active = activeBottomTab === tab.id;
              const badge = badgeForTab(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  id={`staff-desktop-tab-${tab.id}`}
                  onClick={() => handleTabTap(tab)}
                  onPointerEnter={() => handlePrefetch(tab.targetView)}
                  onTouchStart={() => handlePrefetch(tab.targetView)}
                  aria-current={active ? "page" : undefined}
                  className={`jg-action-spring relative inline-flex min-h-8.5 items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-extrabold ${
                    active
                      ? isDark
                        ? "border border-[#00D4FF]/60 bg-gradient-to-r from-[#00D4FF]/20 to-[#00E676]/15 text-[#A6FF00] shadow-xs"
                        : "border border-[#059669]/45 bg-[#059669]/14 text-[#065F46]"
                      : isDark
                        ? "border border-transparent text-[#9AB0A8] hover:bg-white/5 hover:text-white"
                        : "border border-transparent text-[#40544B] hover:bg-black/5 hover:text-[#0B1114]"
                  }`}
                >
                  <img
                    src={tab.icon}
                    alt=""
                    aria-hidden="true"
                    width={20}
                    height={20}
                    decoding="async"
                    className={`size-4.5 shrink-0 object-contain transition-transform ${active ? "scale-110" : ""}`}
                  />
                  <span className="whitespace-nowrap">{tab.label}</span>
                  {badge > 0 && (
                    <span className="ml-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-[#FF3B5C] px-1 text-[10px] font-black text-white">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Gold Cash Capsule + Unified History Hub + Voice + Refresh + เมนู 4×2 Trigger */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              id="staff-gold-cash-capsule"
              onClick={() => {
                if (onOpenQuickWorkingCapital) {
                  onOpenQuickWorkingCapital();
                } else {
                  handleSelect("shift");
                }
              }}
              onPointerEnter={() => handlePrefetch("shift")}
              className="jg-gold-cash-pill jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-extrabold sm:min-h-8.5 sm:gap-1.5 sm:px-3 sm:text-xs"
              title="ยอดเงินสดเก๊ะ & กระเป๋าเงินร้าน"
            >
              <img
                src={BRAND_ASSETS.extra_ops.cash_in_hand}
                alt=""
                aria-hidden="true"
                width={18}
                height={18}
                decoding="async"
                className="size-3.5 shrink-0 object-contain sm:size-4"
              />
              <span className="hidden sm:inline">เงินสด</span>
              <span className="font-mono font-black tabular-nums">
                ฿{cashDisplay.toLocaleString("th-TH")}
              </span>
              <CyberSparkleGif size={12} className="hidden sm:block" />
            </button>

            <button
              type="button"
              id="staff-history-hub-btn"
              onPointerEnter={() => handlePrefetch("logs")}
              onTouchStart={() => handlePrefetch("logs")}
              onClick={() => {
                unlockSfx();
                playSfx("filter");
                requestOpenUnifiedHistory("all", onViewChange);
                setDrawerOpen(false);
              }}
              title="ศูนย์รวมประวัติทั้งหมด (ดูแยกทุกประเภทใน 1 เมนู)"
              aria-label="ศูนย์รวมประวัติทั้งหมด"
              aria-current={activeView === "logs" ? "page" : undefined}
              className={`jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-extrabold sm:min-h-8.5 sm:px-2.5 ${
                activeView === "logs"
                  ? "border-[#00D4FF]/70 bg-[#00D4FF]/20 text-[#00D4FF] shadow-xs"
                  : "border-[#00D4FF]/35 bg-[var(--fy-card)] text-[#00D4FF] hover:border-[#00D4FF]/65"
              }`}
            >
              <History size={14} className="shrink-0" />
              <span className="hidden xl:inline">ประวัติรวม</span>
            </button>

            <button
              type="button"
              id="staff-voice-toggle-btn"
              onClick={toggleVoice}
              title={
                voiceMuted
                  ? "เสียงผู้หญิงแจ้งเตือนปิดอยู่ (แตะเพื่อเปิด)"
                  : "เสียงผู้หญิงแจ้งเตือนเปิดอยู่ (แตะเพื่อปิด)"
              }
              aria-label={voiceMuted ? "เปิดเสียงผู้หญิงแจ้งเตือน" : "ปิดเสียงผู้หญิงแจ้งเตือน"}
              className={`jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-xl border px-1.5 py-1 text-[11px] font-extrabold sm:min-h-8.5 sm:px-2 ${
                voiceMuted
                  ? "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)] opacity-75"
                  : speakingText
                    ? "jg-voice-live-pill text-[#00E676]"
                    : "border-[#00E676]/45 bg-[#00E676]/12 text-[#00E676]"
              }`}
            >
              {voiceMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              <span className="hidden 2xl:inline">{voiceMuted ? "ปิดเสียงพูด" : "เสียงพูด AI"}</span>
            </button>

            {onRefresh && (
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  onRefresh();
                }}
                aria-label="รีเฟรชข้อมูลหลังบ้าน"
                className="jg-action-spring inline-flex size-8 items-center justify-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] sm:size-8.5"
              >
                <RefreshCw
                  size={14}
                  className={loading ? "animate-spin text-[#00E676]" : "text-[#00E676]"}
                />
              </button>
            )}

            <button
              type="button"
              id="staff-menu-drawer-btn"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setDrawerOpen((o) => !o);
              }}
              aria-label="เปิดเมนูด่วน 4x2 และตั้งค่า"
              aria-expanded={drawerOpen}
              className="jg-action-spring inline-flex size-8 items-center justify-center rounded-xl border border-[#00D4FF]/35 bg-[var(--fy-card)] sm:size-8.5"
            >
              <LayoutGrid size={15} className="text-[#00D4FF]" />
            </button>
          </div>
        </div>

        {/* Live Thai Female Voice Notification Equalizer Pill */}
        {speakingText && (
          <div
            id="staff-voice-speaking-banner"
            role="status"
            aria-live="polite"
            className="mx-auto max-w-[1440px] px-3 pb-1.5 sm:px-5 lg:px-6"
          >
            <div className="jg-voice-live-pill jg-pop-in flex items-center justify-between gap-2.5 rounded-xl px-3 py-1 text-xs font-extrabold">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-3.5 items-end gap-[2px]" aria-hidden="true">
                  <span className="jg-gif-eq-bar h-3.5 w-[2.5px] rounded-full bg-[#00E676]" />
                  <span className="jg-gif-eq-bar jg-gif-eq-bar-2 h-2.5 w-[2.5px] rounded-full bg-[#A6FF00]" />
                  <span className="jg-gif-eq-bar jg-gif-eq-bar-3 h-3.5 w-[2.5px] rounded-full bg-[#00D4FF]" />
                </span>
                <span className="truncate">เสียงแจ้งเตือน: “{speakingText}”</span>
              </div>
              <button
                type="button"
                onClick={() => announceVoice("pos_stamp_sale", { force: true, delayMs: 0 })}
                className="hidden shrink-0 rounded-lg border border-[#00E676]/40 bg-[#00E676]/15 px-2 py-0.5 text-[10px] font-black text-[#00E676] sm:inline-flex"
              >
                ฟังซ้ำ
              </button>
            </div>
          </div>
        )}

        {/* Subtle Cyber Header Divider Frame (Hidden when auto-compacted on scroll) */}
        {!compactHeader && (
          <div className="pointer-events-none h-1.5 w-full overflow-hidden opacity-75" aria-hidden="true">
            <img
              src={BRAND_ASSETS.decor_staff.divider}
              alt=""
              width={1024}
              height={56}
              loading="lazy"
              decoding="async"
              className="mx-auto h-full w-full max-w-[1440px] object-contain"
            />
          </div>
        )}

        {/* Optional contextual search bar */}
        {showSearch && onSearchChange && (
          <div className="mx-auto max-w-[1440px] px-3 pb-2 sm:px-5 lg:px-6">
            <label className="relative block">
              <img
                src={BRAND_ASSETS.extra_ops.search}
                alt=""
                aria-hidden="true"
                width={16}
                height={16}
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 object-contain opacity-85"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ค้นหาสินค้า, รหัสบิล, สมาชิก..."
                className="h-9 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] pr-3 pl-9.5 text-sm font-medium outline-none focus:border-[#00D4FF]/70"
              />
            </label>
          </div>
        )}
      </header>

      {/* ── Main Content Stage (1440x900 2-col ready, 390x844 overflow-x = 0) ── */}
      <main className="mx-auto w-full max-w-[1440px] px-3 pt-3 pb-32 sm:px-5 sm:pt-4 lg:px-6 lg:pb-24">
        {children}
      </main>

      {/* ── Floating Smart Quick-Jump & Scroll-to-Top Navigator ("เลื่อนอัจฉริยะ") ── */}
      <div
        className="pointer-events-none fixed right-2.5 bottom-[68px] z-30 flex max-w-[calc(100vw-20px)] flex-col items-end gap-1.5 md:right-3.5 md:bottom-3"
        id="staff-smart-scroll-dock"
        aria-label="แถบเลื่อนอัจฉริยะข้ามหมวด"
      >
        {smartNavOpen && landmarks.length > 0 && (
          <div
            className={`pointer-events-auto flex max-w-[calc(100vw-24px)] flex-wrap items-center justify-end gap-1.5 rounded-2xl border p-2 shadow-xl backdrop-blur-md ${
              isDark
                ? "border-[#00D4FF]/40 bg-[#0B1114]/94 text-[#F1F6F4]"
                : "border-[#059669]/35 bg-white/95 text-[#0B1114]"
            }`}
            id="staff-smart-scroll-menu"
          >
            {landmarks.map((lm) => (
              <button
                key={lm.label}
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  lm.el.scrollIntoView({ behavior: "smooth", block: "start" });
                  setSmartNavOpen(false);
                }}
                className={`jg-action-spring inline-flex min-h-7.5 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
                  isDark
                    ? "border-white/15 bg-[#131C20] text-[#E2ECE8] hover:border-[#00E676]/60 hover:text-[#A6FF00]"
                    : "border-[#0B1114]/12 bg-[#F6FAF7] text-[#0B1114] hover:border-[#059669]"
                }`}
              >
                <span>{lm.label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            id="staff-smart-scroll-btn"
            aria-expanded={smartNavOpen}
            aria-label="เลื่อนอัจฉริยะข้ามหมวด"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              refreshLandmarks();
              setSmartNavOpen((o) => !o);
            }}
            className={`jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold shadow-md backdrop-blur-md transition-opacity ${
              smartNavOpen
                ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                : showScrollTop
                  ? isDark
                    ? "border-[#00D4FF]/50 bg-[#0B1114]/92 text-[#00D4FF]"
                    : "border-[#059669]/45 bg-white/94 text-[#059669]"
                  : isDark
                    ? "border-white/15 bg-[#0B1114]/82 text-[#9EE9FF] opacity-85 hover:opacity-100"
                    : "border-[#0B1114]/15 bg-white/86 text-[#059669] opacity-85 hover:opacity-100"
            }`}
          >
            <Compass size={12} />
            <span>เลื่อนอัจฉริยะ</span>
            {smartNavOpen ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
          </button>

          {showScrollTop && (
            <button
              type="button"
              id="staff-scroll-top-btn"
              aria-label="เลื่อนกลับขึ้นบนสุด"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`jg-action-spring inline-flex min-h-8.5 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold shadow-lg backdrop-blur-md ${
                isDark
                  ? "border-[#FFC400]/50 bg-[#0B1114]/90 text-[#FFC400]"
                  : "border-amber-600/45 bg-white/92 text-amber-700"
              }`}
            >
              <ArrowUp size={13} />
              <span>บนสุด</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Fixed 5-Tab Sticky Bottom Bar (h-16 thumb-friendly) ── */}
      <nav
        aria-label="เมนูนำทางหลัก 5 แท็บ"
        id="staff-bottom-tabbar"
        className={`fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-5 border-t backdrop-blur-md md:hidden ${
          isDark
            ? "border-white/12 bg-[#0B1114]/96 text-[#9AB0A8]"
            : "border-[#0B1114]/12 bg-[#F6FAF7]/96 text-[#40544B]"
        }`}
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        {PRIMARY_5_NAV.map((tab) => {
          const active = activeBottomTab === tab.id;
          const badge = badgeForTab(tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              id={`staff-bottom-tab-${tab.id}`}
              onClick={() => handleTabTap(tab)}
              onPointerEnter={() => handlePrefetch(tab.targetView)}
              onTouchStart={() => handlePrefetch(tab.targetView)}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-extrabold transition active:scale-95 ${
                active
                  ? isDark
                    ? "text-[#00D4FF]"
                    : "text-[#059669]"
                  : "opacity-85"
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-9 rounded-b-full bg-[#00D4FF]"
                />
              )}
              <div className="relative">
                <img
                  src={tab.icon}
                  alt=""
                  aria-hidden="true"
                  width={24}
                  height={24}
                  decoding="async"
                  className={`size-6 object-contain transition ${
                    active ? "scale-110" : "opacity-90"
                  }`}
                />
                {badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 inline-flex min-w-4 items-center justify-center rounded-full bg-[#FF3B5C] px-1 text-[9px] font-black text-white">
                    {badge}
                  </span>
                )}
              </div>
              <span className="max-w-full truncate leading-tight">
                {tab.short}
              </span>
            </button>
          );
        })}
      </nav>

      {/* ── Tab 5 "เมนู" — 4×2 Quick Grid Sheet (All 8 Remaining Backoffice Modules) ── */}
      {drawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="เมนูด่วนหลังบ้าน 4x2"
            id="staff-menu-drawer"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrawerOpen(false);
            }}
          >
            <div
              className={`flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl sm:p-5 ${
                isDark
                  ? "border-white/12 bg-[#0B1114] text-[#F1F6F4]"
                  : "border-[#0B1114]/12 bg-[#F6FAF7] text-[#0B1114]"
              }`}
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[var(--fy-border)] pb-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src={BRAND_ASSETS.extra_ops.settings}
                    alt=""
                    aria-hidden="true"
                    width={28}
                    height={28}
                    loading="lazy"
                    decoding="async"
                    className="size-7 object-contain"
                  />
                  <div>
                    <p className="text-sm font-black">เมนูด่วนปฏิบัติการ (4×2 Quick Grid)</p>
                    <p className="text-[11px] opacity-70">
                      {isOwner ? "เจ้าของร้าน" : "พนักงานกะ"} · {staffName}
                      {safeBalance !== undefined && ` · เซฟ ฿${Math.round(safeBalance).toLocaleString("th-TH")}`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="ปิดเมนูด่วน"
                  className="inline-flex size-9 items-center justify-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)]"
                >
                  <X size={16} />
                </button>
              </div>

              {/* 4×2 Quick Grid (8 Modules with Vibrant Domain Accents) */}
              <div className="mt-4 grid grid-cols-2 gap-3 overflow-y-auto pr-0.5 sm:grid-cols-4" id="staff-4x2-quick-grid">
                {BRAND_ASSETS.menu_quick_grid_8.map((item) => {
                  const isCurrent = activeView === item.targetView;
                  const accent = item.accent ?? "#00D4FF";
                  const postEvent =
                    "action" in item && item.action === "ocr_slip"
                      ? "jg-open-slip-ocr"
                      : "action" in item && item.action === "export_csv"
                        ? "jg-export-ledger-csv"
                        : item.id === "expense"
                          ? "jg-focus-expense"
                          : undefined;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      id={`quick-grid-${item.id}`}
                      onPointerEnter={() => handlePrefetch(item.targetView)}
                      onTouchStart={() => handlePrefetch(item.targetView)}
                      onClick={() => handleSelect(item.targetView, postEvent)}
                      className="jg-action-spring group relative flex min-h-[108px] flex-col items-start justify-between overflow-hidden rounded-2xl border bg-[var(--fy-card)] p-3.5 text-left"
                      style={
                        {
                          borderColor: isCurrent ? accent : `${accent}42`,
                          boxShadow: isCurrent ? `0 0 0 1px ${accent}55` : undefined,
                        } as CSSProperties
                      }
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px]"
                        style={{ backgroundColor: accent }}
                      />
                      <div className="flex w-full items-start justify-between gap-1">
                        <span
                          className="grid size-10 shrink-0 place-items-center rounded-xl border"
                          style={
                            {
                              borderColor: `${accent}45`,
                              backgroundColor: `${accent}16`,
                            } as CSSProperties
                          }
                        >
                          <img
                            src={item.icon}
                            alt=""
                            aria-hidden="true"
                            width={34}
                            height={34}
                            loading="lazy"
                            decoding="async"
                            className="size-8 shrink-0 object-contain transition-transform group-hover:scale-110"
                          />
                        </span>
                        {"subIcon" in item && item.subIcon && (
                          <img
                            src={item.subIcon}
                            alt=""
                            aria-hidden="true"
                            width={18}
                            height={18}
                            loading="lazy"
                            decoding="async"
                            className="size-4.5 object-contain opacity-80"
                          />
                        )}
                        {"badgeIcon" in item && item.badgeIcon && (
                          <img
                            src={item.badgeIcon}
                            alt="แจ้งเตือน Telegram สด"
                            width={68}
                            height={18}
                            loading="lazy"
                            decoding="async"
                            className="h-4 w-auto object-contain"
                          />
                        )}
                        {item.id === "stock" && lowStockCount > 0 && (
                          <span className="rounded-full bg-[#FF3B5C] px-1.5 py-0.5 text-[10px] font-black text-white">
                            ใกล้หมด {lowStockCount}
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 min-w-0">
                        <p className="truncate text-xs font-extrabold sm:text-[13px]">{item.label}</p>
                        <p className="mt-0.5 line-clamp-1 text-[10px] opacity-75">{item.hint}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Direct 1-Tap Unified History Hub Banner (All 9 History Categories in 1 Menu) */}
              <button
                type="button"
                id="drawer-btn-unified-history"
                onPointerEnter={() => handlePrefetch("logs")}
                onTouchStart={() => handlePrefetch("logs")}
                onClick={() => {
                  unlockSfx();
                  playSfx("filter");
                  requestOpenUnifiedHistory("all", onViewChange);
                  setDrawerOpen(false);
                }}
                className="jg-action-spring mt-3 flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl border border-[#00D4FF]/55 bg-gradient-to-r from-[#00D4FF]/20 via-[#00E676]/12 to-[#B266FF]/16 px-3.5 py-2.5 text-left"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl border border-[#00D4FF]/45 bg-[#00D4FF]/18 text-[#00D4FF]">
                    <History size={17} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black text-[#00D4FF]">
                      ศูนย์รวมประวัติทั้งหมด (ดูแยก 9 หมวดใน 1 เมนู)
                    </p>
                    <p className="truncate text-[10.5px] opacity-80">
                      บิลขาย · รายรับ-จ่าย · เบิก/โควต้า · สต๊อก · หม้อต้ม · แต้ม VIP · ปิดกะ/เซฟ · Telegram
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#00D4FF] px-2.5 py-1 text-[11px] font-black text-[#050816]">
                  <History size={11} /> เปิดดู 9 หมวด
                </span>
              </button>

              {/* Direct 1-Tap Menu & Product Editor Banner inside Quick Menu */}
              <button
                type="button"
                id="drawer-btn-manage-menu"
                onPointerEnter={() => handlePrefetch("menu")}
                onTouchStart={() => handlePrefetch("menu")}
                onClick={() => handleSelect("menu")}
                className="jg-action-spring mt-2 flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl border border-[#A6FF00]/45 bg-gradient-to-r from-[#00E676]/18 via-[#A6FF00]/12 to-[#00D4FF]/16 px-3.5 py-2.5 text-left"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src={BRAND_ASSETS.products_modern.pro_green_yellow}
                    alt=""
                    width={28}
                    height={28}
                    loading="lazy"
                    decoding="async"
                    className="size-7 shrink-0 object-contain"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black text-[#A6FF00]">
                      จัดการเมนู &amp; เพิ่ม / แก้ไข / ลบสินค้า
                    </p>
                    <p className="truncate text-[10.5px] opacity-80">
                      ปรับราคา เปลี่ยนไอคอน พักของหมด หรือลบเมนูที่เลิกขายแล้วได้ทันที
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#A6FF00] px-2.5 py-1 text-[11px] font-black text-[#050816]">
                  <Pencil size={11} /> แก้ไขเมนู
                </span>
              </button>

              {/* Utility Strip: Vault, Logs, Daylight Paper / Matte Dark Toggle, Sound & Lock Shift */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--fy-border)] pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {onToggleTheme && (
                    <button
                      type="button"
                      id="staff-theme-toggle"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        onToggleTheme();
                      }}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-xs font-bold"
                    >
                      {isDark ? <Sun size={14} className="text-[#FFC400]" /> : <Moon size={14} className="text-[#059669]" />}
                      <span>{isDark ? "Daylight Paper" : "Matte Dark"}</span>
                    </button>
                  )}

                  {onToggleSound && (
                    <button
                      type="button"
                      id="admin-sfx-toggle"
                      onClick={onToggleSound}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-xs font-bold"
                    >
                      {soundOn ? <Volume2 size={14} className="text-[#00E676]" /> : <VolumeX size={14} className="opacity-60" />}
                      <span>{soundOn ? "เสียงเปิด" : "เสียงปิด"}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    id="drawer-btn-vault"
                    onClick={() => handleSelect("vault")}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FFC400]/35 bg-[#FFC400]/10 px-2.5 text-xs font-extrabold text-[#FFC400]"
                  >
                    <img src={BRAND_ASSETS.extra_ops.wallet} alt="" width={16} height={16} loading="lazy" decoding="async" className="size-4 object-contain" />
                    <span>ตู้เซฟ</span>
                  </button>

                  <button
                    type="button"
                    id="drawer-btn-logs"
                    onClick={() => {
                      unlockSfx();
                      playSfx("filter");
                      requestOpenUnifiedHistory("all", onViewChange);
                      setDrawerOpen(false);
                    }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#00D4FF]/40 bg-[#00D4FF]/12 px-2.5 text-xs font-extrabold text-[#00D4FF]"
                  >
                    <History size={13} />
                    <span>ประวัติรวม</span>
                  </button>

                  <Link
                    to="/"
                    className="inline-flex min-h-9 items-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-xs font-bold opacity-80 hover:opacity-100"
                  >
                    หน้าร้าน (/)
                  </Link>
                </div>

                <button
                  type="button"
                  id="staff-logout-btn"
                  onClick={() => {
                    setDrawerOpen(false);
                    onLogout();
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FF3B5C]/45 bg-[#FF3B5C]/15 px-3 text-xs font-extrabold text-[#FF3B5C] transition hover:bg-[#FF3B5C]/25 active:scale-95"
                >
                  <img
                    src={BRAND_ASSETS.extra_ops.logout_lock}
                    alt=""
                    aria-hidden="true"
                    width={16}
                    height={16}
                    loading="lazy"
                    decoding="async"
                    className="size-4 object-contain"
                  />
                  <span>ล็อกกะ</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
