import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { StaffIcon } from "./StaffIcon";
import { playStaffSound, type StaffSoundEvent } from "@/lib/staffSound";
import { unlockSfx, useSfxMuted } from "@/lib/sfx";
import "@/styles/staff-tx-effects.css";

type ZoneKey = "pos" | "stock" | "orders" | "lounge";
type StaffView = "pos" | "stock" | "orders";

const ZONES: Array<{
  key: ZoneKey;
  title: string;
  badge: string;
  asset: string;
  view: StaffView;
  color: string;
}> = [
  { key: "pos", title: "POS", badge: "POS", asset: "ui-ledger", view: "pos", color: "#A6FF00" },
  { key: "orders", title: "Orders", badge: "ORD", asset: "ui-list", view: "orders", color: "#00D4FF" },
  { key: "stock", title: "Stock", badge: "STK", asset: "raw-bottles", view: "stock", color: "#00A651" },
  { key: "lounge", title: "เลานจ์", badge: "VIP", asset: "ui-crown", view: "orders", color: "#FFC400" },
];

/**
 * Themed staff zones shell (/staff-zones): zone switcher + per-zone actions.
 * Actions play the Thai transaction sound and navigate to the real backoffice
 * view; the sound toggle stays in sync with the global staff sound settings.
 */
export function StaffZonesShell() {
  const navigate = useNavigate();
  const [activeZone, setActiveZone] = useState<ZoneKey>("pos");
  const [muted, toggleMuted] = useSfxMuted();
  const [lastAction, setLastAction] = useState("พร้อมรับรายการ");

  const trigger = (event: StaffSoundEvent, note: string, view: StaffView) => {
    unlockSfx();
    setLastAction(note);
    playStaffSound(event, { muted });
    void navigate({ to: "/staff", search: { view } });
  };

  const activeZoneMeta = ZONES.find((z) => z.key === activeZone) ?? ZONES[0];

  return (
    <div className="min-h-screen bg-[#050816] p-4 text-white space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#00A651]/35 bg-[#0B1220] px-4 py-3">
        <div className="flex items-center gap-3">
          <StaffIcon assetName="ui-crown" label="SPK" variant="gold" size="lg" />
          <div>
            <h1 className="text-base font-black tracking-wide text-white">JAGUAR SPK • STAFF</h1>
            <p className="text-xs text-[#94A3B8]">{lastAction}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            unlockSfx();
            toggleMuted();
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-[#FFC400]/40 bg-[#0D1F10] px-3.5 py-2 text-xs font-bold text-[#FFC400] transition active:scale-95"
          aria-pressed={!muted}
        >
          <StaffIcon assetName="ui-sound" label={muted ? "OFF" : "TH"} variant="gold" size="xs" />
          {muted ? "ปิดเสียงไทย" : "เสียงไทยเปิดอยู่"}
        </button>
      </header>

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

      <section
        key={activeZone}
        className="staff-depth staff-anim-fade space-y-4 rounded-2xl border bg-[#0D1F10] p-4"
        style={{ borderColor: `${activeZoneMeta.color}59` }}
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
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: activeZoneMeta.color }} />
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

        {activeZone === "stock" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <StaffIcon assetName="raw-bottles" label="STK" variant="solid" size="sm" />
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: activeZoneMeta.color }} />
              <h2 className="text-base font-bold">Stock — เติมของ / นับจริง / ตัดเสีย</h2>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => trigger("stock_add", "เติมสต็อกเรียบร้อย", "stock")}
                className="rounded-xl border border-[#00A651] bg-[#00A651]/25 px-4 py-2.5 text-sm font-bold text-[#A6FF00] transition active:scale-95"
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

        {activeZone === "orders" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <StaffIcon assetName="ui-qr-scan" label="ORD" variant="neon" size="sm" />
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: activeZoneMeta.color }} />
              <h2 className="text-base font-bold">Orders — คิวบิลและจัดส่ง</h2>
            </div>
            <button
              type="button"
              onClick={() => trigger("order_new", "รับออเดอร์เข้าคิวแล้ว", "orders")}
              className="rounded-xl bg-[#A6FF00] px-4 py-2.5 text-sm font-extrabold text-[#050816] transition active:scale-95"
            >
              เปิดคิวออเดอร์
            </button>
          </div>
        )}

        {activeZone === "lounge" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <StaffIcon assetName="ui-crown" label="VIP" variant="gold" size="sm" />
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: activeZoneMeta.color }} />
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

export default StaffZonesShell;
