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

function SemanticFallbackSvg({
  glyph,
  color,
  px,
}: {
  glyph: JaguarFallbackGlyph;
  color: string;
  px: number;
}) {
  const svgSize = Math.max(16, Math.round(px * 0.68));
  const common = {
    width: svgSize,
    height: svgSize,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (glyph) {
    case "pos":
      return (
        <svg {...common}>
          <rect x="4" y="3" width="16" height="18" rx="3" />
          <rect x="7" y="6" width="10" height="4" rx="1" />
          <path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01M16 17h.01" />
        </svg>
      );
    case "qr":
      return (
        <svg {...common}>
          <path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2" />
          <rect x="7" y="7" width="4" height="4" rx="0.5" />
          <rect x="13" y="7" width="4" height="4" rx="0.5" />
          <rect x="7" y="13" width="4" height="4" rx="0.5" />
          <path d="M13 13h4v4h-4z" />
        </svg>
      );
    case "crown":
      return (
        <svg {...common}>
          <path d="m3 18 2-11 5 4 2-6 2 6 5-4 2 11H3Z" />
          <path d="M4 21h16" />
        </svg>
      );
    case "safe":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <circle cx="12" cy="12" r="3.5" />
          <path d="M12 8.5V7M15.5 12H17M12 15.5V17M8.5 12H7" />
        </svg>
      );
    case "coins":
      return (
        <svg {...common}>
          <ellipse cx="12" cy="7" rx="7" ry="3" />
          <path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7" />
          <path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" />
        </svg>
      );
    case "telegram":
      return (
        <svg {...common}>
          <path d="m22 3-9.5 18-3-7.5L2 10.5 22 3Z" />
          <path d="m22 3-12.5 10.5" />
        </svg>
      );
    case "sound":
      return (
        <svg {...common}>
          <path d="M11 5 6 9H3v6h3l5 4V5Z" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
        </svg>
      );
    case "refresh":
      return (
        <svg {...common}>
          <path d="M21 12a9 9 0 0 0-15.4-6.4L3 8" />
          <path d="M3 3v5h5" />
          <path d="M3 12a9 9 0 0 0 15.4 6.4L21 16" />
          <path d="M16 16h5v5" />
        </svg>
      );
    case "csv":
    case "folder":
      return (
        <svg {...common}>
          <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z" />
          <path d="M14 3v6h6M8 13h8M8 17h5" />
        </svg>
      );
    case "expense":
      return (
        <svg {...common}>
          <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
          <path d="m9 11 3 3 3-3M12 8v6" />
        </svg>
      );
    case "lock":
      return (
        <svg {...common}>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      );
    case "chart":
      return (
        <svg {...common}>
          <path d="M4 20V10M10 20V6M16 20v-8M21 20H3" />
        </svg>
      );
    case "scooter":
      return (
        <svg {...common}>
          <circle cx="6.5" cy="17.5" r="2.5" />
          <circle cx="17.5" cy="17.5" r="2.5" />
          <path d="M9 17.5h6l2-7h-3M14 6h3l2 4.5M4 13h5v4.5" />
        </svg>
      );
    case "pot":
      return (
        <svg {...common}>
          <path d="M5 10h14v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-7Z" />
          <path d="M3 10h18M9 6h6M10 3v1M14 3v1" />
        </svg>
      );
    case "bottle":
      return (
        <svg {...common}>
          <path d="M10 3h4v3l2 3v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9l2-3V3Z" />
          <path d="M8 13h8" />
        </svg>
      );
    case "crate":
      return (
        <svg {...common}>
          <rect x="3" y="8" width="18" height="12" rx="2" />
          <path d="M7 8V5a1 1 0 0 1 1-1h2v4M14 8V4h2a1 1 0 0 1 1 1v3M3 13h18" />
        </svg>
      );
    case "leaf":
      return (
        <svg {...common}>
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.4 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z" />
          <path d="M2 21c0-3 1.9-5.4 5.1-6C9.5 14.5 12 13 13 12" />
        </svg>
      );
    case "bag":
      return (
        <svg {...common}>
          <path d="M6 7h12l1 13H5L6 7Z" />
          <path d="M9 7V5a3 3 0 0 1 6 0v2" />
        </svg>
      );
    case "moon":
      return (
        <svg {...common}>
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      );
    case "voucher":
      return (
        <svg {...common}>
          <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8Z" />
          <path d="M12 6v12" />
        </svg>
      );
    case "shield20":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M8 10.5a2 2 0 0 1 3.6-1.2c.6.8.2 1.8-.8 2.6L8 14h4M15.5 10v4M13.5 12h4" />
        </svg>
      );
    case "cube":
    default:
      return (
        <svg {...common}>
          <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
          <path d="m12 12 8-4.5M12 12v9M12 12 4 7.5" />
        </svg>
      );
  }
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
        <SemanticFallbackSvg glyph={resolved.fallbackGlyph} color={tone.hex} px={px} />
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold backdrop-blur-md ${activeTone.wellBgClass} ${activeTone.wellBorderClass} ${activeTone.textClass} ${className}`.trim()}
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
        size={18}
        alt=""
        glow={false}
        basePath={basePath}
      />
      <span>{label}</span>
    </span>
  );
}

export default JaguarIcon3D;
