import { createServerFn } from "@tanstack/react-start";
import { getSql } from "./db.ts";
import { parseRequestKey, saveOnce } from "./run-once.server.ts";
import { parsePositiveIntId } from "./ops-validators.ts";
import { normalizeCategory } from "./category-normalization.ts";
import { summarizeOrderTotals } from "./sales-totals.ts";
import {
  pocketMeta,
  type ExpensePocket,
  type PocketBalances,
  type WorkingCapitalAuditData,
} from "./batch-constants.ts";
import type { BadgeIconName } from "./badge-icons.ts";
import {
  bangkokDate,
  bucketize,
  normalizeGranularity,
  parseRangeInput,
  resolveRange,
  type DatePreset,
  type Granularity,
} from "./date-range.ts";

export type Range = "today" | "7d" | "30d";

export type ExpenseCatItem = {
  id: string;
  label: string;
  short: string;
  group: "production" | "supply" | "people" | "overhead";
  icon: BadgeIconName;
  tintCls: string;
};

export const EXPENSE_CAT_ITEMS: readonly ExpenseCatItem[] = [
  { id: "ค่าน้ำแข็ง", label: "ค่าน้ำแข็ง", short: "น้ำแข็ง", group: "production", icon: "raw-ice", tintCls: "border-sky-400/35 bg-sky-500/12 text-sky-200" },
  { id: "มิกเซอร์/ไซรัป", label: "มิกเซอร์ / ไซรัป", short: "มิกเซอร์", group: "production", icon: "raw-syrup", tintCls: "border-amber-400/35 bg-amber-500/12 text-amber-200" },
  { id: "ใบสมุนไพร/แก๊ส", label: "ใบสมุนไพร / แก๊ส", short: "ใบ/แก๊ส", group: "production", icon: "raw-leaf", tintCls: "border-emerald-400/35 bg-emerald-500/12 text-emerald-200" },
  { id: "ค่าของ/สต๊อก", label: "ค่าของ / เติมสต๊อก", short: "ค่าของ", group: "supply", icon: "ui-box-in", tintCls: "border-lime-400/35 bg-lime-500/12 text-lime-200" },
  { id: "ค่าขนส่ง", label: "ค่าขนส่ง / ค่าน้ำมัน", short: "ค่าขนส่ง", group: "supply", icon: "staff-delivery", tintCls: "border-cyan-400/35 bg-cyan-500/12 text-cyan-200" },
  { id: "ค่าแรงงาน", label: "ค่าแรงงาน", short: "ค่าแรง", group: "people", icon: "exp-labor", tintCls: "border-orange-400/35 bg-orange-500/12 text-orange-200" },
  { id: "พนักงานเบิก", label: "พนักงานเบิก", short: "พนง.เบิก", group: "people", icon: "ui-shift", tintCls: "border-violet-400/35 bg-violet-500/12 text-violet-200" },
  { id: "ค่าเช่า", label: "ค่าเช่าสถานที่", short: "ค่าเช่า", group: "overhead", icon: "exp-rent", tintCls: "border-yellow-400/35 bg-yellow-500/12 text-yellow-200" },
  { id: "ค่าน้ำ-ไฟ", label: "ค่าน้ำ-ค่าไฟ", short: "น้ำ-ไฟ", group: "overhead", icon: "exp-utility", tintCls: "border-teal-400/35 bg-teal-500/12 text-teal-200" },
  { id: "การตลาด", label: "การตลาด / โปรโมต", short: "การตลาด", group: "overhead", icon: "exp-marketing", tintCls: "border-pink-400/35 bg-pink-500/12 text-pink-200" },
  { id: "เบ็ดเตล็ด/อื่นๆ", label: "รายจ่ายเบ็ดเตล็ด", short: "เบ็ดเตล็ด", group: "overhead", icon: "exp-misc", tintCls: "border-slate-400/35 bg-slate-500/12 text-slate-200" },
] as const;

export const EXPENSE_CATS = EXPENSE_CAT_ITEMS.map((c) => c.id);

export type FeedItem = {
  key: string;
  id: number | null; // ledger id (editable/deletable) — null for orders
  orderCode?: string; // order_code when src === "order" (editable via staffUpdateOrder)
  kind: "income" | "expense";
  src: "order" | "manual" | "slip" | "telegram";
  amount: number;
  label: string;
  sub: string;
  category?: string;
  method?: string;
  vipTag?: string | null;
  pocket?: ExpensePocket;
  pocketAmount?: number | null;
  pocket2?: ExpensePocket | null;
  pocket2Amount?: number;
  advanceCleared?: boolean;
  advancedBy?: string | null;
  note?: string | null;
  area?: string | null;
  staffLabel?: string | null;
  items?: { id?: string; name: string; qty: number; price?: number }[];
  at: string;
  counted: boolean;
};

export type LedgerSummary = {
  range: Range;
  rangeLabel: string;
  granularity: Granularity;
  income: number;
  expense: number;
  net: number;
  orderCount: number;
  incomeByMethod: { cash: number; qr: number; other: number };
  expenseByCat: { cat: string; amount: number }[];
  days: { date: string; label: string; income: number; expense: number }[];
  feed: FeedItem[];
  advanceFeed: FeedItem[];
  slipsToday: number;
  pockets: PocketBalances;
  workingCapitalAudit: WorkingCapitalAuditData;
  /** Changes whenever anything changes — the client polls and re-renders on difference. */
  version: string;
};

function mapLedgerRowToFeed(e: {
  id: number;
  kind: "income" | "expense";
  amount: number;
  category: string;
  method: string;
  note: string | null;
  source: "manual" | "slip" | "telegram";
  slip_bank: string | null;
  order_code: string | null;
  counts: boolean;
  at: string;
  pocket: string | null;
  pocket_amount: number | null;
  pocket2: string | null;
  pocket2_amount: number | null;
  advance_cleared: boolean | null;
  advanced_by: string | null;
  vip_tag?: string | null;
}): FeedItem {
  const pocketTag =
    e.kind === "expense"
      ? (() => {
          const p1 = pocketMeta(e.pocket);
          if (e.pocket2 && (e.pocket2_amount ?? 0) > 0) {
            const p2 = pocketMeta(e.pocket2);
            const advBy =
              (e.pocket === "advance" || e.pocket2 === "advance") && e.advanced_by
                ? ` · โดย ${e.advanced_by}`
                : "";
            return `${p1.short} ฿${Math.round(e.pocket_amount ?? 0)} + ${p2.short} ฿${Math.round(e.pocket2_amount ?? 0)}${advBy}`;
          }
          const advBy = e.pocket === "advance" && e.advanced_by ? ` โดย ${e.advanced_by}` : "";
          const advNote = e.pocket === "advance" ? (e.advance_cleared ? " (คืนแล้ว)" : " (รอคืน)") : "";
          return `${p1.short}${advBy}${advNote}`;
        })()
      : null;
  return {
    key: `l${e.id}`,
    id: e.id,
    kind: e.kind,
    src: e.source,
    amount: e.amount,
    label:
      e.kind === "expense"
        ? e.category
        : e.source === "slip"
          ? `สลิป${e.slip_bank ? ` ${e.slip_bank}` : ""}`
          : e.category,
    sub:
      [e.note, pocketTag, e.order_code ? `ยืนยัน ${e.order_code}` : null].filter(Boolean).join(" · ") ||
      (e.method === "cash" ? "เงินสด" : "โอน"),
    category: e.category,
    method: e.method,
    vipTag: e.vip_tag ?? null,
    pocket: (e.pocket as ExpensePocket) ?? undefined,
    pocketAmount: e.pocket_amount,
    pocket2: (e.pocket2 as ExpensePocket | null) ?? null,
    pocket2Amount: e.pocket2_amount ?? 0,
    advanceCleared: Boolean(e.advance_cleared),
    advancedBy: e.advanced_by ?? null,
    note: e.note,
    at: e.at,
    counted: e.counts,
  };
}

export const staffLedgerSummary = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      range?: Range;
      preset?: DatePreset | string | null;
      from?: string | null;
      to?: string | null;
      granularity?: Granularity | string | null;
    }) => {
      const legacyRange = (["today", "7d", "30d"].includes(String(i?.range)) ? i.range : "today") as Range;
      const parsed = i?.preset ? parseRangeInput(i) : { preset: legacyRange as DatePreset, from: null, to: null };
      return {
        token: String(i?.token ?? ""),
        range: legacyRange,
        rangeInput: parsed,
        granularity: normalizeGranularity(i?.granularity),
      };
    },
  )
  .handler(async ({ data }): Promise<LedgerSummary> => {
    const { assertStaff } = await import("./staff.server.ts");
    await assertStaff(data.token);
    const { ensureBatchAndWithdrawalTables, getPocketBalances, getWorkingCapitalAudit } = await import("./batch.server.ts");
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);

    const resolved = resolveRange(data.rangeInput);
    const seriesRange =
      resolved.days === 1 && data.granularity === "day"
        ? resolveRange({ preset: "7d" })
        : resolved;

    const [pockets, workingCapitalAudit, ordRows, [li], [ex], cats, rawSeriesOrders, rawSeriesLedger, orders, entries, advRows, [sl]] =
      await Promise.all([
        getPocketBalances(sql),
        getWorkingCapitalAudit(sql, { fromIso: resolved.fromIso, toIso: resolved.toIso }),
        sql<{ total: number; area: string | null }>`
          select total::float8 as total, area from orders
          where status <> 'cancelled'
            and created_at >= ${resolved.fromIso}::timestamptz
            and created_at < ${resolved.toIso}::timestamptz`,
        sql<{ total: number; cash: number; qr: number }>`
          select coalesce(sum(amount),0)::float8 as total,
            coalesce(sum(amount) filter (where method='cash'),0)::float8 as cash,
            coalesce(sum(amount) filter (where method in ('qr','transfer')),0)::float8 as qr
          from ledger_entries
          where kind='income' and counts
            and created_at >= ${resolved.fromIso}::timestamptz
            and created_at < ${resolved.toIso}::timestamptz`,
        sql<{ total: number }>`
          select coalesce(sum(amount),0)::float8 as total
          from ledger_entries
          where kind='expense'
            and created_at >= ${resolved.fromIso}::timestamptz
            and created_at < ${resolved.toIso}::timestamptz`,
        sql<{ cat: string; amount: number }>`
          select category as cat, sum(amount)::float8 as amount
          from ledger_entries
          where kind='expense'
            and created_at >= ${resolved.fromIso}::timestamptz
            and created_at < ${resolved.toIso}::timestamptz
          group by category order by 2 desc`,
        sql<{ d: string; income: number }>`
          select (created_at at time zone 'Asia/Bangkok')::date::text as d,
                 coalesce(sum(total),0)::float8 as income
          from orders
          where status <> 'cancelled'
            and created_at >= ${seriesRange.fromIso}::timestamptz
            and created_at < ${seriesRange.toIso}::timestamptz
          group by 1`,
        sql<{ d: string; income: number; expense: number }>`
          select (created_at at time zone 'Asia/Bangkok')::date::text as d,
                 coalesce(sum(amount) filter (where kind='income' and counts),0)::float8 as income,
                 coalesce(sum(amount) filter (where kind='expense'),0)::float8 as expense
          from ledger_entries
          where created_at >= ${seriesRange.fromIso}::timestamptz
            and created_at < ${seriesRange.toIso}::timestamptz
          group by 1`,
        sql<{
          id: number;
          order_code: string;
          items_json: string;
          total: number;
          area: string | null;
          note: string | null;
          staff_label: string | null;
          status: string;
          at: string;
          vip_tag: string | null;
        }>`
          select o.id, o.order_code, o.items_json, o.total::float8 as total, o.area, o.note, o.staff_label, o.status,
                 o.created_at::text as at, m.vip_tag
          from orders o
          left join members m on m.user_id = o.user_id
          where o.status <> 'cancelled'
            and o.created_at >= ${resolved.fromIso}::timestamptz
            and o.created_at < ${resolved.toIso}::timestamptz
          order by o.created_at desc limit 60`,
        sql<{
          id: number; kind: "income" | "expense"; amount: number; category: string; method: string; note: string | null;
          source: "manual" | "slip" | "telegram"; slip_bank: string | null; order_code: string | null; counts: boolean; at: string;
          pocket: string | null; pocket_amount: number | null; pocket2: string | null; pocket2_amount: number | null;
          advance_cleared: boolean | null; advanced_by: string | null;
          vip_tag: string | null;
        }>`
          select le.id::int as id, le.kind, le.amount::float8 as amount, le.category, le.method, le.note, le.source, le.slip_bank,
                 le.order_code, le.counts, le.created_at::text as at,
                 le.pocket, le.pocket_amount::float8 as pocket_amount, le.pocket2, coalesce(le.pocket2_amount,0)::float8 as pocket2_amount,
                 le.advance_cleared, le.advanced_by, m.vip_tag
          from ledger_entries le
          left join orders o on o.order_code = le.order_code
          left join members m on m.user_id = o.user_id
          where le.created_at >= ${resolved.fromIso}::timestamptz
            and le.created_at < ${resolved.toIso}::timestamptz
          order by le.created_at desc limit 60`,
        sql<{
          id: number; kind: "income" | "expense"; amount: number; category: string; method: string; note: string | null;
          source: "manual" | "slip" | "telegram"; slip_bank: string | null; order_code: string | null; counts: boolean; at: string;
          pocket: string | null; pocket_amount: number | null; pocket2: string | null; pocket2_amount: number | null;
          advance_cleared: boolean | null; advanced_by: string | null;
        }>`
          select id::int as id, kind, amount::float8 as amount, category, method, note, source, slip_bank, order_code, counts, created_at::text as at,
                 pocket, pocket_amount::float8 as pocket_amount, pocket2, coalesce(pocket2_amount,0)::float8 as pocket2_amount,
                 advance_cleared, advanced_by
          from ledger_entries
          where kind = 'expense' and (pocket = 'advance' or pocket2 = 'advance')
          order by coalesce(advance_cleared, false) asc, created_at desc
          limit 60`,
        sql<{ n: number }>`
          select count(*)::int as n from ledger_entries where source='slip'
          and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`,
      ]);

    // Single shared channel classifier: cash + transfer + other === order revenue, exactly.
    const ordTotals = summarizeOrderTotals(ordRows);
    const ord = {
      n: ordRows.length,
      total: ordTotals.net,
      cash: ordTotals.cash,
      qr: ordTotals.transfer,
      other: ordTotals.other,
    };
    const liOther = li.total - li.cash - li.qr;
    const expenseByCatMap = new Map<string, number>();
    for (const c of cats) {
      const label = normalizeCategory(c.cat) || c.cat;
      expenseByCatMap.set(label, (expenseByCatMap.get(label) ?? 0) + c.amount);
    }
    const expenseByCat = [...expenseByCatMap.entries()].map(([cat, amount]) => ({ cat, amount }));

    const combinedSeriesRows = [
      ...rawSeriesOrders.map((r) => ({ date: r.d || bangkokDate(), income: r.income, expense: 0 })),
      ...rawSeriesLedger.map((r) => ({ date: r.d || bangkokDate(), income: r.income, expense: r.expense })),
    ];
    const bucketed = bucketize(seriesRange, data.granularity, combinedSeriesRows, ["income", "expense"]);

    const feed: FeedItem[] = [
      ...orders.map<FeedItem>((o) => {
        const parsed = (() => {
          try {
            const v = JSON.parse(String(o.items_json || "[]")) as unknown;
            return Array.isArray(v)
              ? (v as { id?: string; name?: string; qty?: number; price?: number }[])
              : [];
          } catch {
            return [];
          }
        })();
        const cleanLines = parsed
          .filter((i) => typeof i.name === "string" && i.name.trim().length > 0)
          .map((i) => ({
            id: typeof i.id === "string" ? i.id : undefined,
            name: String(i.name).trim(),
            qty: Math.max(1, Number(i.qty) || 1),
            price: typeof i.price === "number" ? i.price : undefined,
          }));
        const itemLine = cleanLines
          .slice(0, 3)
          .map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`)
          .join(", ");
        const extra = cleanLines.length > 3 ? ` +${cleanLines.length - 3}` : "";
        const subParts = [
          o.area ?? "รับหน้าร้าน",
          itemLine ? `${itemLine}${extra}` : null,
          o.note ?? null,
          o.staff_label ? `โดย ${o.staff_label}` : null,
        ].filter(Boolean);
        return {
          key: `o${o.id}`,
          id: null,
          orderCode: o.order_code,
          kind: "income",
          src: "order",
          amount: o.total,
          label: `บิล ${o.order_code}`,
          sub: subParts.join(" · "),
          area: o.area,
          note: o.note,
          staffLabel: o.staff_label,
          vipTag: o.vip_tag,
          items: cleanLines,
          at: o.at,
          counted: true,
        };
      }),
      ...entries.map(mapLedgerRowToFeed),
    ]
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .slice(0, 80);

    const advanceFeed = advRows.map(mapLedgerRowToFeed);
    const income = ord.total + li.total;

    return {
      range: data.range,
      rangeLabel: resolved.label,
      granularity: data.granularity,
      income,
      expense: ex.total,
      net: income - ex.total,
      orderCount: ord.n,
      incomeByMethod: {
        cash: ord.cash + li.cash,
        qr: ord.qr + li.qr,
        other: ord.other + liOther,
      },
      expenseByCat,
      days: bucketed.map((b) => ({ date: b.key, label: b.label, income: b.income, expense: b.expense })),
      feed,
      advanceFeed,
      slipsToday: sl.n,
      pockets,
      workingCapitalAudit,
      version: `${resolved.fromDate}|${resolved.toDate}|${data.granularity}|${feed[0]?.key ?? "-"}|${income}|${ex.total}|${pockets.counterCash.available}|${pockets.workingCapital.available}|${pockets.advance.pendingReimburse}|${advanceFeed.length}`,
    };
  });

export type OrderMatch = { code: string; total: number; area: string | null; at: string };

export type SlipProductMatch = {
  code: string;
  label: string;
  shortLabel: string;
  items: { id: string; name: string; qty: number; price: number }[];
  total: number;
  image?: string;
};

export type SlipOrderMatch = {
  code: string;
  total: number;
  area: string | null;
  at: string;
  summary: string;
};

export type SlipMatchesResult = {
  orders: SlipOrderMatch[];
  products: SlipProductMatch[];
};

/** Orders that could be paid by a slip of this amount (last 48h, not yet confirmed by a slip). */
export const staffMatchOrders = createServerFn({ method: "POST" })
  .validator((i: { token: string; amount: number }) => ({ token: String(i?.token ?? ""), amount: Number(i?.amount) }))
  .handler(async ({ data }): Promise<OrderMatch[]> => {
    const { assertOwner } = await import("./staff.server.ts");
    await assertOwner(data.token);
    if (!Number.isFinite(data.amount) || data.amount <= 0 || data.amount !== Math.round(data.amount)) return [];
    const sql = await getSql();
    const rows = await sql<{ code: string; total: number; area: string | null; at: string }>`
      select order_code as code, total::float8 as total, area, created_at::text as at from orders o
      where status <> 'cancelled' and total = ${Math.round(data.amount)}
        and created_at > now() - interval '48 hours'
        and not exists (select 1 from ledger_entries l where l.order_code = o.order_code)
      order by created_at desc limit 5`;
    return rows;
  });

/** Smart suggestions: BOTH unpaid orders AND catalog product combos matching slip amount. */
export const staffSuggestSlipMatches = createServerFn({ method: "POST" })
  .validator((i: { token: string; amount: number }) => ({ token: String(i?.token ?? ""), amount: Number(i?.amount) }))
  .handler(async ({ data }): Promise<SlipMatchesResult> => {
    const { assertOwner } = await import("./staff.server.ts");
    await assertOwner(data.token);
    if (!Number.isFinite(data.amount) || data.amount <= 0) return { orders: [], products: [] };
    const { suggestSlipMatches } = await import("./chat-pos.server.ts");
    const sql = await getSql();
    return suggestSlipMatches(sql, data.amount);
  });

/** Confirm slip + matched product or order → records order, deducts stock, prevents double counting, and emits Completed Sale Card. */
export const staffConfirmSlipMatch = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      amount: number;
      orderCode?: string;
      productCode?: string;
      staffLabel?: string;
      slip?: { ref: string | null; bank: string | null; at: string | null };
      requestKey?: string;
    }) => ({
      token: String(i?.token ?? ""),
      amount: Math.round(Number(i?.amount) * 100) / 100,
      orderCode: i?.orderCode ? String(i.orderCode).trim().toUpperCase().slice(0, 16) : undefined,
      productCode: i?.productCode ? String(i.productCode).trim().slice(0, 64) : undefined,
      staff: String(i?.staffLabel ?? "").trim().slice(0, 40) || "เจ้าของร้าน",
      slipRef: i?.slip?.ref ? String(i.slip.ref).trim().toUpperCase().slice(0, 40) : null,
      slipBank: i?.slip?.bank ? String(i.slip.bank).slice(0, 30) : null,
      slipAt: i?.slip?.at && !Number.isNaN(Date.parse(i.slip.at)) ? i.slip.at : null,
      requestKey: parseRequestKey(i?.requestKey),
    }),
  )
  .handler(async ({ data }) => {
    const { assertOwner } = await import("./staff.server.ts");
    await assertOwner(data.token);
    if (!(data.amount > 0)) throw new Error("จำนวนเงินไม่ถูกต้อง");
    const { parseSlipProductCode, commitSlipSale, buildSaleReceiptData } = await import("./chat-pos.server.ts");
    const sql = await getSql();

    const items = data.productCode ? (await parseSlipProductCode(sql, data.productCode)) ?? [] : [];
    if (!data.orderCode && items.length === 0) {
      throw new Error("กรุณาเลือกออเดอร์หรือรายการสินค้าที่ตรงกับสลิป");
    }

    const { value: res, replayed } = await saveOnce(sql, data.requestKey, "slip-sale", (tx) =>
      commitSlipSale(tx, {
        amount: data.amount,
        items,
        orderCode: data.orderCode,
        staffName: data.staff,
        platform: "web",
        slipRef: data.slipRef,
        slipBank: data.slipBank,
        slipAt: data.slipAt,
      }),
    );
    if (res.duplicate) {
      throw new Error(`สลิปนี้ถูกบันทึกแล้ว (อ้างอิง ${data.slipRef}) — กันบันทึกซ้ำ`);
    }

    const receipt = await buildSaleReceiptData(sql, {
      orderCode: res.orderCode,
      total: res.total,
      method: "transfer",
      items: res.items,
      staffName: data.staff,
    });

    const { invalidatePublicCaches, runInBackground } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    if (!replayed && (process.env.TELEGRAM_BOT_TOKEN?.trim() || process.env.FB_PAGE_ACCESS_TOKEN?.trim())) {
      runInBackground("slip-sale-notify", async () => {
        const { notifyLowStock, notifyStaffCard, refreshLiveBoards, esc } = await import("./telegram.server.ts");
        const cards = await import("./bot-cards.server.ts");
        const cap =
          `✅ <b>ออเดอร์ ${esc(receipt.orderCode)} · เสร็จสิ้น</b>\n` +
          `💰 รายรับ <b>+฿${Math.round(receipt.incomeAmount).toLocaleString("en-US")}</b>\n` +
          `🛍 สินค้า: ${esc(receipt.productSummary)}\n` +
          `👤 ทำรายการโดย: ${esc(receipt.staffName)} · วันที่ ${esc(receipt.dateText)}\n` +
          `📦 คงเหลือ: ${esc(receipt.remainingText)} · ขายแล้ววันนี้: ${esc(receipt.soldTodayText)}`;

        await Promise.all([
          notifyStaffCard(
            () => cards.saleReceiptCard(receipt),
            cap,
            undefined,
            () => cards.saleReceiptGif(receipt),
          ),
          res.lowStock.length > 0 ? notifyLowStock(res.lowStock) : Promise.resolve(),
        ]);
        await refreshLiveBoards();
      });
    }

    return { orderCode: res.orderCode, receipt };
  });

export type EntryInput = {
  token: string;
  kind: "income" | "expense";
  amount: number;
  category?: string;
  method?: "cash" | "qr" | "transfer";
  note?: string;
  staffLabel?: string;
  slip?: { ref: string | null; bank: string | null; at: string | null };
  orderCode?: string;
  pocket?: ExpensePocket;
  pocketAmount?: number | null;
  pocket2?: ExpensePocket | null;
  pocket2Amount?: number | null;
  advancedBy?: string | null;
  requestKey?: string;
};

export const staffAddEntry = createServerFn({ method: "POST" })
  .validator((i: EntryInput) => {
    if (i?.kind !== "income" && i?.kind !== "expense") throw new Error("ประเภทไม่ถูกต้อง");
    const amount = Math.round(Number(i.amount) * 100) / 100;
    if (!(amount > 0 && amount <= 10_000_000)) throw new Error("จำนวนเงินไม่ถูกต้อง");
    const method = i.method === "qr" || i.method === "transfer" ? i.method : "cash";
    const slipRef = i.slip?.ref ? String(i.slip.ref).trim().toUpperCase().slice(0, 40) : null;
    const p1 = i.pocket === "working_capital" || i.pocket === "advance" ? i.pocket : "counter_cash";
    const p2 = i.pocket2 === "counter_cash" || i.pocket2 === "working_capital" || i.pocket2 === "advance" ? i.pocket2 : null;
    return {
      token: String(i.token ?? ""),
      kind: i.kind,
      amount,
      category: normalizeCategory(String(i.category ?? "").trim().slice(0, 30)) || (i.kind === "expense" ? "เบ็ดเตล็ด/อื่นๆ" : "รายรับอื่น"),
      method,
      note: String(i.note ?? "").trim().slice(0, 120) || null,
      staff: String(i.staffLabel ?? "").trim().slice(0, 40) || null,
      slipRef,
      slipBank: i.slip?.bank ? String(i.slip.bank).slice(0, 30) : null,
      slipAt: i.slip?.at && !Number.isNaN(Date.parse(i.slip.at)) ? i.slip.at : null,
      orderCode: i.orderCode ? String(i.orderCode).trim().toUpperCase().slice(0, 16) : null,
      pocket: p1 as ExpensePocket,
      pocketAmount: i.pocketAmount != null ? Number(i.pocketAmount) : undefined,
      pocket2: p2 as ExpensePocket | null,
      advancedBy: i.advancedBy ? String(i.advancedBy).trim().slice(0, 40) || null : null,
      requestKey: parseRequestKey(i.requestKey),
    };
  })
  .handler(async ({ data }) => {
    const { assertOwner } = await import("./staff.server.ts");
    await assertOwner(data.token);
    const { ensureBatchAndWithdrawalTables, resolveExpensePockets } = await import("./batch.server.ts");
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);
    const isSlip = !!(data.slipRef || data.slipBank || data.slipAt);
    // A slip that confirms an existing order must not add income a second time.
    const counts = !(data.orderCode && data.kind === "income");

    try {
      const { value: saved, replayed } = await saveOnce(sql, data.requestKey, "ledger-entry", async (tx) => {
        const pocketRes =
          data.kind === "expense"
            ? await resolveExpensePockets(tx, data.amount, {
                pocket: data.pocket,
                pocketAmount: data.pocketAmount,
                pocket2: data.pocket2,
                autoSplit: false,
              })
            : { pocket: "counter_cash" as ExpensePocket, pocketAmount: null, pocket2: null, pocket2Amount: 0 };

        const usesAdvance =
          data.kind === "expense" && (pocketRes.pocket === "advance" || pocketRes.pocket2 === "advance");
        const advancedBy = usesAdvance ? data.advancedBy || "นอต" : null;
        const r = await tx<{ id: number }>`
        insert into ledger_entries (kind, amount, category, method, note, source, slip_ref, slip_bank, slip_at, order_code, counts, staff_label, pocket, pocket_amount, pocket2, pocket2_amount, advanced_by)
        values (${data.kind}, ${data.amount}, ${data.category}, ${isSlip ? "transfer" : data.method}, ${data.note},
                ${isSlip ? "slip" : "manual"}, ${data.slipRef}, ${data.slipBank}, ${data.slipAt}, ${data.orderCode}, ${counts}, ${data.staff},
                ${pocketRes.pocket}, ${pocketRes.pocketAmount}, ${pocketRes.pocket2}, ${pocketRes.pocket2Amount}, ${advancedBy})
        returning id::int as id`;
        return { id: r[0].id, pocketRes, advancedBy };
      });
      if (replayed) return { id: saved.id };
      const { pocketRes, advancedBy } = saved;
      const { runInBackground } = await import("./bg-task.server.ts");
      runInBackground("ledger-add-telegram-sync", async () => {
        const { notifyExpenseToTelegram, refreshLiveBoards } = await import("./telegram.server.ts");
        const p1 = pocketMeta(pocketRes.pocket);
        const pocketLabel =
          data.kind === "expense"
            ? pocketRes.pocket2 && (pocketRes.pocket2Amount ?? 0) > 0
              ? `${p1.short} + ${pocketMeta(pocketRes.pocket2).short}`
              : `${p1.short}${advancedBy ? ` โดย ${advancedBy}` : ""}`
            : data.method === "cash"
              ? "เงินสด"
              : "โอน/QR";
        await Promise.all([
          notifyExpenseToTelegram({
            kind: data.kind,
            category: data.category,
            amount: data.amount,
            pocketLabel,
            note: data.note,
            staffLabel: data.staff,
          }),
          refreshLiveBoards(),
        ]);
      });
      return { id: saved.id };
    } catch (e) {
      if (data.slipRef && /ledger_slip_ref_uidx|unique|duplicate/i.test(String(e instanceof Error ? e.message : e))) {
        throw new Error(`สลิปนี้ถูกบันทึกแล้ว (อ้างอิง ${data.slipRef}) — กันบันทึกซ้ำ`);
      }
      throw e;
    }
  });

export const staffUpdateEntry = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      id: number;
      amount: number;
      category?: string;
      method?: string;
      note?: string | null;
      pocket?: ExpensePocket;
      advancedBy?: string | null;
      advanceCleared?: boolean;
    }) => {
      const id = parsePositiveIntId(i?.id);
      const amount = Math.round(Number(i?.amount) * 100) / 100;
      if (!(amount > 0 && amount <= 10_000_000)) throw new Error("จำนวนเงินไม่ถูกต้อง");
      const method = i?.method === "qr" || i?.method === "transfer" ? i.method : "cash";
      const pocket =
        i?.pocket === "counter_cash" || i?.pocket === "working_capital" || i?.pocket === "advance"
          ? i.pocket
          : undefined;
      return {
        token: String(i?.token ?? ""),
        id,
        amount,
        category: i?.category ? String(i.category).trim().slice(0, 30) : undefined,
        method,
        note: i?.note == null ? null : String(i.note).trim().slice(0, 120) || null,
        pocket,
        advancedBy:
          i?.advancedBy === undefined
            ? undefined
            : i.advancedBy
              ? String(i.advancedBy).trim().slice(0, 40) || null
              : null,
        advanceCleared: typeof i?.advanceCleared === "boolean" ? i.advanceCleared : undefined,
      };
    },
  )
  .handler(async ({ data }) => {
    const { assertOwner, staffActor } = await import("./staff.server.ts");
    await assertOwner(data.token);
    const { ensureBatchAndWithdrawalTables } = await import("./batch.server.ts");
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);
    const hasPocketChange = data.pocket !== undefined;
    const { withActor } = await import("./audit.server.ts");
    await withActor(sql, await staffActor(data.token), (tx) => tx`
      update ledger_entries set
        amount = ${data.amount},
        category = coalesce(${data.category ?? null}, category),
        method = ${data.method},
        note = ${data.note},
        pocket = coalesce(${data.pocket ?? null}, pocket),
        pocket_amount = case when ${hasPocketChange}::boolean or pocket2 is null then ${data.amount} else pocket_amount end,
        pocket2 = case when ${hasPocketChange}::boolean then null else pocket2 end,
        pocket2_amount = case when ${hasPocketChange}::boolean then 0 else pocket2_amount end,
        advanced_by = case when ${data.advancedBy !== undefined}::boolean then ${data.advancedBy ?? null} else advanced_by end,
        advance_cleared = case when ${data.advanceCleared !== undefined}::boolean then ${data.advanceCleared ?? false} else advance_cleared end
      where id = ${data.id}`);
    const { runInBackground } = await import("./bg-task.server.ts");
    runInBackground("ledger-update-live-board", async () => {
      const { refreshLiveBoards } = await import("./telegram.server.ts");
      await refreshLiveBoards();
    });
    return { ok: true };
  });

export const staffDeleteEntry = createServerFn({ method: "POST" })
  .validator((i: { token: string; id: number }) => ({
    token: String(i?.token ?? ""),
    id: parsePositiveIntId(i?.id),
  }))
  .handler(async ({ data }) => {
    const { assertOwner, staffActor } = await import("./staff.server.ts");
    await assertOwner(data.token);
    const sql = await getSql();
    const { withActor } = await import("./audit.server.ts");
    await withActor(sql, await staffActor(data.token), (tx) => tx`delete from ledger_entries where id = ${data.id}`);
    const { runInBackground } = await import("./bg-task.server.ts");
    runInBackground("ledger-delete-live-board", async () => {
      const { refreshLiveBoards } = await import("./telegram.server.ts");
      await refreshLiveBoards();
    });
    return { ok: true };
  });
