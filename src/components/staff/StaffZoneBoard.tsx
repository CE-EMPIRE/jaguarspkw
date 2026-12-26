import { useState } from "react";
import { StaffIcon } from "./StaffIcon";
import { playStaffSound, type StaffSoundEvent } from "@/lib/staffSound";
import { unlockSfx, useSfxMuted } from "@/lib/sfx";
import "@/styles/staff-tx-effects.css";

export type StaffZoneView = "pos" | "stock" | "orders";
type ZoneKey = "pos" | "stock" | "orders" | "lounge";

const ZONES: Array<{
  key: ZoneKey;
  title: string;
  badge: string;
  asset: string;
  view: StaffZoneView;
  color: string;
}> = [
  { key: "pos", title: "POS", badge: "POS", asset: "ui-ledger", view: "pos", color: "#A6FF00" },
  { key: "orders", title: "Orders", badge: "ORD", asset: "ui-list", view: "orders", color: "#00D4FF" },
  { key: "stock", title: "Stock", badge: "STK", asset: "raw-bottles", view: "stock", color: "#00A651" },
  { key: "lounge", title: "เลานจ์", badge: "VIP", asset: "ui-crown", view: "orders", color: "#FFC400" },
];

export interface StaffZoneBoardProps {
  /** Navigate to the real backoffice view after an action. */
  onNavigate: (view: StaffZoneView) => void;
  className?: string;
}

/**
 * Zone switcher + per-zone actions for the /staff home. Actions play the
 * Thai transaction sound and call onNavigate; mute state stays in sync
 * with the global staff sound settings.
 */
export function StaffZoneBoard({ onNavigate, className = "" }: StaffZoneBoardProps) {
  const [activeZone, setActiveZone] = useState<ZoneKey>("pos");
  const [muted] = useSfxMuted();
  const [lastAction, setLastAction] = useState("พร้อมรับรายการ");

  const trigger = (event: StaffSoundEvent, note: string, view: StaffZoneView) => {
    unlockSfx();
    setLastAction(note);
    playStaffSound(event, { muted });
    onNavigate(view);
  };

  const activeZoneMeta = ZONES.find((z) => z.key === activeZone) ?? ZONES[0];

  return (
    <div className={`space-y-3 ${className}`.trim()}>
      <nav aria-label="เลือกโซนงาน" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {ZONES.map((z) => {
          const active = activeZone === z.key;
          return (
            <button
              key={z.key}
              type="button"
              onClick={() => setActiveZone(z.key)}
              aria-pressed={active}
              style={
                active
                  ? { backgroundColor: z.color, borderColor: z.color, color: "#050816" }
                  : { borderColor: `${z.color}59` }
              }
              className={`staff-hover-lift flex items-center gap-2.5 rounded-2xl border bg-[#0D1F10] px-3.5 py-3 text-left font-bold transition active:scale-95 ${
                active ? "" : "text-white hover:brightness-110"
              }`}
            >
              <StaffIcon assetName={z.asset} label={z.badge} variant={active ? "solid" : "gold"} size="sm" />
              <span className="text-sm">{z.title}</span>
            </button>
          );
        })}
      </nav>

      <p aria-live="polite" className="text-xs font-medium text-[#94A3B8]">
        {lastAction}
      </p>

      <section
        key={activeZone}
        className="staff-depth staff-anim-fade space-y-4 rounded-2xl border bg-[#0D1F10] p-4"
        style={{
          borderColor: `${activeZoneMeta.color}59`,
          background: `linear-gradient(160deg, ${activeZoneMeta.color}14 0%, #0D1F10 60%)`,
        }}
      >
        <div
          aria-hidden="true"
          className="h-1 w-full rounded-full"
          style={{
            background: `linear-gradient(90deg, ${activeZoneMeta.color}, transparent 75%)`,
          }}
        />

        {activeZone === "pos" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <StaffIcon assetName="ui-plus" label="+" variant="neon" size="sm" />
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-black"
                style={{ backgroundColor: activeZoneMeta.color, color: "#050816" }}
              >
                {activeZoneMeta.badge}
              </span>
              <h2 className="text-base font-bold">POS — เปิดบิลและรับชำระ</h2>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => trigger("open_bill", "เปิดบิลใหม่แล้ว", "pos")}
                className="rounded-xl bg-[#A6FF00] px-4 py-2.5 text-sm font-extrabold text-[#050816] transition active:scale-95"
              >
                + เปิดบิล
              </button>
              <button
                type="button"
                onClick={() => trigger("paid", "รับชำระเรียบร้อย", "pos")}
                className="rounded-xl bg-[#00A651] px-4 py-2.5 text-sm font-bold text-white transition active:scale-95"
              >
                รับชำระเงิน
              </button>
            </div>
          </div>
        )}

        {activeZone === "orders" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <StaffIcon assetName="ui-qr-scan" label="ORD" variant="neon" size="sm" />
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-black"
                style={{ backgroundColor: activeZoneMeta.color, color: "#050816" }}
              >
                {activeZoneMeta.badge}
              </span>
              <h2 className="text-base font-bold">Orders — คิวบิลและจัดส่ง</h2>
            </div>
            <button
              type="button"
              onClick={() => trigger("order_new", "รับออเดอร์เข้าคิวแล้ว", "orders")}
              className="rounded-xl bg-[#00D4FF] px-4 py-2.5 text-sm font-extrabold text-[#050816] transition active:scale-95"
            >
              เปิดคิวออเดอร์
            </button>
          </div>
        )}

        {activeZone === "stock" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <StaffIcon assetName="raw-bottles" label="STK" variant="solid" size="sm" />
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-black"
                style={{ backgroundColor: activeZoneMeta.color, color: "#050816" }}
              >
                {activeZoneMeta.badge}
              </span>
              <h2 className="text-base font-bold">Stock — เติมของ / นับจริง / ตัดเสีย</h2>
            </div>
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
          </div>
        )}

        {activeZone === "lounge" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <StaffIcon assetName="ui-crown" label="VIP" variant="gold" size="sm" />
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-black"
                style={{ backgroundColor: activeZoneMeta.color, color: "#050816" }}
              >
                {activeZoneMeta.badge}
              </span>
              <h2 className="text-base font-bold">เลานจ์ — โซน VIP & เรียกบริการ</h2>
            </div>
            <button
              type="button"
              onClick={() => trigger("lounge_alert", "แจ้งเตือนออเดอร์เลานจ์แล้ว", "orders")}
              className="rounded-xl bg-[#FFC400] px-4 py-2.5 text-sm font-extrabold text-[#050816] transition active:scale-95"
            >
              เรียกบริการเลานจ์
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

export default StaffZoneBoard;
