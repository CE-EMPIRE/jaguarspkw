import type { OwnerView } from "./staff-views.ts";

/**
 * JAGUAR SPK — Perfect Dashboard Semantic Domain Color System (2026)
 *
 * Single source of truth that color-codes every menu, icon category, workspace header,
 * shortcut pill, KPI strip, product category, and expense category into 6 clear,
 * calm, eye-friendly functional domains:
 *
 *  1. sales      (Emerald / Neon Green)  — ภาพรวม & ขายหน้าร้าน POS & เงินสด
 *  2. ops        (Sky / Cyan)            — ออเดอร์รับหน้าร้าน, โอน/QR, สลิป, บอทแชท Telegram
 *  3. finance    (Royal Gold)            — ปิดกะ, บัญชี & เงินพักทุน, ตู้เซฟเก็บกำไร
 *  4. production (Amethyst Purple)       — คลังสต๊อก, เมนู, คำนวณหม้อต้ม & ต้นทุนผลิต
 *  5. people     (Royal Gold)            — บัตรสมาชิก VIP, แจก/แถม/โควต้า, พนงซื้อราคาทุน
 *  6. system     (Titanium Silver)       — ตั้งค่า & บันทึกระบบ
 *
 * finance and people share gold on purpose: the design spec gives VIP and the safe one colour.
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
    groupLabel: "ออเดอร์ · โอน/QR & แชท",
    badgeLabel: "ออเดอร์ & แชท",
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
    groupLabel: "คลังสต๊อก · เมนู & หม้อต้ม",
    badgeLabel: "คลัง & ผลิต",
    accentHex: "#A855F7",
    cssVar: "var(--dom-prod)",
    dotCls: "bg-purple-400",
    barCls: "bg-purple-400",
    topLineCls: "from-purple-400/95 via-fuchsia-400/80 to-purple-500/40",
    textCls: "text-purple-400",
    activePillCls: "bg-purple-400 text-[#050816] border-purple-400",
    idleChipCls:
      "border-white/10 bg-[#112615] text-purple-100 hover:border-purple-400/55 hover:bg-[#213037]",
    mobileActiveCls: "border border-purple-400/45 bg-purple-500/12 text-purple-300",
    headerSurfaceCls: "border-white/10 bg-[#0D1F10]",
    headerIconWrapCls: "border-white/10 bg-[#112615]",
    headerBadgeCls: "border-purple-400/35 bg-purple-500/12 text-purple-300",
    drawerActiveCls: "border-purple-400/55 bg-purple-500/14 text-white",
    drawerIdleCls:
      "border-white/8 bg-[#0D1F10] text-white hover:border-purple-400/40 hover:bg-[#112615]",
    drawerGroupTextCls: "text-purple-400",
  },
  people: {
    id: "people",
    groupLabel: "สมาชิก · แจก/แถม & ทีมงาน",
    badgeLabel: "สมาชิก & ทีมงาน",
    accentHex: "#FFC400",
    cssVar: "var(--dom-people)",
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
  system: {
    id: "system",
    groupLabel: "ตั้งค่า & บันทึกระบบ",
    badgeLabel: "ระบบ",
    accentHex: "#94A3B8",
    cssVar: "var(--dom-system)",
    dotCls: "bg-slate-400",
    barCls: "bg-slate-400",
    topLineCls: "from-slate-400/90 via-[#FFC400]/60 to-slate-500/40",
    textCls: "text-slate-300",
    activePillCls: "bg-slate-400 text-[#050816] border-slate-400",
    idleChipCls:
      "border-white/10 bg-[#112615] text-slate-100 hover:border-slate-400/55 hover:bg-[#213037]",
    mobileActiveCls: "border border-slate-400/45 bg-slate-500/12 text-slate-300",
    headerSurfaceCls: "border-white/10 bg-[#0D1F10]",
    headerIconWrapCls: "border-white/10 bg-[#112615]",
    headerBadgeCls: "border-slate-400/35 bg-slate-500/12 text-slate-300",
    drawerActiveCls: "border-slate-400/55 bg-slate-500/14 text-white",
    drawerIdleCls:
      "border-white/8 bg-[#0D1F10] text-white hover:border-slate-400/40 hover:bg-[#112615]",
    drawerGroupTextCls: "text-slate-300",
  },
};

export const VIEW_DOMAIN: Record<OwnerView, DomainId> = {
  dash: "sales",
  pos: "sales",
  orders: "ops",
  stock: "production",
  menu: "production",
  shift: "finance",
  ledger: "finance",
  vault: "finance",
  boil: "production",
  stamp: "people",
  perks: "people",
  freebie: "people",
  quota: "people",
  staffbuy: "people",
  bot: "ops",
  settings: "system",
  media: "ops",
};

export function getDomainStyle(domain: DomainId): DomainStyle {
  return DOMAIN_STYLES[domain];
}

export function getViewDomain(view: OwnerView | "logs"): DomainId {
  if (view === "logs") return "system";
  return VIEW_DOMAIN[view] ?? "sales";
}

export function getViewDomainStyle(view: OwnerView): DomainStyle {
  return DOMAIN_STYLES[getViewDomain(view)];
}

const SF_FILTER_ON = "sf-filter-on";
const SF_FILTER_IDLE = "sf-filter-idle";

type CatTone = "emerald" | "amber" | "danger" | "neutral";

const CAT_TONE_CLS: Record<CatTone, { bar: string; text: string; badge: string }> = {
  emerald: {
    bar: "bg-[var(--sf-emerald)]",
    text: "text-[var(--sf-emerald-ink)]",
    badge:
      "border-[color-mix(in_srgb,var(--sf-emerald)_30%,transparent)] bg-[var(--sf-emerald-soft)] text-[var(--sf-emerald-ink)]",
  },
  amber: {
    bar: "bg-[var(--sf-amber)]",
    text: "text-[var(--sf-amber)]",
    badge: "border-[color-mix(in_srgb,var(--sf-amber)_30%,transparent)] bg-[var(--sf-amber-soft)] text-[var(--sf-amber)]",
  },
  danger: {
    bar: "bg-[var(--sf-danger)]",
    text: "text-[var(--sf-danger)]",
    badge: "border-[color-mix(in_srgb,var(--sf-danger)_30%,transparent)] bg-[var(--sf-danger-soft)] text-[var(--sf-danger)]",
  },
  neutral: {
    bar: "bg-[var(--sf-ink-3)]",
    text: "text-[var(--sf-ink-2)]",
    badge: "border-[var(--sf-line)] bg-[var(--sf-surface-2)] text-[var(--sf-ink-2)]",
  },
};

function catStyle(tone: CatTone) {
  const t = CAT_TONE_CLS[tone];
  return {
    activeCls: SF_FILTER_ON,
    idleCls: SF_FILTER_IDLE,
    sectionBarCls: t.bar,
    sectionTextCls: t.text,
    badgeCls: t.badge,
  };
}

/** Instrument Frame tones for product categories (shared across POS Counter & Stock Panel). */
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
  all: catStyle("emerald"),
  bottle: catStyle("emerald"),
  promo_gy: catStyle("amber"),
  flower: catStyle("neutral"),
  smoke: catStyle("neutral"),
  addon: catStyle("neutral"),
  combo: catStyle("emerald"),
  low: catStyle("amber"),
  out: catStyle("danger"),
  untracked: catStyle("neutral"),
};

/** Instrument Frame chips for Orders status & channel filters (one selected tone). */
export const ORDER_FILTER_COLORS: Record<string, { activeCls: string; idleCls: string }> = {
  all: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
  received: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
  delivering: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
  delivered: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
  cash: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
  qr: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
  cancelled: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
};

/** Instrument Frame chips for the 4 Ledger workspace tabs. */
export const LEDGER_TAB_COLORS: Record<
  "overview" | "expense" | "advance" | "history",
  { activeCls: string; idleCls: string }
> = {
  overview: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
  expense: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
  advance: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
  history: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
};

/** Instrument Frame chips for Perks (Giveaway / Freebie / Staff Quota) tabs. */
export const PERK_TAB_COLORS: Record<
  "giveaway" | "freebie" | "quota",
  { activeCls: string; idleCls: string; subActiveCls: string; subIdleCls: string }
> = {
  giveaway: {
    activeCls: SF_FILTER_ON,
    idleCls: SF_FILTER_IDLE,
    subActiveCls: "text-[var(--sf-emerald-ink)]/80",
    subIdleCls: "text-[var(--sf-ink-3)]",
  },
  freebie: {
    activeCls: SF_FILTER_ON,
    idleCls: SF_FILTER_IDLE,
    subActiveCls: "text-[var(--sf-emerald-ink)]/80",
    subIdleCls: "text-[var(--sf-ink-3)]",
  },
  quota: {
    activeCls: SF_FILTER_ON,
    idleCls: SF_FILTER_IDLE,
    subActiveCls: "text-[var(--sf-emerald-ink)]/80",
    subIdleCls: "text-[var(--sf-ink-3)]",
  },
};

/** Instrument Frame chips for Boil-Pot & Cost Calculator tabs. */
export const BOIL_TAB_COLORS: Record<"pot" | "cost_sheet", { activeCls: string; idleCls: string }> = {
  pot: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
  cost_sheet: { activeCls: SF_FILTER_ON, idleCls: SF_FILTER_IDLE },
};
