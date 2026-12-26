import { playStaffTxSound, type StaffTxCue } from "./staff-tx-sound";

/**
 * Staff transaction sound facade.
 * Thin adapter over src/lib/staff-tx-sound.ts so callers can use simple
 * event names; audio playback, Thai phrases and mute sync stay in one place.
 */

export type StaffSoundEvent =
  | "open_bill"
  | "paid"
  | "stock_add"
  | "stock_waste"
  | "order_new"
  | "lounge_alert";

const EVENT_CUE: Record<StaffSoundEvent, StaffTxCue> = {
  open_bill: "bill_open",
  paid: "payment",
  stock_add: "restock",
  stock_waste: "waste",
  order_new: "lounge_order",
  lounge_alert: "lounge_order",
};

/** Play the Thai chime + speech for a staff event. No-op when muted. */
export function playStaffSound(event: StaffSoundEvent, opts?: { muted?: boolean }): void {
  if (opts?.muted) return;
  playStaffTxSound(EVENT_CUE[event]);
}
