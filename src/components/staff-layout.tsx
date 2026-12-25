import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUp,
  Compass,
  Crown,
  LayoutDashboard,
  LayoutGrid,
  Moon,
  Pencil,
  ReceiptText,
  RefreshCw,
  ScanBarcode,
  Search,
  Sun,
  Vault,
  Volume2,
  VolumeX,
  type LucideIcon,
} from "lucide-react";
import { JaguarStaffProfileSwitcher } from "@/components/staff/JaguarStaffProfileSwitcher";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { AnimatedMoney } from "@/components/ui/animated-money";
import { prefetchStaffTab } from "@/lib/staff-query";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { announceVoice, preloadHotVoices, useVoiceAnnouncer } from "@/lib/voice";
import type { LegacyOwnerView } from "@/lib/staff-views";
import "@/styles/backoffice-cyber.css";
import "@/styles/jaguar-staff-ops-bugfix-v43.css";
import "@/styles/staff-layers.css";
import "@/styles/staff-flow-v5.css";

// Sheet + channel grid carry the motion runtime — load only when the menu first opens.
const JaguarStaffMenuSheet = lazy(() => import("@/components/ui/jaguar-staff-menu-sheet"));
const JaguarCenterFabNavbar = lazy(() =>
  import("@/components/ui/jaguar-center-fab-navbar").then((m) => ({ default: m.JaguarCenterFabNavbar })),
);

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
    id: "orders",
    label: "ออเดอร์",
    short: "ออเดอร์",
    icon: BRAND_ASSETS.ops_modern.orders_list,
    targetView: "orders",
  },
  {
    id: "pos",
    label: "POS ขาย",
    short: "POS ขาย",
    icon: BRAND_ASSETS.ops_modern.pos_tablet,
    targetView: "pos",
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

const NAV_TAB_ICONS: Record<BottomBarTabId, LucideIcon> = {
  dash: LayoutDashboard,
  orders: ReceiptText,
  pos: ScanBarcode,
  shift: Vault,
  menu: LayoutGrid,
};

export interface StaffLayoutProps {
  isOwner: boolean;
  activeView: LegacyOwnerView;
  onViewChange: (v: LegacyOwnerView) => void;
  staffName: string;
  onStaffNameChange: (name: string) => void;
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

/**
 * Mobile 5-slot dock keys come from STAFF_CENTER_FAB_NAV_ITEMS
 * (overview / ledger / pos / stock / menu), so map each workspace view onto
 * its slot: ledger+vault → ลงรายจ่าย, stock+boil+menu → คลังสต็อก, and the
 * drawer-only workspaces → เมนู. `shift` has no dock slot, so nothing lights up.
 */
function resolveMobileFabKey(view: LegacyOwnerView, drawerOpen: boolean): string {
  if (drawerOpen) return "menu";
  switch (view) {
    case "dash":
      return "overview";
    case "ledger":
    case "vault":
      return "ledger";
    case "pos":
    case "orders":
    case "perks":
    case "staffbuy":
      return "pos";
    case "stock":
    case "boil":
    case "menu":
      return "stock";
    case "stamp":
    case "bot":
    case "settings":
    case "logs":
      return "menu";
    default:
      return "";
  }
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
  onStaffNameChange,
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
  const headerRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sheetMounted, setSheetMounted] = useState(false);
  useEffect(() => {
    if (drawerOpen) setSheetMounted(true);
  }, [drawerOpen]);
  const [compactHeader, setCompactHeader] = useState(false);
  const [landmarks, setLandmarks] = useState<SmartLandmark[]>([]);
  const { speakingText, voiceMuted, toggleVoice } = useVoiceAnnouncer();
  const activeBottomTab = drawerOpen ? "menu" : resolveActiveBottomTab(activeView);
  const activeMobileFabKey = resolveMobileFabKey(activeView, drawerOpen);
  const isDark = theme === "dark";
  const isWriteOn = writeEnabled ?? (isOwner || shiftRunning);
  const staffDisplayName = staffName.trim();

  // Live sync indicator: reflects the real React Query state instead of just
  // the write mode — syncing while fetching, error (tap to retry) on failure.
  const queryClient = useQueryClient();
  const fetchingCount = useIsFetching();
  const [hasSyncError, setHasSyncError] = useState(false);
  useEffect(() => {
    const compute = () =>
      setHasSyncError(
        queryClient.getQueryCache().findAll().some((q) => q.state.status === "error"),
      );
    compute();
    return queryClient.getQueryCache().subscribe(compute);
  }, [queryClient]);
  const syncState: "live" | "syncing" | "sync-error" = hasSyncError
    ? "sync-error"
    : fetchingCount > 0
      ? "syncing"
      : "live";

  useEffect(() => {
    preloadHotVoices();
  }, []);

  // Publish the live sticky header height so anchored content (menu editor,
  // smart-jump, sticky bars, in-page scrollIntoView) always lands below it.
  useEffect(() => {
    const header = headerRef.current;
    if (!header || typeof window === "undefined") return;
    const docEl = document.documentElement;
    const publish = () => {
      const h = Math.round(header.getBoundingClientRect().height);
      docEl.style.setProperty("--jg-sticky-offset", `${h}px`);
    };
    docEl.classList.add("jg-has-staff-header");
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(header);
    window.addEventListener("orientationchange", publish);
    return () => {
      observer.disconnect();
      window.removeEventListener("orientationchange", publish);
      docEl.classList.remove("jg-has-staff-header");
      docEl.style.removeProperty("--jg-sticky-offset");
    };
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
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  // Replay the workspace enter transition each time the active view changes.
  useEffect(() => {
    const main = mainRef.current;
    if (!main || typeof window === "undefined") return;
    main.classList.remove("sf-view-enter");
    void main.offsetWidth;
    main.classList.add("sf-view-enter");
  }, [activeView]);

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
  }, [activeView, drawerOpen, refreshLandmarks]);

  /** Smart-jump (moved from the old floating dock into the เมนู drawer). */
  const jumpTo = (target: HTMLElement | "top") => {
    unlockSfx();
    playSfx("tap");
    setDrawerOpen(false);
    window.setTimeout(() => {
      if (target === "top") window.scrollTo({ top: 0, behavior: "smooth" });
      else target.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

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
      data-v43-backdrop={isDark ? "true" : undefined}
    >
      {/* ── Top Command Bar (Instrument Frame): brand · status · 5-tab rail · utilities ── */}
      <header
        ref={headerRef}
        data-compact={compactHeader}
        className="sf-header jg-layer-header sticky top-0"
      >
        <div className="sf-header-row mx-auto max-w-[1440px]">
          <div className="sf-brand">
            <button
              type="button"
              onClick={() => handleSelect("dash")}
              className="sf-brand-btn"
              aria-label="JAGUAR SPK — กลับหน้าภาพรวม"
            >
              <img
                src="/brand/logo-hd-2026/clean-wordmark.png"
                alt="JAGUAR SPK"
                width={680}
                height={180}
                decoding="async"
                className="sf-logo"
              />
              <span className="sf-brand-text">
                <span className="sf-brand-name">Backoffice Console</span>
                <span className="sf-brand-sub">
                  {isOwner ? "เจ้าของร้าน" : "พนักงานกะ"}
                  {staffDisplayName ? ` · ${staffDisplayName}` : ""}
                </span>
              </span>
            </button>

            <span
              id="staff-header-write-badge"
              role="status"
              aria-label={isWriteOn ? "โหมดบันทึกข้อมูลเปิดอยู่ (WRITE ON)" : "โหมดอ่านอย่างเดียว (READ ONLY)"}
              className={`sf-chip sf-chip--write ${isWriteOn ? "is-on" : "is-off"}`}
            >
              <span className="sf-chip-dot" aria-hidden="true" />
              <span className="sf-chip-label">{isWriteOn ? "WRITE ON" : "READ ONLY"}</span>
            </span>

            {isWriteOn &&
              (syncState === "sync-error" ? (
                <button
                  type="button"
                  id="staff-live-pill"
                  onClick={() => void queryClient.invalidateQueries()}
                  aria-label="ซิงก์ข้อมูลใหม่"
                  className="sf-chip sf-chip--sync is-error"
                >
                  <span className="sf-chip-dot" aria-hidden="true" />
                  <span className="sf-chip-label">SYNC ERR</span>
                </button>
              ) : (
                <span
                  id="staff-live-pill"
                  role="status"
                  className={`sf-chip sf-chip--sync ${syncState === "syncing" ? "is-syncing" : "is-live"}`}
                >
                  <span className="sf-chip-dot" aria-hidden="true" />
                  <span className="sf-chip-label">
                    {syncState === "syncing" ? "SYNCING" : "LIVE SYNC"}
                  </span>
                </span>
              ))}
          </div>

          <nav aria-label="แถบเมนูหลัก 5 หมวด" className="sf-nav">
            {PRIMARY_5_NAV.map((tab) => {
              const active = activeBottomTab === tab.id;
              const badge = badgeForTab(tab.id);
              const TabIcon = NAV_TAB_ICONS[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  id={`staff-desktop-tab-${tab.id}`}
                  onClick={() => handleTabTap(tab)}
                  onPointerEnter={() => handlePrefetch(tab.targetView)}
                  onTouchStart={() => handlePrefetch(tab.targetView)}
                  aria-current={active ? "page" : undefined}
                  aria-label={tab.label}
                  title={tab.label}
                  data-slot={tab.id}
                  className="sf-tab"
                >
                  <TabIcon size={17} strokeWidth={1.9} aria-hidden="true" />
                  <span className="sf-tab-label">{tab.label}</span>
                  {badge > 0 && <span className="sf-tab-badge">{badge}</span>}
                </button>
              );
            })}
          </nav>

          <div className="sf-actions">
            <JaguarStaffProfileSwitcher
              isOwner={isOwner}
              staffName={staffName}
              onStaffNameChange={onStaffNameChange}
            />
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
              className="sf-cash"
              title="ยอดเงินสดเก๊ะ & กระเป๋าเงินร้าน"
              aria-label={`เงินสดในเก๊ะ ${cashDisplay.toLocaleString("th-TH")} บาท`}
            >
              <span className="hidden sm:inline">เงินสด</span>
              <AnimatedMoney value={cashDisplay} className="sf-cash-amt" />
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
              aria-pressed={!voiceMuted}
              className={`sf-iconbtn ${voiceMuted ? "is-muted" : speakingText ? "is-live" : ""}`}
            >
              {voiceMuted ? (
                <VolumeX size={17} aria-hidden="true" />
              ) : (
                <Volume2 size={17} aria-hidden="true" />
              )}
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
                className="sf-iconbtn sf-iconbtn--refresh"
              >
                <RefreshCw size={16} className={loading ? "animate-spin" : ""} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Live Thai female voice notification */}
        {speakingText && (
          <div id="staff-voice-speaking-banner" role="status" aria-live="polite" className="sf-voice">
            <div className="sf-voice-pill jg-pop-in">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-3.5 items-end gap-[2px]" aria-hidden="true">
                  <span className="jg-gif-eq-bar h-3.5 w-[2.5px] rounded-full bg-[#cdf25a]" />
                  <span className="jg-gif-eq-bar jg-gif-eq-bar-2 h-2.5 w-[2.5px] rounded-full bg-[#cdf25a]/70" />
                  <span className="jg-gif-eq-bar jg-gif-eq-bar-3 h-3.5 w-[2.5px] rounded-full bg-[#cdf25a]" />
                </span>
                <span className="truncate">เสียงแจ้งเตือน: “{speakingText}”</span>
              </div>
              <button
                type="button"
                onClick={() => announceVoice("pos_stamp_sale", { force: true, delayMs: 0 })}
                className="hidden shrink-0 rounded-lg border border-[#cdf25a]/40 bg-[#cdf25a]/15 px-2 py-0.5 text-[10px] font-bold text-[#cdf25a] sm:inline-flex"
              >
                ฟังซ้ำ
              </button>
            </div>
          </div>
        )}

        {/* Contextual search, aligned to the command bar grid */}
        {showSearch && onSearchChange && (
          <div className="sf-search">
            <label className="sf-search-field">
              <Search size={16} strokeWidth={2} className="sf-search-ico" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ค้นหาสินค้า, รหัสบิล, สมาชิก..."
                aria-label="ค้นหาสินค้า รหัสบิล สมาชิก"
              />
            </label>
          </div>
        )}
      </header>

      {/* ── Main Content Stage ── */}
      <main
        ref={mainRef}
        className="sf-main jg-safe-scroll-pad mx-auto w-full max-w-[1440px] px-3 pt-3 sm:px-5 sm:pt-4 lg:px-6"
      >
        {children}
      </main>

      {/* ── Mobile bottom dock: 5 slots with notched neon-green POS FAB in the center ── */}
      <div className="jg-layer-dock md:hidden">
        <Suspense fallback={null}>
          <JaguarCenterFabNavbar
            mode="staff"
            activeKey={activeMobileFabKey}
            orderBadgeCount={activeOrders}
            onOpenActionSheet={() => {
              unlockSfx();
              playSfx("tap");
              setDrawerOpen((o) => !o);
            }}
            onSelectTab={(slot) => {
              const view: LegacyOwnerView | null =
                slot.key === "overview"
                  ? "dash"
                  : slot.key === "ledger"
                    ? "ledger"
                    : slot.key === "pos"
                      ? "pos"
                      : slot.key === "stock"
                        ? "stock"
                        : null;
              if (view) handleSelect(view);
            }}
          />
        </Suspense>
      </div>

      {/* ── เมนู: 3 groups × 3 actions (no repeated buttons) ── */}
      {(drawerOpen || sheetMounted) && (
        <Suspense fallback={null}>
          <JaguarStaffMenuSheet
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            headerNote={`${isOwner ? "เจ้าของร้าน" : "พนักงานกะ"}${staffDisplayName ? ` · ${staffDisplayName}` : ""}${safeBalance !== undefined ? ` · เซฟ ฿${Math.round(safeBalance).toLocaleString("th-TH")}` : ""}`}
            onSelectAction={(key) => {
              unlockSfx();
              playSfx("tap");
              switch (key) {
                case "pos-new":
                  return handleSelect("pos");
                case "qr-scan":
                  return handleSelect("ledger", "jg-open-slip-ocr");
                case "check-orders":
                  return handleSelect("orders");
                case "shift-close":
                  return handleSelect("shift");
                case "expense":
                  return handleSelect("ledger", "jg-focus-expense");
                case "safe-drawer":
                  return handleSelect("vault");
                case "stock-count":
                  return handleSelect("stock");
                case "jg01-recipe":
                  return handleSelect("boil");
                case "telegram-alert":
                  return handleSelect("bot");
              }
            }}
            footer={
              <div className="sf-foot">
                <div className="sf-foot-row">
                  <button
                    type="button"
                    id="drawer-btn-export-csv"
                    onClick={() => handleSelect("ledger", "jg-export-ledger-csv")}
                    className="sf-foot-btn"
                  >
                    ส่งออก CSV
                  </button>
                  <button
                    type="button"
                    id="drawer-btn-members"
                    onPointerEnter={() => handlePrefetch("stamp")}
                    onClick={() => handleSelect("stamp")}
                    className="sf-foot-btn is-amber"
                  >
                    <Crown size={13} aria-hidden="true" /> สมาชิก VIP &amp; ปั๊มแต้ม
                  </button>
                  <button
                    type="button"
                    id="drawer-btn-manage-menu"
                    onPointerEnter={() => handlePrefetch("menu")}
                    onClick={() => handleSelect("menu")}
                    className="sf-foot-btn is-emerald"
                  >
                    <Pencil size={13} aria-hidden="true" /> แก้ไข/ลบเมนูสินค้า
                  </button>
                  {onToggleTheme && (
                    <button
                      type="button"
                      id="staff-theme-toggle"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        onToggleTheme();
                      }}
                      className="sf-foot-btn"
                    >
                      {isDark ? (
                        <Sun size={13} aria-hidden="true" />
                      ) : (
                        <Moon size={13} aria-hidden="true" />
                      )}
                      <span>{isDark ? "โหมดสว่าง" : "โหมดมืด"}</span>
                    </button>
                  )}
                  {onToggleSound && (
                    <button
                      type="button"
                      id="admin-sfx-toggle"
                      onClick={onToggleSound}
                      className="sf-foot-btn"
                    >
                      {soundOn ? (
                        <Volume2 size={13} aria-hidden="true" />
                      ) : (
                        <VolumeX size={13} aria-hidden="true" />
                      )}
                      <span>{soundOn ? "เสียงเปิด" : "เสียงปิด"}</span>
                    </button>
                  )}
                  <Link to="/" className="sf-foot-btn">
                    หน้าร้าน (/)
                  </Link>
                  <button
                    type="button"
                    id="staff-logout-btn"
                    onClick={() => {
                      setDrawerOpen(false);
                      onLogout();
                    }}
                    className="sf-foot-btn is-danger"
                  >
                    ล็อกกะ
                  </button>
                </div>
                <div id="staff-smart-scroll-menu" className="sf-jump" aria-label="เลื่อนอัจฉริยะข้ามหมวด">
                  <span className="sf-jump-label">
                    <Compass size={12} aria-hidden="true" /> เลื่อนอัจฉริยะ
                  </span>
                  <button
                    type="button"
                    id="staff-scroll-top-btn"
                    onClick={() => jumpTo("top")}
                    className="sf-jump-chip is-top"
                  >
                    <ArrowUp size={12} aria-hidden="true" /> บนสุด
                  </button>
                  {landmarks.map((lm) => (
                    <button
                      key={lm.label}
                      type="button"
                      onClick={() => jumpTo(lm.el)}
                      className="sf-jump-chip"
                    >
                      {lm.label}
                    </button>
                  ))}
                </div>
              </div>
            }
          />
        </Suspense>
      )}
    </div>
  );
}
