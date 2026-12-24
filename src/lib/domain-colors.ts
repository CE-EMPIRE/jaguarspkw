import type { OwnerView } from "./staff-views.ts";

/**
 * JAGUAR SPK — Perfect Dashboard Semantic Domain Color System (2026)
 *
 * Single source of truth that color-codes every menu, icon category, workspace header,
 * shortcut pill, KPI strip, product category, and expense category into 6 clear,
 * calm, eye-friendly functional domains:
 *
 *  1. sales      (Emerald / Neon Green)  — ภาพรวม & ขายหน้าร้าน POS & เงินสด
 *  2. ops        (Sky / Cyan)            — ออเดอร์จัดส่ง, คลังสต๊อก, เมนู, โอน/QR
 *  3. finance    (Royal Gold / Amber)    — ปิดกะ, บัญชี & เงินพักทุน, ตู้เซฟเก็บกำไร
 *  4. production (Warm Orange)           — คำนวณหม้อต้ม & ต้นทุนผลิต, มิกเซอร์, บุหรี่
 *  5. people     (Violet / Fuchsia)      — สมาชิกตอกบัตร, แจก/แถม/โควต้า, พนงซื้อราคาทุน, สำรองจ่าย
 *  6. system     (Indigo / Slate)        — บอทแชท AI, ตั้งค่า & บันทึกระบบ
 */

export type DomainId =
  | "sales"
  | "ops"
  | "finance"
  | "production"
  | "people"
  | "system";

export interface DomainStyle {
  id: DomainId;
  groupLabel: string;
  badgeLabel: string;
  accentHex: string;
  cssVar: string;
  dotCls: string;
  barCls: string;
  topLineCls: string;
  textCls: string;
  activePillCls: string;
  idleChipCls: string;
  mobileActiveCls: string;
  headerSurfaceCls: string;
  headerIconWrapCls: string;
  headerBadgeCls: string;
  drawerActiveCls: string;
  drawerIdleCls: string;
  drawerGroupTextCls: string;
}

export const DOMAIN_STYLES: Record<DomainId, DomainStyle> = {
  sales: {
    id: "sales",
    groupLabel: "ขายหน้าร้าน & ภาพรวม",
    badgeLabel: "ขาย & ยอดรายวัน",
    accentHex: "#10B981",
    cssVar: "var(--dom-sales)",
    dotCls: "bg-emerald-400",
    barCls: "bg-emerald-400",
    topLineCls: "from-emerald-400/90 via-[#A6FF00]/80 to-emerald-500/40",
    textCls: "text-emerald-400",
    activePillCls: "bg-[#A6FF00] text-[#050816] border-[#A6FF00]",
    idleChipCls:
      "border-white/10 bg-[#112615] text-emerald-100 hover:border-emerald-400/55 hover:bg-[#213037]",
    mobileActiveCls:
      "border border-emerald-400/45 bg-emerald-500/12 text-[#A6FF00]",
    headerSurfaceCls: "border-white/10 bg-[#0D1F10]",
    headerIconWrapCls: "border-white/10 bg-[#112615]",
    headerBadgeCls: "border-emerald-400/35 bg-emerald-500/12 text-emerald-300",
    drawerActiveCls: "border-emerald-400/55 bg-emerald-500/14 text-white",
    drawerIdleCls:
      "border-white/8 bg-[#0D1F10] text-white hover:border-emerald-400/40 hover:bg-[#112615]",
    drawerGroupTextCls: "text-emerald-400",
  },
  ops: {
    id: "ops",
    groupLabel: "คลังสต๊อก · เมนู & จัดส่ง",
    badgeLabel: "คลัง & จัดส่ง",
    accentHex: "#38BDF8",
    cssVar: "var(--dom-ops)",
    dotCls: "bg-sky-400",
    barCls: "bg-sky-400",
    topLineCls: "from-sky-400/90 via-cyan-300/80 to-sky-500/40",
    textCls: "text-sky-400",
    activePillCls: "bg-sky-400 text-[#050816] border-sky-400",
    idleChipCls:
      "border-white/10 bg-[#112615] text-sky-100 hover:border-sky-400/55 hover:bg-[#213037]",
    mobileActiveCls: "border border-sky-400/45 bg-sky-500/12 text-sky-300",
    headerSurfaceCls: "border-white/10 bg-[#0D1F10]",
    headerIconWrapCls: "border-white/10 bg-[#112615]",
    headerBadgeCls: "border-sky-400/35 bg-sky-500/12 text-sky-300",
    drawerActiveCls: "border-sky-400/55 bg-sky-500/14 text-white",
    drawerIdleCls:
      "border-white/8 bg-[#0D1F10] text-white hover:border-sky-400/40 hover:bg-[#112615]",
    drawerGroupTextCls: "text-sky-400",
  },
  finance: {
    id: "finance",
    groupLabel: "การเงิน · ปิดกะ & ตู้เซฟ",
    badgeLabel: "การเงิน & ปิดกะ",
    accentHex: "#FFC400",
    cssVar: "var(--dom-finance)",
    dotCls: "bg-[#FFC400]",
    barCls: "bg-[#FFC400]",
    topLineCls: "from-[#FFC400]/95 via-amber-300/80 to-amber-500/40",
    textCls: "text-[#FFC400]",
    activePillCls: "bg-[#FFC400] text-[#050816] border-[#FFC400]",
    idleChipCls:
      "border-white/10 bg-[#112615] text-amber-100 hover:border-[#FFC400]/55 hover:bg-[#213037]",
    mobileActiveCls: "border border-[#FFC400]/45 bg-[#FFC400]/12 text-[#FFC400]",
    headerSurfaceCls: "border-white/10 bg-[#0D1F10]",
    headerIconWrapCls: "border-white/10 bg-[#112615]",
    headerBadgeCls: "border-[#FFC400]/35 bg-[#FFC400]/12 text-[#FFC400]",
    drawerActiveCls: "border-[#FFC400]/55 bg-[#FFC400]/14 text-white",
    drawerIdleCls:
      "border-white/8 bg-[#0D1F10] text-white hover:border-[#FFC400]/40 hover:bg-[#112615]",
    drawerGroupTextCls: "text-[#FFC400]",
  },
  production: {
    id: "production",
    groupLabel: "ผลิต & ต้นทุนหม้อต้ม",
    badgeLabel: "ผลิต & ต้นทุน",
    accentHex: "#FB923C",
    cssVar: "var(--dom-prod)",
    dotCls: "bg-orange-400",
    barCls: "bg-orange-400",
    topLineCls: "from-orange-400/95 via-amber-400/80 to-orange-500/40",
    textCls: "text-orange-400",
    activePillCls: "bg-orange-400 text-[#050816] border-orange-400",
    idleChipCls:
      "border-white/10 bg-[#112615] text-orange-100 hover:border-orange-400/55 hover:bg-[#213037]",
    mobileActiveCls: "border border-orange-400/45 bg-orange-500/12 text-orange-300",
    headerSurfaceCls: "border-white/10 bg-[#0D1F10]",
    headerIconWrapCls: "border-white/10 bg-[#112615]",
    headerBadgeCls: "border-orange-400/35 bg-orange-500/12 text-orange-300",
    drawerActiveCls: "border-orange-400/55 bg-orange-500/14 text-white",
    drawerIdleCls:
      "border-white/8 bg-[#0D1F10] text-white hover:border-orange-400/40 hover:bg-[#112615]",
    drawerGroupTextCls: "text-orange-400",
  },
  people: {
    id: "people",
    groupLabel: "สมาชิก · แจก/แถม & ทีมงาน",
    badgeLabel: "สมาชิก & ทีมงาน",
    accentHex: "#C084FC",
    cssVar: "var(--dom-people)",
    dotCls: "bg-violet-400",
    barCls: "bg-violet-400",
    topLineCls: "from-violet-400/95 via-fuchsia-400/80 to-purple-500/40",
    textCls: "text-violet-300",
    activePillCls: "bg-violet-400 text-[#050816] border-violet-400",
    idleChipCls:
      "border-white/10 bg-[#112615] text-violet-100 hover:border-violet-400/55 hover:bg-[#213037]",
    mobileActiveCls: "border border-violet-400/45 bg-violet-500/12 text-violet-300",
    headerSurfaceCls: "border-white/10 bg-[#0D1F10]",
    headerIconWrapCls: "border-white/10 bg-[#112615]",
    headerBadgeCls: "border-violet-400/35 bg-violet-500/12 text-violet-300",
    drawerActiveCls: "border-violet-400/55 bg-violet-500/14 text-white",
    drawerIdleCls:
      "border-white/8 bg-[#0D1F10] text-white hover:border-violet-400/40 hover:bg-[#112615]",
    drawerGroupTextCls: "text-violet-300",
  },
  system: {
    id: "system",
    groupLabel: "บอทอัตโนมัติ & ตั้งค่าระบบ",
    badgeLabel: "ระบบ & บอท",
    accentHex: "#818CF8",
    cssVar: "var(--dom-system)",
    dotCls: "bg-indigo-400",
    barCls: "bg-indigo-400",
    topLineCls: "from-indigo-400/90 via-sky-400/70 to-indigo-500/40",
    textCls: "text-indigo-300",
    activePillCls: "bg-indigo-400 text-[#050816] border-indigo-400",
    idleChipCls:
      "border-white/10 bg-[#112615] text-indigo-100 hover:border-indigo-400/55 hover:bg-[#213037]",
    mobileActiveCls: "border border-indigo-400/45 bg-indigo-500/12 text-indigo-300",
    headerSurfaceCls: "border-white/10 bg-[#0D1F10]",
    headerIconWrapCls: "border-white/10 bg-[#112615]",
    headerBadgeCls: "border-indigo-400/35 bg-indigo-500/12 text-indigo-300",
    drawerActiveCls: "border-indigo-400/55 bg-indigo-500/14 text-white",
    drawerIdleCls:
      "border-white/8 bg-[#0D1F10] text-white hover:border-indigo-400/40 hover:bg-[#112615]",
    drawerGroupTextCls: "text-indigo-300",
  },
};

export const VIEW_DOMAIN: Record<OwnerView, DomainId> = {
  dash: "sales",
  pos: "sales",
  orders: "ops",
  stock: "ops",
  menu: "ops",
  shift: "finance",
  ledger: "finance",
  vault: "finance",
  boil: "production",
  stamp: "people",
  perks: "people",
  freebie: "people",
  quota: "people",
  staffbuy: "people",
  bot: "system",
  settings: "system",
};

export function getDomainStyle(domain: DomainId): DomainStyle {
  return DOMAIN_STYLES[domain];
}

export function getViewDomain(view: OwnerView): DomainId {
  return VIEW_DOMAIN[view] ?? "sales";
}

export function getViewDomainStyle(view: OwnerView): DomainStyle {
  return DOMAIN_STYLES[getViewDomain(view)];
}

/** Semantic color tokens for product categories (shared across POS Counter & Stock Panel). */
export const PRODUCT_CAT_COLORS: Record<
  string,
  {
    activeCls: string;
    idleCls: string;
    sectionBarCls: string;
    sectionTextCls: string;
    badgeCls: string;
  }
> = {
  all: {
    activeCls: "border-[#FFC400] bg-[#FFC400] text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-amber-100 hover:border-[#FFC400]/50",
    sectionBarCls: "bg-[#FFC400]",
    sectionTextCls: "text-[#FFC400]",
    badgeCls: "border-[#FFC400]/30 bg-[#FFC400]/10 text-[#FFC400]",
  },
  bottle: {
    activeCls: "border-emerald-500 bg-[#00A651] text-white",
    idleCls: "border-[#00A651]/25 bg-[#0D1F10] text-[#E0F4FF] hover:border-[#00A651]/60",
    sectionBarCls: "bg-[#00A651]",
    sectionTextCls: "text-[#00A651]",
    badgeCls: "border-[#00A651]/30 bg-[#00A651]/10 text-[#A6FF00]",
  },
  promo_gy: {
    activeCls: "border-[#C88700] bg-gradient-to-r from-[#00A651] to-[#FFC400] text-[#170F00]",
    idleCls: "border-[#FFC400]/45 bg-[#0D1F10] text-[#FFC400] hover:border-[#00A651]/60",
    sectionBarCls: "bg-gradient-to-b from-[#00A651] to-[#FFC400]",
    sectionTextCls: "text-[#FFC400]",
    badgeCls: "border-[#FFC400]/45 bg-[#FFC400]/10 text-[#FFC400]",
  },
  flower: {
    activeCls: "border-violet-400 bg-violet-400 text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-violet-100 hover:border-violet-400/50",
    sectionBarCls: "bg-violet-400",
    sectionTextCls: "text-violet-300",
    badgeCls: "border-violet-400/30 bg-violet-500/10 text-violet-300",
  },
  smoke: {
    activeCls: "border-orange-400 bg-orange-400 text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-orange-100 hover:border-orange-400/50",
    sectionBarCls: "bg-orange-400",
    sectionTextCls: "text-orange-300",
    badgeCls: "border-orange-400/30 bg-orange-500/10 text-orange-300",
  },
  addon: {
    activeCls: "border-sky-400 bg-sky-400 text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-sky-100 hover:border-sky-400/50",
    sectionBarCls: "bg-sky-400",
    sectionTextCls: "text-sky-300",
    badgeCls: "border-sky-400/30 bg-sky-500/10 text-sky-300",
  },
  combo: {
    activeCls: "border-[#A6FF00] bg-[#A6FF00] text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-lime-100 hover:border-[#A6FF00]/50",
    sectionBarCls: "bg-[#A6FF00]",
    sectionTextCls: "text-[#A6FF00]",
    badgeCls: "border-[#A6FF00]/30 bg-[#A6FF00]/10 text-[#A6FF00]",
  },
  low: {
    activeCls: "border-amber-400 bg-amber-400 text-[#050816]",
    idleCls: "border-amber-400/25 bg-[#112615] text-amber-200 hover:border-amber-300/60",
    sectionBarCls: "bg-amber-400",
    sectionTextCls: "text-amber-300",
    badgeCls: "border-amber-400/30 bg-amber-500/10 text-amber-300",
  },
  out: {
    activeCls: "border-rose-400 bg-rose-400 text-[#050816]",
    idleCls: "border-rose-400/25 bg-[#112615] text-rose-200 hover:border-rose-300/60",
    sectionBarCls: "bg-rose-400",
    sectionTextCls: "text-rose-300",
    badgeCls: "border-rose-400/30 bg-rose-500/10 text-rose-300",
  },
  untracked: {
    activeCls: "border-slate-300 bg-slate-300 text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-slate-200 hover:border-slate-300/60",
    sectionBarCls: "bg-slate-400",
    sectionTextCls: "text-slate-300",
    badgeCls: "border-slate-400/30 bg-slate-500/10 text-slate-300",
  },
};

/** Semantic colors for Orders status & channel filter pills. */
export const ORDER_FILTER_COLORS: Record<string, { activeCls: string; idleCls: string }> = {
  all: {
    activeCls: "bg-[#FFC400] text-[#050816]",
    idleCls: "text-amber-200/80 hover:bg-[#FFC400]/10 hover:text-amber-100",
  },
  received: {
    activeCls: "bg-amber-400 text-[#050816]",
    idleCls: "text-amber-200/80 hover:bg-amber-400/12 hover:text-amber-100",
  },
  delivering: {
    activeCls: "bg-orange-400 text-[#050816]",
    idleCls: "text-orange-200/80 hover:bg-orange-400/12 hover:text-orange-100",
  },
  delivered: {
    activeCls: "bg-emerald-400 text-[#050816]",
    idleCls: "text-emerald-200/80 hover:bg-emerald-400/12 hover:text-emerald-100",
  },
  cash: {
    activeCls: "bg-[#00A651] text-white",
    idleCls: "text-emerald-200/80 hover:bg-emerald-500/15 hover:text-emerald-100",
  },
  qr: {
    activeCls: "bg-sky-400 text-[#050816]",
    idleCls: "text-sky-200/80 hover:bg-sky-400/12 hover:text-sky-100",
  },
  cancelled: {
    activeCls: "bg-rose-400 text-[#050816]",
    idleCls: "text-rose-200/80 hover:bg-rose-400/12 hover:text-rose-100",
  },
};

/** Semantic colors for the 4 Ledger workspace tabs. */
export const LEDGER_TAB_COLORS: Record<
  "overview" | "expense" | "advance" | "history",
  { activeCls: string; idleCls: string }
> = {
  overview: {
    activeCls: "border-[#FFC400] bg-[#FFC400] text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-amber-100/90 hover:border-[#FFC400]/50",
  },
  expense: {
    activeCls: "border-orange-400 bg-orange-400 text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-orange-100/90 hover:border-orange-400/50",
  },
  advance: {
    activeCls: "border-sky-400 bg-sky-400 text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-sky-100/90 hover:border-sky-400/50",
  },
  history: {
    activeCls: "border-emerald-400 bg-emerald-400 text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-emerald-100/90 hover:border-emerald-400/50",
  },
};

/** Semantic colors for Perks (Giveaway / Freebie / Staff Quota) tabs. */
export const PERK_TAB_COLORS: Record<
  "giveaway" | "freebie" | "quota",
  { activeCls: string; idleCls: string; subActiveCls: string; subIdleCls: string }
> = {
  giveaway: {
    activeCls: "border-fuchsia-400 bg-fuchsia-400 text-[#050816]",
    idleCls: "border-white/10 bg-[#0D1F10] text-fuchsia-100 hover:border-fuchsia-400/50",
    subActiveCls: "text-[#050816]/80",
    subIdleCls: "text-fuchsia-300",
  },
  freebie: {
    activeCls: "border-[#FFC400] bg-[#FFC400] text-[#050816]",
    idleCls: "border-white/10 bg-[#0D1F10] text-amber-100 hover:border-[#FFC400]/50",
    subActiveCls: "text-[#050816]/80",
    subIdleCls: "text-[#FFC400]",
  },
  quota: {
    activeCls: "border-violet-400 bg-violet-400 text-[#050816]",
    idleCls: "border-white/10 bg-[#0D1F10] text-violet-100 hover:border-violet-400/50",
    subActiveCls: "text-[#050816]/80",
    subIdleCls: "text-violet-300",
  },
};

/** Semantic colors for Boil-Pot & Cost Calculator tabs. */
export const BOIL_TAB_COLORS: Record<"pot" | "cost_sheet", { activeCls: string; idleCls: string }> = {
  pot: {
    activeCls: "border-orange-400 bg-orange-400 text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-orange-100 hover:border-orange-400/50",
  },
  cost_sheet: {
    activeCls: "border-[#FFC400] bg-[#FFC400] text-[#050816]",
    idleCls: "border-white/10 bg-[#112615] text-amber-100 hover:border-[#FFC400]/50",
  },
};
