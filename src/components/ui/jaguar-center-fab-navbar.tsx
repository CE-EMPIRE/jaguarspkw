import React, { type CSSProperties } from "react";
import {
  Boxes,
  LayoutDashboard,
  LayoutGrid,
  ScanBarcode,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  STAFF_CENTER_FAB_NAV_ITEMS,
  MEMBER_CENTER_FAB_NAV_ITEMS,
  type JaguarNavSlot,
} from "../../lib/asset-map";
import { JaguarIcon3D } from "./jaguar-icon-3d";

export interface JaguarCenterFabNavbarProps {
  mode: "staff" | "member";
  activeKey: string;
  orderBadgeCount?: number;
  cartBadgeCount?: number;
  onSelectTab: (slot: JaguarNavSlot) => void;
  onOpenActionSheet?: () => void;
  className?: string;
}

const STAFF_DOCK_ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  ledger: Wallet,
  pos: ScanBarcode,
  stock: Boxes,
  menu: LayoutGrid,
};

/**
 * Staff dock — Instrument Frame (flow v5).
 * Ink frame, line icons and a notched citrus POS key; active slot gets a
 * tinted icon well instead of a neon glow.
 */
function StaffInstrumentDock({
  activeKey,
  orderBadgeCount = 0,
  onSelectTab,
  onOpenActionSheet,
}: Pick<
  JaguarCenterFabNavbarProps,
  "activeKey" | "orderBadgeCount" | "onSelectTab" | "onOpenActionSheet"
>) {
  const activeIndex = STAFF_CENTER_FAB_NAV_ITEMS.findIndex((slot) => slot.key === activeKey);
  // The centre slot is the notched POS key — it carries its own active ring,
  // so the sliding well only tracks the four flat slots.
  const slideActive = activeIndex >= 0 && !STAFF_CENTER_FAB_NAV_ITEMS[activeIndex].isCenterFab;

  return (
    <nav id="staff-bottom-tabbar" aria-label="แถบนำทางพนักงาน" className="sf-dock-wrap">
      <div className="sf-dock">
        <span
          className={`sf-dock-slide ${slideActive ? "" : "is-hidden"}`}
          aria-hidden="true"
          style={{ "--sf-dock-index": activeIndex } as CSSProperties}
        />
        {STAFF_CENTER_FAB_NAV_ITEMS.map((slot) => {
          const isActive = activeKey === slot.key;

          if (slot.isCenterFab) {
            return (
              <div key={slot.key} className={`sf-dock-fab ${isActive ? "is-active" : ""}`}>
                <span className="sf-dock-fab-ring">
                  <button
                    type="button"
                    id={`staff-bottom-tab-${slot.key}`}
                    onClick={() => onSelectTab(slot)}
                    aria-label={slot.labelTh}
                    aria-current={isActive ? "page" : undefined}
                    className="sf-dock-fab-btn"
                  >
                    <ScanBarcode size={23} strokeWidth={2.1} aria-hidden="true" />
                  </button>
                  {orderBadgeCount > 0 && (
                    <span
                      className="sf-dock-fab-badge"
                      aria-label={`ออเดอร์ค้าง ${orderBadgeCount} บิล`}
                    >
                      {orderBadgeCount}
                    </span>
                  )}
                </span>
                <span className="sf-dock-fab-lbl" aria-hidden="true">
                  {slot.labelTh}
                </span>
              </div>
            );
          }

          const Icon = STAFF_DOCK_ICONS[slot.key] ?? LayoutGrid;

          return (
            <button
              key={slot.key}
              type="button"
              id={`staff-bottom-tab-${slot.key === "overview" ? "dash" : slot.key}`}
              onClick={() => {
                if (slot.isActionSheetTrigger && onOpenActionSheet) {
                  onOpenActionSheet();
                } else {
                  onSelectTab(slot);
                }
              }}
              aria-current={isActive ? "page" : undefined}
              aria-label={slot.labelTh}
              aria-haspopup={slot.isActionSheetTrigger ? "dialog" : undefined}
              className={`sf-dock-tab ${isActive ? "is-active" : ""}`}
            >
              <span className="sf-dock-ico">
                <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
              </span>
              <span className="sf-dock-lbl">{slot.labelTh}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Locked 5-Slot Center FAB Bottom Dock.
 * Staff `/staff` → Instrument Frame dock (ink frame, line icons, notched citrus POS key).
 * Member `/` → unchanged royal-gold cart dock with 3D artwork.
 */
export function JaguarCenterFabNavbar({
  mode,
  activeKey,
  orderBadgeCount = 0,
  cartBadgeCount = 0,
  onSelectTab,
  onOpenActionSheet,
  className = "",
}: JaguarCenterFabNavbarProps) {
  if (mode === "staff") {
    return (
      <StaffInstrumentDock
        activeKey={activeKey}
        orderBadgeCount={orderBadgeCount}
        onSelectTab={onSelectTab}
        onOpenActionSheet={onOpenActionSheet}
      />
    );
  }

  const slots = MEMBER_CENTER_FAB_NAV_ITEMS;

  return (
    <nav
      aria-label="แถบนำทางหน้าร้าน"
      className={`jg-layer-dock fixed inset-x-0 bottom-0 mx-auto max-w-[430px] px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none ${className}`.trim()}
    >
      <div className="pointer-events-auto relative grid grid-cols-5 items-end rounded-[22px] border border-emerald-300/[0.16] bg-[linear-gradient(180deg,rgba(12,27,20,0.96),rgba(5,11,8,0.98))] px-1.5 pb-1.5 pt-2 shadow-[0_-8px_32px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl">
        {slots.map((slot) => {
          const isActive = activeKey === slot.key;

          if (slot.isCenterFab) {
            return (
              <div key={slot.key} className="relative flex flex-col items-center justify-end">
                <button
                  type="button"
                  onClick={() => onSelectTab(slot)}
                  aria-label={slot.labelTh}
                  aria-current={isActive ? "page" : undefined}
                  className="group relative -mt-8 flex flex-col items-center focus:outline-none"
                >
                  <span className="relative rounded-full p-1 bg-[#050816]/90 ring-2 ring-white/[0.12]">
                    <JaguarIcon3D
                      name={slot.icon}
                      size={52}
                      variant="fab-orb"
                      active={isActive}
                      priority
                    />
                    {cartBadgeCount > 0 && (
                      <span className="absolute -right-1 -top-1 inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#FF453A] px-1.5 py-0.5 font-mono text-[11px] font-extrabold leading-none text-white shadow-md">
                        {cartBadgeCount}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 text-[11px] font-extrabold tracking-tight text-[#FFC400]">
                    {slot.labelTh}
                  </span>
                </button>
              </div>
            );
          }

          const showOrdersBadge = slot.key === "orders" && orderBadgeCount > 0;

          return (
            <button
              key={slot.key}
              type="button"
              onClick={() => {
                if (slot.isActionSheetTrigger && onOpenActionSheet) {
                  onOpenActionSheet();
                } else {
                  onSelectTab(slot);
                }
              }}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl py-1 transition-colors ${
                isActive
                  ? "bg-white/[0.08] text-[#A6FF00]"
                  : "text-white/70 hover:text-white"
              }`}
            >
              <span className="relative inline-flex">
                <JaguarIcon3D
                  name={slot.icon}
                  size={26}
                  alt=""
                  active={isActive}
                  glow={isActive}
                />
                {showOrdersBadge && (
                  <span className="absolute -right-2 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#0088FF] px-1 py-0.5 font-mono text-[10px] font-extrabold leading-none text-white">
                    {orderBadgeCount}
                  </span>
                )}
              </span>
              <span className="text-center text-[10.5px] font-semibold leading-tight">
                {slot.labelTh}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default JaguarCenterFabNavbar;
