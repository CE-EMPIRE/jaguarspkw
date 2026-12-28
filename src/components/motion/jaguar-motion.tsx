import type { ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "motion/react";

/**
 * Jaguar Motion 2026 — shared spring kit (additive layer).
 *
 * One place for the shop's motion language so every surface that wants a
 * "Framer" feel uses the same springs:
 * - JAGUAR_SPRING        entrances / primary movement
 * - JAGUAR_SPRING_SNAPPY press feedback
 * - JAGUAR_SPRING_SOFT   large surfaces, gentle drift
 *
 * Every component honors prefers-reduced-motion by rendering static markup
 * and animates transform/opacity only (GPU-safe, no layout thrash).
 */

export const JAGUAR_SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
export const JAGUAR_SPRING_SNAPPY = { type: "spring", stiffness: 520, damping: 30 } as const;
export const JAGUAR_SPRING_SOFT = { type: "spring", stiffness: 240, damping: 26 } as const;

interface FadeMountProps {
  children: ReactNode;
  className?: string;
  /** seconds — keep small (< 0.25) so cascades never feel slow */
  delay?: number;
  /** px rise on entrance */
  rise?: number;
}

/**
 * Mount spring fade-rise. Re-mount it (via key) to replay the entrance.
 *
 * `rise={0}` fades only. Use it around anything holding `position: fixed`
 * children: a transform (or `will-change: transform`) on an ancestor pins them
 * to that ancestor instead of the screen.
 */
export function FadeMount({ children, className, delay = 0, rise = 14 }: FadeMountProps) {
  const reduce = useReducedMotion();
  if (reduce) {
    return <div className={className}>{children}</div>;
  }
  if (rise === 0) {
    return (
      <motion.div
        className={className}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.22, ease: "easeOut", delay }}
      >
        {children}
      </motion.div>
    );
  }
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: rise, scale: 0.996 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...JAGUAR_SPRING, delay }}
      style={{ willChange: "transform, opacity" }}
    >
      {children}
    </motion.div>
  );
}

/** Scroll-into-view reveal (plays once). */
export function Reveal({ children, className, delay = 0, rise = 18 }: FadeMountProps) {
  const reduce = useReducedMotion();
  if (reduce) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: rise }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-6% 0px" }}
      transition={{ ...JAGUAR_SPRING_SOFT, delay }}
      style={{ willChange: "transform, opacity" }}
    >
      {children}
    </motion.div>
  );
}

export const staggerContainerVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: JAGUAR_SPRING },
};

/** Stagger container: reveals its StaggerItem children as it scrolls into view. */
export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      className={className}
      variants={staggerContainerVariants}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-6% 0px" }}
    >
      {children}
    </motion.div>
  );
}

/** Child of Stagger — inherits the container's timing. */
export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={staggerItemVariants}>
      {children}
    </motion.div>
  );
}

/** Springy press feedback (hover lift + tap squish) for tappable cards/chips. */
export function Pressable({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      onClick={onClick}
      whileHover={reduce ? undefined : { y: -2 }}
      whileTap={reduce ? undefined : { scale: 0.96 }}
      transition={JAGUAR_SPRING_SNAPPY}
    >
      {children}
    </motion.div>
  );
}
