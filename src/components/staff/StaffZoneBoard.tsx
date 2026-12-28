import { useState } from "react";
import { StaffIcon } from "./StaffIcon";
import { playStaffSound, type StaffSoundEvent } from "@/lib/staffSound";
import { unlockSfx, useSfxMuted } from "@/lib/sfx";
import "@/styles/staff-tx-effects.css";

export type StaffZoneView = "pos" | "stock" | "orders";

const ZONES = [
  {
    key: "orders",
    heading: "Orders — คิวบิลและจัดส่ง",
    asset: "ui-list",
    view: "orders",
    color: "#00D4FF",
  },
  {
    key: "stock",
    heading: "Stock — เติมของ / นับจริง / ตัดเสีย",
    asset: "raw-bottles",
    view: "stock",
    color: "#00A651",
  },
] as const;

export interface StaffZoneBoardProps {
  /** Navigate to the real backoffice view after an action. */
  onNavigate: (view: StaffZoneView) => void;
  className?: string;
  /** One row of buttons without the zone cards (mobile overview). */
  compact?: boolean;
}

/**
 * Zone action cards for the /staff home. All zones are visible at once (no
 * top switcher). Actions play the Thai transaction sound and call
 * onNavigate; mute state stays in sync with the global sound settings.
 */
export function StaffZoneBoard({ onNavigate, className = "", compact = false }: StaffZoneBoardProps) {
  const [muted] = useSfxMuted();
  const [lastAction, setLastAction] = useState("พร้อมรับรายการ");

  const trigger = (event: StaffSoundEvent, note: string, view: StaffZoneView) => {
    unlockSfx();
    setLastAction(note);
    playStaffSound(event, { muted });
    onNavigate(view);
  };

  if (compact) {
    const base = "min-h-12 rounded-xl border px-2 text-[13px] font-bold transition active:scale-95";
    return (
      <div className={`grid grid-cols-3 gap-2 ${className}`.trim()} role="group" aria-label="งานออเดอร์และสต็อก">
        <button
          type="button"
          onClick={() => trigger("order_new", "รับออเดอร์เข้าคิวแล้ว", "orders")}
          className={`${base} border-[#00D4FF]/50 bg-[#00D4FF]/10 text-[#7DE8FF]`}
        >
          เปิดคิวออเดอร์
        </button>
        <button
          type="button"
          onClick={() => trigger("stock_add", "เติมสต็อกเรียบร้อย", "stock")}
          className={`${base} border-[#34D399]/50 bg-[#34D399]/10 text-[#6EE7B7]`}
        >
          เติมสต็อก
        </button>
        <button
          type="button"
          onClick={() => trigger("stock_waste", "ยืนยันตัดเสียแล้ว", "stock")}
          className={`${base} border-[#EF4444]/50 bg-[#EF4444]/10 text-red-200`}
        >
          ตัดเสีย
        </button>
      </div>
    );
  }

  return (
    <div className={`space-y-3 ${className}`.trim()}>
      <p aria-live="polite" className="text-xs font-medium text-[#94A3B8]">
        {lastAction}
      </p>
      {ZONES.map((z) => (
        <section
          key={z.key}
          className="staff-depth staff-anim-fade space-y-4 rounded-2xl border bg-[#0D1F10] p-4"
          style={{
            borderColor: `${z.color}59`,
            background: `linear-gradient(160deg, ${z.color}14 0%, #0D1F10 60%)`,
          }}
        >
          <div
            aria-hidden="true"
            className="h-1 w-full rounded-full"
            style={{ background: `linear-gradient(90deg, ${z.color}, transparent 75%)` }}
          />
          <div className="flex items-center gap-2">
            <StaffIcon assetName={z.asset} size="sm" />
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: z.color }} />
            <h2 className="text-base font-bold">{z.heading}</h2>
          </div>

          {z.key === "orders" && (
            <button
              type="button"
              onClick={() => trigger("order_new", "รับออเดอร์เข้าคิวแล้ว", "orders")}
              className="rounded-xl bg-[#00D4FF] px-4 py-2.5 text-sm font-extrabold text-[#050816] transition active:scale-95"
            >
              เปิดคิวออเดอร์
            </button>
          )}

          {z.key === "stock" && (
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => trigger("stock_add", "เติมสต็อกเรียบร้อย", "stock")}
                className="rounded-xl border border-[#00A651] bg-[#00A651] px-4 py-2.5 text-sm font-extrabold text-[#050816] transition active:scale-95"
              >
                เติมสต็อก
              </button>
              <button
                type="button"
                onClick={() => trigger("stock_waste", "ยืนยันตัดเสียแล้ว", "stock")}
                className="rounded-xl border border-[#EF4444] bg-[#EF4444]/20 px-4 py-2.5 text-sm font-bold text-red-200 transition active:scale-95"
              >
                ตัดเสีย
              </button>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

export default StaffZoneBoard;
