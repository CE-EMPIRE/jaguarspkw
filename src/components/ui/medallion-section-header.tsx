import { useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "@/components/staff/StaffLucide3DBridge";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { DOMAIN_STYLES, type DomainId } from "@/lib/domain-colors";
import { CyberLiveRadarGif } from "@/components/ui/cyber-motion-badges";
import { playSfx, unlockSfx } from "@/lib/sfx";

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
  /** Optional controlled collapse state */
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  className?: string;
  id?: string;
}

/**
 * JAGUAR SPK Sleek Compact 3D Workspace Header:
 * Refined compact proportions (no oversized vertical bloat), crystal-clear mini-icon pod,
 * domain-specific 3D artwork accent, and built-in quick collapse toggle for actions/subtitles.
 */
export function MedallionSectionHeader({
  icon,
  domain,
  title,
  subtitle,
  badge,
  actions,
  collapsed,
  onToggleCollapse,
  className = "",
  id,
}: MedallionSectionHeaderProps) {
  const showMedallion = Boolean(icon);
  const domKey: DomainId = domain ?? "sales";
  const dom = DOMAIN_STYLES[domKey];
  const accent = dom?.accentHex ?? "#00D4FF";
  const artSrc = BRAND_ASSETS.layouts_3d[domKey] ?? BRAND_ASSETS.layouts_3d.sales;
  const [localCompact, setLocalCompact] = useState(false);

  const isCollapsed = collapsed ?? localCompact;
  const canToggle = Boolean(onToggleCollapse || actions || subtitle);
  const handleToggle = () => {
    unlockSfx();
    playSfx("tap");
    if (onToggleCollapse) onToggleCollapse();
    else setLocalCompact((v) => !v);
  };

  return (
    <div
      id={id}
      data-smart-section={title.split(" (")[0].slice(0, 18)}
      className={`jg-pop-in jg-3d-banner relative flex flex-wrap items-center justify-between gap-2.5 border bg-[var(--fy-card)] px-3 py-2.5 sm:px-4 sm:py-3 ${className}`}
      style={
        {
          borderColor: `${accent}52`,
          boxShadow: `inset 0 1.5px 0 rgba(255,255,255,0.16), 0 14px 28px -16px ${accent}45`,
        } as CSSProperties
      }
    >
      {/* 3D Octane JAGUAR SPK Domain Artwork Layer (Right 52% panoramic depth) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-[56%] select-none overflow-hidden sm:w-[48%]"
      >
        <img
          src={artSrc}
          alt=""
          width={640}
          height={360}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-right opacity-40 saturate-125"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, var(--fy-card) 0%, color-mix(in srgb, var(--fy-card) 84%, transparent) 40%, color-mix(in srgb, var(--fy-card) 32%, transparent) 80%, transparent 100%)",
          }}
        />
      </div>

      {/* Top specular multi-color neon bar */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r ${
          dom ? dom.topLineCls : "from-[#00D4FF]/90 via-[#00E676]/80 to-[#B266FF]/60"
        }`}
      />

      {/* Left vertical glowing domain pillar */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-2.5 left-0 w-1 rounded-r-full ${dom.barCls}`}
        style={{ boxShadow: `0 0 10px ${accent}` }}
      />

      <div className="relative z-10 flex min-w-[11.5rem] flex-1 items-center gap-2.5 pl-1">
        {showMedallion && (
          <div
            className="jg-mini-icon-pod grid size-10 shrink-0 place-items-center rounded-xl border sm:size-11"
            style={{ borderColor: `${accent}70` } as CSSProperties}
          >
            <img
              src={icon}
              alt=""
              width={36}
              height={36}
              decoding="async"
              className="jg-mini-icon-img jg-medallion-float size-7.5 select-none object-contain sm:size-8.5"
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <CyberLiveRadarGif label={dom.badgeLabel} accent={accent} />
            {badge && (
              <span
                className="shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] font-extrabold tabular-nums"
                style={
                  {
                    borderColor: `${accent}66`,
                    backgroundColor: `${accent}1e`,
                    color: accent,
                  } as CSSProperties
                }
              >
                {badge}
              </span>
            )}
          </div>
          <h1 className="mt-0.5 truncate font-display text-sm font-extrabold tracking-tight text-[var(--fy-fg)] sm:text-base">
            {title}
          </h1>
          {subtitle && !isCollapsed && (
            <p className="truncate text-[11px] font-medium text-[var(--fy-fg-m)]">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="relative z-10 flex flex-wrap items-center gap-1.5">
        {!isCollapsed && actions}
        {canToggle && (
          <button
            type="button"
            onClick={handleToggle}
            aria-expanded={!isCollapsed}
            title={isCollapsed ? "กางหัวข้อและปุ่มลัด" : "ย่อหัวข้อให้กะทัดรัด"}
            className="jg-action-spring inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)]/90 px-2.5 text-[11px] font-bold text-[var(--fy-fg)]"
          >
            <span>{isCollapsed ? "กาง" : "ย่อ"}</span>
            {isCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
        )}
      </div>
    </div>
  );
}
