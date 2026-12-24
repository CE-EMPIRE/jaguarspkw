import React, { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "./staff-svg-controls";
import { StaffWorkspaceNavigation } from "../staff/staff-workspace-navigation";
import type { StaffWorkspaceNavigationProps } from "../staff/staff-workspace-navigation";

export interface JaguarBottomActionSheetProps extends Omit<StaffWorkspaceNavigationProps, "onSelect" | "variant"> {
  onSelectView: StaffWorkspaceNavigationProps["onSelect"];
  open: boolean;
  onClose: () => void;
  /** Slim utility footer (theme / sound / storefront / smart-jump). */
  footer?: ReactNode;
  headerNote?: string;
}

export function JaguarBottomActionSheet({
  open,
  onClose,
  activeView,
  onSelectView,
  onPrefetch,
  activeOrders,
  lowStockCount,
  footer,
  headerNote,
}: JaguarBottomActionSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // The sheet owns the page while open: freeze background scroll, move focus
  // into the sheet, and hand focus back to the trigger when it closes.
  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
    const focusTimer = window.setTimeout(() => panelRef.current?.focus({ preventScroll: true }), 0);
    return () => {
      window.clearTimeout(focusTimer);
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPaddingRight;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const handlePanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const panel = panelRef.current;
    if (!panel) return;
    const focusable = Array.from(
      panel.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div
      className="sf-sheet-scrim"
      id="staff-menu-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-menu-drawer-title"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        id="staff-channel-grid"
        className="sf-sheet sw-sheet jg-sheet-panel"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handlePanelKeyDown}
      >
        <div className="sf-grip" aria-hidden="true" />

        <header className="sf-sheet-head">
          <div className="min-w-0">
            <p className="sf-sheet-kicker">JAGUAR SPK · WORKSPACES</p>
            <h2 id="staff-menu-drawer-title" className="sf-sheet-title">
              ทุกงานหลังร้าน
            </h2>
            <p className="sf-sheet-note">
              {headerNote ?? "เลือกงานได้โดยตรง ไม่ต้องผ่านหมวดย่อย"}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="ปิดเมนู" className="sf-sheet-close">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="sf-sheet-body">
          <StaffWorkspaceNavigation
            activeView={activeView}
            onSelect={(view) => { onSelectView(view); onClose(); }}
            onPrefetch={onPrefetch}
            activeOrders={activeOrders}
            lowStockCount={lowStockCount}
          />
        </div>

        {footer ? <div className="sf-sheet-foot">{footer}</div> : null}
        <p className="sf-sheet-note">
          UI icons by <a href="https://thesvg.org" target="_blank" rel="noreferrer">thesvg</a>
          {" · "}<a href="/licenses/thesvg-ui-icons-license.md">CC BY 4.0</a>
        </p>
      </div>
    </div>,
    document.body,
  );
}

export default JaguarBottomActionSheet;
