"use client";

import React from "react";
import { JaguarIcon3D, JaguarStatusPill } from "./jaguar-icon-3d";

export interface JaguarMinimalHeaderProps {
  mode?: "staff" | "member";
  subtitleTh?: string;
  soundEnabled?: boolean;
  isRefreshing?: boolean;
  onToggleSound?: () => void;
  onRefresh?: () => void;
  className?: string;
}

/**
 * Clean Single-Row Minimal Header (ลดปุ่มรกบนหัวจอ เหลือเฉพาะป้ายสถานะ + เสียงเตือน + รีเฟรช)
 */
export function JaguarMinimalHeader({
  mode = "staff",
  subtitleTh,
  soundEnabled = true,
  isRefreshing = false,
  onToggleSound,
  onRefresh,
  className = "",
}: JaguarMinimalHeaderProps) {
  return (
    <header
      className={`sticky top-0 z-30 border-b border-white/[0.10] bg-[#050816]/85 px-3.5 py-2.5 backdrop-blur-xl ${className}`.trim()}
    >
      <div className="mx-auto flex max-w-[430px] items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <JaguarIcon3D
            name={mode === "staff" ? "vip-crown" : "herbal-signature-1l"}
            size={28}
            priority
            alt=""
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-black tracking-wide text-white">
                JAGUAR <span className="text-[#FFC400]">SPK</span>
              </span>
              <span
                className={`rounded-full border px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                  mode === "staff"
                    ? "border-[#A6FF00]/40 bg-[#00A651]/20 text-[#A6FF00]"
                    : "border-[#FFC400]/40 bg-[#FFC400]/15 text-[#FFC400]"
                }`}
              >
                {mode === "staff" ? "STAFF" : "24H"}
              </span>
            </div>
            {subtitleTh && (
              <p className="truncate text-[11px] text-white/60">{subtitleTh}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {mode === "member" ? (
            <JaguarStatusPill icon="age-20plus-badge" label="20+" tone="coral" />
          ) : (
            <>
              {onToggleSound && (
                <button
                  type="button"
                  onClick={onToggleSound}
                  aria-label={soundEnabled ? "ปิดเสียงแจ้งเตือน" : "เปิดเสียงแจ้งเตือน"}
                  aria-pressed={soundEnabled}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition active:scale-95 ${
                    soundEnabled
                      ? "border-[#A6FF00]/35 bg-[#00A651]/15"
                      : "border-white/10 bg-white/[0.04] opacity-50"
                  }`}
                >
                  <JaguarIcon3D name="sound-alert" size={20} alt="" glow={soundEnabled} />
                </button>
              )}
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  aria-label="รีเฟรชข้อมูล"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] transition active:scale-95 hover:bg-white/10"
                >
                  <JaguarIcon3D
                    name="data-refresh"
                    size={20}
                    alt=""
                    className={isRefreshing ? "animate-spin" : ""}
                  />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default JaguarMinimalHeader;
