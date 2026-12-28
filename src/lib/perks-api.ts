import { createServerFn } from "@tanstack/react-start";
import { getSql } from "./db.ts";
import { parseRangeInput, resolveRange, bucketize, bangkokDate, normalizeGranularity, type Granularity } from "./date-range.ts";
import { parsePositiveIntId } from "./ops-validators.ts";

export type PerkKind = "giveaway" | "freebie" | "quota" | "staff_buy";

export type PerkItem = {
  id: number;
  kind: PerkKind;
  itemId: string;
  itemName: string;
  cat: string;
  qty: number;
  unitCost: number;
  totalCost: number;
  employeeName: string;
  recipient: string | null;
  note: string | null;
  payMethod: "cash" | "qr" | "deduct" | null;
  paidAmount: number;
  branch: string;
  ledgerId: number | null;
  at: string;
};

export type PerksListResult = {
  rows: PerkItem[];
  employees: string[];
  totalsByKind: Record<PerkKind, { count: number; qty: number; cost: number; paid: number }>;
  totalsByEmployee: { employee: string; qty: number; cost: number; paid: number; count: number }[];
  totalsByCategory: { cat: string; qty: number; cost: number }[];
  series: { key: string; label: string; cost: number; qty: number }[];
};

const PERK_KINDS = new Set<PerkKind>(["giveaway", "freebie", "quota", "staff_buy"]);

export const staffPerksList = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      preset?: string | null;
      from?: string | null;
      to?: string | null;
      granularity?: string | null;
      kind?: string | null;
      employee?: string | null;
      category?: string | null;
    }) => ({
      token: String(i?.token ?? ""),
      range: parseRangeInput(i),
      granularity: normalizeGranularity(i?.granularity) as Granularity,
      kind: i?.kind && PERK_KINDS.has(i.kind as PerkKind) ? (i.kind as PerkKind) : null,
      employee: i?.employee && i.employee !== "all" ? String(i.employee).trim().slice(0, 40) : null,
      category: i?.category && i.category !== "all" ? String(i.category).trim().slice(0, 20) : null,
    }),
  )
  .handler(async ({ data }): Promise<PerksListResult> => {
    const { assertStaff } = await import("./staff.server.ts");
    const { ensurePerksSchema } = await import("./perks.server.ts");
    await assertStaff(data.token);
    const sql = await getSql();
    await ensurePerksSchema(sql);
    const resolved = resolveRange(data.range);

    const [rows, empRows] = await Promise.all([
      sql<{
        id: number;
        kind: PerkKind;
        item_id: string;
        item_name: string;
        cat: string;
        qty: number;
        unit_cost: number;
        total_cost: number;
        employee_name: string;
        recipient: string | null;
        note: string | null;
        pay_method: "cash" | "qr" | "deduct" | null;
        paid_amount: number;
        branch: string;
        ledger_id: number | null;
        at: string;
      }>`
        select id::int as id, kind, item_id, item_name, cat, qty::int as qty,
          unit_cost::float8 as unit_cost, total_cost::float8 as total_cost,
          employee_name, recipient, note, pay_method, paid_amount::float8 as paid_amount,
          branch, ledger_id::int as ledger_id, created_at::text as at
        from staff_perks
        where created_at >= ${resolved.fromIso}::timestamptz
          and created_at < ${resolved.toIso}::timestamptz
          and (${data.kind ?? null}::text is null or kind = ${data.kind ?? null})
          and (${data.employee ?? null}::text is null or employee_name = ${data.employee ?? null})
          and (${data.category ?? null}::text is null or cat = ${data.category ?? null})
        order by id desc
        limit 250`,
      sql<{ name: string }>`
        select distinct employee_name as name from staff_perks
        union
        select distinct employee_name as name from staff_withdrawals
        order by name`,
    ]);

    const items: PerkItem[] = rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      itemId: r.item_id,
      itemName: r.item_name,
      cat: r.cat,
      qty: r.qty,
      unitCost: r.unit_cost,
      totalCost: r.total_cost,
      employeeName: r.employee_name,
      recipient: r.recipient,
      note: r.note,
      payMethod: r.pay_method,
      paidAmount: r.paid_amount,
      branch: r.branch,
      ledgerId: r.ledger_id,
      at: r.at,
    }));

    const totalsByKind: PerksListResult["totalsByKind"] = {
      giveaway: { count: 0, qty: 0, cost: 0, paid: 0 },
      freebie: { count: 0, qty: 0, cost: 0, paid: 0 },
      quota: { count: 0, qty: 0, cost: 0, paid: 0 },
      staff_buy: { count: 0, qty: 0, cost: 0, paid: 0 },
    };
    const empMap = new Map<string, { employee: string; qty: number; cost: number; paid: number; count: number }>();
    const catMap = new Map<string, { cat: string; qty: number; cost: number }>();

    for (const r of items) {
      const tk = totalsByKind[r.kind];
      tk.count += 1;
      tk.qty += r.qty;
      tk.cost += r.totalCost;
      tk.paid += r.paidAmount;

      const em = empMap.get(r.employeeName) ?? { employee: r.employeeName, qty: 0, cost: 0, paid: 0, count: 0 };
      em.qty += r.qty;
      em.cost += r.totalCost;
      em.paid += r.paidAmount;
      em.count += 1;
      empMap.set(r.employeeName, em);

      const cm = catMap.get(r.cat) ?? { cat: r.cat, qty: 0, cost: 0 };
      cm.qty += r.qty;
      cm.cost += r.totalCost;
      catMap.set(r.cat, cm);
    }

    const series = bucketize(
      resolved,
      data.granularity,
      items.map((r) => ({ date: bangkokDate(r.at), cost: r.totalCost, qty: r.qty })),
      ["cost", "qty"],
    );

    const employees = [...new Set(["นอต", "หนอน", ...empRows.map((e) => e.name).filter(Boolean)])];

    return {
      rows: items,
      employees,
      totalsByKind,
      totalsByEmployee: [...empMap.values()].sort((a, b) => b.cost - a.cost),
      totalsByCategory: [...catMap.values()].sort((a, b) => b.cost - a.cost),
      series,
    };
  });

export const staffRecordPerk = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      kind: PerkKind;
      itemId: string;
      qty: number;
      employeeName: string;
      recipient?: string | null;
      note?: string | null;
      payMethod?: "cash" | "qr" | "deduct" | null;
      customUnitCost?: number | null;
      customTotalCost?: number | null;
      customPaidAmount?: number | null;
      staffLabel?: string | null;
    }) => {
      if (!PERK_KINDS.has(i?.kind)) throw new Error("ประเภทรายการไม่ถูกต้อง");
      const qty = Math.floor(Number(i?.qty));
      if (!Number.isFinite(qty) || qty <= 0 || qty > 500) throw new Error("จำนวนไม่ถูกต้อง");
      const employeeName = String(i?.employeeName ?? "").trim().slice(0, 40);
      if (!employeeName) throw new Error("กรุณาระบุชื่อพนักงาน");
      const customTotalCost =
        i?.customTotalCost != null && String(i.customTotalCost).trim() !== "" && Number.isFinite(Number(i.customTotalCost))
          ? Math.max(0, Math.min(5_000_000, Math.round(Number(i.customTotalCost) * 100) / 100))
          : null;
      const customUnitCost =
        i?.customUnitCost != null && String(i.customUnitCost).trim() !== "" && Number.isFinite(Number(i.customUnitCost))
          ? Math.max(0, Math.min(5_000_000, Math.round(Number(i.customUnitCost) * 100) / 100))
          : null;
      const customPaidAmount =
        i?.customPaidAmount != null && String(i.customPaidAmount).trim() !== "" && Number.isFinite(Number(i.customPaidAmount))
          ? Math.max(0, Math.min(5_000_000, Math.round(Number(i.customPaidAmount) * 100) / 100))
          : null;
      return {
        token: String(i?.token ?? ""),
        kind: i.kind,
        itemId: String(i?.itemId ?? "").trim(),
        qty,
        employeeName,
        recipient: i?.recipient ? String(i.recipient).trim().slice(0, 60) || null : null,
        note: i?.note ? String(i.note).trim().slice(0, 120) || null : null,
        payMethod: (
          i.kind === "staff_buy" || i.kind === "quota"
            ? i?.payMethod === "qr" || i?.payMethod === "deduct" || i?.payMethod === "cash"
              ? i.payMethod
              : i.kind === "staff_buy"
                ? "cash"
                : null
            : null
        ) as "cash" | "qr" | "deduct" | null,
        customUnitCost,
        customTotalCost,
        customPaidAmount,
        staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) || null : null,
      };
    },
  )
  .handler(async ({ data }): Promise<{ id: number; totalCost: number; paidAmount: number }> => {
    const { assertStaff } = await import("./staff.server.ts");
    const { recordStaffPerkInDb } = await import("./perks.server.ts");
    await assertStaff(data.token);
    const sql = await getSql();
    const res = await recordStaffPerkInDb(sql, data);
    const { invalidatePublicCaches } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    return { id: res.id, totalCost: res.totalCost, paidAmount: res.paidAmount };
  });

export const staffRecordPosQuotaCart = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      items: { id: string; name: string; qty: number; price: number }[];
      employeeName: string;
      paidAmount: number;
      payMethod?: "cash" | "qr" | "deduct" | null;
      note?: string | null;
      staffLabel?: string | null;
    }) => {
      const rawItems = Array.isArray(i?.items) ? i.items : [];
      const items = rawItems
        .map((it) => ({
          id: String(it?.id ?? "").trim().slice(0, 40),
          name: String(it?.name ?? "").trim().slice(0, 80),
          qty: Math.floor(Number(it?.qty)),
          price: Math.max(0, Math.round(Number(it?.price || 0) * 100) / 100),
        }))
        .filter((it) => it.id.length > 0 && Number.isFinite(it.qty) && it.qty > 0 && it.qty <= 500);
      if (items.length === 0) throw new Error("กรุณาเลือกสินค้าอย่างน้อย 1 รายการ");
      const employeeName = String(i?.employeeName ?? "").trim().slice(0, 40);
      if (!employeeName) throw new Error("กรุณาระบุชื่อพนักงานที่ใช้โควต้า");
      const rawPaid = Number(i?.paidAmount ?? 0);
      if (!Number.isFinite(rawPaid) || rawPaid < 0 || rawPaid > 5_000_000) {
        throw new Error("ยอดเงินที่เลือกจ่ายไม่ถูกต้อง");
      }
      const paidAmount = Math.round(rawPaid * 100) / 100;
      const payMethod: "cash" | "qr" | "deduct" | null =
        i?.payMethod === "qr" || i?.payMethod === "deduct" || i?.payMethod === "cash"
          ? i.payMethod
          : paidAmount > 0
            ? "cash"
            : null;
      return {
        token: String(i?.token ?? ""),
        items,
        employeeName,
        paidAmount,
        payMethod,
        note: i?.note ? String(i.note).trim().slice(0, 120) || null : null,
        staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) || null : null,
      };
    },
  )
  .handler(async ({ data }) => {
    const { assertStaff } = await import("./staff.server.ts");
    const { recordPosQuotaCartInDb } = await import("./perks.server.ts");
    await assertStaff(data.token);
    const sql = await getSql();
    const res = await recordPosQuotaCartInDb(sql, data);
    const { invalidatePublicCaches } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    return res;
  });

export const staffUpdatePerk = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      id: number;
      qty: number;
      totalCost: number;
      paidAmount?: number | null;
      employeeName: string;
      payMethod?: "cash" | "qr" | "deduct" | null;
      note?: string | null;
      staffLabel?: string | null;
    }) => {
      const id = parsePositiveIntId(i?.id);
      const qty = Math.floor(Number(i?.qty));
      if (!Number.isFinite(qty) || qty <= 0 || qty > 500) throw new Error("จำนวนไม่ถูกต้อง");
      const totalCost = Math.round(Number(i?.totalCost) * 100) / 100;
      if (!Number.isFinite(totalCost) || totalCost < 0 || totalCost > 5_000_000) {
        throw new Error("ยอดเงินไม่ถูกต้อง");
      }
      const paidAmount =
        i?.paidAmount != null && String(i.paidAmount).trim() !== "" && Number.isFinite(Number(i.paidAmount))
          ? Math.max(0, Math.min(5_000_000, Math.round(Number(i.paidAmount) * 100) / 100))
          : null;
      const employeeName = String(i?.employeeName ?? "").trim().slice(0, 40);
      if (!employeeName) throw new Error("กรุณาระบุชื่อพนักงาน");
      return {
        token: String(i?.token ?? ""),
        id,
        qty,
        totalCost,
        paidAmount,
        employeeName,
        payMethod:
          i?.payMethod === "qr" || i?.payMethod === "deduct" || i?.payMethod === "cash"
            ? i.payMethod
            : null,
        note: i?.note ? String(i.note).trim().slice(0, 120) || null : null,
        staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) || null : null,
      };
    },
  )
  .handler(async ({ data }) => {
    const { assertStaff } = await import("./staff.server.ts");
    const { ensurePerksSchema } = await import("./perks.server.ts");
    await assertStaff(data.token);
    const { BUNDLE_COMPONENTS_MAP, moveStock, resolvePoolSpec } = await import("./stock.server.ts");
    const sql = await getSql();
    await ensurePerksSchema(sql);

    const [existing] = await sql<{
      id: number;
      kind: PerkKind;
      item_id: string;
      item_name: string;
      qty: number;
      paid_amount: number;
      ledger_id: number | null;
    }>`
      select id::int as id, kind, item_id, item_name, qty::int as qty, paid_amount::float8 as paid_amount, ledger_id::int as ledger_id
      from staff_perks where id = ${data.id}`;
    if (!existing) throw new Error("ไม่พบรายการนี้");

    const qtyDiff = data.qty - existing.qty;
    if (qtyDiff !== 0) {
      const bundle = BUNDLE_COMPONENTS_MAP[existing.item_id];
      if (bundle) {
        for (const comp of bundle) {
          await moveStock(sql, {
            itemId: comp.itemId,
            kind: qtyDiff > 0 ? existing.kind : "restore",
            amount: -(qtyDiff * comp.qty),
            staff: data.staffLabel ?? data.employeeName,
            note: `แก้ไขจำนวนรายการ #${data.id}`,
          });
        }
      } else {
        const pool = resolvePoolSpec(existing.item_id);
        await moveStock(sql, {
          itemId: existing.item_id,
          kind: qtyDiff > 0 ? existing.kind : "restore",
          amount: -(qtyDiff * pool.factor),
          staff: data.staffLabel ?? data.employeeName,
          note: `แก้ไขจำนวนรายการ #${data.id}`,
        });
      }
    }

    const unitCost = Math.round((data.totalCost / Math.max(1, data.qty)) * 100) / 100;
    const finalPaidAmount =
      existing.kind === "staff_buy"
        ? data.paidAmount ?? data.totalCost
        : existing.kind === "quota"
          ? data.paidAmount ?? existing.paid_amount ?? 0
          : 0;
    const payMethod =
      existing.kind === "staff_buy"
        ? data.payMethod ?? "cash"
        : existing.kind === "quota"
          ? finalPaidAmount > 0
            ? data.payMethod ?? "cash"
            : data.payMethod === "deduct"
              ? "deduct"
              : null
          : null;
    let ledgerId = existing.ledger_id;

    if (existing.kind === "staff_buy" || existing.kind === "quota") {
      if (finalPaidAmount > 0 && (payMethod === "cash" || payMethod === "qr")) {
        const method = payMethod === "qr" ? "qr" : "cash";
        const category = existing.kind === "quota" ? "โควต้าพนักงาน" : "พนงซื้อราคาทุน";
        const ledgerNote =
          existing.kind === "quota"
            ? `${data.employeeName} ใช้โควต้า ${existing.item_name} ×${data.qty} (จ่าย ฿${Math.round(finalPaidAmount)})`
            : `${data.employeeName} ซื้อ ${existing.item_name} ×${data.qty} (฿${Math.round(finalPaidAmount)})`;
        if (ledgerId) {
          await sql`
            update ledger_entries
            set amount = ${finalPaidAmount}, category = ${category}, method = ${method}, note = ${ledgerNote}
            where id = ${ledgerId}`;
        } else {
          const [lr] = await sql<{ id: number }>`
            insert into ledger_entries (kind, amount, category, method, note, source, counts, staff_label)
            values ('income', ${finalPaidAmount}, ${category}, ${method}, ${ledgerNote}, 'manual', true, ${data.staffLabel ?? data.employeeName})
            returning id::int as id`;
          ledgerId = lr?.id ?? null;
        }
      } else if (ledgerId) {
        await sql`delete from ledger_entries where id = ${ledgerId}`;
        ledgerId = null;
      }
    }

    await sql`
      update staff_perks
      set qty = ${data.qty},
          unit_cost = ${unitCost},
          total_cost = ${data.totalCost},
          paid_amount = ${finalPaidAmount},
          employee_name = ${data.employeeName},
          pay_method = ${payMethod},
          note = ${data.note},
          ledger_id = ${ledgerId}
      where id = ${data.id}`;

    const { invalidatePublicCaches } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    return { ok: true, id: data.id, totalCost: data.totalCost, paidAmount: finalPaidAmount };
  });

export const staffDeletePerk = createServerFn({ method: "POST" })
  .validator((i: { token: string; id: number }) => ({
    token: String(i?.token ?? ""),
    id: parsePositiveIntId(i?.id),
  }))
  .handler(async ({ data }) => {
    const { assertStaff } = await import("./staff.server.ts");
    const { ensurePerksSchema } = await import("./perks.server.ts");
    await assertStaff(data.token);
    const { BUNDLE_COMPONENTS_MAP, moveStock, resolvePoolSpec } = await import("./stock.server.ts");
    const sql = await getSql();
    await ensurePerksSchema(sql);

    const [row] = await sql<{ item_id: string; qty: number; ledger_id: number | null }>`
      select item_id, qty::int as qty, ledger_id::int as ledger_id from staff_perks where id = ${data.id}`;
    if (!row) return { ok: true };

    const bundle = BUNDLE_COMPONENTS_MAP[row.item_id];
    if (bundle) {
      for (const comp of bundle) {
        await moveStock(sql, {
          itemId: comp.itemId,
          kind: "restore",
          amount: row.qty * comp.qty,
          note: `ลบรายการสิทธิพิเศษ #${data.id}`,
        });
      }
    } else {
      const pool = resolvePoolSpec(row.item_id);
      await moveStock(sql, {
        itemId: row.item_id,
        kind: "restore",
        amount: row.qty * pool.factor,
        note: `ลบรายการสิทธิพิเศษ #${data.id}`,
      });
    }
    if (row.ledger_id) {
      await sql`delete from ledger_entries where id = ${row.ledger_id}`;
    }
    await sql`delete from staff_perks where id = ${data.id}`;
    const { invalidatePublicCaches } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    return { ok: true };
  });
