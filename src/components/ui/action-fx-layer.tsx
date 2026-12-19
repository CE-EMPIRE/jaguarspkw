import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ACTION_FX_EVENT, FX_META, type ActionFxDetail, type ActionFxKind } from "@/lib/action-fx";

interface FxItem {
  id: number;
  kind: ActionFxKind;
  label: string;
}

const DISMISS_MS = 1500;

/**
 * Global branded action-effect overlay (customer + staff). Listens for
 * `jg-action-fx` and shows a short animated badge above the bottom tab bar.
 * Non-interactive (pointer-events-none) so it never blocks taps.
 */
export function ActionFxLayer() {
  const [item, setItem] = useState<FxItem | null>(null);
  const [mounted, setMounted] = useState(false);
  const last = useRef<{ kind: ActionFxKind; at: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setMounted(true);
    let seq = 0;
    const onFx = (e: Event) => {
      if (document.querySelector('[data-backoffice="true"]')) return;
      const detail = (e as CustomEvent<ActionFxDetail>).detail;
      if (!detail?.kind || !FX_META[detail.kind]) return;
      const now = Date.now();
      const prev = last.current;
      // Same kind twice in one tick, or generic "saved" right after a specific FX → skip.
      if (prev && now - prev.at < 900 && (prev.kind === detail.kind || detail.kind === "saved")) return;
      last.current = { kind: detail.kind, at: now };
      seq += 1;
      setItem({ id: seq, kind: detail.kind, label: detail.label ?? FX_META[detail.kind].label });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setItem(null), DISMISS_MS);
    };
    window.addEventListener(ACTION_FX_EVENT, onFx);
    return () => {
      window.removeEventListener(ACTION_FX_EVENT, onFx);
      window.clearTimeout(timer.current);
    };
  }, []);

  if (!mounted || !item) return null;
  const meta = FX_META[item.kind];

  return createPortal(
    <div
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 sm:bottom-10"
      role="status"
      aria-live="polite"
    >
      <div
        key={item.id}
        id="jg-action-fx"
        data-fx={item.kind}
        style={{ ["--jg-fx" as string]: meta.color }}
        className={`jg-fx-badge ${meta.anim} relative flex items-center gap-2.5 overflow-hidden rounded-full border px-4 py-2 text-sm font-black text-white`}
      >
        <span className="jg-fx-icon relative grid size-9 shrink-0 place-items-center">
          <span className="jg-fx-ring absolute inset-0 rounded-full" aria-hidden="true" />
          <img src={meta.icon} alt="" aria-hidden="true" width={32} height={32} className="relative size-8 object-contain" />
        </span>
        <span className="relative whitespace-nowrap">{item.label}</span>
        {item.kind === "slipOcr" && <span className="jg-scan-beam" aria-hidden="true" />}
      </div>
    </div>,
    document.body,
  );
}
