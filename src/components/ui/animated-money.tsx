import { useEffect } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";

export interface AnimatedMoneyProps {
  value: number;
  className?: string;
  prefix?: string;
}

/**
 * Spring count-up for money figures (Framer Motion API via the already-installed
 * `motion` package). Starts at the current value so SSR/first paint is correct,
 * then eases to each new value — giving a real-time feel without jank.
 * Honors `prefers-reduced-motion` by rendering a static formatted value.
 */
export function AnimatedMoney({ value, className = "", prefix = "฿" }: AnimatedMoneyProps) {
  const reduceMotion = useReducedMotion();
  const motionValue = useMotionValue(value);
  const spring = useSpring(motionValue, { stiffness: 100, damping: 20 });
  const display = useTransform(
    spring,
    (v) => `${prefix}${Math.round(v).toLocaleString("th-TH")}`,
  );

  useEffect(() => {
    motionValue.set(value);
  }, [value, motionValue]);

  if (reduceMotion) {
    return (
      <span className={`tabular-nums ${className}`.trim()}>
        {prefix}
        {Math.round(value).toLocaleString("th-TH")}
      </span>
    );
  }

  return (
    <motion.span className={`tabular-nums ${className}`.trim()}>{display}</motion.span>
  );
}
