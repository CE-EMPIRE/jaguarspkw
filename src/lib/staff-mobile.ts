import { useEffect, useState } from "react";

/** Desktop staff chrome starts at the same `md` breakpoint as the overview split. */
export function useStaffDesktop(minWidth = 768) {
  const query = `(min-width: ${minWidth}px)`;
  const [desktop, setDesktop] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia(query);
    const sync = () => setDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [query]);

  return desktop;
}

export function sameStaffOrders(
  prev: readonly { orderCode: string; status: string; total: number; updatedAt: string }[],
  next: readonly { orderCode: string; status: string; total: number; updatedAt: string }[],
) {
  if (prev === next) return true;
  if (prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i++) {
    const a = prev[i];
    const b = next[i];
    if (a.orderCode !== b.orderCode || a.status !== b.status || a.total !== b.total || a.updatedAt !== b.updatedAt) {
      return false;
    }
  }
  return true;
}

export function sameStaffDash(
  prev: {
    todayRevenue?: number;
    todayStamps?: number;
    todayRedeems?: number;
    totalMembers?: number;
    activeOrders?: number;
    todayDelivered?: number;
  } | null,
  next: {
    todayRevenue?: number;
    todayStamps?: number;
    todayRedeems?: number;
    totalMembers?: number;
    activeOrders?: number;
    todayDelivered?: number;
  } | null,
) {
  if (prev === next) return true;
  if (!prev || !next) return false;
  return (
    prev.todayRevenue === next.todayRevenue &&
    prev.todayStamps === next.todayStamps &&
    prev.todayRedeems === next.todayRedeems &&
    prev.totalMembers === next.totalMembers &&
    prev.activeOrders === next.activeOrders &&
    prev.todayDelivered === next.todayDelivered
  );
}
