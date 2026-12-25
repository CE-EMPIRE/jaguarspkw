/**
 * Shared Telegram Synchronization Matrix, Broadcast Presets, and Pure Helpers.
 * Safe to import in both client components and server functions.
 */

export interface TelegramNotifyMatrix {
  /** แจ้งเตือนเมื่อลูกค้าสั่งจองออเดอร์หน้าเว็บ (/) */
  notifyNewOrder: boolean;
  /** แจ้งเตือนเมื่อพนักงานขายหน้าร้าน POS (/staff) */
  notifyPosSale: boolean;
  /** แจ้งเตือนเมื่อลงรายจ่าย / พนักงานเบิกเงิน */
  notifyExpense: boolean;
  /** แจ้งเตือนเมื่อบันทึกต้มหม้อสมุนไพร & คำนวณต้นทุน */
  notifyBoilBatch: boolean;
  /** แจ้งเตือนเมื่อสต๊อกสินค้าใกล้หมดหรือหมด */
  notifyLowStock: boolean;
  /** แจ้งเตือนเมื่อปิดกะ & ตัดเงินเข้าตู้เซฟ */
  notifyShiftClose: boolean;
  /** แจ้งเตือนเมื่อลูกค้าแลกสิทธิ์ฟรี VIP 10 แถม 1 */
  notifyVipRedeem: boolean;
}

export const DEFAULT_TELEGRAM_NOTIFY_MATRIX: TelegramNotifyMatrix = {
  notifyNewOrder: true,
  notifyPosSale: true,
  notifyExpense: true,
  notifyBoilBatch: true,
  notifyLowStock: true,
  notifyShiftClose: true,
  notifyVipRedeem: true,
};

export const TELEGRAM_NOTIFY_SWITCHES: readonly {
  key: keyof TelegramNotifyMatrix;
  label: string;
  sub: string;
  accent: "emerald" | "cyan" | "rose" | "amber" | "gold" | "violet";
}[] = [
  {
    key: "notifyNewOrder",
    label: "ออเดอร์หน้าเว็บใหม่",
    sub: "ส่งการ์ดออเดอร์พร้อมปุ่มกดรับ/ส่งในแชททันที",
    accent: "cyan",
  },
  {
    key: "notifyPosSale",
    label: "บิลขายหน้าร้าน POS",
    sub: "ซิงก์สรุปบิลขายสด/โอน/โควต้าเข้ากลุ่มแบบไม่หน่วงหน้าจอ",
    accent: "emerald",
  },
  {
    key: "notifyExpense",
    label: "รายจ่าย & พนักงานเบิก",
    sub: "แจ้งเตือนทันทีเมื่อลงค่าน้ำแข็ง มิกเซอร์ ค่าของ หรือเบิกเงิน",
    accent: "rose",
  },
  {
    key: "notifyBoilBatch",
    label: "บันทึกต้มหม้อ & ต้นทุนขวด",
    sub: "รายงานจำนวนขวดที่ได้และต้นทุนต่อขวดเข้ากลุ่มหลังต้มเสร็จ",
    accent: "amber",
  },
  {
    key: "notifyLowStock",
    label: "สต๊อกใกล้หมด / ของหมด",
    sub: "ส่งการ์ดเตือนพร้อมปุ่มกดเติมสต๊อก +10 จากในแชทได้ทันที",
    accent: "gold",
  },
  {
    key: "notifyShiftClose",
    label: "ปิดกะ & ตัดยอดเข้าเซฟ",
    sub: "ส่งรายงานสรุปเงินสดนับจริง ส่วนต่าง และยอดตัดเข้าเซฟ",
    accent: "gold",
  },
  {
    key: "notifyVipRedeem",
    label: "แลกแต้มฟรี VIP 10 แถม 1",
    sub: "แจ้งเตือนเมื่อมีการใช้สิทธิ์แลกฟรีบัตรน้ำสมุนไพรหรือดอกคัดเกรด",
    accent: "violet",
  },
] as const;

export type TelegramBroadcastKind =
  | "today_card"
  | "pin_live"
  | "stock_card"
  | "vault_card"
  | "shift_brief"
  | "custom_announce";

export interface TelegramActivityItem {
  id: string;
  kind: "sale" | "order" | "expense" | "stock" | "slip" | "system";
  source: "telegram" | "web";
  title: string;
  detail: string;
  amount: number | null;
  at: string;
}

export function normalizeTelegramNotifyMatrix(raw: unknown): TelegramNotifyMatrix {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_TELEGRAM_NOTIFY_MATRIX };
  }
  const obj = raw as Partial<Record<keyof TelegramNotifyMatrix, unknown>>;
  const boolOr = (val: unknown, fallback: boolean): boolean =>
    typeof val === "boolean" ? val : fallback;

  return {
    notifyNewOrder: boolOr(obj.notifyNewOrder, DEFAULT_TELEGRAM_NOTIFY_MATRIX.notifyNewOrder),
    notifyPosSale: boolOr(obj.notifyPosSale, DEFAULT_TELEGRAM_NOTIFY_MATRIX.notifyPosSale),
    notifyExpense: boolOr(obj.notifyExpense, DEFAULT_TELEGRAM_NOTIFY_MATRIX.notifyExpense),
    notifyBoilBatch: boolOr(obj.notifyBoilBatch, DEFAULT_TELEGRAM_NOTIFY_MATRIX.notifyBoilBatch),
    notifyLowStock: boolOr(obj.notifyLowStock, DEFAULT_TELEGRAM_NOTIFY_MATRIX.notifyLowStock),
    notifyShiftClose: boolOr(obj.notifyShiftClose, DEFAULT_TELEGRAM_NOTIFY_MATRIX.notifyShiftClose),
    notifyVipRedeem: boolOr(obj.notifyVipRedeem, DEFAULT_TELEGRAM_NOTIFY_MATRIX.notifyVipRedeem),
  };
}

export function parseTelegramNotifyMatrixJson(jsonStr: string | null | undefined): TelegramNotifyMatrix {
  if (!jsonStr) return normalizeTelegramNotifyMatrix(null);
  try {
    return normalizeTelegramNotifyMatrix(JSON.parse(jsonStr));
  } catch {
    return normalizeTelegramNotifyMatrix(null);
  }
}

/** Validate standard BotFather token format (`123456789:AA...`). */
export function isValidTelegramBotToken(raw: string): boolean {
  const trimmed = raw.trim();
  return /^\d{6,14}:[A-Za-z0-9_-]{24,80}$/.test(trimmed);
}

/** Build official Telegram deep link for 1-tap staff chat pairing. */
export function buildTelegramDeepLink(username: string | null | undefined, startParam = "connect"): string | null {
  const clean = (username ?? "").trim().replace(/^@+/, "");
  if (!clean || !/^[A-Za-z0-9_]{4,64}$/.test(clean)) return null;
  const param = startParam.trim().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
  return param ? `https://t.me/${clean}?start=${param}` : `https://t.me/${clean}`;
}

/** Mask a bot token safely for display clues (never expose raw secret). */
export function maskBotTokenPreview(raw: string | null | undefined): string | null {
  const t = (raw ?? "").trim();
  if (!t) return null;
  const colonIdx = t.indexOf(":");
  if (colonIdx <= 0) return "••••••••";
  const prefix = t.slice(0, Math.min(colonIdx, 10));
  const tail = t.slice(-4);
  return `${prefix}:••••••••${tail}`;
}
