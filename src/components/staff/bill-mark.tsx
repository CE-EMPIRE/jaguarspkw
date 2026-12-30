import { ArrowUpRight, Banknote, Ban, FlaskConical, Gift, MoonStar, QrCode, type LucideIcon } from "lucide-react";
import type { BillHistoryBucketId } from "@/lib/bill-history-groups";

export type BillMarkKind = BillHistoryBucketId | "void";

const MARKS: Record<BillMarkKind, { icon: LucideIcon; label: string }> = {
  cash: { icon: Banknote, label: "เงินสด" },
  qr: { icon: QrCode, label: "โอน QR" },
  beverage: { icon: Banknote, label: "ขาย" },
  expense: { icon: ArrowUpRight, label: "รายจ่าย" },
  shift: { icon: MoonStar, label: "ปิดกะ" },
  stock_boil: { icon: FlaskConical, label: "สต็อก" },
  other: { icon: Gift, label: "อื่นๆ" },
  void: { icon: Ban, label: "ยกเลิก" },
};

/**
 * Says what kind of bill this is by colour, symbol and word together, so it
 * reads at a glance and still works without colour.
 */
export function BillMark({ kind, size = 22 }: { kind: BillMarkKind; size?: number }) {
  const { icon: Icon, label } = MARKS[kind];
  return (
    <span className="bm-mark" data-bill={kind}>
      <Icon size={size} strokeWidth={2.2} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
