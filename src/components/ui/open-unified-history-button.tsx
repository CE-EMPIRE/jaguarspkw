import { ArrowUpRight } from "@/components/staff/StaffLucide3DBridge";
import {
  getHistoryCategoryMeta,
  requestOpenUnifiedHistory,
  type HistoryCategoryId,
} from "@/lib/history-hub";
import { playSfx, unlockSfx } from "@/lib/sfx";
import type { LegacyOwnerView } from "@/lib/staff-views";

/**
 * Tiny standalone "open in unified history" chip.
 * Kept out of `unified-history-hub.tsx` so panels can render it without
 * pulling the whole (lazy-loaded) history workspace into their chunk.
 */
export function OpenUnifiedHistoryButton({
  category,
  label = "ดูในเมนูประวัติรวม",
  onClickOpen,
  onViewChange,
  id,
  className = "",
}: {
  category: HistoryCategoryId;
  label?: string;
  onClickOpen?: () => void;
  onViewChange?: (v: LegacyOwnerView) => void;
  id?: string;
  className?: string;
}) {
  const meta = getHistoryCategoryMeta(category);
  return (
    <button
      id={id}
      type="button"
      onClick={() => {
        unlockSfx();
        playSfx("tap");
        if (onClickOpen) {
          onClickOpen();
        } else {
          requestOpenUnifiedHistory(category, onViewChange);
        }
      }}
      className={`inline-flex h-7.5 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-extrabold text-[var(--fy-fg)] transition hover:brightness-110 active:scale-95 ${className}`}
      style={{
        borderColor: `${meta.accentHex}66`,
        background: `${meta.accentHex}1A`,
      }}
    >
      <img
        src={meta.iconSrc}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-3.5 w-3.5 object-contain"
      />
      <span>{label}</span>
      <ArrowUpRight className="h-3 w-3" style={{ color: meta.accentHex }} />
    </button>
  );
}
