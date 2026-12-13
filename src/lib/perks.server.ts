import type { Sql } from "./db.ts";
import { BUNDLE_COMPONENTS_MAP, listStock, moveStock } from "./stock.server.ts";

export type PerkKind = "giveaway" | "freebie" | "quota" | "staff_buy";

export type RecordPerkDbInput = {
  kind: PerkKind;
  itemId: string;
  qty: number;
  employeeName: string;
  recipient?: string | null;
  note?: string | null;
  payMethod?: "cash" | "qr" | "deduct" | null;
  customUnitCost?: number | null;
  customTotalCost?: number | null;
  staffLabel?: string | null;
};

const ensuredSqlInstances = new WeakSet<object>();

export async function ensurePerksSchema(sql: Sql): Promise<void> {
  if (ensuredSqlInstances.has(sql as unknown as object)) return;
  await sql`
    create table if not exists staff_perks (
      id            bigserial primary key,
      kind          text not null check (kind in ('giveaway','freebie','quota','staff_buy')),
      item_id       text not null,
      item_name     text not null,
      cat           text not null default 'bottle',
      qty           integer not null check (qty > 0),
      unit_cost     numeric(10,2) not null default 0,
      total_cost    numeric(12,2) not null default 0,
      employee_name text not null,
      recipient     text,
      note          text,
      order_code    text,
      pay_method    text check (pay_method is null or pay_method in ('cash','qr','deduct')),
      paid_amount   numeric(12,2) not null default 0,
      branch        text not null default 'main',
      ledger_id     bigint,
      staff_label   text,
      created_at    timestamptz not null default now()
    )`;
  await sql`create index if not exists staff_perks_time_idx on staff_perks (created_at desc)`;
  await sql`create index if not exists staff_perks_kind_idx on staff_perks (kind, created_at desc)`;
  await sql`create index if not exists staff_perks_emp_idx on staff_perks (employee_name, created_at desc)`;
  await sql`alter table stock_moves drop constraint if exists stock_moves_kind_check`;
  await sql`
    alter table stock_moves add constraint stock_moves_kind_check
    check (kind in ('receive','sale','adjust','waste','restore','giveaway','freebie','quota','staff_buy'))`;
  ensuredSqlInstances.add(sql as unknown as object);
}

export async function recordStaffPerkInDb(
  sql: Sql,
  data: RecordPerkDbInput,
): Promise<{ id: number; unitCost: number; totalCost: number; ledgerId: number | null }> {
  await ensurePerksSchema(sql);

  const stock = await listStock(sql);
  const item = stock.find((s) => s.id === data.itemId);
  if (!item) throw new Error("ไม่พบสินค้าในคลัง");

  let unitCost = Math.max(0, Math.round(item.packCost * 100) / 100);
  let totalCost = Math.round(unitCost * data.qty * 100) / 100;

  if (data.customTotalCost != null && Number.isFinite(data.customTotalCost) && data.customTotalCost >= 0) {
    totalCost = Math.round(data.customTotalCost * 100) / 100;
    unitCost = Math.round((totalCost / Math.max(1, data.qty)) * 100) / 100;
  } else if (data.customUnitCost != null && Number.isFinite(data.customUnitCost) && data.customUnitCost >= 0) {
    unitCost = Math.round(data.customUnitCost * 100) / 100;
    totalCost = Math.round(unitCost * data.qty * 100) / 100;
  }

  const moveNote = `${data.kind} · ${data.employeeName}${data.recipient ? ` → ${data.recipient}` : ""}${data.note ? ` (${data.note})` : ""}`;
  const bundle = BUNDLE_COMPONENTS_MAP[item.id];
  if (bundle) {
    for (const comp of bundle) {
      await moveStock(sql, {
        itemId: comp.itemId,
        kind: data.kind,
        amount: -(data.qty * comp.qty),
        staff: data.staffLabel ?? data.employeeName,
        note: `${moveNote} [${item.name}]`,
      });
    }
  } else {
    const deductUnits = data.qty * Math.max(1, item.packGrams);
    await moveStock(sql, {
      itemId: item.id,
      kind: data.kind,
      amount: -deductUnits,
      staff: data.staffLabel ?? data.employeeName,
      note: moveNote,
    });
  }

  let ledgerId: number | null = null;
  if (data.kind === "staff_buy" && totalCost > 0 && (data.payMethod === "cash" || data.payMethod === "qr")) {
    const [lr] = await sql<{ id: number }>`
      insert into ledger_entries (kind, amount, category, method, note, source, counts, staff_label)
      values ('income', ${totalCost}, 'พนงซื้อราคาทุน', ${data.payMethod === "qr" ? "qr" : "cash"},
              ${`${data.employeeName} ซื้อ ${item.name} ×${data.qty} (฿${Math.round(totalCost)})`}, 'manual', true, ${data.staffLabel ?? data.employeeName})
      returning id::int as id`;
    ledgerId = lr?.id ?? null;
  }

  const [pr] = await sql<{ id: number }>`
    insert into staff_perks (kind, item_id, item_name, cat, qty, unit_cost, total_cost, employee_name, recipient, note, pay_method, paid_amount, ledger_id, staff_label)
    values (${data.kind}, ${item.id}, ${item.name}, ${item.cat}, ${data.qty}, ${unitCost}, ${totalCost},
            ${data.employeeName}, ${data.recipient ?? null}, ${data.note ?? null}, ${data.payMethod ?? null}, ${data.kind === "staff_buy" ? totalCost : 0},
            ${ledgerId}, ${data.staffLabel ?? data.employeeName})
    returning id::int as id`;

  return { id: pr.id, unitCost, totalCost, ledgerId };
}
