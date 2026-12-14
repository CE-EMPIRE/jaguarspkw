import type { CSSProperties, ReactNode } from "react";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { DOMAIN_STYLES, type DomainId } from "@/lib/domain-colors";
import { CyberLiveRadarGif } from "@/components/ui/cyber-motion-badges";

interface MedallionSectionHeaderProps {
  /** Medallion icon path (/assets/*, /icons/*, /brand/*) */
  icon?: string;
  /** Semantic dashboard domain for color-coding header bar, 3D artwork, icon frame & badge */
  domain?: DomainId;
  /** Main section title */
  title: string;
  /** Calm subtitle */
  subtitle?: string;
  /** Right-side status pill badge */
  badge?: string;
  /** Optional right-side action buttons */
  actions?: ReactNode;
  className?: string;
  id?: string;
}

/**
 * JAGUAR SPK 3D Dimensional Workspace Header:
 * Combines domain-specific 3D Octane Cyber-Botanical artwork on the right 52%,
 * multi-layered glass specular bevels, floating 3D medallion, and crisp dual-theme legibility.
 */
export function MedallionSectionHeader({
  icon,
  domain,
  title,
  subtitle,
  badge,
  actions,
  className = "",
  id,
}: MedallionSectionHeaderProps) {
  const showMedallion = Boolean(icon);
  const domKey: DomainId = domain ?? "sales";
  const dom = DOMAIN_STYLES[domKey];
  const accent = dom?.accentHex ?? "#00D4FF";
  const artSrc = BRAND_ASSETS.layouts_3d[domKey] ?? BRAND_ASSETS.layouts_3d.sales;

  return (
    <div
      id={id}
      className={`jg-pop-in jg-3d-banner relative flex flex-wrap items-center justify-between gap-3.5 border bg-[var(--fy-card)] px-4 py-4 sm:px-5 sm:py-4.5 ${className}`}
      style={
        {
          borderColor: `${accent}52`,
          boxShadow: `inset 0 1.5px 0 rgba(255,255,255,0.16), 0 18px 36px -18px ${accent}45`,
        } as CSSProperties
      }
    >
      {/* 3D Octane JAGUAR SPK Domain Artwork Layer (Right 55% panoramic depth) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-[62%] select-none overflow-hidden sm:w-[54%]"
      >
        <img
          src={artSrc}
          alt=""
          width={640}
          height={360}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-right opacity-45 saturate-125 transition-transform duration-500"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, var(--fy-card) 0%, color-mix(in srgb, var(--fy-card) 82%, transparent) 38%, color-mix(in srgb, var(--fy-card) 30%, transparent) 78%, transparent 100%)",
          }}
        />
      </div>

      {/* Ambient radial color glow */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-10 -top-10 size-40 rounded-full opacity-25 blur-2xl"
        style={{ backgroundColor: accent }}
      />

      {/* Top specular multi-color neon bar */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${
          dom ? dom.topLineCls : "from-[#00D4FF]/90 via-[#00E676]/80 to-[#B266FF]/60"
        }`}
      />

      {/* Left vertical glowing domain pillar */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-3 left-0 w-1.5 rounded-r-full ${dom.barCls}`}
        style={{ boxShadow: `0 0 12px ${accent}` }}
      />

      <div className="relative z-10 flex min-w-0 items-center gap-3.5 pl-1.5">
        {showMedallion && (
          <div
            className="jg-3d-tile grid size-12 shrink-0 place-items-center rounded-2xl border sm:size-14"
            style={
              {
                borderColor: `${accent}66`,
                background: `linear-gradient(145deg, ${accent}30, ${accent}0c)`,
                boxShadow: `inset 0 1.5px 0 rgba(255,255,255,0.22), 0 10px 22px -10px ${accent}66`,
              } as CSSProperties
            }
          >
            <img
              src={icon}
              alt=""
              width={44}
              height={44}
              decoding="async"
              className="jg-medallion-float size-9.5 select-none object-contain drop-shadow-md sm:size-11"
            />
          </div>
        )}
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <CyberLiveRadarGif label={dom.badgeLabel} accent={accent} />
          </div>
          <h1 className="truncate font-display text-base font-extrabold tracking-tight text-[var(--fy-fg)] drop-shadow-xs sm:text-xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs font-medium text-[var(--fy-fg-m)]">{subtitle}</p>
          )}
        </div>
      </div>

      {(badge || actions) && (
        <div className="relative z-10 flex flex-wrap items-center gap-2">
          {badge && (
            <span
              className="shrink-0 rounded-full border px-3 py-1 font-mono text-xs font-extrabold tabular-nums backdrop-blur-xs"
              style={
                {
                  borderColor: `${accent}66`,
                  backgroundColor: `${accent}20`,
                  color: accent,
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.16)`,
                } as CSSProperties
              }
            >
              {badge}
            </span>
          )}
          {actions}
        </div>
      )}
    </div>
  );
}
