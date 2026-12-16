/**
 * Shared React Query SWR cache + background prefetch orchestrator for `/staff`.
 *
 * Guarantees sub-1000ms (0ms from cache) tab switches across the 5 consolidated
 * backoffice modules:
 *   1) overview (dash + sales analysis + pockets)
 *   2) pos (POS catalog + live orders bill queue + perks/staffbuy)
 *   3) ledger (accounts + safe/vault)
 *   4) stock (18 SKU stock + boil cauldron + pricing/menu)
 *   5) shift (shift close reconciliation)
 */
import { keepPreviousData, QueryClient } from "@tanstack/react-query";
import { staffBotStatus, staffListCustomers, staffSystemLogs } from "@/lib/admin-api";
import { staffSalesAnalysis } from "@/lib/analysis-api";
import type { AnalysisPeriod } from "@/lib/sales-analysis";
import { staffBatchOverview, staffQuickPocketsSnapshot } from "@/lib/batch-api";
import type { DatePreset, Granularity } from "@/lib/date-range";
import type { HistoryPeriodPreset } from "@/lib/history-hub";
import { staffUnifiedHistory } from "@/lib/history-hub-api";
import { staffLedgerSummary } from "@/lib/ledger-api";
import { getMenuSubcats } from "@/lib/menu-subcats-api";
import {
  getMenuOverrides,
  staffDashboard,
  staffListOrders,
  staffShiftSummary,
} from "@/lib/ops-api";
import { staffPerksList } from "@/lib/perks-api";
import { staffStockOverview } from "@/lib/stock-api";
import { staffVaultSummary, type VaultRange } from "@/lib/vault-api";
import { resolveStaffView } from "@/lib/staff-views";

export const STAFF_STALE_MS = 30_000;
export const STAFF_GC_MS = 5 * 60_000;

export const staffQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STAFF_STALE_MS,
      gcTime: STAFF_GC_MS,
      placeholderData: keepPreviousData,
      refetchOnWindowFocus: false,
      // Pause any `refetchInterval` polling while the tab/app is hidden (mobile app switch).
      refetchIntervalInBackground: false,
      retry: 1,
    },
  },
});

export type AnalysisQueryFilter = {
  period: AnalysisPeriod;
  fromDate: string | null;
  toDate: string | null;
  startTime: string | null;
  endTime: string | null;
};

export type LedgerQueryFilter = {
  preset: DatePreset;
  from: string | null;
  to: string | null;
  granularity: Granularity;
};

export type VaultQueryFilter = {
  range: VaultRange;
  preset: string | null;
  from: string | null;
  to: string | null;
};

export const DEFAULT_ANALYSIS_FILTER: AnalysisQueryFilter = {
  period: "daily",
  fromDate: null,
  toDate: null,
  startTime: null,
  endTime: null,
};

export const DEFAULT_LEDGER_FILTER: LedgerQueryFilter = {
  preset: "today",
  from: null,
  to: null,
  granularity: "day",
};

export const DEFAULT_VAULT_FILTER: VaultQueryFilter = {
  range: "30d",
  preset: null,
  from: null,
  to: null,
};

export const STAFF_QUERY_KEYS = {
  dashboard: () => ["staff", "dashboard"] as const,
  orders: () => ["staff", "orders"] as const,
  pockets: () => ["staff", "pockets"] as const,
  salesAnalysis: (filter: AnalysisQueryFilter = DEFAULT_ANALYSIS_FILTER) =>
    ["staff", "salesAnalysis", filter] as const,
  ledger: (filter: LedgerQueryFilter = DEFAULT_LEDGER_FILTER) =>
    ["staff", "ledger", filter] as const,
  vault: (filter: VaultQueryFilter = DEFAULT_VAULT_FILTER) =>
    ["staff", "vault", filter] as const,
  stock: () => ["staff", "stock"] as const,
  batch: () => ["staff", "batch"] as const,
  shift: () => ["staff", "shift"] as const,
  menuOverrides: () => ["staff", "menuOverrides"] as const,
  menuSubcats: () => ["staff", "menuSubcats"] as const,
  perks: (preset = "today", kind = "all") => ["staff", "perks", preset, kind] as const,
  customers: () => ["staff", "customers"] as const,
  botStatus: (probe = false) => ["staff", "botStatus", probe] as const,
  logs: () => ["staff", "logs"] as const,
  unifiedHistory: (preset: HistoryPeriodPreset = "today") =>
    ["staff", "unifiedHistory", preset] as const,
};

const CORE_PREFETCH_THROTTLE = new Map<string, number>();

export function prefetchStaffChunk(targetView: string): void {
  if (typeof window === "undefined") return;
  const { view } = resolveStaffView(targetView);
  if (targetView === "pos" || view === "pos") {
    void import("@/components/ui/jaguar-pos-counter");
  }
  if (targetView === "perks") {
    void import("@/components/perks-panel");
  }
  if (targetView === "staffbuy") {
    void import("@/components/staff-buy-panel");
  }
  if (targetView === "shift" || view === "shift") {
    void import("@/components/ui/jaguar-shift-close");
  }
  if (targetView === "ledger" || view === "ledger") {
    void import("@/components/ledger-panel");
    void import("@/components/vault-panel");
  }
  if (targetView === "vault") {
    void import("@/components/vault-panel");
  }
  if (targetView === "stock" || view === "stock") {
    void import("@/components/stock-panel");
  }
  if (targetView === "boil") {
    void import("@/components/boil-panel");
  }
  if (targetView === "menu") {
    void import("@/components/staff-panels");
  }
  if (targetView === "bot") {
    void import("@/routes/bot-settings");
  }
  if (targetView === "logs" || targetView === "settings") {
    void import("@/components/ui/unified-history-hub");
  }
}

export const STAFF_CORE_TAB_FETCHERS = {
  dashboard: (token: string) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.dashboard(),
      queryFn: () => staffDashboard({ data: { token } }),
    }),
  pockets: (token: string) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.pockets(),
      queryFn: () => staffQuickPocketsSnapshot({ data: { token, preset: "today" } }),
    }),
  salesAnalysis: (token: string, filter: AnalysisQueryFilter = DEFAULT_ANALYSIS_FILTER) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.salesAnalysis(filter),
      queryFn: () =>
        staffSalesAnalysis({
          data: {
            token,
            period: filter.period,
            fromDate: filter.fromDate,
            toDate: filter.toDate,
            startTime: filter.startTime,
            endTime: filter.endTime,
          },
        }),
    }),
  orders: (token: string) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.orders(),
      queryFn: () => staffListOrders({ data: { token } }),
    }),
  ledger: (token: string, filter: LedgerQueryFilter = DEFAULT_LEDGER_FILTER) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.ledger(filter),
      queryFn: () =>
        staffLedgerSummary({
          data: {
            token,
            preset: filter.preset,
            from: filter.from,
            to: filter.to,
            granularity: filter.granularity,
          },
        }),
    }),
  vault: (token: string, filter: VaultQueryFilter = DEFAULT_VAULT_FILTER) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.vault(filter),
      queryFn: () =>
        staffVaultSummary({
          data: {
            token,
            range: filter.range,
            preset: filter.preset,
            from: filter.from,
            to: filter.to,
          },
        }),
    }),
  stock: (token: string) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.stock(),
      queryFn: () => staffStockOverview({ data: { token } }),
    }),
  batch: (token: string) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.batch(),
      queryFn: () => staffBatchOverview({ data: { token } }),
    }),
  menuOverrides: () =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.menuOverrides(),
      queryFn: () => getMenuOverrides(),
    }),
  menuSubcats: () =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.menuSubcats(),
      queryFn: () => getMenuSubcats(),
    }),
  shift: (token: string) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.shift(),
      queryFn: () => staffShiftSummary({ data: { token } }),
    }),
  perks: (token: string) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.perks("today", "all"),
      queryFn: () => staffPerksList({ data: { token, preset: "today", granularity: "day" } }),
    }),
  customers: (token: string) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.customers(),
      queryFn: () => staffListCustomers({ data: { token } }),
    }),
  botStatus: (token: string) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.botStatus(false),
      queryFn: () => staffBotStatus({ data: { token, probe: false } }),
    }),
  logs: (token: string) =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.logs(),
      queryFn: () => staffSystemLogs({ data: { token } }),
    }),
  unifiedHistory: (token: string, preset: HistoryPeriodPreset = "today") =>
    staffQueryClient.prefetchQuery({
      queryKey: STAFF_QUERY_KEYS.unifiedHistory(preset),
      queryFn: () => staffUnifiedHistory({ data: { token, preset } }),
    }),
};

/**
 * Background wave-staggered prefetch for `/staff` after PIN unlock.
 * Wave 0 (immediate): Overview essentials (dashboard, pockets, salesAnalysis, orders).
 * Wave 1 (900ms idle): Primary bottom-bar tabs (shift, stock, menuOverrides, menuSubcats + pos/shift chunks).
 * Wave 2 (2200ms idle): Secondary 4x2 Quick Grid modules + Unified History Hub.
 */
export async function prefetchAllStaffCoreTabs(token: string, force = false): Promise<void> {
  if (!token) return;
  const now = Date.now();
  const last = CORE_PREFETCH_THROTTLE.get(token) ?? 0;
  if (!force && now - last < 8_000) return;
  CORE_PREFETCH_THROTTLE.set(token, now);

  // Wave 0: Prioritized first-screen Overview data only (fast 4-query burst)
  await Promise.allSettled([
    STAFF_CORE_TAB_FETCHERS.dashboard(token),
    STAFF_CORE_TAB_FETCHERS.pockets(token),
    STAFF_CORE_TAB_FETCHERS.salesAnalysis(token),
    STAFF_CORE_TAB_FETCHERS.orders(token),
  ]);

  if (typeof window === "undefined") return;

  const scheduleIdle = (delayMs: number, fn: () => void) => {
    window.setTimeout(() => {
      if ("requestIdleCallback" in window) {
        (
          window as Window & {
            requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
          }
        ).requestIdleCallback(fn, { timeout: 1500 });
      } else {
        fn();
      }
    }, delayMs);
  };

  // Wave 1: Remaining bottom-bar tabs (POS & Shift) once Overview has painted
  scheduleIdle(700, () => {
    prefetchStaffChunk("pos");
    prefetchStaffChunk("shift");
    void Promise.allSettled([
      STAFF_CORE_TAB_FETCHERS.shift(token),
      STAFF_CORE_TAB_FETCHERS.stock(token),
      STAFF_CORE_TAB_FETCHERS.menuOverrides(),
      STAFF_CORE_TAB_FETCHERS.menuSubcats(),
    ]);
  });

  // Wave 2: 4x2 Quick Grid secondary modules + Unified History Hub
  scheduleIdle(2000, () => {
    prefetchStaffChunk("bot");
    prefetchStaffChunk("logs");
    void Promise.allSettled([
      STAFF_CORE_TAB_FETCHERS.ledger(token),
      STAFF_CORE_TAB_FETCHERS.vault(token),
      STAFF_CORE_TAB_FETCHERS.batch(token),
      STAFF_CORE_TAB_FETCHERS.perks(token),
      STAFF_CORE_TAB_FETCHERS.botStatus(token),
      STAFF_CORE_TAB_FETCHERS.unifiedHistory(token, "today"),
    ]);
  });
}

/** Targeted tab-level hover/touch prefetch (`onPointerEnter` / `onTouchStart`) for BOTH query data & lazy JS chunk. */
export function prefetchStaffTab(targetView: string, token: string): void {
  prefetchStaffChunk(targetView);
  if (!token) return;
  const { view } = resolveStaffView(targetView);
  if (view === "dash") {
    void Promise.all([
      STAFF_CORE_TAB_FETCHERS.dashboard(token),
      STAFF_CORE_TAB_FETCHERS.pockets(token),
      STAFF_CORE_TAB_FETCHERS.salesAnalysis(token),
    ]);
  } else if (view === "pos") {
    void Promise.all([
      STAFF_CORE_TAB_FETCHERS.orders(token),
      STAFF_CORE_TAB_FETCHERS.stock(token),
      STAFF_CORE_TAB_FETCHERS.menuOverrides(),
      STAFF_CORE_TAB_FETCHERS.menuSubcats(),
      STAFF_CORE_TAB_FETCHERS.perks(token),
    ]);
  } else if (view === "ledger") {
    void Promise.all([
      STAFF_CORE_TAB_FETCHERS.ledger(token),
      STAFF_CORE_TAB_FETCHERS.vault(token),
      STAFF_CORE_TAB_FETCHERS.pockets(token),
    ]);
  } else if (view === "stock") {
    void Promise.all([
      STAFF_CORE_TAB_FETCHERS.stock(token),
      STAFF_CORE_TAB_FETCHERS.batch(token),
      STAFF_CORE_TAB_FETCHERS.menuOverrides(),
      STAFF_CORE_TAB_FETCHERS.menuSubcats(),
    ]);
  } else if (view === "shift") {
    void Promise.all([
      STAFF_CORE_TAB_FETCHERS.shift(token),
      STAFF_CORE_TAB_FETCHERS.pockets(token),
    ]);
  } else if (targetView === "stamp") {
    void Promise.all([
      STAFF_CORE_TAB_FETCHERS.customers(token),
      STAFF_CORE_TAB_FETCHERS.dashboard(token),
    ]);
  } else if (targetView === "bot") {
    void STAFF_CORE_TAB_FETCHERS.botStatus(token);
  } else if (targetView === "logs") {
    void STAFF_CORE_TAB_FETCHERS.unifiedHistory(token, "today");
  } else if (targetView === "settings") {
    void Promise.all([
      STAFF_CORE_TAB_FETCHERS.unifiedHistory(token, "today"),
      STAFF_CORE_TAB_FETCHERS.customers(token),
    ]);
  }
}

export type StaffInvalidationGroup =
  | "dashboard"
  | "orders"
  | "pockets"
  | "salesAnalysis"
  | "ledger"
  | "vault"
  | "stock"
  | "batch"
  | "shift"
  | "menu"
  | "perks"
  | "customers"
  | "bot"
  | "logs";

const HISTORY_TRIGGER_GROUPS = new Set<StaffInvalidationGroup>([
  "orders",
  "pockets",
  "ledger",
  "vault",
  "stock",
  "batch",
  "shift",
  "perks",
  "customers",
  "logs",
]);

export async function invalidateStaffGroups(groups: StaffInvalidationGroup[]): Promise<void> {
  const unique = Array.from(new Set(groups));
  const shouldRefreshUnifiedHistory = unique.some((g) => HISTORY_TRIGGER_GROUPS.has(g));
  await Promise.all([
    ...(shouldRefreshUnifiedHistory
      ? [staffQueryClient.invalidateQueries({ queryKey: ["staff", "unifiedHistory"] })]
      : []),
    ...unique.map((group) => {
      switch (group) {
        case "dashboard":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "dashboard"] });
        case "orders":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "orders"] });
        case "pockets":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "pockets"] });
        case "salesAnalysis":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "salesAnalysis"] });
        case "ledger":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "ledger"] });
        case "vault":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "vault"] });
        case "stock":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "stock"] });
        case "batch":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "batch"] });
        case "shift":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "shift"] });
        case "menu":
          return Promise.all([
            staffQueryClient.invalidateQueries({ queryKey: ["staff", "menuOverrides"] }),
            staffQueryClient.invalidateQueries({ queryKey: ["staff", "menuSubcats"] }),
          ]);
        case "perks":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "perks"] });
        case "customers":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "customers"] });
        case "bot":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "botStatus"] });
        case "logs":
          return staffQueryClient.invalidateQueries({ queryKey: ["staff", "logs"] });
      }
    }),
  ]);
}

export async function fetchStaffDashboard(token: string, force = false) {
  if (force) await staffQueryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEYS.dashboard() });
  return staffQueryClient.fetchQuery({
    queryKey: STAFF_QUERY_KEYS.dashboard(),
    queryFn: () => staffDashboard({ data: { token } }),
  });
}

export async function fetchStaffOrders(token: string, force = false) {
  if (force) await staffQueryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEYS.orders() });
  return staffQueryClient.fetchQuery({
    queryKey: STAFF_QUERY_KEYS.orders(),
    queryFn: () => staffListOrders({ data: { token } }),
  });
}

export async function fetchStaffPockets(token: string, force = false) {
  if (force) await staffQueryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEYS.pockets() });
  return staffQueryClient.fetchQuery({
    queryKey: STAFF_QUERY_KEYS.pockets(),
    queryFn: () => staffQuickPocketsSnapshot({ data: { token, preset: "today" } }),
  });
}

export async function fetchStaffSalesAnalysis(
  token: string,
  filter: AnalysisQueryFilter = DEFAULT_ANALYSIS_FILTER,
  force = false,
) {
  const key = STAFF_QUERY_KEYS.salesAnalysis(filter);
  if (force) await staffQueryClient.invalidateQueries({ queryKey: key });
  return staffQueryClient.fetchQuery({
    queryKey: key,
    queryFn: () =>
      staffSalesAnalysis({
        data: {
          token,
          period: filter.period,
          fromDate: filter.fromDate,
          toDate: filter.toDate,
          startTime: filter.startTime,
          endTime: filter.endTime,
        },
      }),
  });
}

export async function fetchStaffLedger(
  token: string,
  filter: LedgerQueryFilter = DEFAULT_LEDGER_FILTER,
  force = false,
) {
  const key = STAFF_QUERY_KEYS.ledger(filter);
  if (force) await staffQueryClient.invalidateQueries({ queryKey: key });
  return staffQueryClient.fetchQuery({
    queryKey: key,
    queryFn: () =>
      staffLedgerSummary({
        data: {
          token,
          preset: filter.preset,
          from: filter.from,
          to: filter.to,
          granularity: filter.granularity,
        },
      }),
  });
}

export async function fetchStaffVault(
  token: string,
  filter: VaultQueryFilter = DEFAULT_VAULT_FILTER,
  force = false,
) {
  const key = STAFF_QUERY_KEYS.vault(filter);
  if (force) await staffQueryClient.invalidateQueries({ queryKey: key });
  return staffQueryClient.fetchQuery({
    queryKey: key,
    queryFn: () =>
      staffVaultSummary({
        data: {
          token,
          range: filter.range,
          preset: filter.preset,
          from: filter.from,
          to: filter.to,
        },
      }),
  });
}

export async function fetchStaffStock(token: string, force = false) {
  if (force) await staffQueryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEYS.stock() });
  return staffQueryClient.fetchQuery({
    queryKey: STAFF_QUERY_KEYS.stock(),
    queryFn: () => staffStockOverview({ data: { token } }),
  });
}

export async function fetchStaffBatch(token: string, force = false) {
  if (force) await staffQueryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEYS.batch() });
  return staffQueryClient.fetchQuery({
    queryKey: STAFF_QUERY_KEYS.batch(),
    queryFn: () => staffBatchOverview({ data: { token } }),
  });
}

export async function fetchStaffShift(token: string, force = false) {
  if (force) await staffQueryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEYS.shift() });
  return staffQueryClient.fetchQuery({
    queryKey: STAFF_QUERY_KEYS.shift(),
    queryFn: () => staffShiftSummary({ data: { token } }),
  });
}

export async function fetchStaffPerks(
  token: string,
  opts: {
    preset?: string | null;
    from?: string | null;
    to?: string | null;
    granularity?: string | null;
    kind?: string | null;
    employee?: string | null;
    category?: string | null;
  } = {},
  force = false,
) {
  const key = ["staff", "perks", opts] as const;
  if (force) await staffQueryClient.invalidateQueries({ queryKey: key });
  return staffQueryClient.fetchQuery({
    queryKey: key,
    queryFn: () => staffPerksList({ data: { token, ...opts } }),
  });
}

export function getCachedStaffStock() {
  return staffQueryClient.getQueryData<Awaited<ReturnType<typeof staffStockOverview>>>(STAFF_QUERY_KEYS.stock()) ?? null;
}

export function getCachedStaffBatch() {
  return staffQueryClient.getQueryData<Awaited<ReturnType<typeof staffBatchOverview>>>(STAFF_QUERY_KEYS.batch()) ?? null;
}

export function getCachedStaffShift() {
  return staffQueryClient.getQueryData<Awaited<ReturnType<typeof staffShiftSummary>>>(STAFF_QUERY_KEYS.shift()) ?? null;
}

export function getCachedStaffLedger(filter: LedgerQueryFilter = DEFAULT_LEDGER_FILTER) {
  return staffQueryClient.getQueryData<Awaited<ReturnType<typeof staffLedgerSummary>>>(STAFF_QUERY_KEYS.ledger(filter)) ?? null;
}

export function getCachedStaffVault(filter: VaultQueryFilter = DEFAULT_VAULT_FILTER) {
  return staffQueryClient.getQueryData<Awaited<ReturnType<typeof staffVaultSummary>>>(STAFF_QUERY_KEYS.vault(filter)) ?? null;
}

export function getCachedStaffSalesAnalysis(filter: AnalysisQueryFilter = DEFAULT_ANALYSIS_FILTER) {
  return staffQueryClient.getQueryData<Awaited<ReturnType<typeof staffSalesAnalysis>>>(STAFF_QUERY_KEYS.salesAnalysis(filter)) ?? null;
}

