"use client";
import React from "react";

export const JAGUAR_BUTTON_ASSETS = {
  primaryEmerald: "/assets/ui/buttons/btn-primary-cyber.webp",
  gold24k: "/assets/ui/buttons/btn-gold-cyber.webp",
  dangerCoral: "/assets/ui/buttons/btn-danger-cyber.webp",
  cyanQr: "/assets/ui/buttons/btn-cyan-qr-scan.webp",
  purpleStock: "/assets/ui/buttons/btn-purple-stock-action.webp",
  obsidianGhostGold: "/assets/ui/buttons/btn-obsidian-ghost-gold.webp",
  centerFabLime: "/assets/ui/buttons/btn-fab-center-lime.webp",
  holdConfirmTrack: "/assets/ui/buttons/btn-hold-confirm-track.webp",
  glassFilterChip: "/assets/ui/buttons/btn-chip-glass-filter.webp",
  ribbonTop1: "/assets/ui/buttons/ribbon-top1-gold.webp",
  tagPrice: "/assets/ui/buttons/tag-price-cyber.webp",
  progressNeonBar: "/assets/ui/buttons/ui-progress-neon-bar.webp",
} as const;

export const JAGUAR_EMPTY_STATE_ASSETS = {
  emptyCart: "/assets/ui/empty-states/state-empty-cart-basket.webp",
  emptySearch: "/assets/ui/empty-states/state-empty-search-magnifier.webp",
  cloudSync: "/assets/ui/empty-states/state-cloud-sync-recovery.webp",
  emptyOrders: "/assets/ui/empty-states/empty-orders-clipboard.webp",
  emptyAuditLog: "/assets/ui/empty-states/empty-audit-log-folder.webp",
  noAlerts: "/assets/ui/empty-states/empty-notifications-bell.webp",
  noActiveShift: "/assets/ui/empty-states/empty-shift-vault.webp",
  outOfStock: "/assets/ui/empty-states/empty-stock-crate.webp",
  emptyVipRewards: "/assets/ui/empty-states/empty-vip-rewards.webp",
} as const;

export type JaguarEmptyKind = keyof typeof JAGUAR_EMPTY_STATE_ASSETS;

export const JaguarEmptySpaceCard: React.FC<{
  kind: JaguarEmptyKind;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ kind, title, subtitle, actionLabel, onAction }) => (
  <div className="flex shrink-0 flex-col items-center justify-center rounded-[22px] border border-white/10 bg-[#0A1628]/85 px-6 py-8 text-center backdrop-blur-xl">
    <img
      src={JAGUAR_EMPTY_STATE_ASSETS[kind]}
      alt=""
      loading="lazy"
      className="mb-3.5 h-24 w-24 select-none object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.5)]"
    />
    <h3 className="text-sm font-extrabold text-white">{title}</h3>
    {subtitle && <p className="mt-1 max-w-xs text-xs text-slate-400">{subtitle}</p>}
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 rounded-full bg-gradient-to-r from-[#F3D266] to-[#FFC400] px-5 py-2 text-xs font-black text-[#050816] shadow-lg shadow-amber-500/20"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
