import type { ReactNode } from "react";

export type StaffNavIconName = "dash" | "orders" | "pos" | "shift" | "menu";

/**
 * Two-tone glyphs drawn for this shop. The `sn-fill` part is the piece that
 * tells the task apart; it is faint at rest and turns solid on the open tab.
 */
const NAV_GLYPHS: Record<StaffNavIconName, ReactNode> = {
  // Sales climbing
  dash: (
    <>
      <rect className="sn-fill" x="16" y="4" width="5" height="16" rx="2" />
      <rect x="9.5" y="9" width="5" height="11" rx="2" />
      <rect x="3" y="14" width="5" height="6" rx="2" />
    </>
  ),
  // A bag, ready to hand over
  orders: (
    <>
      <path className="sn-fill" d="M4.6 8.5h14.8l1 9.6a2.6 2.6 0 0 1-2.6 2.9H6.2a2.6 2.6 0 0 1-2.6-2.9z" />
      <path d="M8.3 8.3V7a3.7 3.7 0 0 1 7.4 0v1.3" />
      <path d="m9 14.6 2.2 2.2 4-4.2" />
    </>
  ),
  // The till
  pos: (
    <>
      <path className="sn-fill" d="M3 15.5h18V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="m3.4 15.5 1.7-6a2 2 0 0 1 1.9-1.4h10a2 2 0 0 1 1.9 1.4l1.7 6" />
      <path d="M9 8V3.5h6.5V8M8.2 11.8h.01M12 11.8h.01M15.8 11.8h.01M10.5 18.3h3" />
    </>
  ),
  // The day is counted and done
  shift: (
    <>
      <path className="sn-fill" d="M20.8 13.6A9 9 0 1 1 11 3.1a7.2 7.2 0 0 0 9.8 10.5z" />
      <path d="m15.4 6.2 1.9 1.9 3.6-3.8" />
    </>
  ),
  menu: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2.2" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2.2" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2.2" />
      <circle className="sn-fill" cx="17" cy="7" r="3.7" />
    </>
  ),
};

/** One icon set for the five main tabs, shared by the phone dock and the desktop tab rail. */
export function StaffNavIcon({ name, size = 24 }: { name: StaffNavIconName; size?: number }) {
  return (
    <svg
      className="sn-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {NAV_GLYPHS[name]}
    </svg>
  );
}
