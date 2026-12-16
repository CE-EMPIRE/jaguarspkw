import { useState } from "react";
import { STAFF_CHANNELS, type StaffChannel } from "@/lib/staff-channels";
import type { LegacyOwnerView } from "@/lib/staff-views";

interface StaffChannelGridProps {
  activeView: LegacyOwnerView;
  activeChannelId?: string | null;
  onPick: (channel: StaffChannel) => void;
  onPrefetch?: (view?: LegacyOwnerView) => void;
}

/**
 * 3×2 color-coded channel tiles (POS · OCR · ตู้เซฟ · รายจ่าย · ต้ม · ประวัติ).
 * The active channel glows in its signature color; a pressed tile springs.
 */
export function StaffChannelGrid({ activeChannelId, onPick, onPrefetch }: StaffChannelGridProps) {
  const [pressed, setPressed] = useState<string | null>(null);

  return (
    <div id="staff-channel-grid" className="mt-3 grid shrink-0 grid-cols-3 gap-2" role="list" aria-label="6 ช่องทางหลัก">
      {STAFF_CHANNELS.map((c) => {
        const active = activeChannelId === c.id;
        return (
          <button
            key={c.id}
            type="button"
            role="listitem"
            data-channel={c.id}
            aria-current={active ? "true" : undefined}
            onPointerEnter={() => onPrefetch?.(c.targetView)}
            onPointerDown={() => setPressed(c.id)}
            onPointerUp={() => setPressed(null)}
            onPointerLeave={() => setPressed(null)}
            onClick={() => onPick(c)}
            style={{ ["--jg-ch" as string]: c.color }}
            className={`jg-channel-tile relative flex min-h-[76px] flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border px-1.5 py-2 text-center transition-transform duration-150 ${
              pressed === c.id ? "scale-95" : ""
            } ${active ? "jg-channel-active" : ""}`}
          >
            <span className="jg-channel-bar absolute inset-x-0 top-0 h-1" aria-hidden="true" />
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
          </button>
        );
      })}
    </div>
  );
}
