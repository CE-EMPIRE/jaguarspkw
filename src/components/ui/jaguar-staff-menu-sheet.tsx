import React, { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Boxes,
  ChevronRight,
  CookingPot,
  Landmark,
  QrCode,
  ReceiptText,
  ScanBarcode,
  Send,
  Vault,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { STAFF_ACTION_SHEET_3_GROUPS } from "../../lib/asset-map";

export interface JaguarBottomActionSheetProps {
  open: boolean;
  onClose: () => void;
  onSelectAction: (actionKey: string) => void;
  /** Slim utility footer (theme / sound / storefront / smart-jump). */
  footer?: ReactNode;
  headerNote?: string;
}

const ACTION_ICONS: Record<string, LucideIcon> = {
  "pos-new": ScanBarcode,
  "qr-scan": QrCode,
  "check-orders": ReceiptText,
  "shift-close": Vault,
  expense: Wallet,
  "safe-drawer": Landmark,
  "stock-count": Boxes,
  "jg01-recipe": CookingPot,
  "telegram-alert": Send,
};

const GROUP_TONE: Record<string, "emerald" | "gold" | "violet"> = {
  emerald: "emerald",
  gold: "gold",
  purple: "violet",
};

/**
 * Locked Staff 3-Group Action Sheet (9 core actions, zero duplicates).
 * Flow v5: light/dark surface sheet, grouped command rows, bottom sheet on
 * phones and a centered command dialog from tablet up.
 */
export function JaguarBottomActionSheet({
  open,
  onClose,
  onSelectAction,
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
        className="sf-sheet jg-sheet-panel"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handlePanelKeyDown}
      >
        <div className="sf-grip" aria-hidden="true" />

        <header className="sf-sheet-head">
          <div className="min-w-0">
            <p className="sf-sheet-kicker">JAGUAR SPK · คำสั่งด่วน</p>
            <h2 id="staff-menu-drawer-title" className="sf-sheet-title">
              เมนูหลังร้าน
            </h2>
            <p className="sf-sheet-note">
              {headerNote ?? "3 หมวดหลัก · 9 คำสั่งด่วน ไม่มีปุ่มซ้ำ"}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="ปิดเมนู" className="sf-sheet-close">
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>

        <div className="sf-sheet-body">
          {STAFF_ACTION_SHEET_3_GROUPS.map((group) => (
            <section
              key={group.groupKey}
              className="sf-group"
              data-tone={GROUP_TONE[group.tone] ?? "emerald"}
            >
              <h3 className="sf-group-title">
                <span className="sf-group-dot" aria-hidden="true" />
                {group.titleTh}
              </h3>
              <div className="sf-rows">
                {group.items.map((item) => {
                  const ActionIcon = ACTION_ICONS[item.key] ?? ChevronRight;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      id={`menu-tile-${item.key}`}
                      onClick={() => {
                        onSelectAction(item.key);
                        onClose();
                      }}
                      className="sf-row"
                    >
                      <span className="sf-row-ico" aria-hidden="true">
                        <ActionIcon size={18} strokeWidth={1.9} />
                      </span>
                      <span className="sf-row-text">
                        <span className="sf-row-label">{item.labelTh}</span>
                        <span className="sf-row-sub">{item.sublabelTh}</span>
                      </span>
                      <ChevronRight size={16} className="sf-row-chev" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {footer ? <div className="sf-sheet-foot">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export default JaguarBottomActionSheet;
