/**
 * Action FX bus — branded micro-celebrations fired on every completed transaction
 * (customer + staff). Pure module: the overlay (`ActionFxLayer`) listens for the
 * `jg-action-fx` window event; anything can call `fireActionFx(kind)`.
 *
 * `announceVoice()` maps each VoiceKind → FX automatically (works even when muted).
 */
import { BRAND_ASSETS } from "./brand-assets.ts";
import type { VoiceKind } from "./voice.ts";

export type ActionFxKind =
  | "addToCart"
  | "vipStamp"
  | "slipOcr"
  | "freeReward"
  | "posCheckout"
  | "shiftClose"
  | "lowStock"
  | "telegram"
  | "expense"
  | "vault"
  | "boil"
  | "orderSent"
  | "saved";

export const ACTION_FX_EVENT = "jg-action-fx";

export interface ActionFxMeta {
  label: string;
  color: string;
  icon: string;
  /** CSS animation class applied to the badge. */
  anim: string;
}

const ops = BRAND_ASSETS.ops_modern;
const master = BRAND_ASSETS.master_3d;

export const FX_META: Record<ActionFxKind, ActionFxMeta> = {
  addToCart: { label: "เพิ่มลงตะกร้าแล้ว", color: "#A6FF00", icon: master.bottle_red_1l, anim: "jg-fx-pulse" },
  vipStamp: { label: "ปั๊มแต้ม VIP แล้ว", color: "#FFC400", icon: master.crown_royal, anim: "jg-fx-ripple" },
  slipOcr: { label: "อ่านสลิปสำเร็จ", color: "#00A651", icon: master.scan_gun, anim: "jg-fx-scan" },
  freeReward: { label: "แลกของฟรีสำเร็จ", color: "#FFC400", icon: master.crown_royal, anim: "jg-fx-shimmer" },
  posCheckout: { label: "ชำระเงินเรียบร้อย", color: "#00A651", icon: master.pos_terminal, anim: "jg-fx-confirm" },
  shiftClose: { label: "ปิดกะ · ซีลเซฟแล้ว", color: "#FFC400", icon: master.safe_dial, anim: "jg-fx-seal" },
  lowStock: { label: "สินค้าใกล้หมด", color: "#FF5A5F", icon: master.bottle_amber_reserve, anim: "jg-fx-alert" },
  telegram: { label: "ส่งเข้า Telegram แล้ว", color: "#A6FF00", icon: master.telegram_plane, anim: "jg-fx-launch" },
  expense: { label: "ลงรายจ่ายเรียบร้อย", color: "#FF5A5F", icon: ops.expense_out, anim: "jg-fx-confirm" },
  vault: { label: "อัปเดตตู้เซฟแล้ว", color: "#FFC400", icon: master.safe_dial, anim: "jg-fx-seal" },
  boil: { label: "บันทึกการต้มแล้ว", color: "#FF9F1C", icon: master.brew_pot, anim: "jg-fx-confirm" },
  orderSent: { label: "ส่งออเดอร์แล้ว", color: "#A6FF00", icon: master.delivery_scooter, anim: "jg-fx-launch" },
  saved: { label: "บันทึกเรียบร้อย", color: "#00A651", icon: master.jar_3g, anim: "jg-fx-confirm" },
};

export function fxForVoice(kind: VoiceKind): ActionFxKind | null {
  switch (kind) {
    case "pos_sale":
    case "pos_staff_buy":
    case "pos_quota":
    case "pos_giveaway":
      return "posCheckout";
    case "pos_stamp_sale":
    case "stamp_added":
      return "vipStamp";
    case "pos_vip_reward":
    case "stamp_redeemed":
      return "freeReward";
    case "shift_closed":
      return "shiftClose";
    case "expense_saved":
    case "capital_saved":
    case "advance_saved":
      return "expense";
    case "vault_deposit":
    case "vault_withdraw":
      return "vault";
    case "boil_saved":
      return "boil";
    case "front_order_ok":
    case "order_new":
      return "orderSent";
    case "staff_welcome":
      return null;
    default:
      return "saved";
  }
}

export interface ActionFxDetail {
  kind: ActionFxKind;
  label?: string;
}

export function fireActionFx(kind: ActionFxKind | null | undefined, opts?: { label?: string }): void {
  if (!kind || typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent<ActionFxDetail>(ACTION_FX_EVENT, { detail: { kind, label: opts?.label } }));
  } catch {
    /* ignore */
  }
}
