"use client";
import React, { useCallback, useRef, useState } from "react";

/**
 * 450ms Press-and-Hold hook for POS Checkout (Staff Action #05).
 * GPU-safe rAF loop with automatic cleanup and zero React re-render spam on idle.
 */
export function useHoldToConfirm(onConfirm: () => void, durationMs = 450) {
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const cancel = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setProgress(0);
  }, []);

  const start = useCallback(() => {
    cancel();
    startRef.current = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - startRef.current) / durationMs);
      setProgress(p);
      if (p >= 1) {
        rafRef.current = null;
        onConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [cancel, durationMs, onConfirm]);

  return {
    progress,
    bind: {
      onPointerDown: start,
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
    },
  };
}

export const JaguarLowStockPulse = React.memo(function JaguarLowStockPulse({
  unitsLeft,
  threshold = 5,
}: {
  unitsLeft: number;
  threshold?: number;
}) {
  if (unitsLeft > threshold) return null;
  return (
    <span className="relative inline-flex items-center gap-1.5 rounded-lg border border-[#FF5A5F]/50 bg-[#FF5A5F]/15 px-2.5 py-1 font-mono text-[11px] font-bold text-red-200">
      <span className="relative flex h-2.5 w-2.5">
        <span className="jg-fx-low-stock-radar absolute inset-0 rounded-full bg-[#FF5A5F]" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#FF5A5F]" />
      </span>
      STOCK ALERT: {unitsLeft} UNITS LEFT
    </span>
  );
});
