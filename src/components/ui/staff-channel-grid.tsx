import type { CSSProperties } from "react";
import { motion } from "motion/react";
import { STAFF_CHANNELS, type StaffChannel } from "@/lib/staff-channels";
import type { LegacyOwnerView } from "@/lib/staff-views";
import { sheetGridVariants, sheetItemVariants } from "@/components/ui/jaguar-bottom-action-sheet";

interface StaffChannelGridProps {
  activeView: LegacyOwnerView;
  activeChannelId?: string | null;
  onPick: (channel: StaffChannel) => void;
  onPrefetch?: (view?: LegacyOwnerView) => void;
}

/**
 * 2×3 (mobile 3×2) color-coded channel tiles (POS · OCR · ตู้เซฟ · รายจ่าย · ต้ม · ประวัติ).
 * Liquid-glass tiles cascade in at 35ms and spring to scale .96 on tap.
 */
export function StaffChannelGrid({ activeChannelId, onPick, onPrefetch }: StaffChannelGridProps) {
  return (
    <motion.div
      id="staff-channel-grid"
      className="mt-1 grid shrink-0 grid-cols-3 gap-2"
      role="list"
      aria-label="6 ช่องทางหลัก"
      variants={sheetGridVariants}
      initial="hidden"
      animate="show"
    >
      {STAFF_CHANNELS.map((c) => {
        const active = activeChannelId === c.id;
        return (
          <motion.button
            key={c.id}
            type="button"
            role="listitem"
            data-channel={c.id}
            aria-current={active ? "true" : undefined}
            variants={sheetItemVariants}
            whileTap={{ scale: 0.96 }}
            onPointerEnter={() => onPrefetch?.(c.targetView)}
            onClick={() => onPick(c)}
            style={{ ["--jg-ch" as string]: c.color } as CSSProperties}
            className={`jg-channel-tile jg-glass-tile relative flex min-h-[78px] flex-col items-center justify-center gap-1 overflow-hidden px-1.5 py-2 text-center ${
              active ? "jg-channel-active" : ""
            }`}
          >
            <span className="jg-channel-bar absolute inset-y-2.5 left-0 w-[3px] rounded-r-full" aria-hidden="true" />
            <img
              src={c.icon}
              alt=""
              aria-hidden="true"
              width={32}
              height={32}
              loading="lazy"
              decoding="async"
              className="size-8 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
            />
            <span className="text-[12px] font-black leading-tight">{c.label}</span>
            <span className="text-[10px] leading-tight opacity-70">{c.hint}</span>
          </motion.button>
        );
      })}
    </motion.div>
  );
}

export default StaffChannelGrid;
