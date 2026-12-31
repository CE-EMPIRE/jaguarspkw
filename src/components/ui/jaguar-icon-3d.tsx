"use client";

import React, { useState } from "react";
import {
  resolveJaguarIcon,
  JAGUAR_TONE_STYLES,
  type JaguarIconName,
  type JaguarSemanticTone,
  type JaguarMotionFxClass,
  type JaguarFallbackGlyph,
} from "../../lib/asset-map";

export type JaguarIconSizePreset = "xs" | "sm" | "md" | "lg" | "xl" | "fab";

const ICON_SIZE_PX: Record<JaguarIconSizePreset, number> = {
  xs: 22,
  sm: 28,
  md: 36,
  lg: 44,
  xl: 56,
  fab: 62,
};

const SEMANTIC_FALLBACK_SRC: Record<JaguarFallbackGlyph, string> = {
  pos: "/icons/3d/staff-pos.webp",
  qr: "/icons/3d/ui-qr-scan.webp",
  crown: "/icons/3d/ui-crown.webp",
  safe: "/icons/3d/fin-safe-edit.webp",
  coins: "/assets/icons/master3d/coins-stack-24k-gold-256.webp",
  telegram: "/icons/3d/ui-telegram.webp",
  sound: "/icons/3d/ui-sound.webp",
  refresh: "/icons/3d/ui-refresh.webp",
  csv: "/icons/3d/ui-export.webp",
  folder: "/icons/3d/ui-ledger.webp",
  expense: "/icons/3d/ui-trash-red.webp",
  lock: "/icons/3d/ui-shift.webp",
  chart: "/icons/3d/staff-chart.webp",
  scooter: "/icons/3d/staff-delivery.webp",
  pot: "/icons/3d/pot-boil.webp",
  bottle: "/icons/3d/krt-silver-b2.webp",
  crate: "/icons/3d/ui-box-in.webp",
  leaf: "/icons/3d/cnb-top-bud.webp",
  bag: "/icons/3d/ui-store.webp",
  moon: "/icons/3d/ui-hourglass.webp",
  voucher: "/icons/3d/badge-20plus.webp",
  shield20: "/icons/3d/badge-20plus.webp",
  cube: "/icons/3d/cnb-3g-jar.webp",
};

export type JaguarIconVariant = "frameless" | "glass-well" | "fab-orb";

export interface JaguarIcon3DProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  name: JaguarIconName;
  size?: JaguarIconSizePreset | number;
  variant?: JaguarIconVariant;
  toneOverride?: JaguarSemanticTone;
  active?: boolean;
  glow?: boolean;
  motionFx?: JaguarMotionFxClass | boolean;
  basePath?: string;
  alt?: string;
  priority?: boolean;
}



export function JaguarIcon3D({
  name,
  size = "md",
  variant = "frameless",
  toneOverride,
  active = false,
  glow = true,
  motionFx = false,
  basePath = "/assets/ui",
  alt,
  priority = false,
  className = "",
  style,
  ...rest
}: JaguarIcon3DProps) {
  const resolved = resolveJaguarIcon(name, basePath);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgFailed = failedSrc === resolved.webpSrc;

  const px = typeof size === "number" ? size : ICON_SIZE_PX[size];
  const tone = toneOverride ? JAGUAR_TONE_STYLES[toneOverride] : resolved.toneStyle;

  const appliedMotionClass =
    typeof motionFx === "string"
      ? motionFx
      : motionFx && resolved.defaultMotionFx
        ? resolved.defaultMotionFx
        : "";

  const accessibleAlt = alt !== undefined ? alt : resolved.labelTh;
  const wellPadding = variant === "glass-well" ? Math.round(px * 0.28) : variant === "fab-orb" ? 12 : 0;
  const outerPx = px + wellPadding * 2;

  const variantClasses =
    variant === "fab-orb"
      ? [
          "rounded-full backdrop-blur-xl border transition-transform duration-200 active:scale-95",
          resolved.tone === "gold"
            ? "bg-gradient-to-b from-[#FFC400]/30 to-[#0D1F10]/90 border-[#FFC400]/70"
            : "bg-gradient-to-b from-[#A6FF00]/30 to-[#00A651]/40 border-[#A6FF00]/75",
        ].join(" ")
      : variant === "glass-well"
        ? [
            "rounded-2xl backdrop-blur-md border transition-all duration-200",
            tone.wellBgClass,
            active ? "border-white/45 scale-[1.03]" : tone.wellBorderClass,
          ].join(" ")
        : "bg-transparent border-0";

  const dropGlowStyle: React.CSSProperties =
    glow || active || variant === "fab-orb"
      ? {
          filter: `drop-shadow(0 4px ${active || variant === "fab-orb" ? 14 : 8}px ${tone.glowRgba})`,
        }
      : {};

  return (
    <span
      className={`inline-flex shrink-0 select-none items-center justify-center ${variantClasses} ${appliedMotionClass} ${className}`.trim()}
      style={{
        width: outerPx,
        height: outerPx,
        ...(variant === "fab-orb"
          ? { boxShadow: `0 8px 26px ${tone.glowRgba}, inset 0 1px 1px rgba(255,255,255,0.35)` }
          : undefined),
        ...style,
      }}
      data-jaguar-icon={resolved.id}
      data-jaguar-tone={toneOverride ?? resolved.tone}
      {...rest}
    >
      {!imgFailed ? (
        <img
          src={resolved.webpSrc}
          alt={accessibleAlt}
          width={px}
          height={px}
          loading={priority || variant === "fab-orb" ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          onError={() => setFailedSrc(resolved.webpSrc)}
          className="pointer-events-none object-contain"
          style={{
            width: px,
            height: px,
            ...dropGlowStyle,
          }}
        />
      ) : (
        <img
          src={SEMANTIC_FALLBACK_SRC[resolved.fallbackGlyph]}
          alt={accessibleAlt}
          width={px}
          height={px}
          loading={priority || variant === "fab-orb" ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          className="pointer-events-none object-contain"
          style={{ width: px, height: px, ...dropGlowStyle }}
        />
      )}
    </span>
  );
}

export interface JaguarStatusPillProps extends React.HTMLAttributes<HTMLSpanElement> {
  icon: JaguarIconName;
  label: string;
  tone?: JaguarSemanticTone;
  pulseDot?: boolean;
  basePath?: string;
}

export function JaguarStatusPill({
  icon,
  label,
  tone,
  pulseDot = false,
  basePath = "/assets/ui",
  className = "",
  ...rest
}: JaguarStatusPillProps) {
  const resolved = resolveJaguarIcon(icon, basePath);
  const activeTone = JAGUAR_TONE_STYLES[tone ?? resolved.tone];

  return (
    <span
      className={`jg-ui-status-pill inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold backdrop-blur-md ${activeTone.wellBgClass} ${activeTone.wellBorderClass} ${activeTone.textClass} ${className}`.trim()}
      data-tone={tone ?? resolved.tone}
      {...rest}
    >
      {pulseDot && (
        <span
          className="h-1.5 w-1.5 rounded-full animate-pulse"
          style={{ backgroundColor: activeTone.hex }}
          aria-hidden="true"
        />
      )}
      <JaguarIcon3D
        name={icon}
        size={28}
        alt=""
        glow={false}
        basePath={basePath}
        className="jg-ui-icon-frameless"
      />
      <span>{label}</span>
    </span>
  );
}

export default JaguarIcon3D;
