import { JaguarMiniIcon, type JaguarMiniIconSize } from "@/components/ui/jaguar-mini-icon";
import { JAGUAR_MINI_ICONS } from "@/lib/jaguar-mini-icons";
import { classifyOrderPayment } from "@/lib/sales-totals";

export type BillChannel = "cash" | "transfer" | "other" | "expense";

const CHANNEL_ICON = {
  cash: "tx-cash",
  transfer: "tx-qr",
  other: "tx-expense",
  expense: "tx-expense",
} as const;

const CHANNEL_LABEL: Record<BillChannel, string> = {
  cash: "เงินสด",
  transfer: "โอน",
  other: "อื่นๆ",
  expense: "รายจ่าย",
};

/**
 * Shared payment-channel mini icon for every bill list (dashboard recent bills,
 * grouped history, transaction history) so rows look consistent across pages.
 * Accepts either raw area text or a precomputed payment group.
 */
export function BillChannelIcon({
  area,
  group,
  size = "chip",
  className,
}: {
  area?: string | null;
  group?: BillChannel;
  size?: JaguarMiniIconSize;
  className?: string;
}) {
  const channel: BillChannel = group ?? classifyOrderPayment(area);
  const iconKey = CHANNEL_ICON[channel];
  return (
    <JaguarMiniIcon
      name={iconKey}
      src={JAGUAR_MINI_ICONS[iconKey]}
      size={size}
      className={className}
      alt={CHANNEL_LABEL[channel]}
    />
  );
}
