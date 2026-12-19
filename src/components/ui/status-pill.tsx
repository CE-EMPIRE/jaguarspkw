import type { CSSProperties } from "react";
import { Coins, Lock, Send, ShieldCheck } from "@/components/staff/StaffLucide3DBridge";
import { STATUS_PILL_META, statusPillText, type StatusPillKind } from "@/lib/status-pill-meta";

interface StatusPillProps {
  status: StatusPillKind;
  count?: number;
  label?: string;
  size?: "sm" | "md";
  className?: string;
  id?: string;
  /** When set, the pill becomes a button (e.g. tap-to-retry on sync errors). */
  onClick?: () => void;
}

/**
 * Capsule badge with a glowing rim — the statuses of the 2026 Unified System.
 * Glow is a static box-shadow; only the leading dot animates (transform/opacity).
 */
export function StatusPill({ status, count, label, size = "sm", className = "", id, onClick }: StatusPillProps) {
  const meta = STATUS_PILL_META[status];
  const text = statusPillText(status, count, label);
  const iconSize = size === "sm" ? 11 : 13;
  const icon =
    status === "ocr" ? (
      <ShieldCheck size={iconSize} strokeWidth={2.6} aria-hidden="true" />
    ) : status === "drawer" ? (
      <Coins size={iconSize} strokeWidth={2.6} aria-hidden="true" />
    ) : status === "telegram" ? (
      <Send size={iconSize} strokeWidth={2.6} aria-hidden="true" />
    ) : status === "pin" ? (
      <Lock size={iconSize} strokeWidth={2.6} aria-hidden="true" />
    ) : (
      <span className={`jg-pill-dot ${meta.pulse ? "is-pulse" : ""}`} aria-hidden="true" />
    );

  const ariaLabel = `${meta.srLabel}${typeof count === "number" && count > 0 ? ` ${count} รายการ` : ""}`;
  const classes = `jg-pill ${size === "md" ? "jg-pill-md" : ""} ${className}`.trim();
  const style = { "--jg-pill": meta.color } as CSSProperties;
  const content = (
    <>
      <span className="jg-pill-icon">{icon}</span>
      <span className="jg-pill-text">{text}</span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        id={id}
        onClick={onClick}
        aria-label={ariaLabel}
        data-status={status}
        className={`${classes} cursor-pointer`}
        style={style}
      >
        {content}
      </button>
    );
  }

  return (
    <span id={id} role="status" data-status={status} aria-label={ariaLabel} className={classes} style={style}>
      {content}
    </span>
  );
}
