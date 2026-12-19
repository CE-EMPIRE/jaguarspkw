/**
 * 2026 Unified System — the 6 capsule status badges used across `/` and `/staff`.
 * Pure data so it can be unit-tested and reused by any surface.
 */
export type StatusPillKind = "live" | "ocr" | "lowstock" | "drawer" | "telegram" | "pin" | "syncing" | "sync-error";

export interface StatusPillMeta {
  kind: StatusPillKind;
  /** Uppercase English label shown in the capsule. */
  label: string;
  /** Thai screen-reader description. */
  srLabel: string;
  /** Border / glow / icon colour. */
  color: string;
  /** Semantic tone from the 6-colour system. */
  tone: "green" | "blue" | "gold" | "red" | "purple" | "silver";
  /** Whether the leading dot pulses (transform/opacity only). */
  pulse: boolean;
}

export const STATUS_PILL_META: Record<StatusPillKind, StatusPillMeta> = {
  live: { kind: "live", label: "LIVE SYNC", srLabel: "ซิงก์ข้อมูลสด", color: "#16A36A", tone: "green", pulse: true },
  ocr: { kind: "ocr", label: "OCR VERIFIED", srLabel: "อ่านสลิปยืนยันแล้ว", color: "#16A36A", tone: "green", pulse: false },
  lowstock: { kind: "lowstock", label: "LOW STOCK", srLabel: "สต๊อกใกล้หมด", color: "#EF4444", tone: "red", pulse: true },
  drawer: { kind: "drawer", label: "DRAWER BALANCED", srLabel: "ลิ้นชักเงินสดตรงยอด", color: "#E0B85A", tone: "gold", pulse: false },
  telegram: { kind: "telegram", label: "TELEGRAM SENT", srLabel: "ส่งเข้า Telegram แล้ว", color: "#16A36A", tone: "green", pulse: false },
  pin: { kind: "pin", label: "PIN LOCKED", srLabel: "ล็อกด้วย PIN", color: "#E0B85A", tone: "gold", pulse: false },
  syncing: { kind: "syncing", label: "SYNCING…", srLabel: "กำลังซิงก์ข้อมูล", color: "#E0B85A", tone: "gold", pulse: true },
  "sync-error": { kind: "sync-error", label: "SYNC ERROR", srLabel: "ซิงก์ข้อมูลล้มเหลว แตะเพื่อลองใหม่", color: "#EF4444", tone: "red", pulse: true },
};

/** Visible capsule text, e.g. `LOW STOCK (3)`. Count is only appended when > 0. */
export function statusPillText(kind: StatusPillKind, count?: number, label?: string): string {
  const base = label ?? STATUS_PILL_META[kind].label;
  return typeof count === "number" && count > 0 ? `${base} (${count})` : base;
}
