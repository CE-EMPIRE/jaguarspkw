import type { CSSProperties, ReactNode } from "react";
import { DOMAIN_STYLES, type DomainId } from "@/lib/domain-colors";
import { CyberLiveRadarGif } from "@/components/ui/cyber-motion-badges";

interface MedallionSectionHeaderProps {
  /** Medallion icon path (/assets/*, /icons/*, /brand/*) */
  icon?: string;
  /** Semantic dashboard domain for color-coding header bar, icon frame & badge */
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
 * Color-coded Executive Workspace Header with 3D floating medallion,
 * vibrant domain top-accent bar, animated live radar pulse, and dual-theme contrast.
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
  const dom = domain ? DOMAIN_STYLES[domain] : null;
  const accent = dom?.accentHex ?? "#00D4FF";

  return (
    <div
      id={id}
      className={`jg-pop-in relative flex flex-wrap items-center justify-between gap-3.5 overflow-hidden rounded-2xl border bg-[var(--fy-card)] px-4 py-3.5 sm:px-5 sm:py-4 ${className}`}
      style={{ borderColor: `${accent}3d` } as CSSProperties}
    >
      {/* Top specular color bar */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r ${
          dom ? dom.topLineCls : "from-[#00D4FF]/90 via-[#00E676]/80 to-[#B266FF]/60"
        }`}
      />

      {dom && (
        <span
          aria-hidden="true"
          className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${dom.barCls}`}
        />
      )}

      <div className="flex min-w-0 items-center gap-3.5 pl-1">
        {showMedallion && (
          <div
            className="grid size-12 shrink-0 place-items-center rounded-2xl border shadow-sm sm:size-13"
            style={
              {
                borderColor: `${accent}4d`,
                background: `linear-gradient(145deg, ${accent}24, ${accent}0a)`,
              } as CSSProperties
            }
          >
            <img
              src={icon}
              alt=""
              width={42}
              height={42}
              decoding="async"
              className="jg-medallion-float size-9.5 select-none object-contain drop-shadow-sm sm:size-10.5"
            />
          </div>
        )}
        <div className="min-w-0">
          {dom && (
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <CyberLiveRadarGif label={dom.badgeLabel} accent={accent} />
            </div>
          )}
          <h1 className="truncate font-display text-base font-extrabold tracking-tight text-[var(--fy-fg)] sm:text-xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-[var(--fy-fg-m)]">{subtitle}</p>
          )}
        </div>
      </div>

      {(badge || actions) && (
        <div className="flex flex-wrap items-center gap-2">
          {badge && (
            <span
              className="shrink-0 rounded-full border px-3 py-1 font-mono text-xs font-extrabold tabular-nums"
              style={
                {
                  borderColor: `${accent}55`,
                  backgroundColor: `${accent}17`,
                  color: accent,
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
