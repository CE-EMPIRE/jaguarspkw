import React, { useRef } from "react";
import {
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { JAGUAR_SPRING, JAGUAR_SPRING_SOFT } from "./jaguar-motion";

/**
 * Jaguar · magicui-adapt v1 (Executive Dark v3) — additive layer.
 *
 * Components adapted from magicui (MIT, fork SHELBYY-21/magicui) and restyled
 * for Executive Dark v3: bg #050816, surface #0D1F10, lime #A6FF00, gold #FFC400.
 * Motion honors prefers-reduced-motion (static render) and animates
 * transform/opacity/filter only. Visual styles live in
 * src/styles/jaguar-magicui-adapt-v1.css (imported last).
 */

interface MagicSpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  /** Radius of the pointer spotlight in px. */
  gradientSize?: number;
  /** Spotlight fill color (rgba recommended). */
  gradientColor?: string;
  /** Animated border gradient start (lime by default). */
  gradientFrom?: string;
  /** Animated border gradient end (gold by default). */
  gradientTo?: string;
}

/** Spotlight-follow card (magicui magic-card, gradient mode, Executive Dark v3). */
export function MagicSpotlightCard({
  children,
  className,
  gradientSize = 220,
  gradientColor = "rgba(166, 255, 0, 0.10)",
  gradientFrom = "#A6FF00",
  gradientTo = "#FFC400",
  style,
  ...rest
}: MagicSpotlightCardProps) {
  const reduce = useReducedMotion();
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const glowBackground = useMotionTemplate`radial-gradient(${gradientSize}px circle at ${mouseX}px ${mouseY}px, ${gradientColor}, transparent 70%)`;
  const borderBackground = useMotionTemplate`radial-gradient(${gradientSize * 1.4}px circle at ${mouseX}px ${mouseY}px, ${gradientFrom}, ${gradientTo}, transparent 72%)`;

  return (
    <div
      className={`jg-magic-card ${className ?? ""}`}
      style={style}
      onPointerMove={
        reduce
          ? undefined
          : (e) => {
              const r = e.currentTarget.getBoundingClientRect();
              mouseX.set(e.clientX - r.left);
              mouseY.set(e.clientY - r.top);
            }
      }
      onPointerLeave={
        reduce
          ? undefined
          : () => {
              mouseX.set(0);
              mouseY.set(0);
            }
      }
      {...rest}
    >
      {!reduce && (
        <>
          <motion.div
            aria-hidden
            className="jg-magic-card-glow"
            style={{ background: glowBackground }}
          />
          <motion.div
            aria-hidden
            className="jg-magic-card-border"
            style={{ background: borderBackground }}
          />
        </>
      )}
      <div className="relative z-[4]">{children}</div>
    </div>
  );
}

/** Shimmer sweep badge (magicui shimmer-button sweep, badge-sized). */
export function ShimmerBadge({
  children,
  variant = "lime",
  className,
  style,
}: {
  children: React.ReactNode;
  variant?: "lime" | "gold";
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      className={`jg-shimmer-badge${variant === "gold" ? " jg-shimmer-badge--gold" : ""}${className ? ` ${className}` : ""}`}
      style={style}
    >
      {children}
    </span>
  );
}

/**
 * Word-by-word scroll reveal (magicui blur-fade pattern on kit springs).
 * Pass `text` for auto word splitting, or children for plain block reveal.
 */
export function ScrollRevealText({
  text,
  className,
  wordClassName,
  delay = 0,
  stagger = 0.045,
  rise = 10,
}: {
  text: string;
  className?: string;
  wordClassName?: string;
  delay?: number;
  stagger?: number;
  rise?: number;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-6% 0px" });
  const words = text.split(" ");

  if (reduce) {
    return <span ref={ref} className={className}>{text}</span>;
  }

  return (
    <span ref={ref} className={className}>
      {words.map((w, i) => (
        <motion.span
          key={`${w}-${i}`}
          className={`jg-reveal-word${wordClassName ? ` ${wordClassName}` : ""}`}
          initial={{ opacity: 0, y: rise, filter: "blur(6px)" }}
          animate={inView ? { opacity: 1, y: 0, filter: "blur(0px)" } : undefined}
          transition={{ ...JAGUAR_SPRING, delay: delay + i * stagger }}
        >
          {w}
          {i < words.length - 1 ? "\u00A0" : ""}
        </motion.span>
      ))}
    </span>
  );
}

/** Simple scroll reveal block on the kit's soft spring (complements kit Reveal). */
export function ScrollReveal({
  children,
  className,
  delay = 0,
  rise = 16,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  rise?: number;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-6% 0px" });

  if (reduce) {
    return <div ref={ref} className={className}>{children}</div>;
  }

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y: rise }}
      animate={inView ? { opacity: 1, y: 0 } : undefined}
      transition={{ ...JAGUAR_SPRING_SOFT, delay }}
      style={{ willChange: "transform, opacity" }}
    >
      {children}
    </motion.div>
  );
}

/** Lime→gold border beam (magicui border-beam). Renders nothing under reduced motion. */
export function BorderBeamGold({
  size = 60,
  duration = 7,
  reverse = false,
}: {
  size?: number;
  duration?: number;
  reverse?: boolean;
}) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div className="jg-border-beam-host" aria-hidden>
      <motion.div
        style={{
          position: "absolute",
          aspectRatio: "1",
          width: size,
          borderRadius: `${size}px`,
          background: "linear-gradient(to left, #A6FF00, #FFC400, transparent)",
          offsetPath: "rect(0 auto auto 0 round " + size + "px)",
        }}
        initial={{ offsetDistance: "0%" }}
        animate={{ offsetDistance: reverse ? ["100%", "0%"] : ["0%", "100%"] }}
        transition={{ repeat: Infinity, ease: "linear", duration }}
      />
    </div>
  );
}
