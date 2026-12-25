import type { CSSProperties } from "react";

type LiveEmptyVariant = "ticket" | "member" | "stamp";

export interface StaffLiveEmptyProps {
  title: string;
  hint?: string;
  variant?: LiveEmptyVariant;
  tone?: "emerald" | "amber";
  rows?: number;
}

const ROWS_BY_VARIANT: Record<LiveEmptyVariant, number> = { ticket: 3, member: 3, stamp: 2 };

/**
 * Empty slots on the Instrument Frame never read as a hollow box: the panel
 * shows the silhouette of the rows that are about to arrive (recessed ghost
 * rows, a slow scan beam) behind the message, so an idle screen still looks
 * like a live instrument that is waiting — not a hole in the layout.
 */
export function StaffLiveEmpty({
  title,
  hint,
  variant = "ticket",
  tone = "emerald",
  rows,
}: StaffLiveEmptyProps) {
  const rowCount = rows ?? ROWS_BY_VARIANT[variant];
  return (
    <div className="sf-empty" data-variant={variant} data-tone={tone}>
      <div className="sf-empty-art" aria-hidden="true">
        {Array.from({ length: rowCount }, (_, i) => (
          <span key={i} className="sf-empty-row" style={{ "--i": i } as CSSProperties}>
            <span className="sf-empty-mark" />
            <span className="sf-empty-bar" />
            <span className="sf-empty-pill" />
          </span>
        ))}
        <span className="sf-empty-beam" />
      </div>
      <p className="sf-empty-copy">
        <span className="sf-empty-title">{title}</span>
        {hint && <span className="sf-empty-hint">{hint}</span>}
      </p>
    </div>
  );
}
