import React from "react";
import { motion, MotionConfig } from "motion/react";

export type JaguarEffectPreset =
  | "amber-caustic"
  | "plasma-orbit"
  | "laser-prism"
  | "crown-foil"
  | "violet-swirl"
  | "coral-radar";

const FX_OVERLAY_MAP: Record<JaguarEffectPreset, string> = {
  "amber-caustic": "/assets/fx/fx-amber-ice-caustic.webp",
  "plasma-orbit": "/assets/fx/fx-emerald-plasma-ring.webp",
  "laser-prism": "/assets/fx/fx-cyan-laser-prism.webp",
  "crown-foil": "/assets/fx/fx-gold-crown-foil-burst.webp",
  "violet-swirl": "/assets/fx/fx-violet-prism-aura.webp",
  "coral-radar": "/assets/fx/fx-coral-alert-pulse.webp",
};

export interface JaguarAssetEffectProps {
  preset: JaguarEffectPreset;
  size?: number;
  focal?: boolean;
  active?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function JaguarAssetEffect({
  preset,
  size,
  focal = false,
  active = true,
  children,
  className = "",
}: JaguarAssetEffectProps) {
  const dimStyle = size ? { width: size, height: size } : undefined;
  return (
    <MotionConfig reducedMotion="user">
      <motion.span
        className={`jspk-fx-slot fx-${preset} ${focal ? "jspk-fx-focal" : ""} ${className}`.trim()}
        style={dimStyle}
        whileHover={{ scale: 1.06, y: -1.5 }}
        whileTap={{ scale: 0.94 }}
        transition={{ type: "spring", stiffness: 440, damping: 26 }}
      >
        {active && (
          <img
            src={FX_OVERLAY_MAP[preset]}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="jspk-fx-aura"
          />
        )}
        <span className="jspk-fx-icon">{children}</span>
      </motion.span>
    </MotionConfig>
  );
}
