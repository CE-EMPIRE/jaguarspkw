"use client";

import React from "react";
import { normalizeJaguarProductName } from "../../lib/asset-map";
import { JaguarIcon3D } from "./jaguar-icon-3d";
import { JaguarMiniIcon } from "./jaguar-mini-icon";

export interface JaguarCompactOrderItem {
  name: string;
  qty: number;
  image?: string | null;
}

export interface JaguarCompactOrderCardProps {
  billNo: string | number;
  customerName?: string;
  timeLabel: string;
  paymentMethod: "cash" | "qr" | "other";
  status?: "paid" | "pending" | "delivering" | "cancelled";
  totalThb: number;
  items: readonly JaguarCompactOrderItem[];
  onSelect?: () => void;
  className?: string;
}

/**
 * High-Density Mobile Order Card (`การ์ดออเดอร์แบบกะทัดรัด`) with normalized product names.
 */
export function JaguarCompactOrderCard({
  billNo,
  customerName,
  timeLabel,
  paymentMethod,
  status = "paid",
  totalThb,
  items,
  onSelect,
  className = "",
}: JaguarCompactOrderCardProps) {
  const isCancelled = status === "cancelled";
  const methodBadge =
    paymentMethod === "cash"
      ? { label: "เงินสด", cls: "border-[#A6FF00]/35 bg-[#00A651]/15 text-[#A6FF00]", icon: "cash-drawer" as const }
      : paymentMethod === "qr"
        ? { label: "โอน QR", cls: "border-[#0088FF]/35 bg-[#0088FF]/15 text-[#38BDF8]", icon: "promptpay-qr-mobile" as const }
        : { label: "อื่นๆ/โควตา", cls: "border-[#FFC400]/35 bg-[#FFC400]/15 text-[#FFC400]", icon: "vip-crown-card" as const };

  return (
    <div
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (onSelect && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`rounded-2xl border px-3 py-2.5 backdrop-blur-md transition ${
        isCancelled
          ? "border-[#FF453A]/25 bg-[#FF453A]/[0.05] opacity-65"
          : "border-white/[0.10] bg-[#0B1713]/85 hover:border-white/25"
      } ${onSelect ? "cursor-pointer active:scale-[0.99]" : ""} ${className}`.trim()}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="font-mono text-xs font-black text-white">
            #{billNo}
          </span>
          {customerName && (
            <span className="truncate text-xs font-bold text-white/85">
              · {customerName}
            </span>
          )}
          <span className="shrink-0 font-mono text-[11px] text-white/50">
            {timeLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${methodBadge.cls}`}
          >
            <JaguarIcon3D name={methodBadge.icon} size={14} alt="" glow={false} />
            <span>{methodBadge.label}</span>
          </span>
          <span
            className={`font-mono text-sm font-black tabular-nums ${
              isCancelled ? "text-[#FF6B6B] line-through" : "text-[#A6FF00]"
            }`}
          >
            {isCancelled ? "" : "+"}฿{totalThb.toLocaleString("th-TH")}
          </span>
        </div>
      </div>

      {items.length > 0 && (
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-white/65">
          {items.map((it, index) => (
            <span key={`${it.name}-${index}`} className="inline-flex min-w-0 items-center gap-1">
              <JaguarMiniIcon
                name={it.name}
                productPhotoUrl={it.image}
                size="chip"
                alt={normalizeJaguarProductName(it.name)}
              />
              <span className="truncate">{normalizeJaguarProductName(it.name)} ×{it.qty}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default JaguarCompactOrderCard;
