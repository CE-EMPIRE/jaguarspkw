import type { ReactNode } from "react";
import { DOMAIN_STYLES, type DomainId } from "@/lib/domain-colors";

interface MedallionSectionHeaderProps {
  /** 3D medallion icon path (/icons/3d/*.webp or /brand/pos-ui/*.png) */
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
 * Color-coded Executive Workspace Header with 3D medallion badge & domain accent bar.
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
  const showMedallion = Boolean(
    icon && (icon.startsWith("/icons/3d/") || icon.startsWith("/brand/pos-ui/")),
  );
  const dom = domain ? DOMAIN_STYLES[domain] : null;

  return (
    <div
      id={id}
      className={`relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border px-3.5 py-3 sm:px-4 ${
        dom ? dom.headerSurfaceCls : "border-[var(--fy-border)] bg-[var(--fy-card)]"
      } ${className}`}
    >
      {dom && (
        <span
          aria-hidden="true"
          className={`absolute inset-y-2.5 left-0 w-1 rounded-r-full ${dom.barCls}`}
        />
      )}

      <div className="flex min-w-0 items-center gap-3 pl-1">
        {showMedallion && (
          <div
            className={`grid size-11 shrink-0 place-items-center rounded-xl border sm:size-12 ${
              dom ? dom.headerIconWrapCls : "border-[var(--fy-border)] bg-[var(--fy-muted)]"
            }`}
          >
            <img
              src={icon}
              alt=""
              width={40}
              height={40}
              decoding="async"
              className="size-9 select-none object-contain sm:size-10"
            />
          </div>
        )}
        <div className="min-w-0">
          {dom && (
            <div className="mb-0.5 flex items-center gap-1.5">
              <span className={`size-1.5 rounded-full ${dom.dotCls}`} aria-hidden="true" />
              <span className={`text-[10px] font-extrabold uppercase tracking-wider ${dom.textCls}`}>
                {dom.badgeLabel}
              </span>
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
              className={`shrink-0 rounded-full border px-3 py-1 font-mono text-xs font-bold ${
                dom ? dom.headerBadgeCls : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
              }`}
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
