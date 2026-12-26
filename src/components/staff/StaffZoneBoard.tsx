import { useState, type CSSProperties } from "react";
import { StaffIcon } from "./StaffIcon";
import { playStaffSound, type StaffSoundEvent } from "@/lib/staffSound";
import { unlockSfx, useSfxMuted } from "@/lib/sfx";
import "@/styles/staff-tx-effects.css";

export type StaffZoneView = "pos" | "stock" | "orders";

const ZONES = [
  {
    key: "pos",
    heading: "POS — เปิดบิลและรับชำระ",
    asset: "ui-ledger",
    view: "pos",
    color: "#A6FF00",
  },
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
}

/**
 * Zone action cards for the /staff home. All zones are visible at once (no
 * top switcher). Actions play the Thai transaction sound and call
 * onNavigate; mute state stays in sync with the global sound settings.
 */
export function StaffZoneBoard({ onNavigate, className = "" }: StaffZoneBoardProps) {
  const [muted] = useSfxMuted();
  const [lastAction, setLastAction] = useState("พร้อมรับรายการ");

  const trigger = (event: StaffSoundEvent, note: string, view: StaffZoneView) => {
    unlockSfx();
    setLastAction(note);
    playStaffSound(event, { muted });
    onNavigate(view);
  };

  return (
    <div className={`space-y-3 ${className}`.trim()}>
      <p aria-live="polite" className="text-xs font-medium text-[#94A3B8]">
        {lastAction}
      </p>
      {ZONES.map((z) => (
        <section
          key={z.key}
          className="staff-glass-card staff-depth staff-anim-fade space-y-4 rounded-2xl p-4"
          style={
            {
              "--glass-accent": `${z.color}73`,
              "--glass-glow": `${z.color}59`,
            } as CSSProperties
          }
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

          {z.key === "pos" && (
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => trigger("open_bill", "เปิดบิลใหม่แล้ว", "pos")}
                className="staff-glossy-btn rounded-xl bg-[#A6FF00] px-4 py-2.5 text-sm font-extrabold text-[#050816] transition active:scale-95"
              >
                + เปิดบิล
              </button>
              <button
                type="button"
                onClick={() => trigger("paid", "รับชำระเรียบร้อย", "pos")}
                className="staff-glossy-btn rounded-xl bg-[#00A651] px-4 py-2.5 text-sm font-bold text-white transition active:scale-95"
              >
                รับชำระเงิน
              </button>
            </div>
          )}

          {z.key === "orders" && (
            <button
              type="button"
              onClick={() => trigger("order_new", "รับออเดอร์เข้าคิวแล้ว", "orders")}
              className="staff-glossy-btn rounded-xl bg-[#00D4FF] px-4 py-2.5 text-sm font-extrabold text-[#050816] transition active:scale-95"
            >
              เปิดคิวออเดอร์
            </button>
          )}

          {z.key === "stock" && (
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => trigger("stock_add", "เติมสต็อกเรียบร้อย", "stock")}
                className="staff-glossy-btn rounded-xl border border-[#00A651] bg-[#00A651] px-4 py-2.5 text-sm font-extrabold text-[#050816] transition active:scale-95"
              >
                เติมสต็อก
              </button>
              <button
                type="button"
                onClick={() => trigger("stock_waste", "ยืนยันตัดเสียแล้ว", "stock")}
                className="staff-glossy-btn rounded-xl border border-[#EF4444] bg-[#EF4444]/20 px-4 py-2.5 text-sm font-bold text-red-200 transition active:scale-95"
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
