import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * True while the POS sale screen is the one on display. The POS panel stays
 * mounted, with frozen props, when another tab is open, so its body-level
 * overlays need a signal that still reaches them: context passes the freeze.
 */
export const PosActiveContext = createContext(true);

/** Renders into <body>, only while the POS sale screen is on display. */
export function PosBodyPortal({ children }: { children: ReactNode }) {
  const active = useContext(PosActiveContext);
  if (!active || typeof document === "undefined") return null;
  return createPortal(children, document.body);
}
