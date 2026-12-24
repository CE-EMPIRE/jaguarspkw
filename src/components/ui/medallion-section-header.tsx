import { useState, type CSSProperties } from "react";
import { ChevronDown, ChevronUp } from "./staff-svg-controls";
import type { ReactNode } from "react";
import { DOMAIN_STYLES, type DomainId } from "@/lib/domain-colors";
import { playSfx, unlockSfx } from "@/lib/sfx";

interface MedallionSectionHeaderProps {
  /** Section icon path (/assets/*, /icons/*, /brand/*) */
  icon?: string;
  /** Semantic dashboard domain for the icon tint */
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
 * Workspace section header — Flow v5.
 * One calm row: tinted icon well, title + subtitle, badge and page actions.
 * The workspace accent only tints the icon well so panels stay legible.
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
  const dom = DOMAIN_STYLES[domain ?? "sales"];
  const accent = dom?.accentHex ?? "#0F8A5F";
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
      className={`sf-section ${className}`.trim()}
      style={{ "--sf-accent": accent } as CSSProperties}
    >
      {icon && (
        <span className="sf-section-icon" aria-hidden="true">
          <img src={icon} alt="" width={30} height={30} loading="lazy" decoding="async" />
        </span>
      )}

      <div className="sf-section-text">
        <h2 className="sf-section-title">{title}</h2>
        {subtitle && !isCollapsed && <p className="sf-section-sub">{subtitle}</p>}
      </div>

      <div className="sf-section-side">
        {badge && <span className="sf-section-badge">{badge}</span>}
        {!isCollapsed && actions}
        {canToggle && (
          <button
            type="button"
            onClick={handleToggle}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? `กางรายละเอียด ${title}` : `ย่อรายละเอียด ${title}`}
            title={isCollapsed ? "กางหัวข้อและปุ่มลัด" : "ย่อหัวข้อให้กะทัดรัด"}
            className="sf-section-toggle"
          >
            {isCollapsed ? (
              <ChevronDown size={15} aria-hidden="true" />
            ) : (
              <ChevronUp size={15} aria-hidden="true" />
            )}
            <span>{isCollapsed ? "กาง" : "ย่อ"}</span>
          </button>
        )}
      </div>
    </div>
  );
}

export default MedallionSectionHeader;
