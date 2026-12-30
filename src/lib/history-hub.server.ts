import { FLAVOR_META, pocketMeta, type ExpensePocket, type FlavorKey } from "./batch-constants.ts";
import { ensureBatchAndWithdrawalTables } from "./batch.server.ts";
import { CATEGORY_ALIASES } from "./category-normalization.ts";
import { resolveMiniIconForName, shortenBillItemName } from "./bill-format.ts";
import { auditHistoryItem, type AuditRow } from "./audit-history.ts";
import { BRAND_ASSETS } from "./brand-assets.ts";
import { MENU } from "./catalog.ts";
import type { Sql } from "./db.ts";
import {
  normalizeHistoryPeriod,
  type HistoryPeriodPreset,
  type UnifiedHistoryItem,
  type UnifiedHistorySummary,
} from "./history-hub.ts";
import { isStampReturn, pointsText, resolveMemberIdentity, STAMP_RETURN_LABEL } from "./member-helpers.ts";
import { ensureMemberCrmCols } from "./member-ops.server.ts";
import { ensurePerksSchema } from "./perks.server.ts";

function baht(n: number): string {
  return `฿${Math.round(Math.abs(n)).toLocaleString("th-TH")}`;
}

function cleanActor(raw: string | null | undefined): { actor: string | null; isTg: boolean } {
  const s = (raw ?? "").trim();
  if (!s) return { actor: null, isTg: false };
  if (/^tg:/i.test(s)) {
    const clean = s.replace(/^tg:/i, "").trim();
    return { actor: clean ? `TG · ${clean}` : "Telegram Bot", isTg: true };
  }
  return { actor: s, isTg: false };
}

function detectOrderPayment(area: string | null, note: string | null): "cash" | "qr" {
  const combined = `${area ?? ""} ${note ?? ""}`.toLowerCase();
  if (/(?:โอน|qr|พร้อมเพย์|promptpay|สลิป|transfer)/i.test(combined)) return "qr";
  return "cash";
}

function resolvePeriodWhereSql(col: string, preset: HistoryPeriodPreset): string {
  switch (preset) {
    case "today":
      return `(${col} at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`;
    case "yesterday":
      return `(${col} at time zone 'Asia/Bangkok')::date = ((now() at time zone 'Asia/Bangkok')::date - 1)`;
    case "7d":
      return `(${col} at time zone 'Asia/Bangkok')::date >= ((now() at time zone 'Asia/Bangkok')::date - 6)`;
    case "30d":
      return `(${col} at time zone 'Asia/Bangkok')::date >= ((now() at time zone 'Asia/Bangkok')::date - 29)`;
    case "all":
      return "true";
  }
}

export async function queryUnifiedHistoryInDb(
  sql: Sql,
  rawPreset?: HistoryPeriodPreset | string | null,
): Promise<UnifiedHistorySummary> {
  const preset = normalizeHistoryPeriod(rawPreset);

  // Ensure additive tables exist before parallel burst
  await Promise.all([
    ensureBatchAndWithdrawalTables(sql).catch(() => undefined),
    ensurePerksSchema(sql).catch(() => undefined),
    ensureMemberCrmCols(sql).catch(() => undefined),
  ]);

  const wCreated = resolvePeriodWhereSql("created_at", preset);
  const wOrderTime = resolvePeriodWhereSql("greatest(created_at, updated_at)", preset);
  const wStampTime = resolvePeriodWhereSql("e.created_at", preset);
  const wLiveTime = resolvePeriodWhereSql("updated_at", preset);

  const rowCap = preset === "today" || preset === "yesterday" ? 120 : 160;

  const [
    orderRows,
    ledgerRows,
    pocketAdjRows,
    withdrawalRows,
    perkRows,
    stockMoveRows,
    boilRows,
    stampRows,
    shiftRows,
    sweepRows,
    tgDraftRows,
    tgLiveRows,
    auditRows,
  ] = await Promise.all([
    // 1. Orders & POS Sales
    sql
      .query<{
        id: number;
        order_code: string;
        items_json: string;
        total: number;
        status: string;
        area: string | null;
        note: string | null;
        staff_label: string | null;
        created_at: string;
        updated_at: string;
      }>(
        `select id::int as id, order_code, items_json, total::float8 as total, status, area, note, staff_label,
                created_at::text as created_at, updated_at::text as updated_at
         from orders
         where ${wOrderTime}
         order by greatest(created_at, updated_at) desc, id desc
         limit ${rowCap}`,
      )
      .catch(() => []),

    // 2a. Ledger Entries (Expenses & Extra Income — skip counts=false auto-order mirror rows to avoid double-showing POS sales)
    sql
      .query<{
        id: number;
        kind: "income" | "expense";
        amount: number;
        category: string;
        method: string;
        note: string | null;
        source: string;
        slip_ref: string | null;
        slip_bank: string | null;
        pocket: string | null;
        pocket_amount: number | null;
        pocket2: string | null;
        pocket2_amount: number | null;
        advanced_by: string | null;
        advance_cleared: boolean | null;
        counts: boolean;
        staff_label: string | null;
        created_at: string;
      }>(
        `select id::int as id, kind, amount::float8 as amount, category, method, note, source,
                slip_ref, slip_bank, pocket, pocket_amount::float8 as pocket_amount,
                pocket2, pocket2_amount::float8 as pocket2_amount, advanced_by, advance_cleared,
                counts, staff_label, created_at::text as created_at
         from ledger_entries
         where ${wCreated}
           and (kind = 'expense' or counts = true)
           and category not in (${CATEGORY_ALIASES.draw.map((c) => `'${c}'`).join(", ")})
         order by created_at desc, id desc
         limit ${rowCap}`,
      )
      .catch(() => []),

    // 2b. 3-Pocket Adjustments (Top-ups & Reimbursements)
    sql
      .query<{
        id: number;
        pocket: ExpensePocket;
        delta: number;
        note: string | null;
        staff_label: string | null;
        created_at: string;
      }>(
        `select id::int as id, pocket, delta::float8 as delta, note, staff_label, created_at::text as created_at
         from pocket_adjustments
         where ${wCreated}
         order by created_at desc, id desc
         limit 60`,
      )
      .catch(() => []),

    // 3a. Staff Withdrawals
    sql
      .query<{
        id: number;
        employee_name: string;
        amount: number;
        note: string | null;
        staff_label: string | null;
        created_at: string;
      }>(
        `select id::int as id, employee_name, amount::float8 as amount, note, staff_label, created_at::text as created_at
         from staff_withdrawals
         where ${wCreated}
         order by created_at desc, id desc
         limit 80`,
      )
      .catch(() => []),

    // 3b. Staff Perks (Quota, Giveaway, Freebie, Staff Buy at Cost)
    sql
      .query<{
        id: number;
        kind: "giveaway" | "freebie" | "quota" | "staff_buy";
        item_id: string;
        item_name: string;
        qty: number;
        total_cost: number;
        paid_amount: number;
        pay_method: string | null;
        employee_name: string;
        recipient: string | null;
        note: string | null;
        order_code: string | null;
        staff_label: string | null;
        created_at: string;
      }>(
        `select id::int as id, kind, item_id, item_name, qty::int as qty, total_cost::float8 as total_cost,
                paid_amount::float8 as paid_amount, pay_method, employee_name, recipient, note, order_code,
                staff_label, created_at::text as created_at
         from staff_perks
         where ${wCreated}
         order by created_at desc, id desc
         limit 80`,
      )
      .catch(() => []),

    // 4. Stock Movements
    sql
      .query<{
        id: number;
        item_id: string;
        kind: string;
        delta: number;
        qty_after: number;
        ref_code: string | null;
        note: string | null;
        staff_label: string | null;
        created_at: string;
      }>(
        `select id::int as id, item_id, kind, delta::int as delta, qty_after::int as qty_after,
                ref as ref_code, note, staff_label, created_at::text as created_at
         from stock_moves
         where ${wCreated}
         order by created_at desc, id desc
         limit ${rowCap}`,
      )
      .catch(() => []),

    // 5. Boil Pot Batches
    sql
      .query<{
        id: number;
        batch_code: string;
        flavor: FlavorKey;
        total_cost: number;
        bottles_yield: number;
        cost_per_bottle: number;
        boil_minutes: number;
        added_to_stock: boolean;
        note: string | null;
        staff_label: string | null;
        created_at: string;
      }>(
        `select id::int as id, batch_code, flavor, total_cost::float8 as total_cost,
                bottles_yield::int as bottles_yield, cost_per_bottle::float8 as cost_per_bottle,
                boil_minutes::int as boil_minutes, added_to_stock, note, staff_label,
                created_at::text as created_at
         from boil_batches
         where ${wCreated}
         order by created_at desc, id desc
         limit 60`,
      )
      .catch(() => []),

    // 6. VIP 10+1 Stamp & Redemption Events
    sql
      .query<{
        id: number;
        user_id: string;
        member_code: string | null;
        raw_name: string | null;
        raw_email: string | null;
        qk_phone: string | null;
        kind: "kratom" | "cannabis";
        action: "stamp" | "redeem" | "adjust";
        delta: number;
        points_after: number;
        staff_label: string | null;
        created_at: string;
      }>(
        `select e.id::int as id, e.user_id, m.member_code, u.name as raw_name, u.email as raw_email,
                qk.phone as qk_phone, e.kind, e.action, e.delta::int as delta, e.points_after::int as points_after,
                e.staff_label, e.created_at::text as created_at
         from stamp_events e
         left join members m on m.user_id = e.user_id
         left join "user" u on u.id = e.user_id
         left join member_quick_keys qk on qk.user_id = e.user_id
         where ${wStampTime}
         order by e.created_at desc, e.id desc
         limit 90`,
      )
      .catch(() => []),

    // 7a. Shift Closes
    sql
      .query<{
        id: number;
        staff_label: string | null;
        cash_expected: number;
        cash_counted: number;
        cash_diff: number;
        qr_total: number;
        grand_total: number;
        order_count: number;
        safe_transfer_amount: number | null;
        note: string | null;
        created_at: string;
      }>(
        `select id::int as id, staff_label, cash_expected::float8 as cash_expected,
                cash_counted::float8 as cash_counted, cash_diff::float8 as cash_diff,
                qr_total::float8 as qr_total, grand_total::float8 as grand_total,
                order_count::int as order_count, safe_transfer_amount::float8 as safe_transfer_amount,
                note, created_at::text as created_at
         from shift_closes
         where ${wCreated}
         order by created_at desc, id desc
         limit 40`,
      )
      .catch(() => []),

    // 7b. Vault Profit Sweeps
    sql
      .query<{
        id: number;
        amount: number;
        channel: string;
        destination: string;
        note: string | null;
        staff_label: string | null;
        created_at: string;
      }>(
        `select id::int as id, amount::float8 as amount, channel, destination, note, staff_label,
                created_at::text as created_at
         from profit_sweeps
         where ${wCreated}
         order by created_at desc, id desc
         limit 50`,
      )
      .catch(() => []),

    // 8a. Telegram Slip / Draft Queue
    sql
      .query<{
        id: number;
        kind: string;
        amount: number | null;
        note: string | null;
        awaiting: boolean;
        created_at: string;
      }>(
        `select id::int as id, kind, amount::float8 as amount, note, awaiting, created_at::text as created_at
         from telegram_drafts
         where ${wCreated}
         order by created_at desc, id desc
         limit 30`,
      )
      .catch(() => []),

    // 8b. Telegram Pinned Live Boards
    sql
      .query<{
        chat_id: string;
        kind: string;
        updated_at: string;
      }>(
        `select chat_id, kind, updated_at::text as updated_at
         from telegram_live
         where ${wLiveTime}
         order by updated_at desc
         limit 15`,
      )
      .catch(() => []),

    // 9. Edits and deletes of money records
    sql
      .query<AuditRow>(
        `select id::int as id, table_name, action, before, after, actor, created_at::text as created_at
         from audit_log
         where ${wCreated}
         order by id desc
         limit ${rowCap}`,
      )
      .catch(() => []),
  ]);

  const items: UnifiedHistoryItem[] = [];
  const catalogNameById = new Map(MENU.map((m) => [m.id, m.name]));

  // ── 1. Orders & POS Sales ──
  const orderStatusLabel: Record<string, string> = {
    received: "รอจัดเตรียม",
    delivering: "แพ็กน้ำแข็งพร้อมรับ",
    delivered: "รับของเสร็จสิ้น",
    cancelled: "ยกเลิกบิล",
  };
  for (const o of orderRows) {
    let parsedLines: { id?: string; name: string; qty: number; price?: number }[] = [];
    try {
      const raw = JSON.parse(o.items_json);
      if (Array.isArray(raw)) parsedLines = raw;
    } catch {
      parsedLines = [];
    }
    const shortSummary = parsedLines.length
      ? parsedLines
          .map((l) => `${shortenBillItemName(l.name, l.id)} ×${l.qty}`)
          .join(" · ")
      : "บิลขายหน้าร้าน";
    const firstLine = parsedLines[0];
    const iconSrc = firstLine
      ? resolveMiniIconForName(firstLine.name, firstLine.id)
      : BRAND_ASSETS.ops_modern.orders_list;

    const pay = detectOrderPayment(o.area, o.note);
    const isCancelled = o.status === "cancelled";
    const { actor, isTg } = cleanActor(o.staff_label);
    const viaTg = isTg || /telegram/i.test(o.note ?? "") || /tg/i.test(o.area ?? "");

    const detailLines = parsedLines.map(
      (l) => `${shortenBillItemName(l.name, l.id)} ×${l.qty}${l.price ? ` (฿${Math.round(l.price * l.qty)})` : ""}`,
    );
    if (o.note) detailLines.push(`หมายเหตุ: ${o.note}`);

    items.push({
      id: `ord-${o.id}`,
      category: "orders",
      subKind: isCancelled ? "cancelled" : o.status,
      level: isCancelled ? "warn" : "info",
      tone: isCancelled ? "crimson" : pay === "qr" ? "cyan" : "emerald",
      title: `${isCancelled ? "ยกเลิกบิล" : o.area?.includes("POS") ? "ขาย POS" : "ออเดอร์"} ${o.order_code}`,
      subtitle: `${shortSummary} · ${orderStatusLabel[o.status] ?? o.status}`,
      details: detailLines,
      primaryValue: isCancelled ? `ยกเลิก (${baht(o.total)})` : `+${baht(o.total)}`,
      amountThb: isCancelled ? 0 : Number(o.total) || 0,
      qtyValue: parsedLines.reduce((s, l) => s + (Number(l.qty) || 0), 0),
      channelBadge: pay === "qr" ? "เงินโอน / QR" : "เงินสดหน้าร้าน",
      refCode: o.order_code,
      actor: actor ?? (o.area?.includes("POS") ? "เคาน์เตอร์ POS" : "ลูกค้าสั่งหน้าเว็บ"),
      iconSrc,
      at: o.created_at,
      viaTelegram: viaTg,
      jumpView: "orders",
    });
  }

  // ── 2a. Ledger Entries (Expenses & Extra Income) ──
  for (const l of ledgerRows) {
    const { actor, isTg } = cleanActor(l.staff_label);
    const viaTg = isTg || l.source === "telegram" || /^tg:/i.test(l.slip_ref ?? "");
    const isInc = l.kind === "income";

    let pocketBadge = isInc ? (l.method === "cash" ? "เงินสด" : "เงินโอน / QR") : "สดเก๊ะ";
    if (!isInc && l.pocket) {
      const p1Label =
        l.pocket === "working_capital"
          ? "เงินพักทุน"
          : l.pocket === "advance"
            ? `สำรองจ่าย${l.advanced_by ? ` (${l.advanced_by})` : ""}${l.advance_cleared ? " · คืนแล้ว" : ""}`
            : "สดเก๊ะ";
      if (l.pocket2 && (l.pocket2_amount ?? 0) > 0) {
        const p2Label = l.pocket2 === "working_capital" ? "พักทุน" : l.pocket2 === "advance" ? "สำรองจ่าย" : "สดเก๊ะ";
        pocketBadge = `${p1Label} + ${p2Label}`;
      } else {
        pocketBadge = p1Label;
      }
    }
    if (l.source === "slip" || l.slip_ref) {
      pocketBadge = `${pocketBadge} · สลิป`;
    }

    const details: string[] = [];
    if (l.note) details.push(`รายละเอียด: ${l.note}`);
    if (l.slip_bank) details.push(`ธนาคารสลิป: ${l.slip_bank}`);
    if (!isInc && l.pocket === "advance" && !l.advance_cleared) {
      details.push("สถานะสำรองจ่าย: รอเคลียร์คืนเงิน");
    }

    items.push({
      id: `led-${l.id}`,
      category: "ledger",
      subKind: l.source === "slip" ? `${l.kind}_slip` : l.kind,
      level: !isInc && l.pocket === "advance" && !l.advance_cleared ? "warn" : "info",
      tone: isInc ? "emerald" : "crimson",
      title: `${isInc ? "รายรับเสริม" : "รายจ่าย"} · ${l.category}`,
      subtitle: l.note || (l.source === "slip" ? "บันทึกจากสแกนสลิป OCR" : "บันทึกรายการบัญชีร้าน"),
      details,
      primaryValue: `${isInc ? "+" : "-"}${baht(l.amount)}`,
      amountThb: isInc ? Number(l.amount) : -Math.abs(Number(l.amount)),
      channelBadge: pocketBadge,
      refCode: l.slip_ref || null,
      actor,
      iconSrc: isInc ? BRAND_ASSETS.extra_ops.total_revenue : BRAND_ASSETS.ops_modern.expense_out,
      at: l.created_at,
      viaTelegram: viaTg,
      jumpView: "ledger",
    });
  }

  // ── 2b. 3-Pocket Adjustments ──
  for (const adj of pocketAdjRows) {
    const { actor, isTg } = cleanActor(adj.staff_label);
    const meta = pocketMeta(adj.pocket);
    const pos = adj.delta >= 0;
    items.push({
      id: `pkadj-${adj.id}`,
      category: "ledger",
      subKind: "pocket_adjust",
      level: "info",
      tone: pos ? "cyan" : "amber",
      title: `${pos ? "เติม/ปรับเพิ่ม" : "หัก/เคลียร์"} ${meta.label}`,
      subtitle: adj.note || "ปรับยอดกระเป๋าเงินร้าน",
      primaryValue: `${pos ? "+" : "-"}${baht(adj.delta)}`,
      amountThb: Number(adj.delta),
      channelBadge: meta.label,
      actor,
      iconSrc: BRAND_ASSETS.extra_ops.wallet,
      at: adj.created_at,
      viaTelegram: isTg || /telegram/i.test(adj.note ?? ""),
      jumpView: "ledger",
    });
  }

  // ── 3a. Staff Withdrawals ──
  for (const w of withdrawalRows) {
    const { actor, isTg } = cleanActor(w.staff_label);
    items.push({
      id: `draw-${w.id}`,
      category: "perks_draw",
      subKind: "withdrawal",
      level: "info",
      tone: "crimson",
      title: `พนักงานเบิกเงิน · ${w.employee_name}`,
      subtitle: w.note || "เบิกเงินสด/ค่าแรงระหว่างกะ",
      primaryValue: `-${baht(w.amount)}`,
      amountThb: -Math.abs(Number(w.amount)),
      channelBadge: "เบิกเงินพนักงาน",
      actor: actor ?? w.employee_name,
      iconSrc: BRAND_ASSETS.extra_ops.petty_cash,
      at: w.created_at,
      viaTelegram: isTg || /telegram/i.test(w.note ?? ""),
      jumpView: "ledger",
    });
  }

  // ── 3b. Staff Perks (Quota, Giveaway, Freebie, Staff Buy at Cost) ──
  const perkKindLabel: Record<string, string> = {
    quota: "ใช้โควต้า พนง",
    giveaway: "แจกลูกค้า",
    freebie: "แถมโปรหน้าร้าน",
    staff_buy: "พนงซื้อราคาทุน",
  };
  for (const p of perkRows) {
    const { actor, isTg } = cleanActor(p.staff_label);
    const shortItem = shortenBillItemName(p.item_name, p.item_id);
    const paid = Number(p.paid_amount) || 0;
    const payTag =
      paid > 0
        ? `ชำระ ${baht(paid)} (${p.pay_method === "qr" ? "โอน/QR" : p.pay_method === "deduct" ? "หักค่าแรง" : "เงินสด"})`
        : p.pay_method === "deduct"
          ? "หักค่าแรง"
          : "สิทธิ์ฟรี ฿0";
    items.push({
      id: `perk-${p.id}`,
      category: "perks_draw",
      subKind: p.kind,
      level: "info",
      tone: p.kind === "staff_buy" ? "emerald" : "purple",
      title: `${perkKindLabel[p.kind] ?? p.kind} · ${shortItem} ×${p.qty}`,
      subtitle: `ผู้รับสิทธิ์: ${p.employee_name}${p.recipient ? ` → ${p.recipient}` : ""}${p.note ? ` · ${p.note}` : ""}`,
      details: [`ทุนสินค้า: ${baht(p.total_cost)} · การชำระ: ${payTag}`],
      primaryValue: paid > 0 ? `+${baht(paid)} (${p.qty} ชิ้น)` : `${p.qty} ชิ้น (ทุน ${baht(p.total_cost)})`,
      amountThb: paid,
      qtyValue: p.qty,
      channelBadge: perkKindLabel[p.kind] ?? p.kind,
      refCode: p.order_code,
      actor: actor ?? p.employee_name,
      iconSrc: resolveMiniIconForName(p.item_name, p.item_id),
      at: p.created_at,
      viaTelegram: isTg,
      jumpView: p.kind === "staff_buy" ? "staffbuy" : "perks",
    });
  }

  // ── 4. Stock Movements ──
  const stockKindLabel: Record<string, string> = {
    receive: "รับของเข้าคลัง",
    sale: "ตัดสต๊อกจากการขาย",
    adjust: "นับ/ปรับยอดสต๊อก",
    waste: "ตัดของเสีย/เททิ้ง",
    restore: "คืนสต๊อกเข้าคลัง",
    giveaway: "ตัดแจกลูกค้า",
    freebie: "ตัดของแถม",
    quota: "ตัดโควต้าพนักงาน",
    staff_buy: "ตัดพนงซื้อราคาทุน",
  };
  for (const s of stockMoveRows) {
    const { actor, isTg } = cleanActor(s.staff_label);
    const rawName = catalogNameById.get(s.item_id) ?? s.item_id;
    const shortName = shortenBillItemName(rawName, s.item_id);
    const isWaste = s.kind === "waste";
    const sign = s.delta > 0 ? "+" : "";
    items.push({
      id: `stk-${s.id}`,
      category: "stock",
      subKind: s.kind,
      level: isWaste ? "warn" : "info",
      tone: isWaste ? "crimson" : s.delta > 0 ? "emerald" : "cyan",
      title: `${stockKindLabel[s.kind] ?? s.kind} · ${shortName}`,
      subtitle: `คงเหลือหลังทำรายการ ${s.qty_after} หน่วย${s.note ? ` · ${s.note}` : ""}`,
      primaryValue: `${sign}${s.delta} (เหลือ ${s.qty_after})`,
      amountThb: 0,
      qtyValue: s.delta,
      channelBadge: stockKindLabel[s.kind] ?? s.kind,
      refCode: s.ref_code,
      actor,
      iconSrc: resolveMiniIconForName(rawName, s.item_id),
      at: s.created_at,
      viaTelegram: isTg || s.ref_code === "telegram",
      jumpView: "stock",
    });
  }

  // ── 5. Boil Pot Batches ──
  for (const b of boilRows) {
    const { actor, isTg } = cleanActor(b.staff_label);
    const meta = FLAVOR_META[b.flavor] ?? FLAVOR_META.red;
    items.push({
      id: `boil-${b.id}`,
      category: "boil",
      subKind: b.flavor,
      level: "info",
      tone: "amber",
      title: `ต้มหม้อ ${b.batch_code} · ${meta.label}`,
      subtitle: `ได้ ${b.bottles_yield} ขวด · ต้ม ${b.boil_minutes} นาที · เฉลี่ย ฿${Number(b.cost_per_bottle).toFixed(1)}/ขวด`,
      details: [
        `ต้นทุนวัตถุดิบรวม: ${baht(b.total_cost)} · ${b.added_to_stock ? "เติมเข้าสต๊อกอัตโนมัติแล้ว" : "ไม่ได้เติมสต๊อก"}`,
        ...(b.note ? [`หมายเหตุ: ${b.note}`] : []),
      ],
      primaryValue: `+${b.bottles_yield} ขวด (ทุน ${baht(b.total_cost)})`,
      amountThb: -Math.abs(Number(b.total_cost)),
      qtyValue: b.bottles_yield,
      channelBadge: `฿${Number(b.cost_per_bottle).toFixed(1)}/ขวด`,
      refCode: b.batch_code,
      actor,
      iconSrc: BRAND_ASSETS.ops_modern.herbal_boiler,
      at: b.created_at,
      viaTelegram: isTg,
      jumpView: "boil",
    });
  }

  // ── 6. VIP 10+1 Stamp & Redemption Events ──
  const stampActLabel: Record<string, string> = {
    stamp: "ปั๊มแต้มสะสม",
    redeem: "แลกสิทธิ์ฟรี 10 แถม 1",
    adjust: "ปรับลดแต้ม",
  };
  for (const ev of stampRows) {
    const { actor, isTg } = cleanActor(ev.staff_label);
    const identity = resolveMemberIdentity({
      userId: ev.user_id,
      rawName: ev.raw_name,
      rawEmail: ev.raw_email,
      quickPhone: ev.qk_phone,
      memberCode: ev.member_code ?? undefined,
    });
    const cardLabel = ev.kind === "cannabis" ? "บัตรดอกคัดเกรด 10+1" : "บัตรน้ำสมุนไพร 10+1";
    const isRedeem = ev.action === "redeem";
    items.push({
      id: `vip-${ev.id}`,
      category: "vip",
      subKind: ev.action,
      level: "info",
      tone: isRedeem ? "purple" : "gold",
      title: `${isStampReturn(ev) ? STAMP_RETURN_LABEL : (stampActLabel[ev.action] ?? ev.action)} · ${identity.displayName}`,
      subtitle: `${cardLabel} · แต้มสะสมหลังทำรายการ ${pointsText(ev.points_after)}`,
      primaryValue: isRedeem ? `แลกฟรี (เหลือ ${pointsText(ev.points_after)})` : `${ev.delta > 0 ? "+" : ""}${ev.delta} แต้ม (${pointsText(ev.points_after)})`,
      amountThb: 0,
      qtyValue: ev.delta,
      channelBadge: cardLabel,
      refCode: identity.displayName,
      actor,
      iconSrc: BRAND_ASSETS.ops_modern.vip_card,
      at: ev.created_at,
      viaTelegram: isTg,
      jumpView: "stamp",
    });
  }

  // ── 7a. Shift Closes ──
  for (const sh of shiftRows) {
    const { actor, isTg } = cleanActor(sh.staff_label);
    const diff = Math.round(Number(sh.cash_diff) || 0);
    const safeAmt = Math.round(Number(sh.safe_transfer_amount) || 0);
    const diffTxt = diff === 0 ? "เงินสดตรงเป๊ะ ฿0" : diff > 0 ? `เงินเกิน +${baht(diff)}` : `เงินขาด -${baht(diff)}`;
    items.push({
      id: `shift-${sh.id}`,
      category: "shift_vault",
      subKind: "shift_close",
      level: diff < 0 ? "error" : diff > 0 ? "warn" : "info",
      tone: diff < 0 ? "crimson" : "gold",
      title: `ปิดกะส่งยอด · ${diffTxt}`,
      subtitle: `นับสดจริง ${baht(sh.cash_counted)} (ตามระบบ ${baht(sh.cash_expected)}) · โอน/QR ${baht(sh.qr_total)} · ${sh.order_count} บิล`,
      details: [
        ...(safeAmt > 0 ? [`ตัดยอดเข้าเซฟเจ้าของ: ${baht(safeAmt)}`] : []),
        ...(sh.note ? [`หมายเหตุปิดกะ: ${sh.note}`] : []),
      ],
      primaryValue: `ยอดรวม ${baht(sh.grand_total)}`,
      amountThb: Number(sh.grand_total) || 0,
      channelBadge: safeAmt > 0 ? `เข้าเซฟ ${baht(safeAmt)}` : diffTxt,
      actor,
      iconSrc: BRAND_ASSETS.ops_modern.shift_safe,
      at: sh.created_at,
      viaTelegram: isTg,
      jumpView: "shift",
    });
  }

  // ── 7b. Vault Profit Sweeps ──
  const sweepChannelLabel: Record<string, string> = {
    cash_safe: "ตู้เซฟเงินสด",
    bank: "โอนเข้าบัญชีเก็บ",
    promptpay: "พร้อมเพย์เจ้าของ",
  };
  for (const sw of sweepRows) {
    const { actor, isTg } = cleanActor(sw.staff_label);
    items.push({
      id: `sweep-${sw.id}`,
      category: "shift_vault",
      subKind: "vault_sweep",
      level: "info",
      tone: "gold",
      title: `ตัดยอดเก็บกำไรเข้าเซฟ · ${sw.destination}`,
      subtitle: `${sweepChannelLabel[sw.channel] ?? sw.channel}${sw.note ? ` · ${sw.note}` : ""}`,
      primaryValue: `+${baht(sw.amount)} เข้าเซฟ`,
      amountThb: Number(sw.amount) || 0,
      channelBadge: sweepChannelLabel[sw.channel] ?? "ตู้เซฟเจ้าของ",
      actor,
      iconSrc: BRAND_ASSETS.extra_ops.wallet,
      at: sw.created_at,
      viaTelegram: isTg,
      jumpView: "vault",
    });
  }

  // ── 8. Dedicated Telegram Bot Events (Drafts & Live Boards) ──
  for (const d of tgDraftRows) {
    items.push({
      id: `tgdraft-${d.id}`,
      category: "telegram",
      subKind: d.awaiting ? "awaiting_draft" : "draft",
      level: d.awaiting ? "warn" : "info",
      tone: "cyan",
      title: d.awaiting ? "สลิป/ร่างรายการรอยืนยันใน Telegram" : "สแกนสลิปผ่านบอท Telegram",
      subtitle: `${d.kind === "income" ? "รายรับ/สลิปโอน" : "รายจ่าย"}${d.note ? ` · ${d.note}` : ""}`,
      primaryValue: d.amount ? baht(d.amount) : "รอระบุยอด",
      amountThb: 0,
      channelBadge: "Telegram OCR",
      actor: "Telegram Bot",
      iconSrc: BRAND_ASSETS.extra_ops.telegram_bot,
      at: d.created_at,
      viaTelegram: true,
      jumpView: "bot",
    });
  }

  for (const lv of tgLiveRows) {
    items.push({
      id: `tglive-${lv.chat_id}-${lv.updated_at}`,
      category: "telegram",
      subKind: "live_board",
      level: "info",
      tone: "cyan",
      title: "อัปเดตการ์ด LIVE ปักหมุดบน Telegram",
      subtitle: `แชท ${lv.chat_id} · ซิงก์ยอดขายและสต๊อกสดอัตโนมัติ`,
      primaryValue: "LIVE SYNC",
      amountThb: 0,
      channelBadge: "บอร์ดสด LIVE",
      actor: "Telegram Bot",
      iconSrc: BRAND_ASSETS.extra_ops.telegram_bot,
      at: lv.updated_at,
      viaTelegram: true,
      jumpView: "bot",
    });
  }

  // ── 9. Edits and deletes ──
  for (const row of auditRows) {
    const item = auditHistoryItem(row);
    if (item) items.push(item);
  }

  // Sort unified timeline newest-first
  items.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));

  return {
    preset,
    generatedAt: new Date().toISOString(),
    items,
  };
}
