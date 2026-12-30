import React from "react";
import { MotionConfig, motion } from "motion/react";
import { JAGUAR_SPRING, JAGUAR_SPRING_SNAPPY } from "@/components/motion/jaguar-motion";
import {
  STAFF_CENTER_FAB_NAV_ITEMS,
  MEMBER_CENTER_FAB_NAV_ITEMS,
  type JaguarNavSlot,
} from "../../lib/asset-map";
import { JaguarIcon3D } from "./jaguar-icon-3d";
import { StaffNavIcon, type StaffNavIconName } from "@/components/staff/staff-nav-icon";

export interface JaguarCenterFabNavbarProps {
  mode: "staff" | "member";
  activeKey: string;
  orderBadgeCount?: number;
  menuBadgeCount?: number;
  cartBadgeCount?: number;
  /** Staff only: the tab that stretches to show where the work goes next. */
  nextStep?: { key: string; label: string };
  onSelectTab: (slot: JaguarNavSlot) => void;
  onOpenActionSheet?: () => void;
  className?: string;
}

const STAFF_DOCK_DOMAIN: Record<string, string> = {
  overview: "sales",
  orders: "ops",
  pos: "sales",
  shift: "finance",
  menu: "system",
};

const STAFF_DOCK_ICON: Record<string, StaffNavIconName> = {
  overview: "dash",
  orders: "orders",
  pos: "pos",
  shift: "shift",
  menu: "menu",
};

function staffTabId(key: string): string {
  return key === "overview" ? "dash" : key;
}

/**
 * Staff dock — locked Center FAB glass bar.
 * POS stays the raised center action; side slots keep the 6-domain pigments.
 */
function StaffGlassFabDock({
  activeKey,
  orderBadgeCount = 0,
  menuBadgeCount = 0,
  nextStep,
  onSelectTab,
  onOpenActionSheet,
}: Pick<
  JaguarCenterFabNavbarProps,
  "activeKey" | "nextStep" | "orderBadgeCount" | "menuBadgeCount" | "onSelectTab" | "onOpenActionSheet"
>) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.nav
        layoutRoot
        id="staff-bottom-tabbar"
        aria-label="แถบนำทางพนักงาน"
        className="sf-dock-wrap sf-dock-wrap--staff"
        data-center-fab="true"
      >
        <div className="sf-dock sf-dock--glass">
          {STAFF_CENTER_FAB_NAV_ITEMS.map((slot) => {
            const isActive = activeKey === slot.key;
            const isNext = !isActive && nextStep?.key === slot.key;
            const nextProps = isNext ? { "data-next": "true" } : {};
            const domain = STAFF_DOCK_DOMAIN[slot.key] ?? "sales";

            if (slot.isCenterFab) {
              return (
                <div
                  key={slot.key}
                  className={`sf-dock-fab ${isActive ? "is-active" : ""}`}
                  data-domain={domain}
                  {...nextProps}
                >
                  <span className="sf-dock-fab-ring">
                    <motion.button
                      whileTap={{ y: 4, scale: 0.94 }}
                      transition={JAGUAR_SPRING_SNAPPY}
                      type="button"
                      id={`staff-bottom-tab-${slot.key}`}
                      onClick={() => onSelectTab(slot)}
                      aria-label={isNext ? `${slot.labelTh} (งานต่อไป)` : slot.labelTh}
                      aria-current={isActive ? "page" : undefined}
                      className="sf-dock-fab-btn"
                    >
                      <StaffNavIcon name="pos" size={30} />
                    </motion.button>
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
                    {isNext ? `ต่อไป ${nextStep?.label}` : slot.labelTh}
                  </span>
                </div>
              );
            }

            const badge =
              slot.key === "orders" ? orderBadgeCount : slot.key === "menu" ? menuBadgeCount : 0;

            return (
              <motion.button
                whileTap={{ scale: 0.92 }}
                transition={JAGUAR_SPRING_SNAPPY}
                key={slot.key}
                type="button"
                id={`staff-bottom-tab-${staffTabId(slot.key)}`}
                onClick={() => {
                  if (slot.isActionSheetTrigger && onOpenActionSheet) {
                    onOpenActionSheet();
                  } else {
                    onSelectTab(slot);
                  }
                }}
                aria-current={isActive ? "page" : undefined}
                aria-label={isNext ? `${slot.labelTh} (งานต่อไป)` : slot.labelTh}
                {...nextProps}
                aria-haspopup={slot.isActionSheetTrigger ? "dialog" : undefined}
                data-slot={slot.key}
                data-domain={domain}
                className={`sf-dock-tab ${isActive ? "is-active" : ""}`}
              >
                <span className="sf-dock-ico">
                  {isActive && (
                    <motion.span
                      layoutId="sf-dock-orb"
                      transition={JAGUAR_SPRING}
                      className="sf-dock-orb"
                      aria-hidden="true"
                    />
                  )}
                  <StaffNavIcon name={STAFF_DOCK_ICON[slot.key] ?? "menu"} />
                  {badge > 0 && <b className="sf-dock-badge">{badge}</b>}
                </span>
                <span className="sf-dock-lbl">
                  {isNext && <small>ต่อไป</small>}
                  {isNext ? nextStep?.label : slot.labelTh}
                </span>
                {isActive && (
                  <motion.span
                    layoutId="sf-dock-active-bar"
                    transition={JAGUAR_SPRING}
                    className="sf-dock-active-bar"
                    aria-hidden="true"
                  />
                )}
              </motion.button>
            );
          })}
        </div>
      </motion.nav>
    </MotionConfig>
  );
}

/**
 * Locked 5-Slot Center FAB Bottom Dock.
 * Staff `/staff` → glass Center FAB with POS as the raised middle action.
 * Member `/` → unchanged royal-gold cart dock with 3D artwork.
 */
export function JaguarCenterFabNavbar({
  mode,
  activeKey,
  orderBadgeCount = 0,
  menuBadgeCount = 0,
  cartBadgeCount = 0,
  nextStep,
  onSelectTab,
  onOpenActionSheet,
  className = "",
}: JaguarCenterFabNavbarProps) {
  if (mode === "staff") {
    return (
      <StaffGlassFabDock
        activeKey={activeKey}
        orderBadgeCount={orderBadgeCount}
        menuBadgeCount={menuBadgeCount}
        nextStep={nextStep}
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
                isActive ? "bg-white/[0.08] text-[#A6FF00]" : "text-white/70 hover:text-white"
              }`}
            >
              <span className="relative inline-flex">
                <JaguarIcon3D name={slot.icon} size={26} alt="" active={isActive} glow={isActive} />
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
