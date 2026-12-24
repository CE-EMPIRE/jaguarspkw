"use client";

import React from "react";
import { JaguarIcon3D } from "./jaguar-icon-3d";
import { filterNonEmptyPosCategories, type JaguarIconName } from "../../lib/asset-map";

export interface JaguarPosCategoryPillItem {
  key: string;
  labelTh: string;
  count: number;
  icon?: JaguarIconName;
  isAll?: boolean;
}

export interface JaguarPosCategoryBarProps {
  categories: readonly JaguarPosCategoryPillItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  className?: string;
}

/**
 * POS Category Filter Strip that automatically hides empty categories (`count === 0`).
 */
export function JaguarPosCategoryBar({
  categories,
  activeKey,
  onSelect,
  className = "",
}: JaguarPosCategoryBarProps) {
  const visible = filterNonEmptyPosCategories(
    categories,
    (c) => c.count,
    (c) => Boolean(c.isAll || c.key === "all"),
  );

  return (
    <div
      className={`flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`.trim()}
      role="tablist"
      aria-label="หมวดสินค้าที่มีสต็อก"
    >
      {visible.map((cat) => {
        const isActive = cat.key === activeKey;
        return (
          <button
            key={cat.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(cat.key)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
              isActive
                ? "border-[#A6FF00]/70 bg-[#00A651]/30 text-[#A6FF00] shadow-[0_0_14px_rgba(166,255,0,0.22)]"
                : "border-white/12 bg-white/[0.05] text-white/75 hover:text-white"
            }`}
          >
            {cat.icon && <JaguarIcon3D name={cat.icon} size={18} alt="" glow={isActive} />}
            <span>{cat.labelTh}</span>
            <span className="rounded-full bg-black/35 px-1.5 py-0.5 font-mono text-[10px] font-extrabold">
              {cat.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface JaguarPosStickyCheckoutBarProps {
  itemCount: number;
  totalThb: number;
  onCheckoutCash: () => void;
  onCheckoutQr?: () => void;
  onClearCart?: () => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Sticky POS Checkout Bar pinned cleanly above the 5-slot Center FAB Bottom Navbar.
 */
export function JaguarPosStickyCheckoutBar({
  itemCount,
  totalThb,
  onCheckoutCash,
  onCheckoutQr,
  onClearCart,
  disabled = false,
  className = "",
}: JaguarPosStickyCheckoutBarProps) {
  if (itemCount <= 0) return null;

  return (
    <div
      className={`jg-layer-float fixed inset-x-0 bottom-[78px] mx-auto max-w-[430px] px-3 ${className}`.trim()}
    >
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#A6FF00]/45 bg-[#081812]/95 p-2 shadow-[0_-8px_28px_rgba(0,0,0,0.72),0_0_20px_rgba(0,166,81,0.24)] backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-2 pl-1">
          {onClearCart && (
            <button
              type="button"
              onClick={onClearCart}
              aria-label="ล้างตะกร้าขาย"
              className="rounded-lg border border-white/15 bg-white/[0.06] px-2 py-1 text-[11px] font-bold text-white/70 hover:text-white"
            >
              ล้าง
            </button>
          )}
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-white/65">
              รวม {itemCount} รายการ
            </div>
            <div className="font-mono text-base font-black tabular-nums text-[#A6FF00]">
              ฿{totalThb.toLocaleString("th-TH")}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onCheckoutQr && (
            <button
              type="button"
              disabled={disabled}
              onClick={onCheckoutQr}
              className="inline-flex items-center gap-1 rounded-xl border border-[#0088FF]/55 bg-[#0088FF]/20 px-3 py-2 text-xs font-extrabold text-[#38BDF8] transition active:scale-95 disabled:opacity-45"
            >
              <JaguarIcon3D name="promptpay-qr-mobile" size={18} alt="" />
              <span>โอน QR</span>
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={onCheckoutCash}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#A6FF00] to-[#00C853] px-3.5 py-2 text-xs font-black text-[#050816] shadow-[0_4px_14px_rgba(166,255,0,0.35)] transition active:scale-95 disabled:opacity-45"
          >
            <span>รับเงิน</span>
            <span className="font-mono tabular-nums">฿{totalThb.toLocaleString("th-TH")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default JaguarPosStickyCheckoutBar;
