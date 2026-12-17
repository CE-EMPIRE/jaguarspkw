import React from "react";

export const WEBAPP_AUX_ASSETS = {
  fx: {
    fabLimeShockwave: "/assets/ui/fx/fx-fab-lime-shockwave.webp",
    vipGoldRipple: "/assets/ui/fx/fx-vip-gold-ripple.webp",
    ocrCyanLaser: "/assets/ui/fx/fx-ocr-cyan-laser-reticle.webp",
    chilledIceBurst: "/assets/ui/fx/fx-chilled-ice-crystal-burst.webp",
    paymentEmeraldHalo: "/assets/ui/fx/fx-payment-emerald-halo.webp",
    lowStockRedRadar: "/assets/ui/fx/fx-low-stock-red-radar.webp",
    reward24kConfetti: "/assets/ui/fx/fx-reward-24k-confetti.webp",
    craftPurpleCyanAura: "/assets/ui/fx/fx-craft-purple-cyan-aura.webp",
    skeletonGlassShimmer: "/assets/ui/fx/fx-skeleton-glass-shimmer.webp",
  },
  states: {
    emptyCart: "/assets/ui/states/state-empty-cart-basket.webp",
    emptySearch: "/assets/ui/states/state-empty-search-magnifier.webp",
    cloudSync: "/assets/ui/states/state-cloud-sync-recovery.webp",
    verifiedShield: "/assets/ui/states/state-verified-emerald-shield.webp",
    vipRewardBox: "/assets/ui/states/state-vip-reward-24k-giftbox.webp",
    audioAlertBell: "/assets/ui/states/state-audio-alert-bell.webp",
    liveMapPin: "/assets/ui/states/state-live-delivery-map-pin.webp",
    pwaAppCrest: "/assets/ui/states/pwa-jaguar-app-crest.webp",
    fintechRing3Tier: "/assets/ui/states/loader-3tier-fintech-ring.webp",
  },
  backgrounds: {
    obsidian24kSilk: "/assets/ui/backgrounds/bg-obsidian-24k-silk.webp",
    emeraldIceBokeh: "/assets/ui/backgrounds/bg-nocturnal-emerald-ice-bokeh.webp",
    paknamNightHero: "/assets/ui/backgrounds/bg-paknam-night-bridge-hero.webp",
    bentoSmokedGrid: "/assets/ui/backgrounds/bg-bento-smoked-architectural-grid.webp",
  },
} as const;

export type JaguarBgPreset = "bentoSmokedGrid" | "emeraldIceBokeh" | "obsidian24kSilk" | "paknamNightHero";

export const JaguarAmbientBackground: React.FC<{
  preset?: JaguarBgPreset;
  opacity?: number;
}> = ({ preset = "bentoSmokedGrid", opacity = 0.34 }) => (
  <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
    <div
      className="absolute inset-0 bg-cover bg-center transition-opacity duration-300"
      style={{
        backgroundImage: `url('${WEBAPP_AUX_ASSETS.backgrounds[preset]}')`,
        opacity,
      }}
    />
    <div
      className="absolute inset-0"
      style={{
        background:
          "linear-gradient(180deg, rgba(6,16,32,0.52) 0%, rgba(5,8,22,0.74) 55%, rgba(6,16,32,0.92) 100%)",
      }}
    />
  </div>
);

export const Jaguar3TierSpinner: React.FC<{ size?: number; label?: string }> = ({
  size = 44,
  label,
}) => (
  <div className="inline-flex flex-col items-center gap-2" role="status" aria-live="polite">
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <circle
        className="jg-spinner-outer"
        cx="32"
        cy="32"
        r="27"
        stroke="#3FE0FF"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="105 70"
      />
      <circle
        className="jg-spinner-mid"
        cx="32"
        cy="32"
        r="20"
        stroke="#A855F7"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="75 55"
      />
      <circle
        className="jg-spinner-inner"
        cx="32"
        cy="32"
        r="13"
        stroke="#D4AF37"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="46 36"
      />
    </svg>
    {label && <span className="text-xs font-medium text-slate-300">{label}</span>}
  </div>
);

export const JaguarEmptyStateCard: React.FC<{
  kind: "cart" | "search" | "sync";
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ kind, title, subtitle, actionLabel, onAction }) => {
  const iconMap = {
    cart: WEBAPP_AUX_ASSETS.states.emptyCart,
    search: WEBAPP_AUX_ASSETS.states.emptySearch,
    sync: WEBAPP_AUX_ASSETS.states.cloudSync,
  };
  return (
    <div className="jg-anim-stagger-item flex shrink-0 flex-col items-center justify-center rounded-[22px] border border-white/10 bg-[#0A1628]/80 p-6 text-center backdrop-blur-xl">
      <img src={iconMap[kind]} alt="" className="mb-3 h-20 w-20 object-contain drop-shadow-lg" />
      <h3 className="text-sm font-bold text-white">{title}</h3>
      {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-xl bg-gradient-to-r from-[#F3D266] to-[#D4AF37] px-4 py-2 text-xs font-extrabold text-[#061020]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
