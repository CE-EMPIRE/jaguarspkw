import { playStaffSound, type StaffSoundEvent } from "@/lib/staffSound";
import { unlockSfx, useSfxMuted } from "@/lib/sfx";
import "@/styles/staff-tx-effects.css";

export type StaffZoneView = "pos" | "stock" | "orders";

export interface StaffZoneBoardProps {
  /** Navigate to the real backoffice view after an action. */
  onNavigate: (view: StaffZoneView) => void;
  className?: string;
}

/**
 * Order and stock shortcuts for the /staff home, one row on every screen.
 * Plays the shop's sound and opens the workspace.
 */
export function StaffZoneBoard({ onNavigate, className = "" }: StaffZoneBoardProps) {
  const [muted] = useSfxMuted();

  const trigger = (event: StaffSoundEvent, view: StaffZoneView) => {
    unlockSfx();
    playStaffSound(event, { muted });
    onNavigate(view);
  };

  const base = "min-h-12 rounded-xl border px-2 text-[13px] font-bold transition active:scale-95";
  return (
    <div className={`grid grid-cols-3 gap-2 ${className}`.trim()} role="group" aria-label="งานออเดอร์และสต็อก">
      <button
        type="button"
        onClick={() => trigger("order_new", "orders")}
        className={`${base} border-[#00D4FF]/50 bg-[#00D4FF]/10 text-[#7DE8FF]`}
      >
        เปิดคิวออเดอร์
      </button>
      <button
        type="button"
        onClick={() => trigger("stock_add", "stock")}
        className={`${base} border-[#34D399]/50 bg-[#34D399]/10 text-[#6EE7B7]`}
      >
        เติมสต็อก
      </button>
      <button
        type="button"
        onClick={() => trigger("stock_waste", "stock")}
        className={`${base} border-[#EF4444]/50 bg-[#EF4444]/10 text-red-200`}
      >
        ตัดเสีย
      </button>
    </div>
  );
}

export default StaffZoneBoard;
