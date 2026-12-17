"use client";

import React from "react";
import {
  JAGUAR_COMPOSITING_LAYER_PATHS,
  type JaguarCompositingLayerId,
  type JaguarIconName,
} from "../../lib/asset-map";
import { JaguarIcon3D } from "./jaguar-icon-3d";
import { JaguarButton, type JaguarButtonProps } from "./jaguar-button";

/**
 * L0 / L4 Non-Blocking Ambient VFX & Garnish Layer (<JaguarVfxLayer />)
 * Always sets `pointer-events-none` and `aria-hidden="true"` so interactive buttons stay 100% responsive.
 */
export interface JaguarVfxLayerProps {
  layer: JaguarCompositingLayerId;
  animate?: "pulse" | "spin-slow" | "float" | "none";
  opacity?: number;
  className?: string;
}

export function JaguarVfxLayer({
  layer,
  animate = "none",
  opacity = 0.9,
  className = "",
}: JaguarVfxLayerProps) {
  const animClass =
    animate === "pulse"
      ? "animate-pulse"
      : animate === "spin-slow"
        ? "animate-[spin_9s_linear_infinite]"
        : animate === "float"
          ? "transition-transform duration-700"
          : "";

  return (
    <img
      src={JAGUAR_COMPOSITING_LAYER_PATHS[layer]}
      alt=""
      aria-hidden="true"
      draggable={false}
      style={{ opacity }}
      className={`pointer-events-none select-none object-contain ${animClass} ${className}`.trim()}
    />
  );
}

/**
 * Multi-Layer Bento Card with L0 Ambient VFX + L1 Top Emerald Glow & 24K Kanok Gold Corner Ornaments
 */
export interface JaguarKanokBentoCardProps extends React.HTMLAttributes<HTMLDivElement> {
  kanokCorners?: "none" | "top" | "all";
  ambientVfx?: "fx-gold-shimmer-burst" | "fx-coral-alert-radar" | "fx-neon-pulse-wave";
  iceGarnish?: boolean;
  topGlowTone?: "emerald" | "gold" | "coral" | "cyan";
}

export function JaguarKanokBentoCard({
  kanokCorners = "top",
  ambientVfx,
  iceGarnish = false,
  topGlowTone = "emerald",
  className = "",
  children,
  ...rest
}: JaguarKanokBentoCardProps) {
  const topBarGradient =
    topGlowTone === "gold"
      ? "from-transparent via-[#FFC400] to-transparent"
      : topGlowTone === "coral"
        ? "from-transparent via-[#FF453A] to-transparent"
        : topGlowTone === "cyan"
          ? "from-transparent via-[#38BDF8] to-transparent"
          : "from-transparent via-[#A6FF00] to-transparent";

  const kanokSrc = JAGUAR_COMPOSITING_LAYER_PATHS["frame-kanok-corner-gold"];

  return (
    <div
      className={`relative overflow-hidden rounded-[22px] border border-[#D4AF37]/35 bg-gradient-to-b from-[#0E2216]/95 to-[#060D14]/95 p-4 shadow-[0_14px_36px_rgba(0,0,0,0.65)] backdrop-blur-xl ${className}`.trim()}
      {...rest}
    >
      {/* L0: Ambient VFX Aura */}
      {ambientVfx && (
        <JaguarVfxLayer
          layer={ambientVfx}
          animate="pulse"
          opacity={0.32}
          className="absolute -right-10 -top-10 h-44 w-44"
        />
      )}

      {/* L1: Top Specular Glow Strip */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-10 top-0 h-[2.5px] bg-gradient-to-r ${topBarGradient} opacity-90 shadow-[0_0_14px_currentColor]`}
      />

      {/* L1: 24K Gold Neo-Thai Kanok Corner Ornaments */}
      {(kanokCorners === "top" || kanokCorners === "all") && (
        <>
          <img
            src={kanokSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute left-1.5 top-1.5 h-10 w-10 select-none object-contain opacity-85"
          />
          <img
            src={kanokSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute right-1.5 top-1.5 h-10 w-10 -scale-x-100 select-none object-contain opacity-85"
          />
        </>
      )}
      {kanokCorners === "all" && (
        <>
          <img
            src={kanokSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute bottom-1.5 left-1.5 h-10 w-10 -scale-y-100 select-none object-contain opacity-75"
          />
          <img
            src={kanokSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute bottom-1.5 right-1.5 h-10 w-10 -scale-x-100 -scale-y-100 select-none object-contain opacity-75"
          />
        </>
      )}

      {/* L0/L4: Chilled Crystal Ice Corner Garnish */}
      {iceGarnish && (
        <JaguarVfxLayer
          layer="fx-crystal-ice-splash"
          opacity={0.55}
          className="absolute -bottom-3 -right-2 h-20 w-20"
        />
      )}

      {/* Foreground Content Plane */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/**
 * Multi-Layer 3D Pedestal Hero Stage (<JaguarPedestalStageOrb />)
 * Composes L0 Shockwave/Ripple + L2 3D Circular Pedestal (Lime or Gold) + L4 Floating 3D Icon.
 */
export interface JaguarPedestalStageOrbProps {
  icon: JaguarIconName;
  pedestal?: "lime" | "gold";
  vfx?: "fx-neon-pulse-wave" | "fx-gold-crown-ripple" | "fx-gold-shimmer-burst" | "fx-lime-launch-orbit";
  sizePx?: number;
  className?: string;
}

export function JaguarPedestalStageOrb({
  icon,
  pedestal = "lime",
  vfx,
  sizePx = 92,
  className = "",
}: JaguarPedestalStageOrbProps) {
  const pedId: JaguarCompositingLayerId =
    pedestal === "gold" ? "surface-pedestal-gold" : "surface-pedestal-lime";

  return (
    <div
      style={{ width: sizePx * 1.35, height: sizePx * 1.25 }}
      className={`relative inline-flex select-none items-center justify-center ${className}`.trim()}
    >
      {vfx && (
        <JaguarVfxLayer
          layer={vfx}
          animate="pulse"
          opacity={0.78}
          className="absolute inset-0 h-full w-full"
        />
      )}
      <img
        src={JAGUAR_COMPOSITING_LAYER_PATHS[pedId]}
        alt=""
        aria-hidden="true"
        draggable={false}
        style={{ width: sizePx * 1.12 }}
        className="pointer-events-none absolute bottom-0 select-none object-contain"
      />
      <div className="relative z-10 -mt-4">
        <JaguarIcon3D name={icon} size={Math.round(sizePx * 0.62)} alt="" priority />
      </div>
    </div>
  );
}

/**
 * Multi-Layer Crown-Crested Royal CTA Button (<JaguarCrownCrestedButton />)
 * Mounts L1 `frame-crown-header-crest` centered atop L3 `<JaguarButton />` (matching Staff Login 1100.jpg).
 */
export function JaguarCrownCrestedButton({
  className = "",
  ...buttonProps
}: JaguarButtonProps) {
  return (
    <div className={`relative pt-3.5 ${className}`.trim()}>
      <img
        src={JAGUAR_COMPOSITING_LAYER_PATHS["frame-crown-header-crest"]}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute left-1/2 top-0 z-20 h-6 -translate-x-1/2 select-none object-contain drop-shadow-[0_2px_8px_rgba(255,196,0,0.5)]"
      />
      <JaguarButton fullWidth size="lg" {...buttonProps} />
    </div>
  );
}

/**
 * Multi-Layer VIP 10-Crown Socket Grid (<JaguarLayeredVipStampGrid />)
 * Uses L2 `surface-vip-slot-gold` & `surface-glass-well-dark` + L0 `fx-gold-crown-ripple` + L4 `vip-crown`.
 */
export interface JaguarLayeredVipStampGridProps {
  filledCount: number;
  totalSlots?: number;
  onStampClick?: (slotIndex: number) => void;
  className?: string;
}

export function JaguarLayeredVipStampGrid({
  filledCount,
  totalSlots = 10,
  onStampClick,
  className = "",
}: JaguarLayeredVipStampGridProps) {
  return (
    <div className={`grid grid-cols-5 gap-2 ${className}`.trim()}>
      {Array.from({ length: totalSlots }).map((_, idx) => {
        const isFilled = idx < filledCount;
        const isLatest = idx === filledCount - 1;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onStampClick?.(idx + 1)}
            aria-label={`ช่องสะสมแต้มที่ ${idx + 1} ${isFilled ? "สะสมแล้ว" : "ว่าง"}`}
            className="relative flex aspect-square items-center justify-center transition active:scale-95"
          >
            {isLatest && (
              <JaguarVfxLayer
                layer="fx-gold-crown-ripple"
                animate="pulse"
                opacity={0.85}
                className="absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)]"
              />
            )}
            <img
              src={
                isFilled
                  ? JAGUAR_COMPOSITING_LAYER_PATHS["surface-vip-slot-gold"]
                  : JAGUAR_COMPOSITING_LAYER_PATHS["surface-glass-well-dark"]
              }
              alt=""
              aria-hidden="true"
              draggable={false}
              className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${
                isFilled ? "" : "opacity-55"
              }`}
            />
            <JaguarIcon3D
              name="vip-crown"
              size={24}
              alt=""
              glow={isFilled}
              className={`relative z-10 ${isFilled ? "fx-vip-stamp" : "opacity-20 grayscale"}`}
            />
          </button>
        );
      })}
    </div>
  );
}

export default JaguarKanokBentoCard;
