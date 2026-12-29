import { useEffect, useState, type RefObject } from "react";
import { motion, useReducedMotion } from "motion/react";
import { JAGUAR_SPRING } from "@/components/motion/jaguar-motion";

/** The lit plate that glides under the selected tab of a rail. */
export function ChipPlate({
  railRef,
  activeId,
  tabCount,
}: {
  railRef: RefObject<HTMLDivElement | null>;
  activeId: string;
  /** Measures again when a tab appears or goes away */
  tabCount?: number;
}) {
  const reduce = useReducedMotion();
  const [box, setBox] = useState<{ x: number; width: number } | null>(null);

  // Not a layout effect: the parent rail ref is attached only after those run
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const measure = () => {
      const tab = rail.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (tab) setBox({ x: tab.offsetLeft, width: tab.offsetWidth });
    };
    measure();
    // Tabs change width when fonts load
    const ro = new ResizeObserver(measure);
    rail.querySelectorAll('[role="tab"]').forEach((tab) => ro.observe(tab));
    return () => ro.disconnect();
  }, [railRef, activeId, tabCount]);

  if (!box) return null;
  return (
    <motion.span
      aria-hidden="true"
      className="jl-chip-plate"
      initial={false}
      animate={box}
      transition={reduce ? { duration: 0 } : JAGUAR_SPRING}
    />
  );
}
