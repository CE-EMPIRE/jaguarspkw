import React, { useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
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

/**
 * Spotlight-follow card (magicui magic-card, gradient mode, Executive Dark v3).
 * The pointer position lives in CSS variables, so product grids do not need the
 * motion runtime. Touch screens have no hover, so nothing runs there.
 */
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
  const at = "circle at var(--mx, 0px) var(--my, 0px)";
  return (
    <div
      className={`jg-magic-card ${className ?? ""}`}
      style={style}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      {...rest}
    >
      <div
        aria-hidden
        className="jg-magic-card-glow"
        style={{
          background: `radial-gradient(${gradientSize}px ${at}, ${gradientColor}, transparent 70%)`,
        }}
      />
      <div
        aria-hidden
        className="jg-magic-card-border"
        style={{
          background: `radial-gradient(${gradientSize * 1.4}px ${at}, ${gradientFrom}, ${gradientTo}, transparent 72%)`,
        }}
      />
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

/**
 * Lime→gold edge light for top cards. Glows twice when the card scrolls into
 * view, then rests. Pure CSS; reduced motion hides it.
 */
export function BorderBeamGold() {
  return <span className="jg-beam-ring" aria-hidden />;
}
