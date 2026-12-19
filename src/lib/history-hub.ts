import { BRAND_ASSETS } from "./brand-assets.ts";
import type { LegacyOwnerView } from "./staff-views.ts";

/**
 * JAGUAR SPK — Unified History Hub ("ศูนย์รวมประวัติทั้งหมด · ดูครบทุกประเภทใน 1 เมนู")
 *
 * Consolidates all 9 operational history streams into one cohesive, 0ms-switchable model:
 *   1. all         — ทั้งหมด (รวมทุกหมวด)
 *   2. orders      — บิลขาย & ออเดอร์
 *   3. ledger      — รายรับ-รายจ่าย & สลิป
 *   4. perks_draw  — เบิกเงิน & โควต้า พนง (เบิกเงิน + โควต้า + แจก-แถม + พนงซื้อทุน)
 *   5. stock       — สต๊อก & นับของ
 *   6. boil        — หม้อต้มสมุนไพร
 *   7. vip         — แต้มสมาชิก VIP 10+1
 *   8. shift_vault — ปิดกะ & ตู้เซฟ
 *   9. telegram    — ซิงก์บอท Telegram (รวมรายการที่สั่งผ่านแชท tg:*)
 */

export type HistoryCategoryId =
  | "all"
  | "orders"
  | "ledger"
  | "perks_draw"
  | "stock"
  | "boil"
  | "vip"
  | "shift_vault"
  | "telegram";

export type ConcreteHistoryCategory = Exclude<HistoryCategoryId, "all">;

export type HistoryPeriodPreset = "today" | "yesterday" | "7d" | "30d" | "all";

export type HistoryTone = "emerald" | "cyan" | "crimson" | "amber" | "gold" | "purple" | "neutral";

export type HistoryLevel = "info" | "warn" | "error";

export interface UnifiedHistoryItem {
  id: string;
  category: ConcreteHistoryCategory;
  subKind: string;
  level: HistoryLevel;
  tone: HistoryTone;
  title: string;
  subtitle: string;
  /** Optional expandable detail lines (e.g. product lines, cost breakdown, variance notes) */
  details?: string[];
  /** Formatted primary badge value e.g. "+฿150", "-฿100", "+30 ขวด", "+2 แต้ม" */
  primaryValue: string;
  /** Numeric THB delta or signed amount for KPI aggregation (+inflow / -outflow / 0 non-cash) */
  amountThb: number;
  /** Numeric unit quantity (bottles, grams, packs, stamps, etc.) */
  qtyValue?: number;
  /** Payment or pocket tag e.g. "เงินสด", "โอน/QR", "พักทุน", "สำรองจ่าย (นอต)", "ตู้เซฟ" */
  channelBadge?: string | null;
  /** Reference code e.g. "SPK-4A9K", "B-261215-01" */
  refCode?: string | null;
  /** Staff or member actor */
  actor: string | null;
  /** Crisp 1-to-1 mini-icon path */
  iconSrc: string;
  /** ISO timestamp */
  at: string;
  /** True when action originated from or synced via Telegram Bot (`tg:*` or `source='telegram'`) */
  viaTelegram?: boolean;
  /** Target backoffice workspace to jump to if user clicks "เปิดหน้าจัดการ" */
  jumpView: LegacyOwnerView;
}

export interface UnifiedHistorySummary {
  preset: HistoryPeriodPreset;
  generatedAt: string;
  items: UnifiedHistoryItem[];
}

export interface HistoryCategoryMeta {
  id: HistoryCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  iconSrc: string;
  jumpView: LegacyOwnerView;
  jumpLabel: string;
}

export const HISTORY_PERIOD_OPTIONS: readonly {
  id: HistoryPeriodPreset;
  label: string;
  iconSrc: string;
}[] = [
  { id: "today", label: "วันนี้", iconSrc: BRAND_ASSETS.extra_ops.today_daily },
  { id: "yesterday", label: "เมื่อวาน", iconSrc: BRAND_ASSETS.extra_ops.today_daily },
  { id: "7d", label: "7 วัน", iconSrc: BRAND_ASSETS.extra_ops.weekly_7d },
  { id: "30d", label: "30 วัน", iconSrc: BRAND_ASSETS.extra_ops.monthly_30d },
  { id: "all", label: "ทั้งหมดล่าสุด", iconSrc: BRAND_ASSETS.extra_ops.overview },
] as const;

export const HISTORY_CATEGORIES: readonly HistoryCategoryMeta[] = [
  {
    id: "all",
    label: "ทั้งหมด (รวมทุกหมวด)",
    shortLabel: "ทั้งหมด",
    description: "ไทม์ไลน์รวมทุกกิจกรรมของร้านเรียงตามเวลาจริงในหน้าเดียว",
    accentHex: "#00D4FF",
    iconSrc: BRAND_ASSETS.extra_ops.overview,
    jumpView: "dash",
    jumpLabel: "ไปหน้าภาพรวม",
  },
  {
    id: "orders",
    label: "บิลขาย & ออเดอร์",
    shortLabel: "บิลขาย",
    description: "บิลขาย POS หน้าร้าน และคิวออเดอร์สั่งจองหน้าเว็บ (เงินสด / โอน QR / ยกเลิก)",
    accentHex: "#00E676",
    iconSrc: BRAND_ASSETS.ops_modern.orders_list,
    jumpView: "orders",
    jumpLabel: "เปิดรายการบิล & ออเดอร์",
  },
  {
    id: "ledger",
    label: "รายรับ-รายจ่าย & สลิป",
    shortLabel: "รายรับ-จ่าย",
    description: "บิลรายจ่ายน้ำแข็ง วัตถุดิบ มิกเซอร์ รายรับเสริม และการปรับยอดกระเป๋าเงิน 3 ส่วน",
    accentHex: "#FF3B5C",
    iconSrc: BRAND_ASSETS.ops_modern.expense_out,
    jumpView: "ledger",
    jumpLabel: "เปิดหน้าบัญชี & รายจ่าย",
  },
  {
    id: "perks_draw",
    label: "เบิกเงิน & โควต้า พนง",
    shortLabel: "เบิก/โควต้า",
    description: "ประวัติพนักงานเบิกเงินสด/พักทุน ใช้โควต้า แจก-แถมลูกค้า และซื้อสินค้าราคาทุน",
    accentHex: "#B266FF",
    iconSrc: BRAND_ASSETS.extra_ops.petty_cash,
    jumpView: "perks",
    jumpLabel: "เปิดโหมดโควต้า & สวัสดิการ",
  },
  {
    id: "stock",
    label: "สต๊อก & นับของ",
    shortLabel: "สต๊อก",
    description: "รับของเข้า ตัดขาย นับสต๊อกด่วน ของเสีย/เททิ้ง และคืนสต๊อกทั้ง 18 SKU",
    accentHex: "#38BDF8",
    iconSrc: BRAND_ASSETS.ops_modern.stock_crate,
    jumpView: "stock",
    jumpLabel: "เปิดคลังสต๊อก & หม้อต้ม",
  },
  {
    id: "boil",
    label: "หม้อต้มสมุนไพร",
    shortLabel: "หม้อต้ม",
    description: "บันทึกหม้อต้มสูตรแดง เงิน ไก่ จำนวนขวดที่ได้ เวลาต้ม และต้นทุนเฉลี่ยต่อขวด",
    accentHex: "#FF9F1C",
    iconSrc: BRAND_ASSETS.ops_modern.herbal_boiler,
    jumpView: "boil",
    jumpLabel: "เปิดหน้าหม้อต้ม & สูตร",
  },
  {
    id: "vip",
    label: "แต้มสมาชิก VIP 10+1",
    shortLabel: "แต้ม VIP",
    description: "ประวัติปั๊มแต้มสะสม แลกสิทธิ์ฟรี 10 แถม 1 และปรับแต้มบัตรน้ำสมุนไพร & กัญชา",
    accentHex: "#FFC400",
    iconSrc: BRAND_ASSETS.ops_modern.vip_card,
    jumpView: "stamp",
    jumpLabel: "เปิดหน้าสมาชิก VIP",
  },
  {
    id: "shift_vault",
    label: "ปิดกะ & ตู้เซฟ",
    shortLabel: "ปิดกะ/เซฟ",
    description: "รายงานปิดกะ นับเงินสดจริง ส่วนต่างขาด/เกิน และประวัติตัดยอดโอนเก็บกำไรเข้าเซฟ",
    accentHex: "#F59E0B",
    iconSrc: BRAND_ASSETS.ops_modern.shift_safe,
    jumpView: "shift",
    jumpLabel: "เปิดหน้าปิดกะ / ตู้เซฟ",
  },
  {
    id: "telegram",
    label: "ซิงก์บอท Telegram",
    shortLabel: "Telegram",
    description: "รายการขายด่วน รายจ่าย สลิป AI OCR และการอัปเดตที่สั่งผ่านบอท Telegram 2 ทาง",
    accentHex: "#00D4FF",
    iconSrc: BRAND_ASSETS.extra_ops.telegram_bot,
    jumpView: "bot",
    jumpLabel: "เปิดศูนย์บัญชาการ Telegram",
  },
] as const;

export const HISTORY_OPEN_EVENT = "jg-open-history-cat";

const VALID_CATEGORY_SET = new Set<string>(HISTORY_CATEGORIES.map((c) => c.id));
const VALID_PERIOD_SET = new Set<string>(HISTORY_PERIOD_OPTIONS.map((p) => p.id));

export function normalizeHistoryCategory(raw: unknown): HistoryCategoryId {
  const s = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (VALID_CATEGORY_SET.has(s)) return s as HistoryCategoryId;
  return "all";
}

export function normalizeHistoryPeriod(raw: unknown): HistoryPeriodPreset {
  const s = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (VALID_PERIOD_SET.has(s)) return s as HistoryPeriodPreset;
  return "today";
}

export function getHistoryCategoryMeta(id: HistoryCategoryId): HistoryCategoryMeta {
  return HISTORY_CATEGORIES.find((c) => c.id === id) ?? HISTORY_CATEGORIES[0];
}

/** Matches an item against a selected category (`telegram` includes `viaTelegram` actions across modules!). */
export function matchesHistoryCategory(item: UnifiedHistoryItem, cat: HistoryCategoryId): boolean {
  if (cat === "all") return true;
  if (cat === "telegram") return item.category === "telegram" || Boolean(item.viaTelegram);
  return item.category === cat;
}

/** Counts items for all 9 category pills in a single O(N) pass. */
export function countHistoryByCategory(items: readonly UnifiedHistoryItem[]): Record<HistoryCategoryId, number> {
  const counts: Record<HistoryCategoryId, number> = {
    all: items.length,
    orders: 0,
    ledger: 0,
    perks_draw: 0,
    stock: 0,
    boil: 0,
    vip: 0,
    shift_vault: 0,
    telegram: 0,
  };
  for (const it of items) {
    counts[it.category] += 1;
    if (it.category !== "telegram" && it.viaTelegram) {
      counts.telegram += 1;
    }
  }
  return counts;
}

export interface HistoryFilterOptions {
  category: HistoryCategoryId;
  onlyAttention?: boolean;
  query?: string;
}

export function filterHistoryItems(
  items: readonly UnifiedHistoryItem[],
  opts: HistoryFilterOptions,
): UnifiedHistoryItem[] {
  const q = (opts.query ?? "").trim().toLowerCase();
  return items.filter((it) => {
    if (!matchesHistoryCategory(it, opts.category)) return false;
    if (opts.onlyAttention && it.level === "info") return false;
    if (!q) return true;
    const hay = [
      it.title,
      it.subtitle,
      it.refCode ?? "",
      it.actor ?? "",
      it.channelBadge ?? "",
      ...(it.details ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

export interface HistoryKpiCard {
  label: string;
  value: string;
  sub: string;
  accentHex: string;
}

function fmtBaht(n: number): string {
  const abs = Math.round(Math.abs(n)).toLocaleString("th-TH");
  return `${n < 0 ? "-฿" : "฿"}${abs}`;
}

/** Computes 4 context-aware KPI summary cards tailored to whichever category tab is active. */
export function computeHistoryCategoryKpis(
  filtered: readonly UnifiedHistoryItem[],
  cat: HistoryCategoryId,
): [HistoryKpiCard, HistoryKpiCard, HistoryKpiCard, HistoryKpiCard] {
  const attentionCount = filtered.filter((x) => x.level !== "info").length;

  if (cat === "orders") {
    const activeOrders = filtered.filter((x) => x.subKind !== "cancelled");
    const cashSum = activeOrders
      .filter((x) => x.channelBadge?.includes("เงินสด"))
      .reduce((s, x) => s + Math.max(0, x.amountThb), 0);
    const qrSum = activeOrders
      .filter((x) => !x.channelBadge?.includes("เงินสด"))
      .reduce((s, x) => s + Math.max(0, x.amountThb), 0);
    const cancelledCount = filtered.length - activeOrders.length;
    return [
      { label: "บิลขายสำเร็จ", value: `${activeOrders.length.toLocaleString("th-TH")} บิล`, sub: `รวมในตัวกรอง ${filtered.length} รายการ`, accentHex: "#00E676" },
      { label: "ยอดรับเงินสด", value: fmtBaht(cashSum), sub: "เข้าเก๊ะหน้าร้าน", accentHex: "#A6FF00" },
      { label: "ยอดรับโอน / QR", value: fmtBaht(qrSum), sub: "ซิงก์เข้าพักทุน", accentHex: "#00D4FF" },
      { label: "บิลยกเลิก / ต้องตรวจ", value: `${cancelledCount.toLocaleString("th-TH")} บิล`, sub: "คืนสต๊อกอัตโนมัติแล้ว", accentHex: "#FF3B5C" },
    ];
  }

  if (cat === "ledger") {
    const incomeSum = filtered.filter((x) => x.amountThb > 0).reduce((s, x) => s + x.amountThb, 0);
    const expenseSum = filtered.filter((x) => x.amountThb < 0).reduce((s, x) => s + Math.abs(x.amountThb), 0);
    const slipCount = filtered.filter((x) => x.subKind.includes("slip") || x.channelBadge?.includes("สลิป")).length;
    return [
      { label: "รายการบัญชีทั้งหมด", value: `${filtered.length.toLocaleString("th-TH")} รายการ`, sub: `สลิป/แนบหลักฐาน ${slipCount} รายการ`, accentHex: "#00D4FF" },
      { label: "รายจ่ายรวม", value: fmtBaht(expenseSum), sub: "ตัดตามกระเป๋าเงินจริง", accentHex: "#FF3B5C" },
      { label: "รายรับเสริม / เติมกระเป๋า", value: fmtBaht(incomeSum), sub: "ไม่นับซ้ำกับบิลขาย POS", accentHex: "#00E676" },
      { label: "ดุลบัญชีหมวดนี้", value: fmtBaht(incomeSum - expenseSum), sub: `รายการเตือน ${attentionCount}`, accentHex: "#FFC400" },
    ];
  }

  if (cat === "perks_draw") {
    const drawRows = filtered.filter((x) => x.subKind === "withdrawal");
    const drawSum = drawRows.reduce((s, x) => s + Math.abs(x.amountThb), 0);
    const perkRows = filtered.filter((x) => x.subKind !== "withdrawal");
    const perkUnits = perkRows.reduce((s, x) => s + (x.qtyValue ?? 0), 0);
    const perkPaid = perkRows.reduce((s, x) => s + Math.max(0, x.amountThb), 0);
    return [
      { label: "พนักงานเบิกเงิน", value: fmtBaht(drawSum), sub: `${drawRows.length} ครั้ง`, accentHex: "#FF3B5C" },
      { label: "โควต้า / แจก-แถม / ซื้อทุน", value: `${perkRows.length} รายการ`, sub: `รวม ${perkUnits.toLocaleString("th-TH")} ชิ้น`, accentHex: "#B266FF" },
      { label: "ยอดพนักงานชำระเข้า", value: fmtBaht(perkPaid), sub: "โควต้า & พนงซื้อราคาทุน", accentHex: "#00E676" },
      { label: "ผู้ทำรายการล่าสุด", value: filtered[0]?.actor || "—", sub: filtered[0]?.title || "ยังไม่มีรายการ", accentHex: "#00D4FF" },
    ];
  }

  if (cat === "stock") {
    const inQty = filtered.filter((x) => (x.qtyValue ?? 0) > 0).reduce((s, x) => s + (x.qtyValue ?? 0), 0);
    const outQty = filtered.filter((x) => (x.qtyValue ?? 0) < 0).reduce((s, x) => s + Math.abs(x.qtyValue ?? 0), 0);
    const wasteCount = filtered.filter((x) => x.subKind === "waste").length;
    return [
      { label: "ความเคลื่อนไหวสต๊อก", value: `${filtered.length.toLocaleString("th-TH")} ครั้ง`, sub: "บันทึกอัตโนมัติทุก SKU", accentHex: "#38BDF8" },
      { label: "รับเข้า / คืนสต๊อก", value: `+${inQty.toLocaleString("th-TH")}`, sub: "หน่วยสินค้าที่เพิ่มเข้าคลัง", accentHex: "#00E676" },
      { label: "ตัดขาย / จ่ายออก", value: `-${outQty.toLocaleString("th-TH")}`, sub: "หน่วยสินค้าที่ตัดจากคลัง", accentHex: "#FFC400" },
      { label: "ตัดของเสีย / ปรับยอด", value: `${wasteCount} รายการ`, sub: `รายการต้องตรวจ ${attentionCount}`, accentHex: "#FF3B5C" },
    ];
  }

  if (cat === "boil") {
    const totalBottles = filtered.reduce((s, x) => s + Math.max(0, x.qtyValue ?? 0), 0);
    const totalCost = filtered.reduce((s, x) => s + Math.abs(x.amountThb), 0);
    const avgCost = totalBottles > 0 ? (totalCost / totalBottles).toFixed(1) : "0.0";
    return [
      { label: "จำนวนหม้อต้ม", value: `${filtered.length} หม้อ`, sub: "สูตรแดง · เงิน · ไก่", accentHex: "#FF9F1C" },
      { label: "ผลิตได้รวม", value: `${totalBottles.toLocaleString("th-TH")} ขวด`, sub: "เติมเข้าคลังอัตโนมัติ", accentHex: "#00E676" },
      { label: "ต้นทุนวัตถุดิบรวม", value: fmtBaht(totalCost), sub: "น้ำตาลสด · ติ่งฟง · ไซรัป · น้ำแข็ง", accentHex: "#FF3B5C" },
      { label: "ต้นทุนเฉลี่ยต่อขวด", value: `฿${avgCost}`, sub: "เทียบราคาขาย ฿50/ขวด", accentHex: "#FFC400" },
    ];
  }

  if (cat === "vip") {
    const added = filtered.filter((x) => (x.qtyValue ?? 0) > 0).reduce((s, x) => s + (x.qtyValue ?? 0), 0);
    const redeems = filtered.filter((x) => x.subKind === "redeem").length;
    const kratomEv = filtered.filter((x) => x.channelBadge?.includes("น้ำ")).length;
    const cannabisEv = filtered.filter((x) => x.channelBadge?.includes("กัญชา")).length;
    return [
      { label: "รายการแต้มทั้งหมด", value: `${filtered.length} ครั้ง`, sub: "ซิงก์ POS & เคาน์เตอร์สด", accentHex: "#FFC400" },
      { label: "แต้มสะสมที่ปั๊มเพิ่ม", value: `+${added.toLocaleString("th-TH")} แต้ม`, sub: `น้ำ ${kratomEv} · กัญชา ${cannabisEv} ครั้ง`, accentHex: "#00E676" },
      { label: "แลกสิทธิ์ฟรี 10 แถม 1", value: `${redeems} สิทธิ์`, sub: "ตัดครบ 10 แต้มอัตโนมัติ", accentHex: "#B266FF" },
      { label: "สมาชิกล่าสุด", value: filtered[0]?.refCode || filtered[0]?.actor || "—", sub: filtered[0]?.title || "ยังไม่มีรายการ", accentHex: "#00D4FF" },
    ];
  }

  if (cat === "shift_vault") {
    const shifts = filtered.filter((x) => x.subKind === "shift_close");
    const sweeps = filtered.filter((x) => x.subKind === "vault_sweep");
    const sweptSum = sweeps.reduce((s, x) => s + Math.abs(x.amountThb), 0);
    return [
      { label: "ประวัติส่งกะ", value: `${shifts.length} กะ`, sub: `กะที่มีส่วนต่าง ${attentionCount} กะ`, accentHex: "#F59E0B" },
      { label: "ตัดยอดเข้าตู้เซฟ", value: fmtBaht(sweptSum), sub: `${sweeps.length} รายการโอนเก็บ`, accentHex: "#FFC400" },
      { label: "รวมรายการหมวดนี้", value: `${filtered.length} รายการ`, sub: "ปิดกะ + โอนเข้าเซฟเจ้าของ", accentHex: "#00E676" },
      { label: "ต้องตรวจสอบ", value: `${attentionCount} รายการ`, sub: "กะที่เงินสดขาด/เกิน", accentHex: "#FF3B5C" },
    ];
  }

  // Default: "all" or "telegram"
  const inflow = filtered
    .filter((x) => x.category === "orders" && x.subKind !== "cancelled")
    .reduce((s, x) => s + Math.max(0, x.amountThb), 0);
  const outflow = filtered
    .filter((x) => (x.category === "ledger" && x.amountThb < 0) || (x.category === "perks_draw" && x.subKind === "withdrawal"))
    .reduce((s, x) => s + Math.abs(x.amountThb), 0);
  const tgCount = filtered.filter((x) => x.category === "telegram" || x.viaTelegram).length;

  return [
    {
      label: cat === "telegram" ? "กิจกรรมซิงก์ Telegram" : "ประวัติรวมทุกหมวด",
      value: `${filtered.length.toLocaleString("th-TH")} รายการ`,
      sub: cat === "telegram" ? "สั่งงาน 2 ทางผ่านบอท" : `ซิงก์ผ่าน Telegram ${tgCount} รายการ`,
      accentHex: "#00D4FF",
    },
    {
      label: "ยอดบิลขายในประวัติ",
      value: fmtBaht(inflow),
      sub: "เงินสด + โอน QR ที่ไม่ยกเลิก",
      accentHex: "#00E676",
    },
    {
      label: "รายจ่าย & เบิกเงิน",
      value: fmtBaht(outflow),
      sub: "รวมรายจ่ายหน้าร้านและเบิก",
      accentHex: "#FF3B5C",
    },
    {
      label: "รายการควรตรวจสอบ",
      value: `${attentionCount.toLocaleString("th-TH")} รายการ`,
      sub: "บิลยกเลิก · ของเสีย · เงินกะต่าง",
      accentHex: attentionCount > 0 ? "#FF9F1C" : "#A6FF00",
    },
  ];
}

/** Exports currently filtered history rows to UTF-8 BOM CSV for Excel / Google Sheets. */
export function buildUnifiedHistoryCsv(items: readonly UnifiedHistoryItem[]): string {
  const escCsv = (val: string | number | null | undefined) => {
    const s = String(val ?? "").replace(/\r?\n/g, " ");
    return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ["วันเวลา", "หมวดหมู่", "รหัสอ้างอิง", "รายการ", "รายละเอียด", "ช่องทาง/กระเป๋า", "มูลค่า/จำนวน", "ผู้ทำรายการ", "ผ่าน Telegram"];
  const rows = items.map((it) => {
    const catMeta = getHistoryCategoryMeta(it.category);
    return [
      it.at,
      catMeta.shortLabel,
      it.refCode ?? "",
      it.title,
      [it.subtitle, ...(it.details ?? [])].filter(Boolean).join(" | "),
      it.channelBadge ?? "",
      it.primaryValue,
      it.actor ?? "",
      it.viaTelegram || it.category === "telegram" ? "ใช่" : "",
    ].map(escCsv).join(",");
  });
  return `\uFEFF${[header.join(","), ...rows].join("\n")}`;
}

export const STAFF_NAVIGATE_VIEW_EVENT = "jg-staff-navigate-view";

/** Dispatches a 0ms navigation request to open `/staff?view=logs` pre-selected on `category`. */
export function requestOpenUnifiedHistory(
  category: HistoryCategoryId,
  onViewChange?: (v: LegacyOwnerView) => void,
): void {
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem("jg-history-active-cat", category);
      window.dispatchEvent(new CustomEvent<HistoryCategoryId>(HISTORY_OPEN_EVENT, { detail: category }));
    } catch {
      /* ignore restricted storage */
    }
  }
  if (onViewChange) {
    onViewChange("logs");
  } else if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<LegacyOwnerView>(STAFF_NAVIGATE_VIEW_EVENT, { detail: "logs" }));
  }
}
