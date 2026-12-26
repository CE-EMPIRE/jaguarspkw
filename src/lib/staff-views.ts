/**
 * Direct 1-tap workspace view contract for the `/staff` backoffice shell.
 * Every high-frequency operational workspace (including shift, menu, vault, bot)
 * is a direct top-level view without multi-layer nested sub-tabs.
 */

export type OwnerView =
  | "pos"
  | "orders"
  | "stamp"
  | "shift"
  | "dash"
  | "menu"
  | "stock"
  | "boil"
  | "freebie"
  | "quota"
  | "perks"
  | "staffbuy"
  | "ledger"
  | "vault"
  | "bot"
  | "settings"
  | "media";

export type LegacyOwnerView = OwnerView | "logs";

export type SettingsSubTab = "general" | "logs";
export type StaffSubTab = SettingsSubTab;

export const OWNER_VIEWS: readonly OwnerView[] = [
  "pos",
  "orders",
  "stamp",
  "shift",
  "dash",
  "menu",
  "stock",
  "boil",
  "perks",
  "freebie",
  "quota",
  "staffbuy",
  "ledger",
  "vault",
  "bot",
  "settings",
  "media",
] as const;

export const LEGACY_OWNER_VIEWS: readonly LegacyOwnerView[] = [
  ...OWNER_VIEWS,
  "logs",
] as const;

const OWNER_SET = new Set<string>(OWNER_VIEWS);
const LEGACY_SET = new Set<string>(LEGACY_OWNER_VIEWS);

export function isLegacyOrOwnerView(raw: unknown): raw is LegacyOwnerView {
  return typeof raw === "string" && LEGACY_SET.has(raw);
}

export function resolveStaffView(raw?: string | null): { view: OwnerView; subTab?: StaffSubTab } {
  const key = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (key === "logs") return { view: "settings", subTab: "logs" };
  if (OWNER_SET.has(key)) return { view: key as OwnerView };
  return { view: "dash" };
}

// Internal keep-alive buckets. Visible navigation uses the direct workspace registry.
export type PrimaryStaffTab = "dash" | "pos" | "ledger" | "stock" | "shift";
export type PosSubTab = "sale" | "orders";
export type PosSaleMode = "normal" | "perks" | "staffbuy";
export type LedgerSubTab = "ledger" | "vault";
export type StockSubTab = "stock" | "boil" | "menu";
export type DrawerOnlyView = "stamp" | "bot" | "settings" | "logs" | "media";

export const PRIMARY_5_TABS: readonly PrimaryStaffTab[] = ["dash", "pos", "ledger", "stock", "shift"];

export type ConsolidatedStaffRoute = {
  primaryTab: PrimaryStaffTab;
  drawerView?: DrawerOnlyView;
  posSub: PosSubTab;
  posMode: PosSaleMode;
  ledgerSub: LedgerSubTab;
  stockSub: StockSubTab;
  settingsSub: SettingsSubTab;
};

/**
 * Retains the existing panel cache buckets behind independent workspace URLs.
 * These buckets are implementation details, not nested menus in the UI.
 */
export function consolidateStaffView(raw?: string | null): ConsolidatedStaffRoute {
  const resolved = resolveStaffView(raw);
  const v = resolved.view;
  const base: ConsolidatedStaffRoute = {
    primaryTab: "dash",
    posSub: "sale",
    posMode: "normal",
    ledgerSub: "ledger",
    stockSub: "stock",
    settingsSub: resolved.subTab ?? "general",
  };
  switch (v) {
    case "dash":
      return { ...base, primaryTab: "dash" };
    case "pos":
      return { ...base, primaryTab: "pos", posSub: "sale", posMode: "normal" };
    case "orders":
      return { ...base, primaryTab: "pos", posSub: "orders", posMode: "normal" };
    case "freebie":
    case "quota":
    case "perks":
      return { ...base, primaryTab: "pos", posSub: "sale", posMode: "perks" };
    case "staffbuy":
      return { ...base, primaryTab: "pos", posSub: "sale", posMode: "staffbuy" };
    case "ledger":
      return { ...base, primaryTab: "ledger", ledgerSub: "ledger" };
    case "vault":
      return { ...base, primaryTab: "ledger", ledgerSub: "vault" };
    case "stock":
      return { ...base, primaryTab: "stock", stockSub: "stock" };
    case "boil":
      return { ...base, primaryTab: "stock", stockSub: "boil" };
    case "menu":
      return { ...base, primaryTab: "stock", stockSub: "menu" };
    case "shift":
      return { ...base, primaryTab: "shift" };
    case "stamp":
      return { ...base, primaryTab: "dash", drawerView: "stamp" };
    case "bot":
      return { ...base, primaryTab: "dash", drawerView: "bot" };
    case "settings":
      if (resolved.subTab === "logs") {
        return { ...base, primaryTab: "dash", drawerView: "logs", settingsSub: "logs" };
      }
      return { ...base, primaryTab: "dash", drawerView: "settings", settingsSub: resolved.subTab ?? "general" };
    case "media":
      return { ...base, primaryTab: "dash", drawerView: "media" };
  }
}

// ── Staff /staff search-param transitions ───────────────────────────────────
// Pure helpers so tab/member deep-linking stays testable and consistent:
// the URL always mirrors the active workspace instead of only syncing when
// a pagination param happens to be present.

export type StaffSearchShape = {
  view?: LegacyOwnerView;
  pick?: string;
  page?: number;
};

/** Switch workspace: set `view`, drop pagination, and drop the member pick unless stamping. */
export function withStaffView(prev: StaffSearchShape, view: LegacyOwnerView): StaffSearchShape {
  const next: StaffSearchShape = { ...prev, view };
  delete next.page;
  if (view !== "stamp") delete next.pick;
  return next;
}

/** Pick a member for stamping: open the stamp workspace and record the member in the URL. */
export function withStaffPick(prev: StaffSearchShape, pick: string): StaffSearchShape {
  const next: StaffSearchShape = { ...prev, view: "stamp", pick };
  delete next.page;
  return next;
}

/** Clear only the member pick, keeping the current workspace. */
export function withoutStaffPick(prev: StaffSearchShape): StaffSearchShape {
  if (prev.pick === undefined) return prev;
  const next: StaffSearchShape = { ...prev };
  delete next.pick;
  return next;
}
