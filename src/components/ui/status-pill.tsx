import type { CSSProperties } from "react";
import { Coins, Lock, Send, ShieldCheck } from "lucide-react";
import { STATUS_PILL_META, statusPillText, type StatusPillKind } from "@/lib/status-pill-meta";

interface StatusPillProps {
  status: StatusPillKind;
  count?: number;
  label?: string;
  size?: "sm" | "md";
  className?: string;
  id?: string;
}

/**
 * Capsule badge with a glowing rim — the 6 statuses of the 2026 Unified System.
 * Glow is a static box-shadow; only the leading dot animates (transform/opacity).
 */
export function StatusPill({ status, count, label, size = "sm", className = "", id }: StatusPillProps) {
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

  return (
    <span
      id={id}
      role="status"
      data-status={status}
      aria-label={`${meta.srLabel}${typeof count === "number" && count > 0 ? ` ${count} รายการ` : ""}`}
      className={`jg-pill ${size === "md" ? "jg-pill-md" : ""} ${className}`}
      style={{ "--jg-pill": meta.color } as CSSProperties}
    >
      <span className="jg-pill-icon">{icon}</span>
      <span className="jg-pill-text">{text}</span>
    </span>
  );
}
