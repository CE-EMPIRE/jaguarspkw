/**
 * JAGUAR SPK — Pure Sales Analysis & Scheduled Reporting Engine (2026)
 *
 * Shared across server functions, React UI, and Node unit tests.
 * All date/time boundaries strictly use Asia/Bangkok (UTC+7, no DST).
 */
import { MENU, type MenuCat } from "./catalog.ts";
import type { HourSales } from "./day-hours.ts";

export type AnalysisPeriod = "daily" | "weekly" | "monthly" | "custom";
export type AnalysisChannel = "cash" | "qr" | "delivery";
export type AnalysisSort = "qty_desc" | "rev_desc";
export type AnalysisUnitKind = "bottle" | "gram" | "pack" | "piece";
export type AnalysisCategory = MenuCat | "combo";

export interface AnalysisOrderLine {
  id: string;
  name: string;
  qty: number;
  price: number;
}

export interface AnalysisOrderRecord {
  orderCode: string;
  items: AnalysisOrderLine[];
  total: number;
  status: string;
  area: string | null;
  note?: string | null;
  createdAt: string;
}

export interface AnalysisQueryInput {
  period: AnalysisPeriod;
  /** Optional YYYY-MM-DD (Bangkok). Defaults according to period. */
  fromDate?: string | null;
  /** Optional YYYY-MM-DD (Bangkok). Defaults according to period. */
  toDate?: string | null;
  /** Optional HH:MM (00:00–23:59). Default "00:00". */
  startTime?: string | null;
  /** Optional HH:MM (00:00–23:59). Default "23:59". */
  endTime?: string | null;
}

export interface ResolvedAnalysisWindow {
  period: AnalysisPeriod;
  fromDate: string;
  toDate: string;
  startTime: string;
  endTime: string;
  /** Inclusive UTC ISO lower bound for DB query. */
  fromIso: string;
  /** Inclusive UTC ISO upper bound for DB query. */
  toIso: string;
  /** Whether startTime > endTime (e.g. night shift 18:00–06:00). */
  overnight: boolean;
  /** Whether a sub-day time window is active (not full 00:00–23:59). */
  hasTimeFilter: boolean;
  label: string;
}

export interface ChannelMetric {
  channel: AnalysisChannel;
  label: string;
  units: number;
  revenue: number;
  orders: number;
  pct: number;
}

export interface StockLinkInfo {
  /** Cost per native unit (per bottle / per gram / per pack / per set). */
  unitCost: number;
  /** Live remaining stock in native units. */
  stockQty: number;
  /** Low-stock alert threshold in native units. */
  lowThreshold: number;
  tracked: boolean;
}

export interface ProductSalesRow {
  id: string;
  name: string;
  cat: AnalysisCategory;
  catLabel: string;
  unitKind: AnalysisUnitKind;
  unitLabel: string;
  /** Raw order line qty (e.g. 2 packs of 3G). */
  rawQty: number;
  /** Native measured quantity (e.g. 6 grams for 2 × 3G, 12 bottles, 4 packs). */
  displayQty: number;
  /** Grams per unit if flower (e.g. 3 for superboof 3G, 1 for 1G). */
  packGrams: number;
  revenue: number;
  /** Linked cost per native unit (฿/ขวด, ฿/กรัม, ฿/ซอง, ฿/ชุด). */
  unitCost: number;
  /** Total cost of goods sold for this product in the period. */
  totalCogs: number;
  /** Gross profit (revenue - totalCogs). */
  grossProfit: number;
  /** Gross margin percentage. */
  marginPct: number;
  /** Live remaining stock in native units (null if untracked combo). */
  stockQty: number | null;
  /** True when live stock is at or below lowThreshold. */
  stockLow: boolean;
  pctOfRevenue: number;
  orderCount: number;
  channels: {
    cash: { units: number; revenue: number; orders: number };
    qr: { units: number; revenue: number; orders: number };
    delivery: { units: number; revenue: number; orders: number };
  };
}

export interface FormulaBottleStat {
  id: string;
  name: string;
  bottles: number;
  revenue: number;
}

export interface TimelineBucket {
  key: string;
  label: string;
  revenue: number;
  cashRevenue: number;
  qrRevenue: number;
  deliveryRevenue: number;
  bottles: number;
  grams: number;
  itemsSold: number;
  orders: number;
}

export interface SalesAnalysisResult {
  window: ResolvedAnalysisWindow;
  totalRevenue: number;
  totalCogs: number;
  totalGrossProfit: number;
  grossMarginPct: number;
  orderCount: number;
  avgBill: number;
  /** Total distinct SKUs sold ("กี่อย่าง"). */
  distinctSkuCount: number;
  /** Total order line pieces sold ("กี่ชิ้น/รายการ"). */
  totalUnitsSold: number;
  /** Total 1L herbal bottles sold ("กี่ขวด"). */
  totalBottles: number;
  /** Total cannabis flower grams sold ("กี่กรัม"). */
  totalGrams: number;
  /** Total cigarette packs sold ("กี่ซอง"). */
  totalSmokePacks: number;
  /** Total mixer/combo pieces sold ("กี่ชิ้น/ชุด"). */
  totalOtherPieces: number;
  bottlesByFormula: FormulaBottleStat[];
  channels: {
    cash: ChannelMetric;
    qr: ChannelMetric;
    delivery: ChannelMetric;
  };
  products: ProductSalesRow[];
  timeline: TimelineBucket[];
  /** The 24 hours of the day in Bangkok time. Only for a single day. */
  hourly?: HourSales[];
}

export interface AnalysisScheduleConfig {
  dailyEnabled: boolean;
  dailyTime: string; // HH:MM Bangkok
  weeklyEnabled: boolean;
  weeklyDay: number; // 0=Sun .. 6=Sat
  weeklyTime: string; // HH:MM Bangkok
  lastSentAt: string | null;
}

export const DEFAULT_ANALYSIS_SCHEDULE: AnalysisScheduleConfig = {
  dailyEnabled: true,
  dailyTime: "06:00",
  weeklyEnabled: true,
  weeklyDay: 1, // Monday
  weeklyTime: "09:00",
  lastSentAt: null,
};

export const WEEKDAY_TH = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"] as const;

const DAY_MS = 86_400_000;
const BKK_OFFSET_MS = 7 * 3600_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

const CAT_LABELS: Record<AnalysisCategory, string> = {
  bottle: "น้ำสมุนไพร 1L",
  promo_gy: "โปรเขียว-เหลือง",
  flower: "ดอกคัดเกรด",
  smoke: "บุหรี่",
  addon: "มิกเซอร์",
  combo: "ชุดคอมโบ",
};

const MENU_BY_ID = new Map(MENU.map((m) => [m.id, m]));

function bkkDateStr(d: Date): string {
  const b = new Date(d.getTime() + BKK_OFFSET_MS);
  const y = b.getUTCFullYear();
  const m = String(b.getUTCMonth() + 1).padStart(2, "0");
  const day = String(b.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysYmd(ymd: string, delta: number): string {
  const ms = Date.parse(`${ymd}T00:00:00Z`) + delta * DAY_MS;
  return new Date(ms).toISOString().slice(0, 10);
}

function shortThaiYmd(ymd: string): string {
  const [, m, d] = ymd.split("-").map(Number);
  return `${d} ${TH_MONTHS[(m || 1) - 1]}`;
}

export function normalizeHHMM(raw: unknown, fallback: string): string {
  const s = typeof raw === "string" ? raw.trim() : "";
  return HHMM_RE.test(s) ? s : fallback;
}

function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function normalizePeriod(raw: unknown): AnalysisPeriod {
  if (raw === "daily" || raw === "weekly" || raw === "monthly" || raw === "custom") return raw;
  return "daily";
}

export function normalizeScheduleConfig(raw: unknown): AnalysisScheduleConfig {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const wd = Number(src.weeklyDay);
  return {
    dailyEnabled: typeof src.dailyEnabled === "boolean" ? src.dailyEnabled : DEFAULT_ANALYSIS_SCHEDULE.dailyEnabled,
    dailyTime: normalizeHHMM(src.dailyTime, DEFAULT_ANALYSIS_SCHEDULE.dailyTime),
    weeklyEnabled: typeof src.weeklyEnabled === "boolean" ? src.weeklyEnabled : DEFAULT_ANALYSIS_SCHEDULE.weeklyEnabled,
    weeklyDay: Number.isInteger(wd) && wd >= 0 && wd <= 6 ? wd : DEFAULT_ANALYSIS_SCHEDULE.weeklyDay,
    weeklyTime: normalizeHHMM(src.weeklyTime, DEFAULT_ANALYSIS_SCHEDULE.weeklyTime),
    lastSentAt: typeof src.lastSentAt === "string" && src.lastSentAt ? src.lastSentAt : null,
  };
}

/** Resolve daily / weekly / monthly / custom date + HH:MM window in Asia/Bangkok. */
export function resolveAnalysisWindow(input: Partial<AnalysisQueryInput> = {}, now: Date = new Date()): ResolvedAnalysisWindow {
  const period = normalizePeriod(input.period);
  const today = bkkDateStr(now);
  const validDate = (s: unknown): s is string =>
    typeof s === "string" && ISO_DATE_RE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

  let fromDate = today;
  let toDate = today;

  if (period === "daily") {
    const picked = validDate(input.fromDate) ? input.fromDate : today;
    fromDate = picked;
    toDate = picked;
  } else if (period === "weekly") {
    toDate = validDate(input.toDate) ? input.toDate : today;
    fromDate = addDaysYmd(toDate, -6);
  } else if (period === "monthly") {
    toDate = validDate(input.toDate) ? input.toDate : today;
    fromDate = addDaysYmd(toDate, -29);
  } else {
    const f = validDate(input.fromDate) ? input.fromDate : today;
    const t = validDate(input.toDate) ? input.toDate : f;
    fromDate = f <= t ? f : t;
    toDate = f <= t ? t : f;
    // Cap span at 366 days for safe DB scans
    const spanDays = Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / DAY_MS) + 1;
    if (spanDays > 366) {
      fromDate = addDaysYmd(toDate, -365);
    }
  }

  const startTime = normalizeHHMM(input.startTime, "00:00");
  const endTime = normalizeHHMM(input.endTime, "23:59");
  const startMin = hhmmToMinutes(startTime);
  const endMin = hhmmToMinutes(endTime);
  const overnight = startMin > endMin;
  const hasTimeFilter = !(startTime === "00:00" && endTime === "23:59");

  // Compute exact UTC bounds for Postgres query.
  // For custom period with distinct dates, startTime applies to fromDate and endTime applies to toDate.
  // For overnight shift filters (e.g. 18:00 -> 06:00) on daily/weekly/monthly or same-day custom,
  // toDate's night shift runs until endTime on toDate + 1!
  const effectiveToDate = overnight && (period !== "custom" || fromDate === toDate) ? addDaysYmd(toDate, 1) : toDate;
  const effectiveFromTime = overnight && period !== "custom" && fromDate !== toDate ? "00:00" : startTime;
  const fromIso = new Date(Date.parse(`${fromDate}T${effectiveFromTime}:00+07:00`)).toISOString();
  const toIso = new Date(Date.parse(`${effectiveToDate}T${endTime}:59.999+07:00`)).toISOString();

  const spanText = fromDate === toDate ? shortThaiYmd(fromDate) : `${shortThaiYmd(fromDate)} – ${shortThaiYmd(toDate)}`;
  const periodTitle =
    period === "daily"
      ? fromDate === today
        ? "รายวัน (วันนี้)"
        : "รายวัน"
      : period === "weekly"
        ? "รายสัปดาห์ (7 วัน)"
        : period === "monthly"
          ? "รายเดือน (30 วัน)"
          : "กำหนดช่วงเอง";
  const timeSuffix = hasTimeFilter ? ` · ${startTime}–${endTime} น.` : "";

  return {
    period,
    fromDate,
    toDate,
    startTime,
    endTime,
    fromIso,
    toIso,
    overnight,
    hasTimeFilter,
    label: `${periodTitle} · ${spanText}${timeSuffix}`,
  };
}

/** Determine order channel cleanly: cash (หน้าร้านเงินสด), qr (โอน/QR), or delivery (เดลิเวอรี่). */
export function classifyOrderChannel(area: string | null | undefined, note?: string | null): AnalysisChannel {
  const text = `${area ?? ""} ${note ?? ""}`;
  if (/qr|โอน|สลิป|transfer|promptpay/i.test(text)) return "qr";
  if (/เงินสด|cash|หน้าร้าน|เคาน์เตอร์|pos/i.test(text)) return "cash";
  return "delivery";
}

/** Resolve catalog metadata & native sales unit (ขวด / กรัม / ซอง / ชิ้น) for any product line. */
export function resolveProductUnitMeta(
  id: string,
  name: string,
  extraCatMap?: Map<string, MenuCat>,
): {
  cat: AnalysisCategory;
  catLabel: string;
  unitKind: AnalysisUnitKind;
  unitLabel: string;
  packGrams: number;
  comboBottles: number;
} {
  const cleanId = id.trim().toLowerCase();
  const catalogCat = extraCatMap?.get(cleanId) ?? MENU_BY_ID.get(cleanId)?.cat;

  if (cleanId.startsWith("combo") || cleanId === "pos-trio-mix") {
    const comboBottles = cleanId === "pos-trio-mix" ? 3 : 1;
    return {
      cat: "combo",
      catLabel: CAT_LABELS.combo,
      unitKind: "piece",
      unitLabel: "ชุด",
      packGrams: 0,
      comboBottles,
    };
  }

  if (
    catalogCat === "promo_gy" ||
    cleanId === "cap-gy" ||
    cleanId === "fatech-syrup" ||
    cleanId === "set-150-cap2fa1" ||
    cleanId === "set-200-cap3fa1" ||
    /แคปซูล|ฟาเทค|แคป\s*\d+\s*\+?\s*ฟา/i.test(name)
  ) {
    const isCapsule = cleanId === "cap-gy" || (/แคปซูล/i.test(name) && !/เซต|set|ฟาเทค/i.test(name));
    const isFatech = cleanId === "fatech-syrup" || (/ฟาเทค/i.test(name) && !/เซต|set|แคป/i.test(name));
    return {
      cat: "promo_gy",
      catLabel: CAT_LABELS.promo_gy,
      unitKind: isFatech ? "bottle" : "piece",
      unitLabel: isCapsule ? "แผง" : isFatech ? "ขวด" : "ชุด",
      packGrams: 0,
      comboBottles: 0,
    };
  }

  if (catalogCat === "bottle" || cleanId === "red" || cleanId === "silver" || cleanId === "kai" || /1L|1\s*ลิตร|สูตรแดง|สูตรเงิน|สูตรไก่/i.test(name)) {
    return {
      cat: "bottle",
      catLabel: CAT_LABELS.bottle,
      unitKind: "bottle",
      unitLabel: "ขวด",
      packGrams: 0,
      comboBottles: 0,
    };
  }

  if (catalogCat === "flower" || /\b\d+\s*g\b|กรัม|กัญชา|ดอก|ทริม|บูฟ|คิง|โมชิ|ไมอามี่/i.test(name)) {
    const match3g = cleanId === "superboof" || /\b3\s*g\b/i.test(name);
    const numMatch = name.match(/\b(\d+(?:\.\d+)?)\s*g\b/i);
    const packGrams = match3g ? 3 : numMatch ? Math.max(1, Number(numMatch[1])) : 1;
    return {
      cat: "flower",
      catLabel: CAT_LABELS.flower,
      unitKind: "gram",
      unitLabel: "กรัม",
      packGrams,
      comboBottles: 0,
    };
  }

  if (catalogCat === "smoke" || /บุหรี่|vess|texas|กรองทิพย์/i.test(`${cleanId} ${name}`)) {
    return {
      cat: "smoke",
      catLabel: CAT_LABELS.smoke,
      unitKind: "pack",
      unitLabel: "ซอง",
      packGrams: 0,
      comboBottles: 0,
    };
  }

  return {
    cat: "addon",
    catLabel: CAT_LABELS.addon,
    unitKind: "piece",
    unitLabel: /น้ำตาลสด|ขวด/i.test(name) ? "ขวด" : "ชิ้น",
    packGrams: 0,
    comboBottles: 0,
  };
}

function isOrderInsideWindow(createdAt: string, win: ResolvedAnalysisWindow): boolean {
  const ts = Date.parse(createdAt);
  if (Number.isNaN(ts)) return false;
  const fromMs = Date.parse(win.fromIso);
  const toMs = Date.parse(win.toIso);
  if (ts < fromMs || ts > toMs) return false;

  // If custom period spans multiple distinct dates, exact [fromIso, toIso] is the full continuous span
  // unless user picked a recurring daily/weekly/monthly time-of-day shift filter (e.g. 18:00-06:00 every night).
  if (win.hasTimeFilter && win.period !== "custom") {
    const bkk = new Date(ts + BKK_OFFSET_MS);
    const mins = bkk.getUTCHours() * 60 + bkk.getUTCMinutes();
    const sMin = hhmmToMinutes(win.startTime);
    const eMin = hhmmToMinutes(win.endTime);
    if (win.overnight) {
      return mins >= sMin || mins <= eMin;
    }
    return mins >= sMin && mins <= eMin;
  }
  return true;
}

/**
 * Pure aggregator: computes complete period sales analysis including:
 * - exact bottles / grams / cigarette packs / pieces sold
 * - per-product breakdown + per-product Cash / Transfer-QR / Delivery channel split
 * - timeline bars (hourly for single-day, daily for multi-day)
 */
export function computeSalesAnalysis(
  orders: readonly AnalysisOrderRecord[],
  windowInput: Partial<AnalysisQueryInput> = {},
  opts: { now?: Date; extraCatMap?: Map<string, MenuCat>; stockMap?: Map<string, StockLinkInfo> } = {},
): SalesAnalysisResult {
  const win = resolveAnalysisWindow(windowInput, opts.now ?? new Date());
  const inWindow = orders.filter((o) => o.status !== "cancelled" && isOrderInsideWindow(o.createdAt, win));

  let totalRevenue = 0;
  let totalUnitsSold = 0;
  let totalBottles = 0;
  let totalGrams = 0;
  let totalSmokePacks = 0;
  let totalOtherPieces = 0;

  const channelTotals: Record<AnalysisChannel, { units: number; revenue: number; orders: number }> = {
    cash: { units: 0, revenue: 0, orders: 0 },
    qr: { units: 0, revenue: 0, orders: 0 },
    delivery: { units: 0, revenue: 0, orders: 0 },
  };

  const productMap = new Map<string, ProductSalesRow>();
  const formulaMap = new Map<string, FormulaBottleStat>();

  // Pre-seed main 3 bottle formulas so owner always sees exact 0 counts when none sold
  for (const id of ["red", "silver", "kai"] as const) {
    const m = MENU_BY_ID.get(id);
    if (m) formulaMap.set(id, { id, name: m.name, bottles: 0, revenue: 0 });
  }

  // Timeline buckets: hourly blocks (6 x 4h) for single-day daily view, or daily for multi-day
  const singleDay = win.fromDate === win.toDate;
  const timelineMap = new Map<string, TimelineBucket>();
  if (singleDay) {
    const slots = [
      { key: "00", label: "00–04น." },
      { key: "04", label: "04–08น." },
      { key: "08", label: "08–12น." },
      { key: "12", label: "12–16น." },
      { key: "16", label: "16–20น." },
      { key: "20", label: "20–24น." },
    ];
    for (const sl of slots) {
      timelineMap.set(sl.key, {
        key: sl.key,
        label: sl.label,
        revenue: 0,
        cashRevenue: 0,
        qrRevenue: 0,
        deliveryRevenue: 0,
        bottles: 0,
        grams: 0,
        itemsSold: 0,
        orders: 0,
      });
    }
  } else {
    let cur = win.fromDate;
    let guard = 0;
    while (cur <= win.toDate && guard < 366) {
      timelineMap.set(cur, {
        key: cur,
        label: shortThaiYmd(cur),
        revenue: 0,
        cashRevenue: 0,
        qrRevenue: 0,
        deliveryRevenue: 0,
        bottles: 0,
        grams: 0,
        itemsSold: 0,
        orders: 0,
      });
      cur = addDaysYmd(cur, 1);
      guard += 1;
    }
  }

  const hourly: HourSales[] | undefined = singleDay
    ? Array.from({ length: 24 }, () => ({ cash: 0, qr: 0, other: 0, orders: 0 }))
    : undefined;

  for (const o of inWindow) {
    const orderTotal = Math.max(0, Number(o.total) || 0);
    const ch = classifyOrderChannel(o.area, o.note);
    totalRevenue += orderTotal;
    channelTotals[ch].revenue += orderTotal;
    channelTotals[ch].orders += 1;

    // Locate timeline bucket
    const ts = Date.parse(o.createdAt);
    const bkk = new Date(ts + BKK_OFFSET_MS);
    const hour = hourly?.[bkk.getUTCHours()];
    if (hour) {
      hour[ch === "delivery" ? "other" : ch] += orderTotal;
      hour.orders += 1;
    }
    const bKey = singleDay
      ? String(Math.floor(bkk.getUTCHours() / 4) * 4).padStart(2, "0")
      : bkkDateStr(new Date(ts));
    let bucket = timelineMap.get(bKey);
    if (!bucket) {
      bucket = {
        key: bKey,
        label: singleDay ? `${bKey}น.` : shortThaiYmd(bKey),
        revenue: 0,
        cashRevenue: 0,
        qrRevenue: 0,
        deliveryRevenue: 0,
        bottles: 0,
        grams: 0,
        itemsSold: 0,
        orders: 0,
      };
      timelineMap.set(bKey, bucket);
    }
    bucket.revenue += orderTotal;
    if (ch === "cash") bucket.cashRevenue += orderTotal;
    else if (ch === "qr") bucket.qrRevenue += orderTotal;
    else bucket.deliveryRevenue += orderTotal;
    bucket.orders += 1;

    // Distribute line revenue proportionally if order had a custom actualTotal adjustment
    const rawLineSum = o.items.reduce((s, ln) => s + Math.max(0, Number(ln.price) || 0) * Math.max(0, Number(ln.qty) || 0), 0);
    const scale = rawLineSum > 0 && orderTotal !== rawLineSum ? orderTotal / rawLineSum : 1;

    const seenProductInOrder = new Set<string>();
    for (const line of o.items) {
      const qty = Math.max(0, Number(line.qty) || 0);
      if (qty <= 0) continue;
      const lineRev = Math.round(Math.max(0, Number(line.price) || 0) * qty * scale * 100) / 100;
      const meta = resolveProductUnitMeta(line.id, line.name, opts.extraCatMap);
      const displayQty = meta.unitKind === "gram" ? qty * meta.packGrams : qty;

      totalUnitsSold += qty;
      channelTotals[ch].units += qty;
      bucket.itemsSold += qty;

      if (meta.unitKind === "bottle") {
        totalBottles += qty;
        bucket.bottles += qty;
        const fKey = line.id.trim().toLowerCase();
        const prevF = formulaMap.get(fKey) ?? { id: fKey, name: line.name, bottles: 0, revenue: 0 };
        prevF.bottles += qty;
        prevF.revenue += lineRev;
        formulaMap.set(fKey, prevF);
      } else if (meta.unitKind === "gram") {
        totalGrams += displayQty;
        bucket.grams += displayQty;
      } else if (meta.unitKind === "pack") {
        totalSmokePacks += qty;
      } else {
        totalOtherPieces += qty;
        if (meta.comboBottles > 0) {
          totalBottles += qty * meta.comboBottles;
          bucket.bottles += qty * meta.comboBottles;
        }
      }

      const pKey = line.id.trim().toLowerCase() || line.name.trim().toLowerCase();
      let row = productMap.get(pKey);
      if (!row) {
        const directStock = opts.stockMap?.get(pKey);
        const defaultBottleCost = opts.stockMap?.get("red")?.unitCost ?? 13;
        const unitCost = directStock
          ? directStock.unitCost
          : meta.comboBottles > 0
            ? defaultBottleCost * meta.comboBottles
            : 0;
        const stockQty = directStock && directStock.tracked ? directStock.stockQty : null;
        const stockLow = Boolean(directStock && directStock.tracked && directStock.stockQty <= directStock.lowThreshold);
        row = {
          id: pKey,
          name: line.name,
          cat: meta.cat,
          catLabel: meta.catLabel,
          unitKind: meta.unitKind,
          unitLabel: meta.unitLabel,
          rawQty: 0,
          displayQty: 0,
          packGrams: meta.packGrams,
          revenue: 0,
          unitCost,
          totalCogs: 0,
          grossProfit: 0,
          marginPct: 0,
          stockQty,
          stockLow,
          pctOfRevenue: 0,
          orderCount: 0,
          channels: {
            cash: { units: 0, revenue: 0, orders: 0 },
            qr: { units: 0, revenue: 0, orders: 0 },
            delivery: { units: 0, revenue: 0, orders: 0 },
          },
        };
        productMap.set(pKey, row);
      }
      row.rawQty += qty;
      row.displayQty += displayQty;
      row.revenue = Math.round((row.revenue + lineRev) * 100) / 100;
      row.channels[ch].units += displayQty;
      row.channels[ch].revenue = Math.round((row.channels[ch].revenue + lineRev) * 100) / 100;
      if (!seenProductInOrder.has(pKey)) {
        seenProductInOrder.add(pKey);
        row.orderCount += 1;
        row.channels[ch].orders += 1;
      }
    }
  }

  const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

  let totalCogs = 0;
  const products = [...productMap.values()]
    .map((p) => {
      const rev = Math.round(p.revenue);
      const cogs = Math.round(p.displayQty * p.unitCost);
      const gp = rev - cogs;
      totalCogs += cogs;
      return {
        ...p,
        revenue: rev,
        totalCogs: cogs,
        grossProfit: gp,
        marginPct: rev > 0 ? pct(gp, rev) : 0,
        pctOfRevenue: pct(p.revenue, totalRevenue),
        channels: {
          cash: { ...p.channels.cash, revenue: Math.round(p.channels.cash.revenue) },
          qr: { ...p.channels.qr, revenue: Math.round(p.channels.qr.revenue) },
          delivery: { ...p.channels.delivery, revenue: Math.round(p.channels.delivery.revenue) },
        },
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.displayQty - a.displayQty);

  const roundedTotalRev = Math.round(totalRevenue);
  const totalGrossProfit = roundedTotalRev - totalCogs;
  const grossMarginPct = roundedTotalRev > 0 ? pct(totalGrossProfit, roundedTotalRev) : 0;
  const orderCount = inWindow.length;
  const avgBill = orderCount > 0 ? Math.round(totalRevenue / orderCount) : 0;

  return {
    window: win,
    totalRevenue: roundedTotalRev,
    totalCogs,
    totalGrossProfit,
    grossMarginPct,
    orderCount,
    avgBill,
    distinctSkuCount: products.length,
    totalUnitsSold,
    totalBottles,
    totalGrams: Math.round(totalGrams * 10) / 10,
    totalSmokePacks,
    totalOtherPieces,
    bottlesByFormula: [...formulaMap.values()].map((f) => ({ ...f, revenue: Math.round(f.revenue) })),
    channels: {
      cash: {
        channel: "cash",
        label: "เงินสดหน้าร้าน",
        units: channelTotals.cash.units,
        revenue: Math.round(channelTotals.cash.revenue),
        orders: channelTotals.cash.orders,
        pct: pct(channelTotals.cash.revenue, totalRevenue),
      },
      qr: {
        channel: "qr",
        label: "โอน / QR",
        units: channelTotals.qr.units,
        revenue: Math.round(channelTotals.qr.revenue),
        orders: channelTotals.qr.orders,
        pct: pct(channelTotals.qr.revenue, totalRevenue),
      },
      delivery: {
        channel: "delivery",
        label: "เดลิเวอรี่",
        units: channelTotals.delivery.units,
        revenue: Math.round(channelTotals.delivery.revenue),
        orders: channelTotals.delivery.orders,
        pct: pct(channelTotals.delivery.revenue, totalRevenue),
      },
    },
    products,
    timeline: [...timelineMap.values()],
    hourly,
  };
}

/** Sort product sales rows by quantity or revenue cleanly. */
export function sortProductSales(rows: readonly ProductSalesRow[], sort: AnalysisSort): ProductSalesRow[] {
  return [...rows].sort((a, b) => {
    if (sort === "qty_desc") {
      return b.displayQty - a.displayQty || b.revenue - a.revenue;
    }
    return b.revenue - a.revenue || b.displayQty - a.displayQty;
  });
}

/** Build a clean, readable Thai summary report for Telegram Bot or LINE Clipboard. */
export function formatSalesAnalysisReport(a: SalesAnalysisResult): string {
  const baht = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;
  const formulaParts = a.bottlesByFormula
    .filter((f) => f.bottles > 0)
    .map((f) => `${f.name.replace(" 1L", "")} ${f.bottles}`)
    .join(" · ");
  const topLines = a.products
    .slice(0, 8)
    .map((p, i) => `${i + 1}. ${p.name}: ${p.displayQty} ${p.unitLabel} (${baht(p.revenue)})`);

  return [
    `JAGUAR SPK · สรุปวิเคราะห์ยอดขาย`,
    `ช่วงเวลา: ${a.window.label}`,
    `────────────────────`,
    `ยอดขายรวม: ${baht(a.totalRevenue)} (${a.orderCount} บิล · เฉลี่ย ${baht(a.avgBill)}/บิล)`,
    `เงินสดหน้าร้าน: ${baht(a.channels.cash.revenue)} (${a.channels.cash.orders} บิล · ${a.channels.cash.pct}%)`,
    `โอน / QR: ${baht(a.channels.qr.revenue)} (${a.channels.qr.orders} บิล · ${a.channels.qr.pct}%)`,
    ...(a.channels.delivery.revenue > 0
      ? [`เดลิเวอรี่: ${baht(a.channels.delivery.revenue)} (${a.channels.delivery.orders} บิล · ${a.channels.delivery.pct}%)`]
      : []),
    `────────────────────`,
    `น้ำสมุนไพร 1L: ${a.totalBottles} ขวด${formulaParts ? ` (${formulaParts})` : ""}`,
    `ดอกคัดเกรด: ${a.totalGrams} กรัม · บุหรี่: ${a.totalSmokePacks} ซอง · อื่นๆ: ${a.totalOtherPieces} ชิ้น`,
    `รวมขายได้ ${a.distinctSkuCount} อย่าง (${a.totalUnitsSold} รายการ)`,
    ...(topLines.length > 0 ? [`────────────────────`, `รายละเอียดยอดขายรายสินค้า:`, ...topLines] : []),
  ].join("\n");
}
