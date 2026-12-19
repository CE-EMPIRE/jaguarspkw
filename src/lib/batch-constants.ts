export type FlavorKey = "red" | "silver" | "kai";

export const FLAVOR_META: Record<
  FlavorKey,
  {
    id: FlavorKey;
    label: string;
    short: string;
    syrupLabel: string;
    emoji: string;
    price: number;
    badgeCls: string;
  }
> = {
  red: {
    id: "red",
    label: "สูตรแดง 1L",
    short: "แดง",
    syrupLabel: "Syrup (แดง)",
    emoji: "สูตรแดง",
    price: 50,
    badgeCls: "border-rose-400/50 bg-rose-50 text-rose-800",
  },
  silver: {
    id: "silver",
    label: "สูตรเงิน 1L",
    short: "เงิน",
    syrupLabel: "Syrup (เงิน)",
    emoji: "สูตรเงิน",
    price: 50,
    badgeCls: "border-slate-300 bg-slate-100 text-slate-800",
  },
  kai: {
    id: "kai",
    label: "สูตรไก่ 1L",
    short: "ไก่",
    syrupLabel: "Syrup (ไก่)",
    emoji: "สูตรไก่",
    price: 50,
    badgeCls: "border-amber-400/60 bg-amber-50 text-amber-900",
  },
};

export const MIXER_PRESETS = [
  {
    key: "palm_sugar",
    label: "น้ำตาลสด",
    icon: "raw-syrup",
    unitPrice: 25,
    unit: "ขวด",
    category: "มิกเซอร์/ไซรัป",
    quickQtys: [1, 2, 4, 6, 10, 12],
  },
  {
    key: "dingfong",
    label: "ติ่งฟง",
    icon: "raw-syrup",
    unitPrice: 85,
    unit: "ขวด",
    category: "มิกเซอร์/ไซรัป",
    quickQtys: [1, 2, 3, 4, 6, 10],
  },
  {
    key: "ice_sack",
    label: "น้ำแข็ง",
    icon: "raw-ice",
    unitPrice: 50,
    unit: "กระสอบ",
    category: "ค่าน้ำแข็ง",
    quickQtys: [1, 2, 3, 4, 5, 10],
  },
  {
    key: "syrup_red",
    label: "Syrup (สูตรแดง)",
    icon: "krt-red",
    unitPrice: 60,
    unit: "ขวด",
    category: "มิกเซอร์/ไซรัป",
    quickQtys: [1, 2, 3, 5, 10],
  },
  {
    key: "syrup_silver",
    label: "Syrup (สูตรเงิน)",
    icon: "krt-silver",
    unitPrice: 60,
    unit: "ขวด",
    category: "มิกเซอร์/ไซรัป",
    quickQtys: [1, 2, 3, 5, 10],
  },
  {
    key: "syrup_kai",
    label: "Syrup (สูตรไก่)",
    icon: "krt-gold-fire",
    unitPrice: 60,
    unit: "ขวด",
    category: "มิกเซอร์/ไซรัป",
    quickQtys: [1, 2, 3, 5, 10],
  },
] as const;

export type MixerPresetKey = (typeof MIXER_PRESETS)[number]["key"];

export type BoilBatchItem = {
  id: number;
  batchCode: string;
  flavor: FlavorKey;
  palmSugarQty: number;
  dingfongQty: number;
  syrupFlavor: FlavorKey;
  syrupQty: number;
  syrupUnitCost: number;
  iceSackQty: number;
  leafOtherCost: number;
  totalCost: number;
  bottlesYield: number;
  costPerBottle: number;
  boilMinutes: number;
  addedToStock: boolean;
  loggedExpense: boolean;
  note: string | null;
  staffLabel: string | null;
  at: string;
};

export type StaffWithdrawalItem = {
  id: number;
  employeeName: string;
  amount: number;
  note: string | null;
  ledgerId: number | null;
  staffLabel: string | null;
  at: string;
};

export type EmployeeWithdrawalSummary = {
  employeeName: string;
  todayTotal: number;
  monthTotal: number;
  count: number;
};

export type BatchOverviewData = {
  batches: BoilBatchItem[];
  withdrawals: StaffWithdrawalItem[];
  employeeTotals: EmployeeWithdrawalSummary[];
  pockets?: PocketBalances;
};

export type SaleReceiptData = {
  orderCode: string;
  incomeAmount: number;
  productName: string;
  productSummary: string;
  productImage?: string;
  staffName: string;
  dateText: string;
  remainingText: string;
  soldTodayText: string;
  methodLabel?: string;
};

export type ExpensePocket = "counter_cash" | "working_capital" | "advance";
export type AdjustablePocket = ExpensePocket | "safe";
export type ManagedPocket = "safe" | "working_capital" | "counter_cash";

export const ADVANCE_PAYERS = ["นอต", "หนอน"] as const;
export type AdvancePayerPreset = (typeof ADVANCE_PAYERS)[number];

export function advancePayerStyle(payer?: string | null): {
  label: string;
  badgeCls: string;
  cardCls: string;
  accentText: string;
} {
  const clean = (payer ?? "").trim();
  if (clean === "นอต") {
    return {
      label: "นอต",
      badgeCls: "border-[var(--jg-qr-blue)] bg-[var(--jg-qr-blue-muted)] text-[var(--jg-qr-blue)]",
      cardCls: "border-[var(--jg-qr-blue)] bg-[var(--jg-qr-blue-muted)]",
      accentText: "text-[var(--jg-qr-blue)]",
    };
  }
  if (clean === "หนอน") {
    return {
      label: "หนอน",
      badgeCls: "border-[var(--jg-stock-purple)] bg-[var(--jg-stock-purple-muted)] text-[var(--jg-stock-purple)]",
      cardCls: "border-[var(--jg-stock-purple)] bg-[var(--jg-stock-purple-muted)]",
      accentText: "text-[var(--jg-stock-purple)]",
    };
  }
  return {
    label: clean || "ไม่ระบุผู้สำรอง",
    badgeCls: "border-[var(--jg-border-strong)] bg-[var(--jg-card-elevated)] text-[var(--jg-text-secondary)]",
    cardCls: "border-[var(--jg-border)] bg-[var(--jg-card)]",
    accentText: "text-[var(--jg-text-secondary)]",
  };
}

export const EXPENSE_POCKETS: {
  key: ExpensePocket;
  label: string;
  short: string;
  icon: string;
  hint: string;
  activeCls: string;
  badgeCls: string;
}[] = [
  {
    key: "counter_cash",
    label: "สดหน้าเคาน์เตอร์",
    short: "สดเคาน์เตอร์",
    icon: "fin-cashier",
    hint: "หักจากเงินสดในเก๊ะหน้าร้านกะนี้",
    activeCls: "border-[#00A651] bg-[#E8F8EE] text-[#064E2B]",
    badgeCls: "border-[#00A651]/35 bg-[#E8F8EE] text-[#047857]",
  },
  {
    key: "working_capital",
    label: "สำรองทุน / พักทุน",
    short: "สำรองทุน",
    icon: "fin-reserve",
    hint: "ขึ้นอัตโนมัติตามยอดโอนลูกค้า · แก้ไขตั้งต้นได้เอง",
    activeCls: "border-[#D99B00] bg-[#FFF8E1] text-[#7A4F00]",
    badgeCls: "border-[#D99B00]/40 bg-[#FFF8E1] text-[#925E00]",
  },
  {
    key: "advance",
    label: "สำรองจ่าย",
    short: "สำรองจ่าย",
    icon: "ui-verify",
    hint: "เลือกผู้สำรองจ่าย (นอต / หนอน) เพื่อตามคืนทีหลัง",
    activeCls: "border-sky-500 bg-sky-50 text-sky-900",
    badgeCls: "border-sky-400/45 bg-sky-50 text-sky-800",
  },
];

export function pocketMeta(key?: string | null) {
  return EXPENSE_POCKETS.find((p) => p.key === key) ?? EXPENSE_POCKETS[0];
}

export type AdvancePayerSummary = {
  payer: string;
  pending: number;
  today: number;
  cleared: number;
  count: number;
};

export type PocketAdjustmentLogItem = {
  id: number;
  pocket: AdjustablePocket;
  delta: number;
  note: string | null;
  staffLabel: string | null;
  at: string;
};

export type FinanceConfigData = {
  defaultOpeningFloat: number;
  reserveTarget: number;
  staffCanManageFinance: boolean;
  transferSince: string;
};

export type SafePocketSummary = {
  available: number;
  sweptIn: number;
  manualAdjust: number;
  cashSafeSwept: number;
  bankSwept: number;
};

export type PocketBalances = {
  counterCash: {
    available: number;
    todayCashIn: number;
    openingFloat: number;
    todaySpent: number;
    shiftSince?: string;
    lastSafeTransfer?: number;
  };
  workingCapital: {
    available: number;
    totalFunded: number;
    totalSpent: number;
    transferInTotal: number;
    transferInToday: number;
    manualFunded: number;
    sweepIn: number;
    sweepDeducted: number;
    transferSince: string;
  };
  advance: {
    pendingReimburse: number;
    todayAdvance: number;
    clearedTotal: number;
    byPayer: AdvancePayerSummary[];
  };
  safe?: SafePocketSummary;
  config?: FinanceConfigData;
  recentAdjustments?: PocketAdjustmentLogItem[];
};

export type WorkingCapitalFlowItem = {
  key: string;
  at: string;
  direction: "in" | "out";
  kind: "order_transfer" | "slip_transfer" | "manual_adjust" | "sweep_in" | "sweep_out" | "expense";
  label: string;
  sub: string;
  amount: number;
  runningBalance: number;
  ref?: string | null;
};

export type WorkingCapitalAuditData = {
  transferSince: string;
  openingBeforeRange: number;
  periodTransferIn: number;
  periodManualIn: number;
  periodSpentOut: number;
  closingBalance: number;
  items: WorkingCapitalFlowItem[];
};

export function availableInPocket(p: ExpensePocket, b: PocketBalances): number {
  if (p === "counter_cash") return b.counterCash.available;
  if (p === "working_capital") return b.workingCapital.available;
  return Number.POSITIVE_INFINITY;
}

export type PocketSplitResult = {
  totalExpense: number;
  pocket1: ExpensePocket;
  pocket1Amount: number;
  pocket2: ExpensePocket | null;
  pocket2Amount: number;
  avail1After: number;
  avail2After: number;
  shortfall: number;
  maxPocket1: number;
  isValid: boolean;
  needsSplit: boolean;
};

/** Compute correlated single or 2-pocket expense split based on expense total & live pocket balances. */
export function computePocketSplit(
  totalExpenseRaw: number,
  pocket1: ExpensePocket,
  pocket2Raw: ExpensePocket | null,
  balances: PocketBalances,
  customP1Raw?: number | null,
): PocketSplitResult {
  const totalExpense = Math.max(0, Math.round((Number(totalExpenseRaw) || 0) * 100) / 100);
  const avail1 = availableInPocket(pocket1, balances);
  const maxPocket1 = Math.round(Math.min(totalExpense, avail1) * 100) / 100;
  const pocket2 = pocket2Raw && pocket2Raw !== pocket1 ? pocket2Raw : null;

  if (!pocket2) {
    const shortfall = pocket1 === "advance" ? 0 : Math.max(0, Math.round((totalExpense - avail1) * 100) / 100);
    const pocket1Amount = pocket1 === "advance" ? totalExpense : Math.min(totalExpense, avail1);
    return {
      totalExpense,
      pocket1,
      pocket1Amount,
      pocket2: null,
      pocket2Amount: 0,
      avail1After: pocket1 === "advance" ? balances.advance.pendingReimburse + totalExpense : Math.max(0, Math.round((avail1 - pocket1Amount) * 100) / 100),
      avail2After: 0,
      shortfall,
      maxPocket1,
      isValid: totalExpense > 0 && shortfall === 0,
      needsSplit: shortfall > 0,
    };
  }

  const boundedP1 =
    customP1Raw != null && Number.isFinite(customP1Raw)
      ? Math.max(0, Math.min(maxPocket1, Math.round(customP1Raw * 100) / 100))
      : maxPocket1;
  const pocket2Amount = Math.max(0, Math.round((totalExpense - boundedP1) * 100) / 100);
  const avail2 = availableInPocket(pocket2, balances);
  const shortfall2 = pocket2 === "advance" ? 0 : Math.max(0, Math.round((pocket2Amount - avail2) * 100) / 100);

  return {
    totalExpense,
    pocket1,
    pocket1Amount: boundedP1,
    pocket2: pocket2Amount > 0 ? pocket2 : null,
    pocket2Amount,
    avail1After: pocket1 === "advance" ? balances.advance.pendingReimburse + boundedP1 : Math.max(0, Math.round((avail1 - boundedP1) * 100) / 100),
    avail2After: pocket2 === "advance" ? balances.advance.pendingReimburse + pocket2Amount : Math.max(0, Math.round((avail2 - pocket2Amount) * 100) / 100),
    shortfall: shortfall2,
    maxPocket1,
    isValid: totalExpense > 0 && shortfall2 === 0,
    needsSplit: false,
  };
}

