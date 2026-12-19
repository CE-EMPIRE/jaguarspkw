import React from "react";
import type { LucideIcon, LucideProps } from "lucide-react";

export type { LucideIcon } from "lucide-react";

/**
 * JAGUAR SPK v4.3 Pure-3D Icon Bridge for /staff (`jaguarspk-ops.vercel.app/staff`)
 * Replaces all 53 flat Lucide wireframe SVGs & 22 inline <svg> fallback glyphs across:
 * - staff.tsx / staff-layout.tsx (24 flat SVGs)
 * - transaction-history.tsx (18 flat SVGs)
 * - status-pill.tsx (4 flat SVGs)
 * - lazy-staff-modules.tsx (3 flat SVGs + coin-1.svg)
 * - medallion-section-header.tsx (2 flat SVGs)
 * - brand-locked-assets.tsx (1 flat LoaderCircle SVG)
 * - open-unified-history-button.tsx (1 flat SVG)
 * - cyber-motion-badges.tsx (1 inline sparkle SVG)
 */

export const STAFF_3D_ICON_MAP = {
  // Top Header & System Controls
  "sound-on": "/assets/ui/actions/sound-alert.webp",
  "sound-off": "/assets/ui/actions/sound-alert.webp",
  "voice-ai": "/assets/ui/actions/sound-alert.webp",
  "refresh": "/assets/ui/actions/data-refresh.webp",
  "sound-alert-toggle": "/assets/ui/actions/sound-alert.webp",
  "data-refresh-sync": "/assets/ui/actions/data-refresh.webp",
  "theme-dark": "/assets/ui/categories/late-night-promo.webp",
  "theme-light": "/assets/ui/user-style/products-ops/crystal-ice-cube.webp",
  "settings-lock": "/assets/ui/user-style/fintech-ops/ops-settings-gear-lock.webp",
  "pin-lock": "/assets/ui/user-style/staff-pos/padlock-shift-24k-gold.webp",
  "shield-verified": "/assets/ui/badges/qr-verified-badge.webp",
  "loader-ring": "/assets/ui/motion/gif/loader-3tier-fintech-ring.gif",

  // 4-Staff Profiles + Owner + Switcher (Pure-3D Avatars)
  "staff-not": "/assets/ui/users/user-staff-not-lead.webp",
  "staff-diw": "/assets/ui/users/user-staff-diw-pos.webp",
  "staff-hnon": "/assets/ui/users/user-staff-hnon-rider.webp",
  "staff-nott": "/assets/ui/users/user-staff-nott-stock.webp",
  "staff-owner": "/assets/ui/users/user-owner-executive.webp",
  "staff-switch": "/assets/ui/users/user-switch-profile.webp",
  "user-vip": "/assets/ui/users/user-member-vip-24k.webp",
  "user-20plus": "/assets/ui/users/user-member-verified-20plus.webp",

  // 5-Tab Sculpted U-Notched Center FAB Navbar
  "nav-dash": "/assets/ui/user-style/fintech-ops/ops-chart-emerald-glass.webp",
  "nav-orders": "/assets/ui/user-style/fintech-ops/ops-scooter-delivery.webp",
  "nav-pos-fab": "/assets/ui/user-style/staff-pos/pos-terminal-emerald-gold.webp",
  "nav-shift": "/assets/ui/user-style/fintech-ops/ops-safe-box-24k.webp",
  "nav-menu": "/assets/ui/user-style/fintech-ops/ops-settings-gear-lock.webp",

  // 9-Button Pure-3D Bottom Action Sheet (3 Semantic Groups)
  "sheet-pos": "/assets/ui/user-style/staff-pos/pos-terminal-emerald-gold.webp",
  "sheet-orders": "/assets/ui/user-style/fintech-ops/ops-scooter-delivery.webp",
  "sheet-ocr": "/assets/ui/user-style/fintech-ops/ops-qr-slip-blue-laser.webp",
  "sheet-vault": "/assets/ui/user-style/fintech-ops/ops-safe-box-24k.webp",
  "sheet-drawer": "/assets/ui/user-style/fintech-ops/ops-cash-drawer-thai.webp",
  "sheet-expense": "/assets/ui/user-style/fintech-ops/ops-expense-red-arrow.webp",
  "sheet-stock": "/assets/ui/user-style/fintech-ops/ops-stock-pallet-purple.webp",
  "sheet-boil": "/assets/ui/user-style/products-ops/pot-jg01-emerald-gold.webp",
  "sheet-telegram": "/assets/ui/user-style/fintech-ops/ops-telegram-bell.webp",

  // Ledger, History, Orders & POS Actions (Lucide Replacements)
  "coins": "/assets/ui/user-style/staff-pos/coins-stack-24k-gold.webp",
  "banknote": "/assets/ui/user-style/fintech-ops/ops-cash-drawer-thai.webp",
  "wallet": "/assets/ui/wallets/cash-drawer.webp",
  "landmark": "/assets/ui/user-style/fintech-ops/ops-safe-box-24k.webp",
  "crown": "/assets/ui/user-style/products-ops/crown-24k-emerald-gems.webp",
  "receipt-text": "/assets/ui/user-style/fintech-ops/ops-folder-audit-blue.webp",
  "file-text": "/assets/ui/actions/export-csv.webp",
  "rows-3": "/assets/ui/user-style/fintech-ops/ops-folder-audit-blue.webp",
  "send": "/assets/ui/user-style/staff-pos/telegram-plane-neon-glass.webp",
  "shopping-cart": "/assets/ui/user-style/storefront/bag-shop-emerald-glass.webp",
  "map-pin": "/assets/ui/states/state-live-delivery-map-pin.webp",
  "sparkles": "/assets/ui/user-style/fintech-ops/ops-vip-seal-24k.webp",
  "save": "/assets/ui/badges/qr-verified-badge.webp",
  "pencil": "/assets/ui/user-style/staff-pos/scanner-gun-qr-slip.webp",
  "trash-2": "/assets/ui/user-style/fintech-ops/ops-expense-red-arrow.webp",
  "clock": "/assets/ui/user-style/staff-pos/safe-dial-24k-gold.webp",
  "plus": "/icons/3d/ui-plus.webp",
  "minus": "/icons/3d/ui-cancel.webp",
  "rotate-ccw": "/icons/3d/ui-refresh.webp",
  "chevron-down": "/icons/3d/ui-list.webp",
  "chevron-up": "/icons/3d/ui-list.webp",
  "chevron-right": "/icons/3d/ui-back.webp",
  "arrow-up-right": "/icons/3d/ui-export.webp",
  "arrow-down-left": "/icons/3d/fin-safe-in.webp",
  "circle-check": "/icons/3d/ui-verify.webp",
  "search": "/icons/3d/ui-search.webp",
  "close": "/icons/3d/ui-close.webp",
  "edit": "/icons/3d/ui-edit.webp",
  "eye": "/icons/3d/ui-eye.webp",
  "globe": "/icons/3d/ui-globe.webp",
  "store": "/icons/3d/ui-store.webp",
  "table": "/icons/3d/ui-table.webp",
  "time": "/icons/3d/ui-hourglass.webp",
  "trash": "/icons/3d/ui-trash-red.webp",
  "cash": "/icons/3d/ui-cash.webp",
  "qr": "/icons/3d/ui-qr-scan.webp",
  "stamp": "/icons/3d/ui-stamp.webp",
  "sound": "/icons/3d/ui-sound.webp",
  "menu": "/icons/3d/ui-menu.webp",
  "box-in": "/icons/3d/ui-box-in.webp",
  "calendar": "/icons/3d/ui-calendar.webp",
  "chat": "/icons/3d/ui-chat.webp",
  "radar": "/icons/3d/ui-radar.webp",
  "shift": "/icons/3d/ui-shift.webp",
  "unlock": "/icons/3d/ui-unlock.webp",
  "logout": "/icons/3d/ui-logout-red.webp",
} as const;

export type Staff3DIconKey = keyof typeof STAFF_3D_ICON_MAP;

export interface StaffPure3DIconProps {
  icon: Staff3DIconKey;
  size?: number;
  alt?: string;
  dimmed?: boolean;
  spin?: boolean;
  className?: string;
}

export const StaffPure3DIcon: React.FC<StaffPure3DIconProps> = React.memo(
  ({ icon, size = 20, alt = "", dimmed = false, spin = false, className = "" }) => {
    const webpSrc = STAFF_3D_ICON_MAP[icon];
    const pngFallback = webpSrc.endsWith(".webp") && webpSrc.startsWith("/assets/ui/user")
      ? webpSrc.replace(/\.webp$/, ".png")
      : undefined;

    return (
      <picture className={`inline-flex shrink-0 select-none items-center justify-center ${className}`.trim()}>
        {pngFallback && <source srcSet={webpSrc} type="image/webp" />}
        <img
          src={pngFallback ?? webpSrc}
          alt={alt}
          aria-hidden={alt === "" ? true : undefined}
          width={size}
          height={size}
          decoding="async"
          draggable={false}
          style={{ width: size, height: size }}
          className={`icon-3d-frameless pointer-events-none shrink-0 select-none object-contain ${
            dimmed ? "opacity-45 grayscale" : ""
          } ${spin ? "animate-spin" : ""}`.trim()}
        />
      </picture>
    );
  }
);
StaffPure3DIcon.displayName = "StaffPure3DIcon";

function createStaff3DIcon(icon: Staff3DIconKey, spin = false): LucideIcon {
  const Component = ({ size = 20, className }: LucideProps) => {
    const numericSize = typeof size === "number" ? size : Number.parseFloat(String(size));
    return (
      <StaffPure3DIcon
        icon={icon}
        size={Number.isFinite(numericSize) ? numericSize : 20}
        className={className}
        spin={spin}
      />
    );
  };
  return Component as LucideIcon;
}

export const AlertTriangle = createStaff3DIcon("shield-verified");
export const ArchiveRestore = createStaff3DIcon("save");
export const ArrowDown = createStaff3DIcon("arrow-down-left");
export const ArrowDownLeft = createStaff3DIcon("arrow-down-left");
export const ArrowDownToLine = createStaff3DIcon("arrow-down-left");
export const ArrowRightLeft = createStaff3DIcon("arrow-up-right");
export const ArrowUp = createStaff3DIcon("arrow-up-right");
export const ArrowUpCircle = createStaff3DIcon("circle-check");
export const ArrowUpDown = createStaff3DIcon("arrow-up-right");
export const ArrowUpRight = createStaff3DIcon("arrow-up-right");
export const Banknote = createStaff3DIcon("banknote");
export const Bot = createStaff3DIcon("voice-ai");
export const Building2 = createStaff3DIcon("landmark");
export const Calculator = createStaff3DIcon("coins");
export const Camera = createStaff3DIcon("sheet-ocr");
export const CameraOff = createStaff3DIcon("sheet-ocr");
export const Check = createStaff3DIcon("circle-check");
export const CheckCircle2 = createStaff3DIcon("circle-check");
export const ChevronDown = createStaff3DIcon("chevron-down");
export const ChevronLeft = createStaff3DIcon("chevron-right");
export const ChevronRight = createStaff3DIcon("chevron-right");
export const ChevronUp = createStaff3DIcon("chevron-up");
export const ClipboardCheck = createStaff3DIcon("save");
export const ClipboardCopy = createStaff3DIcon("file-text");
export const ClipboardList = createStaff3DIcon("receipt-text");
export const Clock = createStaff3DIcon("time");
export const Clock3 = createStaff3DIcon("time");
export const Coins = createStaff3DIcon("coins");
export const Compass = createStaff3DIcon("map-pin");
export const Copy = createStaff3DIcon("file-text");
export const Crown = createStaff3DIcon("crown");
export const Delete = createStaff3DIcon("trash");
export const Download = createStaff3DIcon("arrow-up-right");
export const ExternalLink = createStaff3DIcon("arrow-up-right");
export const Eye = createStaff3DIcon("eye");
export const EyeOff = createStaff3DIcon("eye");
export const FileText = createStaff3DIcon("file-text");
export const Gift = createStaff3DIcon("user-vip");
export const Globe = createStaff3DIcon("globe");
export const History = createStaff3DIcon("receipt-text");
export const Landmark = createStaff3DIcon("landmark");
export const Layers = createStaff3DIcon("rows-3");
export const LayoutGrid = createStaff3DIcon("rows-3");
export const Loader2 = createStaff3DIcon("loader-ring", true);
export const Lock = createStaff3DIcon("pin-lock");
export const MapPin = createStaff3DIcon("map-pin");
export const Minus = createStaff3DIcon("minus");
export const Moon = createStaff3DIcon("theme-dark");
export const MoreHorizontal = createStaff3DIcon("rows-3");
export const Package = createStaff3DIcon("box-in");
export const PackagePlus = createStaff3DIcon("box-in");
export const Pencil = createStaff3DIcon("edit");
export const PieChart = createStaff3DIcon("nav-dash");
export const PiggyBank = createStaff3DIcon("wallet");
export const Plus = createStaff3DIcon("plus");
export const Printer = createStaff3DIcon("file-text");
export const QrCode = createStaff3DIcon("qr");
export const ReceiptText = createStaff3DIcon("receipt-text");
export const RefreshCw = createStaff3DIcon("refresh");
export const RotateCcw = createStaff3DIcon("rotate-ccw");
export const Rows3 = createStaff3DIcon("rows-3");
export const Save = createStaff3DIcon("save");
export const ScanLine = createStaff3DIcon("radar");
export const ScrollText = createStaff3DIcon("receipt-text");
export const Search = createStaff3DIcon("search");
export const Send = createStaff3DIcon("send");
export const ShieldCheck = createStaff3DIcon("shield-verified");
export const ShoppingBag = createStaff3DIcon("shopping-cart");
export const ShoppingCart = createStaff3DIcon("shopping-cart");
export const Sparkles = createStaff3DIcon("sparkles");
export const Stamp = createStaff3DIcon("stamp");
export const Store = createStaff3DIcon("store");
export const Sun = createStaff3DIcon("theme-light");
export const Ticket = createStaff3DIcon("file-text");
export const Trash2 = createStaff3DIcon("trash");
export const TrendingDown = createStaff3DIcon("arrow-down-left");
export const TrendingUp = createStaff3DIcon("arrow-up-right");
export const TriangleAlert = createStaff3DIcon("shield-verified");
export const UserCheck = createStaff3DIcon("shield-verified");
export const UserPlus = createStaff3DIcon("staff-switch");
export const UserRound = createStaff3DIcon("staff-not");
export const Volume2 = createStaff3DIcon("sound");
export const VolumeX = createStaff3DIcon("sound-off");
export const Wallet = createStaff3DIcon("wallet");
export const Warehouse = createStaff3DIcon("box-in");
export const X = createStaff3DIcon("close");
