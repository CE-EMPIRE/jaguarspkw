import { ClipboardList, House, LayoutGrid, Lock, Receipt, type LucideIcon } from "lucide-react";

export type StaffNavIconName = "dash" | "orders" | "pos" | "shift" | "menu";

const NAV_ICONS: Record<StaffNavIconName, LucideIcon> = {
  dash: House,
  orders: ClipboardList,
  pos: Receipt,
  shift: Lock,
  menu: LayoutGrid,
};

/** One outline icon set for the five main tabs, shared by the phone dock and the desktop tab rail. */
export function StaffNavIcon({ name, size = 24 }: { name: StaffNavIconName; size?: number }) {
  const Icon = NAV_ICONS[name];
  return <Icon size={size} strokeWidth={2.2} aria-hidden="true" />;
}
