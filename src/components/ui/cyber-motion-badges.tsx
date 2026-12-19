import type { CSSProperties } from "react";

/**
 * Featherlight (< 0.8 KB), 0% CPU decode overhead "GIF-style" animated SVG badges.
 * Uses strictly GPU-composited `transform` & `opacity` keyframes from `backoffice-cyber.css`
 * (and automatically respects `prefers-reduced-motion: reduce`).
 */

export function CyberLiveRadarGif({
  label = "LIVE",
  accent = "#00E676",
  className = "",
}: {
  label?: string;
  accent?: string;
  className?: string;
}) {
  const displayCls = /\bhidden\b/.test(className) ? "" : "inline-flex";
  return (
    <span
      className={`${displayCls} shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-black tracking-wider uppercase ${className}`}
      style={
        {
          borderColor: `${accent}55`,
          backgroundColor: `${accent}16`,
          color: accent,
        } as CSSProperties
      }
    >
      <span className="relative inline-flex size-2.5 items-center justify-center" aria-hidden="true">
        <span
          className="jg-gif-radar-ring absolute inset-0 rounded-full"
          style={{ backgroundColor: accent }}
        />
        <span
          className="relative size-1.5 rounded-full"
          style={{ backgroundColor: accent, boxShadow: `0 0 8px ${accent}` }}
        />
      </span>
      {label && <span>{label}</span>}
      <span className="inline-flex h-2.5 items-end gap-[2px]" aria-hidden="true">
        <span className="jg-gif-eq-bar h-full w-[2px] rounded-full" style={{ backgroundColor: accent }} />
        <span
          className="jg-gif-eq-bar jg-gif-eq-bar-2 h-full w-[2px] rounded-full"
          style={{ backgroundColor: accent }}
        />
        <span
          className="jg-gif-eq-bar jg-gif-eq-bar-3 h-full w-[2px] rounded-full"
          style={{ backgroundColor: accent }}
        />
      </span>
    </span>
  );
}

export function CyberSparkleGif({
  accent = "#FFC400",
  size = 14,
  className = "",
}: {
  accent?: string;
  size?: number;
  className?: string;
}) {
  return (
    <img
      src="/assets/ui/user-style/fintech-ops/ops-vip-seal-24k.webp"
      alt=""
      aria-hidden="true"
      data-accent={accent}
      width={size}
      height={size}
      decoding="async"
      className={`jg-gif-sparkle shrink-0 object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
