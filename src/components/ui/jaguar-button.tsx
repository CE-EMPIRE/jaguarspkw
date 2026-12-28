"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  JAGUAR_BUTTON_SKIN_PATHS,
  type JaguarIconName,
  type JaguarMotionFxClass,
} from "../../lib/asset-map";
import {
  JAGUAR_MOTION_MS,
  triggerJaguarTactileFeedback,
  type JaguarFeedbackKind,
} from "../../lib/ui-spacing-tokens";
import { JaguarIcon3D } from "./jaguar-icon-3d";

export type JaguarButtonVariant =
  | "lime"
  | "gold"
  | "obsidian"
  | "cyan"
  | "coral"
  | "purple"
  | "silver"
  | "ghost";

export type JaguarButtonSize = "sm" | "md" | "lg" | "xl";

const VARIANT_CLASS: Record<JaguarButtonVariant, string> = {
  lime: "jspk-btn-lime",
  gold: "jspk-btn-gold",
  obsidian: "jspk-btn-obsidian",
  cyan: "jspk-btn-cyan",
  coral: "jspk-btn-coral",
  purple: "jspk-btn-purple",
  silver: "jspk-btn-silver",
  ghost: "jspk-btn-ghost",
};

const SIZE_CLASS: Record<JaguarButtonSize, string> = {
  sm: "jspk-btn-sm",
  md: "jspk-btn-md",
  lg: "jspk-btn-lg",
  xl: "jspk-btn-xl",
};

const ICON_PX_BY_SIZE: Record<JaguarButtonSize, number> = {
  sm: 18,
  md: 22,
  lg: 26,
  xl: 30,
};

export interface JaguarButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: JaguarButtonVariant;
  size?: JaguarButtonSize;
  icon?: JaguarIconName;
  rightIcon?: JaguarIconName;
  badge?: string | number;
  active?: boolean;
  fullWidth?: boolean;
  loading?: boolean;
  motionFx?: JaguarMotionFxClass;
  soundEnabled?: boolean;
  feedbackKind?: JaguarFeedbackKind;
}

/**
 * 1. Core 3D Tactile Glass-Bevel Button (<JaguarButton />)
 * Covers all 7 semantic variants, 4 ergonomic mobile heights, radial touch ripple, 3D icons, and 60fps FX.
 */
export function JaguarButton({
  variant = "lime",
  size = "md",
  icon,
  rightIcon,
  badge,
  active = false,
  fullWidth = false,
  loading = false,
  motionFx,
  soundEnabled = false,
  feedbackKind = "tap",
  disabled,
  className = "",
  children,
  onClick,
  ...rest
}: JaguarButtonProps) {
  const [ripple, setRipple] = useState<{ x: number; y: number; id: number } | null>(null);
  const [burstFx, setBurstFx] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || loading) return;
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setRipple({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        id: Date.now(),
      });
    }
    if (motionFx) {
      setBurstFx(false);
      requestAnimationFrame(() => setBurstFx(true));
    }
    triggerJaguarTactileFeedback(feedbackKind, { sound: soundEnabled, haptic: true });
    onClick?.(e);
  };

  const iconPx = ICON_PX_BY_SIZE[size];

  return (
    <button
      ref={btnRef}
      type="button"
      disabled={disabled || loading}
      data-active={active ? "true" : undefined}
      data-tone={variant}
      onClick={handleClick}
      className={`jspk-btn jg-ui-action-button ${VARIANT_CLASS[variant]} ${SIZE_CLASS[size]} ${
        fullWidth ? "w-full" : ""
      } ${burstFx && motionFx ? motionFx : ""} ${className}`.trim()}
      {...rest}
    >
      {ripple && (
        <span
          key={ripple.id}
          className="jspk-ripple-wave"
          style={{ left: ripple.x, top: ripple.y }}
          aria-hidden="true"
        />
      )}
      {loading ? (
        <span
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : (
        icon && <JaguarIcon3D name={icon} size={iconPx} alt="" glow={false} />
      )}
      <span className="relative z-10 truncate">{children}</span>
      {badge !== undefined && badge !== null && (
        <span className="relative z-10 rounded-full bg-black/30 px-1.5 py-0.5 font-mono text-[11px] font-black leading-none">
          {badge}
        </span>
      )}
      {rightIcon && !loading && (
        <JaguarIcon3D name={rightIcon} size={iconPx - 2} alt="" glow={false} />
      )}
    </button>
  );
}

/**
 * 2. 450ms Hold-to-Confirm Safety Action Bar (<JaguarHoldConfirmButton />)
 * Prevents accidental POS bill submission or Shift Close on mobile screens.
 */
export interface JaguarHoldConfirmButtonProps {
  id?: string;
  ariaLabel?: string;
  labelTh: string;
  confirmedLabelTh?: string;
  sublabelTh?: string;
  /** Shown once the hold completes. Use a pending wording when onConfirm still has to reach the server. */
  confirmedSublabelTh?: string;
  variant?: "lime" | "gold" | "coral";
  icon?: JaguarIconName;
  holdDurationMs?: number;
  disabled?: boolean;
  soundEnabled?: boolean;
  onConfirm: () => void;
  className?: string;
}

export function JaguarHoldConfirmButton({
  id,
  ariaLabel,
  labelTh,
  confirmedLabelTh = "ยืนยันสำเร็จ!",
  sublabelTh = "กดค้าง 0.45 วิ เพื่อยืนยัน",
  confirmedSublabelTh = "บันทึกเรียบร้อย",
  variant = "lime",
  icon = variant === "gold" ? "safe-vault" : "pos-terminal",
  holdDurationMs = JAGUAR_MOTION_MS.posHoldConfirm,
  disabled = false,
  soundEnabled = false,
  onConfirm,
  className = "",
}: JaguarHoldConfirmButtonProps) {
  const [holding, setHolding] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHold = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
  };

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    },
    [],
  );

  const startHold = () => {
    if (disabled || confirmed || timerRef.current) return;
    setHolding(true);
    triggerJaguarTactileFeedback("tap", { sound: false, haptic: true });
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setHolding(false);
      setConfirmed(true);
      triggerJaguarTactileFeedback(
        variant === "gold" ? "gold-seal" : "success",
        { sound: soundEnabled, haptic: true },
      );
      onConfirm();
      resetTimerRef.current = setTimeout(() => {
        setConfirmed(false);
        resetTimerRef.current = null;
      }, 1400);
    }, holdDurationMs);
  };

  const fillBg =
    variant === "gold"
      ? "from-[#FFE169]/90 via-[#FFC400]/90 to-[#D4AF37]/95"
      : variant === "coral"
        ? "from-[#FF746C]/90 to-[#FF453A]/95"
        : "from-[#A6FF00]/90 via-[#00C853]/90 to-[#00A651]/95";

  return (
    <button
      id={id}
      type="button"
      aria-label={ariaLabel ?? labelTh}
      disabled={disabled}
      data-holding={holding ? "true" : "false"}
      data-confirmed={confirmed ? "true" : "false"}
      data-tone={variant}
      onPointerDown={startHold}
      onPointerUp={clearHold}
      onPointerLeave={clearHold}
      onPointerCancel={clearHold}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !holding) startHold();
      }}
      onKeyUp={clearHold}
      className={`jspk-btn jg-ui-action-button jspk-btn-obsidian jspk-btn-xl w-full select-none justify-between ${
        confirmed ? (variant === "gold" ? "fx-shift-close border-[#FFC400]" : "fx-add-to-cart border-[#A6FF00]") : ""
      } ${className}`.trim()}
    >
      {/* 60fps GPU Progress Fill Layer */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${fillBg}`}
        style={{
          transform: confirmed || holding ? "scaleX(1)" : "scaleX(0)",
          transformOrigin: "left center",
          transition: holding
            ? `transform ${holdDurationMs}ms linear`
            : "transform 160ms ease-out",
          opacity: confirmed || holding ? 0.95 : 0,
        }}
      />
      <span
        className={`relative z-10 flex items-center gap-2.5 ${
          confirmed || holding ? "text-[#050816]" : "text-white"
        }`}
      >
        <JaguarIcon3D name={icon} size={28} alt="" glow={!holding} />
        <span className="flex flex-col items-start text-left leading-tight">
          <span className="text-sm font-black">
            {confirmed ? confirmedLabelTh : labelTh}
          </span>
          <span
            className={`text-[11px] font-semibold ${
              confirmed || holding ? "text-[#050816]/80" : "text-white/60"
            }`}
          >
            {confirmed ? confirmedSublabelTh : holding ? "กำลังยืนยัน..." : sublabelTh}
          </span>
        </span>
      </span>
      <span
        className={`relative z-10 rounded-full border px-2.5 py-1 font-mono text-[11px] font-extrabold ${
          confirmed || holding
            ? "border-[#050816]/30 bg-[#050816]/15 text-[#050816]"
            : "border-white/15 bg-white/[0.06] text-[#A6FF00]"
        }`}
      >
        {confirmed ? "✓ OK" : "HOLD"}
      </span>
    </button>
  );
}

/**
 * 3. Tactile Quantity Stepper (- 1 +) with 3D Orb Skins & +1 Floating Micro-Burst
 */
export interface JaguarQuantityStepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  use3DSkins?: boolean;
  soundEnabled?: boolean;
  className?: string;
}

export function JaguarQuantityStepper({
  value,
  min = 0,
  max = 99,
  onChange,
  use3DSkins = true,
  soundEnabled = false,
  className = "",
}: JaguarQuantityStepperProps) {
  const [plusBurstKey, setPlusBurstKey] = useState<number | null>(null);

  const dec = () => {
    if (value <= min) return;
    triggerJaguarTactileFeedback("tap", { sound: soundEnabled, haptic: true });
    onChange(value - 1);
  };

  const inc = () => {
    if (value >= max) return;
    triggerJaguarTactileFeedback("tap", { sound: soundEnabled, haptic: true });
    setPlusBurstKey(Date.now());
    onChange(value + 1);
  };

  return (
    <div
      className={`jg-ui-stepper relative inline-flex items-center gap-2 rounded-full border border-white/12 bg-[#061014]/90 p-1 ${className}`.trim()}
    >
      <button
        type="button"
        onClick={dec}
        disabled={value <= min}
        aria-label="ลดจำนวน"
        className="jg-ui-stepper__button inline-flex h-9 w-9 items-center justify-center rounded-full transition active:scale-90 disabled:opacity-35"
      >
        {use3DSkins ? (
          <img
            src={JAGUAR_BUTTON_SKIN_PATHS["stepper-minus-orb"]}
            alt=""
            className="h-8 w-8 object-contain"
            draggable={false}
          />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#FFC400]/40 bg-white/5 font-mono text-base font-black text-[#FFC400]">
            −
          </span>
        )}
      </button>

      <span className="min-w-[26px] text-center font-mono text-sm font-black tabular-nums text-white">
        {value}
      </span>

      <div className="relative">
        {plusBurstKey && (
          <span
            key={plusBurstKey}
            aria-hidden="true"
            className="fx-float-plus-one pointer-events-none absolute -top-2 left-1/2 z-20 rounded-full bg-[#A6FF00] px-1.5 py-0.5 font-mono text-[10px] font-black leading-none text-[#050816] shadow"
          >
            +1
          </span>
        )}
        <button
          type="button"
          onClick={inc}
          disabled={value >= max}
          aria-label="เพิ่มจำนวน"
          className="jg-ui-stepper__button inline-flex h-9 w-9 items-center justify-center rounded-full transition active:scale-90 disabled:opacity-35"
        >
          {use3DSkins ? (
            <img
              src={JAGUAR_BUTTON_SKIN_PATHS["stepper-plus-lime-orb"]}
              alt=""
              className="h-8 w-8 object-contain drop-shadow-[0_0_8px_rgba(166,255,0,0.4)]"
              draggable={false}
            />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#A6FF00] font-mono text-base font-black text-[#050816]">
              +
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

/**
 * 4. 3D Tactile Toggle Switch (<JaguarToggleSwitch />)
 */
export interface JaguarToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  labelTh?: string;
  soundEnabled?: boolean;
  className?: string;
}

export function JaguarToggleSwitch({
  checked,
  onChange,
  labelTh,
  soundEnabled = false,
  className = "",
}: JaguarToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        triggerJaguarTactileFeedback("tap", { sound: soundEnabled, haptic: true });
        onChange(!checked);
      }}
      className={`inline-flex min-h-[44px] items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-1.5 transition active:scale-95 ${className}`.trim()}
    >
      <img
        src={
          checked
            ? JAGUAR_BUTTON_SKIN_PATHS["toggle-on-lime"]
            : JAGUAR_BUTTON_SKIN_PATHS["toggle-off-gold"]
        }
        alt=""
        className="h-7 w-12 object-contain"
        draggable={false}
      />
      {labelTh && (
        <span className={`text-xs font-bold ${checked ? "text-[#A6FF00]" : "text-white/65"}`}>
          {labelTh}
        </span>
      )}
    </button>
  );
}

/**
 * 5. Smart Change-Float Preset Group (ปุ่มลัดเหลือทอน ฿200 / ฿500 / ฿1,000)
 * Auto-disables & dims when `drawerCashThb < preset`; highlights Royal Gold ONLY when valid & selected.
 */
export interface JaguarFloatPresetGroupProps {
  presets?: readonly number[];
  drawerCashThb: number;
  selectedFloatThb: number | null;
  onSelectFloat: (amount: number) => void;
  soundEnabled?: boolean;
  className?: string;
}

export function JaguarFloatPresetGroup({
  presets = [200, 500, 1000],
  drawerCashThb,
  selectedFloatThb,
  onSelectFloat,
  soundEnabled = false,
  className = "",
}: JaguarFloatPresetGroupProps) {
  return (
    <div className={`grid grid-cols-3 gap-2 ${className}`.trim()} role="group" aria-label="ปุ่มลัดเหลือเงินทอนติดเก๊ะ">
      {presets.map((amt) => {
        const isAffordable = drawerCashThb >= amt;
        const isSelected = isAffordable && selectedFloatThb === amt;
        return (
          <button
            key={amt}
            type="button"
            disabled={!isAffordable}
            aria-pressed={isSelected}
            onClick={() => {
              if (!isAffordable) return;
              triggerJaguarTactileFeedback("tap", { sound: soundEnabled, haptic: true });
              onSelectFloat(amt);
            }}
            className={`jg-ui-preset min-h-[44px] rounded-2xl border px-3 py-2 font-mono text-sm font-black tabular-nums transition active:scale-95 ${
              !isAffordable
                ? "cursor-not-allowed border-white/10 bg-white/[0.02] text-white/25 opacity-40"
                : isSelected
                  ? "border-[#FFC400] bg-gradient-to-b from-[#FFE169] to-[#FFC400] text-[#050816] shadow-[0_4px_16px_rgba(255,196,0,0.38)]"
                  : "border-white/15 bg-[#0B1914] text-white/85 hover:border-[#FFC400]/50"
            }`}
          >
            ฿{amt.toLocaleString("th-TH")}
          </button>
        );
      })}
    </div>
  );
}

/**
 * 6. Shift-Close Action Bar & "ส่งออก / เครื่องมือ ▾" Dropdown (Preserving exact DOM button IDs!)
 */
export interface JaguarShiftToolMenuItem {
  id: string;
  labelTh: string;
  icon: JaguarIconName;
  onClick: () => void;
}

export interface JaguarShiftToolsBarProps {
  manageDrawerButtonId?: string;
  quickCloseButtonId?: string;
  toolsMenuButtonId?: string;
  onManageDrawer: () => void;
  onQuickCloseShift: () => void;
  toolItems: readonly JaguarShiftToolMenuItem[];
  soundEnabled?: boolean;
  className?: string;
}

export function JaguarShiftToolsBar({
  manageDrawerButtonId = "btn-manage-drawer-safe",
  quickCloseButtonId = "btn-quick-shift-close",
  toolsMenuButtonId = "btn-shift-export-tools",
  onManageDrawer,
  onQuickCloseShift,
  toolItems,
  soundEnabled = false,
  className = "",
}: JaguarShiftToolsBarProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className={`relative ${className}`.trim()}>
      <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
        <JaguarButton
          id={manageDrawerButtonId}
          variant="obsidian"
          size="md"
          icon="cash-drawer"
          soundEnabled={soundEnabled}
          onClick={onManageDrawer}
        >
          จัดการเก๊ะ/เซฟ
        </JaguarButton>

        <JaguarButton
          id={quickCloseButtonId}
          variant="gold"
          size="md"
          icon="safe-vault"
          motionFx="fx-shift-close"
          feedbackKind="gold-seal"
          soundEnabled={soundEnabled}
          onClick={onQuickCloseShift}
        >
          ปิดกะด่วน
        </JaguarButton>

        <button
          id={toolsMenuButtonId}
          type="button"
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={() => {
            triggerJaguarTactileFeedback("tap", { sound: soundEnabled, haptic: true });
            setOpen((v) => !v);
          }}
          className="jspk-btn jspk-btn-obsidian jspk-btn-md px-3 text-xs font-extrabold text-[#38BDF8]"
        >
          <span>ส่งออก / เครื่องมือ ▾</span>
        </button>
      </div>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-40 min-w-[210px] rounded-2xl border border-white/15 bg-[#07121A]/98 p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
        >
          {toolItems.map((tool) => (
            <button
              key={tool.id}
              id={tool.id}
              type="button"
              role="menuitem"
              onClick={() => {
                triggerJaguarTactileFeedback("tap", { sound: soundEnabled, haptic: true });
                setOpen(false);
                tool.onClick();
              }}
              className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-white/90 transition hover:bg-white/[0.08] active:scale-[0.99]"
            >
              <JaguarIcon3D name={tool.icon} size={20} alt="" glow={false} />
              <span>{tool.labelTh}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * 7. 2-Row Combinable Order Filter Bar (แถว 1: สถานะ · แถว 2: ช่องทางชำระ)
 */
export type JaguarOrderStatusFilter = "all" | "paid" | "pending" | "cancelled";
export type JaguarOrderChannelFilter = "all" | "cash" | "qr";

export interface JaguarDualOrderFilterBarProps {
  status: JaguarOrderStatusFilter;
  channel: JaguarOrderChannelFilter;
  onChangeStatus: (s: JaguarOrderStatusFilter) => void;
  onChangeChannel: (c: JaguarOrderChannelFilter) => void;
  className?: string;
}

export function JaguarDualOrderFilterBar({
  status,
  channel,
  onChangeStatus,
  onChangeChannel,
  className = "",
}: JaguarDualOrderFilterBarProps) {
  const statusRows: ReadonlyArray<{ key: JaguarOrderStatusFilter; label: string }> = [
    { key: "all", label: "ทุกสถานะ" },
    { key: "paid", label: "สำเร็จ" },
    { key: "pending", label: "กำลังส่ง" },
    { key: "cancelled", label: "ยกเลิก" },
  ];
  const channelRows: ReadonlyArray<{ key: JaguarOrderChannelFilter; label: string; icon?: JaguarIconName }> = [
    { key: "all", label: "ทุกช่องทาง" },
    { key: "cash", label: "เงินสด", icon: "cash-drawer" },
    { key: "qr", label: "โอน-QR", icon: "promptpay-qr-mobile" },
  ];

  return (
    <div className={`space-y-2 ${className}`.trim()}>
      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {statusRows.map((item) => {
          const active = status === item.key;
          return (
            <button
              key={item.key}
              type="button"
              data-active={active ? "true" : undefined}
              onClick={() => onChangeStatus(item.key)}
              className="jspk-btn jspk-btn-ghost jspk-btn-sm shrink-0"
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {channelRows.map((item) => {
          const active = channel === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChangeChannel(item.key)}
              className={`jspk-btn jspk-btn-sm shrink-0 ${
                active
                  ? item.key === "qr"
                    ? "border-[#0088FF]/70 bg-[#0088FF]/25 text-[#38BDF8]"
                    : "border-[#A6FF00]/70 bg-[#00A651]/25 text-[#A6FF00]"
                  : "jspk-btn-ghost"
              }`}
            >
              {item.icon && <JaguarIcon3D name={item.icon} size={16} alt="" glow={false} />}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * 8. 6-Digit Frosted Glass Staff PIN Keypad (<JaguarPinPadGrid />)
 */
export interface JaguarPinPadGridProps {
  pinLength?: number;
  value: string;
  onChange: (nextPin: string) => void;
  onSubmit: (pin: string) => void;
  soundEnabled?: boolean;
  className?: string;
}

export function JaguarPinPadGrid({
  pinLength = 6,
  value,
  onChange,
  onSubmit,
  soundEnabled = false,
  className = "",
}: JaguarPinPadGridProps) {
  const pushDigit = (d: string) => {
    if (value.length >= pinLength) return;
    triggerJaguarTactileFeedback("tap", { sound: soundEnabled, haptic: true });
    const next = value + d;
    onChange(next);
  };

  const backspace = () => {
    if (!value.length) return;
    triggerJaguarTactileFeedback("tap", { sound: soundEnabled, haptic: true });
    onChange(value.slice(0, -1));
  };

  const clearAll = () => {
    triggerJaguarTactileFeedback("tap", { sound: soundEnabled, haptic: true });
    onChange("");
  };

  return (
    <div className={`mx-auto w-full max-w-[340px] space-y-4 ${className}`.trim()}>
      {/* 6 Glowing Neon-Lime PIN Dots */}
      <div className="flex items-center justify-center gap-3 py-1" aria-label={`รหัส PIN ${value.length} จาก ${pinLength} หลัก`}>
        {Array.from({ length: pinLength }).map((_, idx) => {
          const filled = idx < value.length;
          return (
            <span
              key={idx}
              className={`h-3.5 w-3.5 rounded-full border transition-all duration-150 ${
                filled
                  ? "scale-110 border-[#A6FF00] bg-[#A6FF00] shadow-[0_0_12px_#A6FF00]"
                  : "border-white/25 bg-white/[0.04]"
              }`}
            />
          );
        })}
      </div>

      {/* 3x4 Frosted Obsidian Keypad Grid (56px height, 10px ergonomic spacing) */}
      <div className="grid grid-cols-3 gap-2.5">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
          <button
            key={digit}
            type="button"
            onClick={() => pushDigit(digit)}
            className="jspk-btn jspk-btn-obsidian jspk-btn-tile h-14 font-mono text-xl font-black text-white"
          >
            {digit}
          </button>
        ))}
        <button
          type="button"
          onClick={clearAll}
          aria-label="สแกนใบหน้าหรือล้างรหัส"
          className="jspk-btn jspk-btn-obsidian jspk-btn-tile h-14 p-1.5"
        >
          <img src={JAGUAR_BUTTON_SKIN_PATHS["tile-biometric-face"]} alt="" className="h-10 w-10 object-contain" draggable={false} />
        </button>
        <button
          type="button"
          onClick={() => pushDigit("0")}
          className="jspk-btn jspk-btn-obsidian jspk-btn-tile h-14 font-mono text-xl font-black text-white"
        >
          0
        </button>
        <button
          type="button"
          onClick={backspace}
          aria-label="ลบหลักสุดท้าย"
          className="jspk-btn jspk-btn-obsidian jspk-btn-tile h-14 p-1.5"
        >
          <img src={JAGUAR_BUTTON_SKIN_PATHS["tile-backspace-gold"]} alt="" className="h-10 w-10 object-contain" draggable={false} />
        </button>
      </div>

      <JaguarButton
        variant="lime"
        size="lg"
        fullWidth
        icon="vip-crown"
        disabled={value.length < pinLength}
        soundEnabled={soundEnabled}
        feedbackKind="success"
        motionFx="fx-add-to-cart"
        onClick={() => onSubmit(value)}
      >
        เข้าสู่กะทำงาน
      </JaguarButton>
    </div>
  );
}


/**
 * 9. Customer Storefront 3D Contact & GPS Action Strip (LINE @880beqva · โทร 099-612-5914 · แชร์พิกัด)
 */
export interface JaguarCustomerContactBarProps {
  lineUrl?: string;
  phoneTel?: string;
  onShareGps?: () => void;
  soundEnabled?: boolean;
  className?: string;
}

export function JaguarCustomerContactBar({
  lineUrl = "https://line.me/R/ti/p/@880beqva",
  phoneTel = "tel:0996125914",
  onShareGps,
  soundEnabled = false,
  className = "",
}: JaguarCustomerContactBarProps) {
  return (
    <div className={`grid grid-cols-1 gap-2 sm:grid-cols-3 ${className}`.trim()}>
      <a
        href={lineUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => triggerJaguarTactileFeedback("tap", { sound: soundEnabled, haptic: true })}
        className="jspk-btn jspk-btn-lime jspk-btn-md no-underline"
      >
        <span>LINE @880beqva</span>
      </a>
      <a
        href={phoneTel}
        onClick={() => triggerJaguarTactileFeedback("tap", { sound: soundEnabled, haptic: true })}
        className="jspk-btn jspk-btn-gold jspk-btn-md no-underline"
      >
        <span>โทร 099-612-5914</span>
      </a>
      <JaguarButton
        variant="cyan"
        size="md"
        icon="delivery-scooter"
        soundEnabled={soundEnabled}
        onClick={onShareGps}
      >
        แชร์พิกัดจัดส่ง
      </JaguarButton>
    </div>
  );
}

/**
 * 10. POS Quick-Sell 1-Tap Price Presets (฿35 · ฿50 · ฿100 · ฿150 คอมโบ)
 */
export interface JaguarQuickSellRowProps {
  amounts?: readonly number[];
  onQuickAdd: (amountThb: number) => void;
  soundEnabled?: boolean;
  className?: string;
}

export function JaguarQuickSellRow({
  amounts = [35, 50, 100, 150],
  onQuickAdd,
  soundEnabled = false,
  className = "",
}: JaguarQuickSellRowProps) {
  return (
    <div className={`grid grid-cols-4 gap-2 ${className}`.trim()} role="group" aria-label="ปุ่มขายด่วนตามราคา">
      {amounts.map((amt) => (
        <JaguarButton
          key={amt}
          variant={amt === 150 ? "gold" : "obsidian"}
          size="md"
          motionFx="fx-add-to-cart"
          soundEnabled={soundEnabled}
          onClick={() => onQuickAdd(amt)}
          className="font-mono"
        >
          +฿{amt}
        </JaguarButton>
      ))}
    </div>
  );
}

/**
 * 11. Order Card Safe Quick Actions (12px Anti-Misclick Gap separating Cancel from View/Dispatch!)
 */
export interface JaguarOrderCardActionsProps {
  onViewSlip?: () => void;
  onDispatchRider?: () => void;
  onCancelBill?: () => void;
  soundEnabled?: boolean;
  className?: string;
}

export function JaguarOrderCardActions({
  onViewSlip,
  onDispatchRider,
  onCancelBill,
  soundEnabled = false,
  className = "",
}: JaguarOrderCardActionsProps) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 pt-2 ${className}`.trim()}>
      <div className="flex items-center gap-2">
        {onViewSlip && (
          <JaguarButton variant="cyan" size="sm" icon="qr-verified-badge" soundEnabled={soundEnabled} onClick={onViewSlip}>
            ดูสลิป
          </JaguarButton>
        )}
        {onDispatchRider && (
          <JaguarButton variant="cyan" size="sm" icon="delivery-scooter" soundEnabled={soundEnabled} onClick={onDispatchRider}>
            ส่งไรเดอร์
          </JaguarButton>
        )}
      </div>
      {onCancelBill && (
        <JaguarButton
          variant="coral"
          size="sm"
          feedbackKind="warning"
          soundEnabled={soundEnabled}
          onClick={onCancelBill}
        >
          ยกเลิกบิล
        </JaguarButton>
      )}
    </div>
  );
}

export default JaguarButton;
