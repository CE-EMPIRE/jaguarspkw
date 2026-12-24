import React, { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  STAFF_ACTION_SHEET_3_GROUPS,
  JAGUAR_TONE_STYLES,
} from "../../lib/asset-map";
import { JaguarIcon3D } from "./jaguar-icon-3d";

export interface JaguarBottomActionSheetProps {
  open: boolean;
  onClose: () => void;
  onSelectAction: (actionKey: string) => void;
  /** Slim utility footer (theme / sound / storefront / smart-jump). */
  footer?: ReactNode;
  headerNote?: string;
}

/**
 * Locked Staff 3-Group Spring Bottom Action Sheet (9 Core Actions · Zero Duplicate Buttons · Zero Black Boxes)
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
      className="jg-layer-sheet jg-sheet-scrim fixed inset-0 flex items-end justify-center bg-black/70 backdrop-blur-sm"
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
        className="jg-sheet-panel max-h-[92dvh] w-full max-w-[430px] overflow-y-auto overscroll-contain rounded-t-[28px] border-t border-white/[0.16] bg-gradient-to-b from-[#0D1F10]/98 to-[#050816]/98 px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-16px_48px_rgba(0,0,0,0.85)] outline-none"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handlePanelKeyDown}
      >
        {/* Drag Handle & Header */}
        <div className="mx-auto mb-2.5 h-1.5 w-11 rounded-full bg-white/20" />
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 id="staff-menu-drawer-title" className="text-base font-extrabold tracking-tight text-white">
              เมนูระบบหลังร้าน · JAGUAR SPK
            </h2>
            <p className="text-xs text-white/60">
              {headerNote ?? "แยก 3 หมวดหลัก (9 คำสั่งด่วน ไม่มีปุ่มซ้ำ)"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดเมนู"
            className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-bold text-white/80 hover:bg-white/10"
          >
            ปิด
          </button>
        </div>

        {/* 3 Semantic Groups x 3 Tiles = 9 Core Actions */}
        <div className="space-y-3">
          {STAFF_ACTION_SHEET_3_GROUPS.map((group) => {
            const toneStyle = JAGUAR_TONE_STYLES[group.tone];
            return (
              <section
                key={group.groupKey}
                className="rounded-2xl border border-white/[0.10] bg-white/[0.03] p-2.5"
              >
                <div className="mb-2 flex items-center gap-1.5 px-1">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: toneStyle.hex }}
                    aria-hidden="true"
                  />
                  <h3 className={`text-xs font-extrabold tracking-wide ${toneStyle.textClass}`}>
                    {group.titleTh}
                  </h3>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {group.items.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      id={`menu-tile-${item.key}`}
                      onClick={() => {
                        onSelectAction(item.key);
                        onClose();
                      }}
                      className="flex min-w-0 flex-col items-center rounded-2xl border border-white/[0.10] bg-white/[0.05] px-2 py-2.5 text-center transition-transform active:scale-95 hover:border-white/25 hover:bg-white/[0.09]"
                    >
                      <JaguarIcon3D
                        name={item.icon}
                        size={38}
                        variant="glass-well"
                        alt=""
                      />
                      <span className="mt-1.5 line-clamp-1 text-xs font-bold leading-tight text-white">
                        {item.labelTh}
                      </span>
                      <span className="mt-0.5 line-clamp-1 text-[10px] leading-tight text-white/60">
                        {item.sublabelTh}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
        {footer}
      </div>
    </div>,
    document.body,
  );
}

export default JaguarBottomActionSheet;
