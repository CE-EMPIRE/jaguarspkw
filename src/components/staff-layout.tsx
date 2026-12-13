import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import type { OrderView } from "@/lib/ops-api";
import type { OwnerView } from "@/lib/staff-views";
import { BadgeIcon, CleanWordmark } from "@/components/ui/badge-icon";
import { DOMAIN_STYLES, getViewDomain, getViewDomainStyle, type DomainId } from "@/lib/domain-colors";
import { playNavSfx, playSfx, unlockSfx } from "@/lib/sfx";

/**
 * Single source of truth for every /staff workspace entry.
 * Clean Light Brand 2026 — Store-Only Cash & Transfer Operations.
 */
export interface StaffNavItem {
  id: OwnerView;
  label: string;
  short: string;
  drawerHint?: string;
  medallion: string;
}

export const STAFF_NAV_ITEMS: StaffNavItem[] = [
  { id: "dash", label: "ภาพรวม & วิเคราะห์", short: "ภาพรวม", medallion: "/icons/3d/staff-chart.webp" },
  { id: "pos", label: "ขายหน้าร้าน POS", short: "ขาย POS", medallion: "/icons/3d/staff-pos.webp" },
  { id: "orders", label: "รายการบิลหน้าร้าน", short: "รายการบิล", medallion: "/icons/3d/ui-list.webp" },
  { id: "stamp", label: "สมาชิก & ตอกบัตร", short: "สมาชิก", medallion: "/icons/3d/ui-stamp.webp" },
  { id: "shift", label: "สรุปปิดกะ", short: "ปิดกะ", medallion: "/icons/3d/staff-cashbox.webp" },
  {
    id: "stock",
    label: "คลังสต็อก (18 SKU)",
    short: "สต็อก",
    drawerHint: "นับสต็อก · รับของเข้า · ตัดเสีย · โปรเขียว-เหลือง",
    medallion: "/icons/3d/ui-box-in.webp",
  },
  {
    id: "menu",
    label: "จัดการเมนู & ราคา",
    short: "จัดการเมนู",
    drawerHint: "เพิ่มสินค้า · แก้ราคา · เปิด/ปิดของหน้าร้าน",
    medallion: "/icons/3d/pro-cat-gy.webp",
  },
  {
    id: "boil",
    label: "คำนวณหม้อต้ม",
    short: "หม้อต้ม",
    drawerHint: "ต้นทุนต่อขวด · วางแผนผลิต · นำเข้าคลังอัตโนมัติ",
    medallion: "/icons/3d/pot-boil.webp",
  },
  {
    id: "perks",
    label: "แจก + แถม + โควต้า พนง",
    short: "แจก/แถม",
    drawerHint: "แจกฟรี · แถมลูกค้า · โควต้าพนักงาน",
    medallion: "/icons/3d/pt-plus-gold.webp",
  },
  {
    id: "staffbuy",
    label: "พนงซื้อราคาทุน",
    short: "พนงซื้อทุน",
    drawerHint: "กรอกจำนวน & ยอดเงินเองได้ · แยกตามพนักงาน",
    medallion: "/icons/3d/ui-store.webp",
  },
  {
    id: "ledger",
    label: "บัญชีรายรับ-จ่าย",
    short: "บัญชี",
    drawerHint: "เงินสำรองทุน · รายจ่าย 11 หมวด · สำรองจ่าย นอต/หนอน",
    medallion: "/icons/3d/ui-ledger.webp",
  },
  {
    id: "vault",
    label: "ตู้เซฟเก็บกำไร",
    short: "ตู้เซฟ",
    drawerHint: "แก้ไขยอดเซฟ · เติม/เบิกเซฟ · โยกเงินกับเก๊ะ",
    medallion: "/icons/3d/fin-safe-edit.webp",
  },
  {
    id: "bot",
    label: "บอทแชท AI",
    short: "บอทแชท",
    drawerHint: "Telegram แจ้งเตือนปิดกะ · AI OCR",
    medallion: "/icons/3d/ui-telegram.webp",
  },
  {
    id: "settings",
    label: "ตั้งค่า & บันทึก",
    short: "ตั้งค่า",
    drawerHint: "ตั้งต้นการเงิน · เสียง · ชื่อกะ · บันทึกระบบ",
    medallion: "/icons/3d/fin-setup.webp",
  },
];

const SHOW_SEARCH_VIEWS: OwnerView[] = ["pos", "orders"];

/** The 5 every-shift jobs: identical on desktop header dock and mobile bottom dock. */
const CORE_DOCK_IDS: OwnerView[] = ["dash", "pos", "orders", "stamp", "shift"];
const CORE_DOCK_ITEMS = STAFF_NAV_ITEMS.filter((i) => CORE_DOCK_IDS.includes(i.id));
const DRAWER_ADMIN_ITEMS = STAFF_NAV_ITEMS.filter((i) => !CORE_DOCK_IDS.includes(i.id));

const DRAWER_DOMAIN_ORDER: DomainId[] = ["finance", "ops", "production", "people", "system"];
const DRAWER_DOMAIN_GROUPS = DRAWER_DOMAIN_ORDER.map((domain) => ({
  domain,
  style: DOMAIN_STYLES[domain],
  items: DRAWER_ADMIN_ITEMS.filter((item) => getViewDomain(item.id) === domain),
})).filter((g) => g.items.length > 0);

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface StaffLayoutProps {
  isOwner: boolean;
  activeView: OwnerView;
  onViewChange: (v: OwnerView) => void;
  staffName: string;
  shiftTime?: string;
  shiftRunning: boolean;
  onToggleShift?: () => void;
  search: string;
  onSearchChange: (v: string) => void;
  loading: boolean;
  onRefresh: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  theme?: "dark" | "light";
  onToggleTheme?: () => void;
  activeOrders: OrderView[];
  todayRevenue?: number;
  todayStamps?: number;
  workingCapitalBalance?: number;
  safeBalance?: number;
  onOpenQuickWorkingCapital?: () => void;
  onLogout: () => void;
  topStrip?: ReactNode;
  children: ReactNode;
}

export function StaffLayout({
  isOwner,
  activeView,
  onViewChange,
  staffName,
  search,
  onSearchChange,
  loading,
  onRefresh,
  soundOn,
  onToggleSound,
  activeOrders,
  workingCapitalBalance,
  onOpenQuickWorkingCapital,
  onLogout,
  children,
}: StaffLayoutProps) {
  const showSearch = SHOW_SEARCH_VIEWS.includes(activeView);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeDrawerItem = DRAWER_ADMIN_ITEMS.find((i) => i.id === activeView);

  const handleSelectView = (id: OwnerView) => {
    unlockSfx();
    playNavSfx(id);
    onViewChange(id);
    setDrawerOpen(false);
  };

  const toggleDrawer = () => {
    unlockSfx();
    playSfx(drawerOpen ? "drawerClose" : "drawerOpen");
    setDrawerOpen((v) => !v);
  };

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className="relative isolate min-h-[88vh] min-w-0 overflow-x-clip text-[#0A1F14]">
      {/* Compact Sticky Top Header (Clean Light Brand Surface + Subtle Ribbon FX) */}
      <header className="sticky top-0 z-30 overflow-hidden border-b border-[#00A651]/22 bg-white/95 px-3 py-2 text-[#0A1F14] shadow-[0_4px_20px_-10px_rgba(10,31,20,0.12)] backdrop-blur-md sm:px-5">
        <img
          src="/brand/fx/clean-2026/fx-clean-header-ribbon.webp"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-22"
        />
        <div className="relative z-10 mx-auto flex max-w-[1440px] items-center justify-between gap-2.5">
          {/* Left: Standalone ui-back + Medallion Avatar + CleanWordmark */}
          <div className="flex min-w-0 shrink-0 items-center gap-2">
            <Link
              to="/"
              onClick={() => {
                unlockSfx();
                playSfx("drawerClose");
              }}
              className="jg-medallion-btn shrink-0 no-underline"
              aria-label="กลับหน้าร้าน"
              id="staff-back"
            >
              <BadgeIcon name="ui-back" size="md" />
            </Link>
            <div className="flex min-w-0 items-center gap-2">
              <CleanWordmark compact showAvatar showCrown />
              {!isOwner && staffName && (
                <span className="hidden max-w-[100px] truncate rounded-full border border-[#00A651]/25 bg-[#E8F8EE] px-2 py-0.5 text-[10px] font-bold text-[#007A3D] sm:inline-block">
                  {staffName}
                </span>
              )}
            </div>
          </div>

          {/* Center (md+): Color-Coded Floating Dock Tab Bar (zero <svg>, 100% 3D raster medallions) */}
          <nav
            id="staff-direct-nav"
            aria-label="เมนูหลักหลังบ้าน"
            className="hidden items-center md:flex"
          >
            <div className="inline-flex items-center gap-1 rounded-full border border-[#00A651]/22 bg-[#F2F8F4] px-1.5 py-1">
              {CORE_DOCK_ITEMS.map((item) => {
                const on = activeView === item.id;
                const dom = getViewDomainStyle(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`staff-tab-${item.id}`}
                    aria-current={on ? "page" : undefined}
                    onClick={() => handleSelectView(item.id)}
                    className={`relative inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold whitespace-nowrap transition active:scale-[0.98] ${
                      on
                        ? "text-[#0A1F14]"
                        : "text-[#475569] hover:bg-[#00A651]/8 hover:text-[#0A1F14]"
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="staff-corbel-dock-pill"
                        transition={{ duration: 0.24, ease: EXPO }}
                        className={`absolute inset-0 rounded-full ${dom.activePillCls}`}
                      />
                    )}
                    {!on && (
                      <span
                        aria-hidden="true"
                        className={`relative z-10 size-1.5 shrink-0 rounded-full ${dom.dotCls}`}
                      />
                    )}
                    <img
                      src={item.medallion}
                      alt=""
                      width={22}
                      height={22}
                      decoding="async"
                      className="relative z-10 size-[22px] shrink-0 select-none object-contain"
                    />
                    <span className="relative z-10">{item.short}</span>
                    {item.id === "orders" && activeOrders.length > 0 && (
                      <span
                        className={`relative z-10 rounded-full px-1.5 text-[10px] font-extrabold tabular-nums ${
                          on
                            ? "bg-[#0A1F14] text-[#A6FF00]"
                            : "bg-sky-600 text-white"
                        }`}
                      >
                        {activeOrders.length}
                      </span>
                    )}
                  </button>
                );
              })}

              {activeDrawerItem &&
                (() => {
                  const activeDom = getViewDomainStyle(activeDrawerItem.id);
                  return (
                    <button
                      type="button"
                      onClick={toggleDrawer}
                      className="relative inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold whitespace-nowrap text-[#0A1F14] transition active:scale-[0.98]"
                    >
                      <motion.span
                        layoutId="staff-corbel-dock-pill"
                        transition={{ duration: 0.24, ease: EXPO }}
                        className={`absolute inset-0 rounded-full ${activeDom.activePillCls}`}
                      />
                      <img
                        src={activeDrawerItem.medallion}
                        alt=""
                        width={22}
                        height={22}
                        decoding="async"
                        className="relative z-10 size-[22px] shrink-0 select-none object-contain"
                      />
                      <span className="relative z-10">{activeDrawerItem.short}</span>
                    </button>
                  );
                })()}
            </div>
          </nav>

          {/* Right: Search + Quick Safe/Reserve/Cashier Button + Drawer Menu */}
          <div className="flex shrink-0 items-center gap-2">
            {showSearch && (
              <div className="relative hidden w-48 xl:block">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2">
                  <BadgeIcon name="ui-search" size="2xs" />
                </span>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="ค้นหา..."
                  aria-label="ค้นหาสินค้า หรือรหัสออเดอร์"
                  className="h-10 w-full rounded-full border border-[#00A651]/25 bg-[#F2F8F4] pl-9 pr-3 text-xs text-[#0A1F14] placeholder:text-[#64748B] transition focus:border-[#00A651] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {onOpenQuickWorkingCapital && (
              <button
                type="button"
                id="header-quick-wc-btn"
                onClick={() => {
                  unlockSfx();
                  playSfx("drawerOpen");
                  onOpenQuickWorkingCapital();
                }}
                aria-label="เปิดศูนย์จัดการการเงิน เซฟ สำรองทุน และแคชเชียร์"
                title="เช็ก & แก้ไขยอด เซฟ · สำรองทุน · แคชเชียร์"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-amber-500/45 bg-amber-50 px-2.5 text-[11px] font-extrabold tabular-nums text-amber-900 transition hover:border-amber-500 hover:bg-amber-100 active:scale-95 sm:px-3"
              >
                <BadgeIcon name="fin-safe-edit" size="2xs" />
                <span className="hidden sm:inline">เซฟ/ทุน</span>
                <span className="font-mono">
                  {typeof workingCapitalBalance === "number"
                    ? `฿${Math.round(workingCapitalBalance).toLocaleString("th-TH")}`
                    : "จัดการ"}
                </span>
              </button>
            )}

            <button
              type="button"
              id="mobile-header-more"
              data-drawer-toggle="staff-drawer-toggle"
              aria-label="เปิดเมนูจัดการร้านและตั้งค่า"
              aria-expanded={drawerOpen}
              onClick={toggleDrawer}
              className="jg-medallion-btn"
            >
              <BadgeIcon name="ui-menu" size="md" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto max-w-[1440px] px-3 pt-3.5 sm:px-5 sm:pt-5">
        {showSearch && (
          <div className="mb-3 xl:hidden">
            <div className="relative w-full">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
                <BadgeIcon name="ui-search" size="xs" />
              </span>
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ค้นหาสินค้า หรือรหัสบิล..."
                aria-label="ค้นหาสินค้า หรือรหัสบิล"
                className="min-h-[44px] w-full rounded-xl border border-[#00A651]/25 bg-white pl-10 pr-4 text-base text-[#0A1F14] placeholder:text-[#64748B] shadow-2xs transition focus:border-[#00A651] focus:outline-none md:text-sm"
                id="owner-search"
              />
            </div>
          </div>
        )}

        {activeDrawerItem &&
          (() => {
            const crumbDom = getViewDomainStyle(activeDrawerItem.id);
            return (
              <button
                type="button"
                id="staff-drawer-crumb"
                onClick={toggleDrawer}
                aria-label={`เปิดเมนูจัดการ · ตอนนี้อยู่ที่ ${activeDrawerItem.label}`}
                className="mb-3 inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#00A651]/25 bg-white px-3 text-xs font-extrabold text-[#0A1F14] shadow-2xs md:hidden"
              >
                <span aria-hidden="true" className={`size-2 rounded-full ${crumbDom.dotCls}`} />
                <BadgeIcon name="ui-menu" size="2xs" />
                <span className="text-[#475569]">เมนู</span>
                <span aria-hidden className="text-[#475569]">›</span>
                <img
                  src={activeDrawerItem.medallion}
                  alt=""
                  width={18}
                  height={18}
                  decoding="async"
                  className="size-[18px] object-contain"
                />
                <span>{activeDrawerItem.label}</span>
              </button>
            );
          })()}

        <div className="min-w-0 pb-28 md:pb-10">{children}</div>
      </div>

      {/* Unified Right-Side Slide-Over Drawer (Clean Light Brand Surface) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {drawerOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setDrawerOpen(false)}
                className="jg-overlay-scrim fixed inset-0 z-[120] flex justify-end backdrop-blur-xs"
              >
                <motion.aside
                  id="mobile-header-popover"
                  data-drawer-id="staff-right-drawer"
                  role="dialog"
                  aria-modal="true"
                  aria-label="เมนูจัดการร้านหลังบ้าน"
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ duration: 0.16, ease: EXPO }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex h-full w-full max-w-[336px] flex-col justify-between overflow-y-auto border-l border-[#00A651]/25 bg-white p-5 text-[#0A1F14] shadow-2xl"
                >
                  <div className="grid gap-4">
                    {/* Drawer Top Header */}
                    <div className="flex items-center justify-between border-b border-[#00A651]/18 pb-3.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <BadgeIcon name={isOwner ? "ui-crown" : "ui-verify"} size="sm" />
                          <p className="truncate font-display text-sm font-extrabold text-[#0A1F14]">เมนูจัดการร้าน</p>
                        </div>
                        <p className="mt-0.5 text-[11px] font-medium text-[#475569]">
                          {isOwner ? "สิทธิ์เจ้าของร้าน · เต็มระบบ" : `กะพนักงานหน้าร้าน · ${staffName || "ออนไลน์"}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="ปิดเมนูจัดการ"
                        onClick={() => setDrawerOpen(false)}
                        className="jg-medallion-btn"
                      >
                        <BadgeIcon name="ui-close" size="md" />
                      </button>
                    </div>

                    {/* Domain Color-Coded Groups */}
                    <div className="grid gap-3.5">
                      {DRAWER_DOMAIN_GROUPS.map((group) => (
                        <div key={group.domain} className="grid gap-1.5" data-drawer-domain={group.domain}>
                          <p className="flex items-center gap-1.5 px-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#475569]">
                            <span aria-hidden="true" className={`size-2 rounded-full ${group.style.dotCls}`} />
                            <span>{group.style.groupLabel}</span>
                          </p>
                          {group.items.map((item) => {
                            const on = activeView === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                id={`staff-more-${item.id}`}
                                onClick={() => handleSelectView(item.id)}
                                className={`relative flex min-h-[50px] items-center gap-3 overflow-hidden rounded-xl border px-3 py-2 text-left transition active:scale-[0.985] ${
                                  on
                                    ? "border-[#00A651]/50 bg-[#E8F8EE] text-[#0A1F14] shadow-2xs"
                                    : "border-[#00A651]/18 bg-[#F6FAF7] text-[#0A1F14] hover:border-[#00A651]/38 hover:bg-[#EDF5F0]"
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`absolute inset-y-2 left-0 w-1 rounded-r-full ${group.style.barCls} ${
                                    on ? "opacity-100" : "opacity-65"
                                  }`}
                                />
                                <img
                                  src={item.medallion}
                                  alt=""
                                  width={32}
                                  height={32}
                                  decoding="async"
                                  className="ml-0.5 size-8 shrink-0 select-none object-contain"
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-xs font-extrabold text-[#0A1F14]">{item.label}</span>
                                  {item.drawerHint && (
                                    <span className="block truncate text-[10px] font-medium text-[#475569]">
                                      {item.drawerHint}
                                    </span>
                                  )}
                                </span>
                                {on && (
                                  <span
                                    aria-hidden="true"
                                    className={`size-2 shrink-0 rounded-full ${group.style.dotCls}`}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Clean Quick Utility Controls (No Dark Mode Toggle — Replaced with Quick Finance Center) */}
                  <div className="mt-6 grid gap-2.5 border-t border-[#00A651]/18 pt-4">
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        id="owner-refresh"
                        disabled={loading}
                        onClick={() => {
                          unlockSfx();
                          playSfx("refresh");
                          onRefresh();
                        }}
                        className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border border-[#00A651]/22 bg-[#F6FAF7] text-[11px] font-bold text-[#0A1F14] transition hover:border-[#00A651]/45 hover:bg-[#E8F8EE] active:scale-95"
                      >
                        <BadgeIcon name="ui-refresh" size="xs" className={loading ? "animate-spin" : ""} />
                        <span>รีเฟรช</span>
                      </button>

                      {onOpenQuickWorkingCapital && (
                        <button
                          type="button"
                          id="drawer-quick-finance"
                          onClick={() => {
                            unlockSfx();
                            playSfx("drawerOpen");
                            setDrawerOpen(false);
                            onOpenQuickWorkingCapital();
                          }}
                          className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border border-amber-500/40 bg-amber-50 text-[11px] font-extrabold text-amber-900 transition hover:border-amber-500 hover:bg-amber-100 active:scale-95"
                        >
                          <BadgeIcon name="fin-setup" size="xs" />
                          <span>เซฟ / ทุน</span>
                        </button>
                      )}

                      <button
                        type="button"
                        id="owner-sound-toggle"
                        onClick={onToggleSound}
                        className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border border-[#00A651]/22 bg-[#F6FAF7] text-[11px] font-bold text-[#0A1F14] transition hover:border-[#00A651]/45 hover:bg-[#E8F8EE] active:scale-95"
                      >
                        <BadgeIcon name="ui-sound" size="xs" className={soundOn ? "" : "opacity-45 grayscale"} />
                        <span>{soundOn ? "เสียงเปิด" : "เสียงปิด"}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      id="staff-logout"
                      onClick={() => {
                        unlockSfx();
                        playSfx("lock");
                        setDrawerOpen(false);
                        onLogout();
                      }}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-rose-500/40 bg-rose-50 px-4 text-xs font-extrabold text-rose-700 transition hover:border-rose-500 hover:bg-rose-100 active:scale-95"
                    >
                      <BadgeIcon name="ui-logout-red" size="sm" />
                      <span>ล็อกกะ / ออกจากระบบ</span>
                    </button>
                  </div>
                </motion.aside>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* Mobile 5-slot Color-Coded Dock (< md) — Clean Light Brand Surface */}
      <nav
        aria-label="แถบนำทางหลักมือถือ"
        id="mobile-bottom-nav"
        className="fixed inset-x-3 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-md grid-cols-5 gap-1 rounded-2xl border border-[#00A651]/25 bg-white/96 p-1.5 text-[#475569] shadow-[0_14px_32px_rgba(10,31,20,0.16)] backdrop-blur-xl md:hidden"
      >
        {CORE_DOCK_ITEMS.map((item) => {
          const on = activeView === item.id;
          const dom = getViewDomainStyle(item.id);
          return (
            <button
              key={item.id}
              type="button"
              id={`staff-bottom-${item.id}`}
              aria-current={on ? "page" : undefined}
              onClick={() => handleSelectView(item.id)}
              className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 overflow-hidden rounded-xl py-1 text-[10px] font-extrabold transition active:scale-95 ${
                on
                  ? "bg-[#E8F8EE] text-[#007A3D]"
                  : "hover:bg-[#F2F8F4] hover:text-[#0A1F14]"
              }`}
            >
              {on && (
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-3 top-0 h-[2.5px] rounded-b-full ${dom.barCls}`}
                />
              )}
              <img
                src={item.medallion}
                alt=""
                width={24}
                height={24}
                decoding="async"
                className="size-6 shrink-0 select-none object-contain"
              />
              <span className="truncate">{item.short}</span>
              {item.id === "orders" && activeOrders.length > 0 && (
                <span className="absolute right-1.5 top-1 grid min-w-4 place-items-center rounded-full bg-sky-600 px-1 text-[9px] font-extrabold tabular-nums text-white">
                  {activeOrders.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
