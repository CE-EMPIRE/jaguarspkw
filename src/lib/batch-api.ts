import { createServerFn } from "@tanstack/react-start";
import { getSql } from "./db.ts";
import { parseRangeInput, resolveRange } from "./date-range.ts";
import type {
  AdjustablePocket,
  BatchOverviewData,
  ExpensePocket,
  FinanceConfigData,
  FlavorKey,
  ManagedPocket,
  MixerPresetKey,
  PocketBalances,
  WorkingCapitalAuditData,
} from "./batch-constants.ts";
import type { BoilPlanFlavorRow } from "./batch.server.ts";
import { parseRequestKey, saveOnce } from "./run-once.server.ts";

function cleanPocket(p?: string | null): ExpensePocket | undefined {
  if (p === "counter_cash" || p === "working_capital" || p === "advance") return p;
  return undefined;
}

function cleanAdjustablePocket(p?: string | null): AdjustablePocket | undefined {
  if (p === "counter_cash" || p === "working_capital" || p === "advance" || p === "safe") return p;
  return undefined;
}

function cleanManagedPocket(p?: string | null): ManagedPocket {
  if (p === "safe" || p === "working_capital" || p === "counter_cash") return p;
  return "working_capital";
}

function cleanAdvPayer(p?: string | null): string | null {
  const s = String(p ?? "").trim().slice(0, 40);
  return s || null;
}

async function assertFinanceManager(token: string) {
  const { assertStaff } = await import("./staff.server.ts");
  const role = await assertStaff(token);
  const sql = await getSql();
  if (role !== "owner") {
    const { getFinanceConfig } = await import("./batch.server.ts");
    const cfg = await getFinanceConfig(sql);
    if (!cfg.staffCanManageFinance) {
      throw new Error("ฟังก์ชันจัดการการเงินนี้จำกัดเฉพาะเจ้าของร้าน (Owner)");
    }
  }
  return { role, sql };
}

export const staffBatchOverview = createServerFn({ method: "POST" })
  .validator((i: { token: string }) => ({ token: String(i?.token ?? "") }))
  .handler(async ({ data }): Promise<BatchOverviewData> => {
    const { assertStaff } = await import("./staff.server.ts");
    await assertStaff(data.token);
    const { listBatchAndWithdrawalOverview } = await import("./batch.server.ts");
    const sql = await getSql();
    return listBatchAndWithdrawalOverview(sql);
  });

/** Fast 1-tap snapshot of all pockets (Safe, Reserve, Cashier, Advance) + recent working-capital movements. */
export const staffQuickPocketsSnapshot = createServerFn({ method: "POST" })
  .validator((i: { token: string; preset?: string | null; from?: string | null; to?: string | null }) => ({
    token: String(i?.token ?? ""),
    range: parseRangeInput(i),
  }))
  .handler(async ({ data }): Promise<{ pockets: PocketBalances; audit: WorkingCapitalAuditData }> => {
    const { assertStaff } = await import("./staff.server.ts");
    await assertStaff(data.token);
    const { getPocketBalances, getWorkingCapitalAudit } = await import("./batch.server.ts");
    const sql = await getSql();
    const r = resolveRange(data.range.preset ? data.range : { preset: "7d" });
    const [pockets, audit] = await Promise.all([
      getPocketBalances(sql),
      getWorkingCapitalAudit(sql, { fromIso: r.fromIso, toIso: r.toIso }),
    ]);
    return { pockets, audit };
  });

/** Owner or authorized store manager can adjust the transfer start cutoff date ("เริ่มนับยอดโอนเข้าเงินพักทุนตั้งแต่..."). */
export const staffSetWorkingCapitalStart = createServerFn({ method: "POST" })
  .validator((i: { token: string; sinceIsoOrDate: string }) => ({
    token: String(i?.token ?? ""),
    sinceIsoOrDate: String(i?.sinceIsoOrDate ?? "").trim(),
  }))
  .handler(async ({ data }): Promise<{ transferSince: string; pockets: PocketBalances }> => {
    const { sql } = await assertFinanceManager(data.token);
    const { setWorkingCapitalTransferSince, getPocketBalances } = await import("./batch.server.ts");
    const transferSince = await setWorkingCapitalTransferSince(sql, data.sinceIsoOrDate);
    return { transferSince, pockets: await getPocketBalances(sql) };
  });

/** Production planner for the dedicated Boil-Pot page (bottle sales vs stock by flavor over the selected date range). */
export const staffBoilPlan = createServerFn({ method: "POST" })
  .validator((i: { token: string; preset?: string | null; from?: string | null; to?: string | null }) => ({
    token: String(i?.token ?? ""),
    range: parseRangeInput(i),
  }))
  .handler(async ({ data }): Promise<{ rangeLabel: string; flavors: BoilPlanFlavorRow[] }> => {
    const { assertStaff } = await import("./staff.server.ts");
    await assertStaff(data.token);
    const { getBoilProductionPlan } = await import("./batch.server.ts");
    const sql = await getSql();
    const r = resolveRange(data.range);
    const flavors = await getBoilProductionPlan(sql, { fromIso: r.fromIso, toIso: r.toIso, days: r.days });
    return { rangeLabel: r.label, flavors };
  });

export const staffAdjustPocket = createServerFn({ method: "POST" })
  .validator((i: { token: string; pocket: AdjustablePocket; delta: number; note?: string; staffLabel?: string; requestKey?: string }) => ({
    token: String(i?.token ?? ""),
    pocket: cleanAdjustablePocket(i?.pocket) ?? "working_capital",
    delta: Math.round(Number(i?.delta) * 100) / 100,
    note: i?.note ? String(i.note).trim().slice(0, 120) : undefined,
    staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
    requestKey: parseRequestKey(i?.requestKey),
  }))
  .handler(async ({ data }) => {
    const { role, sql } = await assertFinanceManager(data.token);
    const { adjustPocketBalance, ensureBatchAndWithdrawalTables, getPocketBalances } = await import("./batch.server.ts");
    await ensureBatchAndWithdrawalTables(sql);
    await saveOnce(sql, data.requestKey, "pocket-adjust", async (tx) => {
      await adjustPocketBalance(tx, {
      pocket: data.pocket,
      delta: data.delta,
      note: data.note,
      staff: data.staffLabel || (role === "owner" ? "เจ้าของร้าน" : "พนักงานกะ"),
      });
      return true;
    });
    return getPocketBalances(sql);
  });

/** Set exact target baht balance on Safe, Working Capital Reserve, or Cashier Drawer. */
export const staffSetExactPocketBalance = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      pocket: ManagedPocket;
      targetAmount: number;
      note?: string | null;
      staffLabel?: string | null;
    }) => ({
      token: String(i?.token ?? ""),
      pocket: cleanManagedPocket(i?.pocket),
      targetAmount: Math.round(Number(i?.targetAmount) * 100) / 100,
      note: i?.note ? String(i.note).trim().slice(0, 120) : undefined,
      staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
    }),
  )
  .handler(async ({ data }): Promise<PocketBalances> => {
    const { role, sql } = await assertFinanceManager(data.token);
    const { setExactPocketBalance } = await import("./batch.server.ts");
    return setExactPocketBalance(sql, {
      pocket: data.pocket,
      targetAmount: data.targetAmount,
      note: data.note,
      staff: data.staffLabel || (role === "owner" ? "เจ้าของร้าน" : "พนักงานกะ"),
    });
  });

/** Move money between Cashier Drawer, Working Capital Reserve, and Owner Safe in 1 tap. */
export const staffTransferBetweenPockets = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      fromPocket: ManagedPocket;
      toPocket: ManagedPocket;
      amount: number;
      note?: string | null;
      staffLabel?: string | null;
      requestKey?: string;
    }) => ({
      token: String(i?.token ?? ""),
      fromPocket: cleanManagedPocket(i?.fromPocket),
      toPocket: cleanManagedPocket(i?.toPocket),
      amount: Math.round(Number(i?.amount) * 100) / 100,
      note: i?.note ? String(i.note).trim().slice(0, 120) : undefined,
      staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
      requestKey: parseRequestKey(i?.requestKey),
    }),
  )
  .handler(async ({ data }): Promise<PocketBalances> => {
    const { role, sql } = await assertFinanceManager(data.token);
    const { ensureBatchAndWithdrawalTables, getPocketBalances, transferBetweenPockets } = await import("./batch.server.ts");
    await ensureBatchAndWithdrawalTables(sql);
    await saveOnce(sql, data.requestKey, "pocket-transfer", async (tx) => {
      await transferBetweenPockets(tx, {
      fromPocket: data.fromPocket,
      toPocket: data.toPocket,
      amount: data.amount,
      note: data.note,
      staff: data.staffLabel || (role === "owner" ? "เจ้าของร้าน" : "พนักงานกะ"),
      });
      return true;
    });
    return getPocketBalances(sql);
  });

/** Save standard financial config (default shift opening float, reserve target, staff finance permission, transfer cutoff). */
export const staffSaveFinanceConfig = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      defaultOpeningFloat?: number | null;
      reserveTarget?: number | null;
      staffCanManageFinance?: boolean | null;
      transferSince?: string | null;
    }) => ({
      token: String(i?.token ?? ""),
      defaultOpeningFloat:
        i?.defaultOpeningFloat != null && Number.isFinite(Number(i.defaultOpeningFloat))
          ? Math.max(0, Math.round(Number(i.defaultOpeningFloat)))
          : undefined,
      reserveTarget:
        i?.reserveTarget != null && Number.isFinite(Number(i.reserveTarget))
          ? Math.max(0, Math.round(Number(i.reserveTarget)))
          : undefined,
      staffCanManageFinance:
        typeof i?.staffCanManageFinance === "boolean" ? i.staffCanManageFinance : undefined,
      transferSince: i?.transferSince ? String(i.transferSince).trim() : undefined,
    }),
  )
  .handler(async ({ data }): Promise<{ config: FinanceConfigData; pockets: PocketBalances }> => {
    const { role, sql } = await assertFinanceManager(data.token);
    const { saveFinanceConfig, getPocketBalances } = await import("./batch.server.ts");
    const config = await saveFinanceConfig(sql, {
      defaultOpeningFloat: data.defaultOpeningFloat,
      reserveTarget: data.reserveTarget,
      // Only owner can toggle staff permission itself
      staffCanManageFinance: role === "owner" ? data.staffCanManageFinance : undefined,
      transferSince: data.transferSince,
    });
    return { config, pockets: await getPocketBalances(sql) };
  });

/** 1-Click Initial Finance Setup: set Safe, Reserve, Cashier Drawer, and standard float/target in one submit. */
export const staffSetupInitialFinance = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      safeBalance?: number | null;
      reserveBalance?: number | null;
      cashierBalance?: number | null;
      defaultOpeningFloat?: number | null;
      reserveTarget?: number | null;
      resetTransferSinceNow?: boolean;
      note?: string | null;
      staffLabel?: string | null;
    }) => ({
      token: String(i?.token ?? ""),
      safeBalance:
        i?.safeBalance != null && String(i.safeBalance).trim() !== "" && Number.isFinite(Number(i.safeBalance))
          ? Math.max(0, Math.round(Number(i.safeBalance)))
          : null,
      reserveBalance:
        i?.reserveBalance != null && String(i.reserveBalance).trim() !== "" && Number.isFinite(Number(i.reserveBalance))
          ? Math.max(0, Math.round(Number(i.reserveBalance)))
          : null,
      cashierBalance:
        i?.cashierBalance != null && String(i.cashierBalance).trim() !== "" && Number.isFinite(Number(i.cashierBalance))
          ? Math.max(0, Math.round(Number(i.cashierBalance)))
          : null,
      defaultOpeningFloat:
        i?.defaultOpeningFloat != null && Number.isFinite(Number(i.defaultOpeningFloat))
          ? Math.max(0, Math.round(Number(i.defaultOpeningFloat)))
          : null,
      reserveTarget:
        i?.reserveTarget != null && Number.isFinite(Number(i.reserveTarget))
          ? Math.max(0, Math.round(Number(i.reserveTarget)))
          : null,
      resetTransferSinceNow: Boolean(i?.resetTransferSinceNow),
      note: i?.note ? String(i.note).trim().slice(0, 120) : undefined,
      staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
    }),
  )
  .handler(async ({ data }): Promise<PocketBalances> => {
    const { role, sql } = await assertFinanceManager(data.token);
    const { setupInitialFinanceBalances } = await import("./batch.server.ts");
    return setupInitialFinanceBalances(sql, {
      safeBalance: data.safeBalance,
      reserveBalance: data.reserveBalance,
      cashierBalance: data.cashierBalance,
      defaultOpeningFloat: data.defaultOpeningFloat,
      reserveTarget: data.reserveTarget,
      resetTransferSinceNow: data.resetTransferSinceNow,
      note: data.note,
      staff: data.staffLabel || (role === "owner" ? "เจ้าของร้าน" : "พนักงานกะ"),
    });
  });

export const staffClearAdvance = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      payFromPocket: "counter_cash" | "working_capital";
      payer?: string | null;
      staffLabel?: string;
    }) => ({
      token: String(i?.token ?? ""),
      payFromPocket: (i?.payFromPocket === "working_capital" ? "working_capital" : "counter_cash") as
        | "counter_cash"
        | "working_capital",
      payer: cleanAdvPayer(i?.payer),
      staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
    }),
  )
  .handler(async ({ data }) => {
    const { role, sql } = await assertFinanceManager(data.token);
    const { clearAdvanceReimbursements } = await import("./batch.server.ts");
    return clearAdvanceReimbursements(sql, {
      payFromPocket: data.payFromPocket,
      payer: data.payer,
      staff: data.staffLabel || (role === "owner" ? "เจ้าของร้าน" : "พนักงานกะ"),
    });
  });

export const staffRecordBoilBatch = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      flavor: FlavorKey;
      palmSugarQty: number;
      dingfongQty: number;
      syrupFlavor?: FlavorKey;
      syrupQty: number;
      syrupUnitCost?: number;
      iceSackQty: number;
      leafOtherCost: number;
      bottlesYield: number;
      boilMinutes: number;
      addToStock?: boolean;
      logExpense?: boolean;
      note?: string;
      staffLabel?: string;
      pocket?: ExpensePocket;
      pocketAmount?: number | null;
      pocket2?: ExpensePocket | null;
      pocket2Amount?: number | null;
      advancedBy?: string | null;
      requestKey?: string;
    }) => ({
      token: String(i?.token ?? ""),
      flavor: (i?.flavor === "silver" || i?.flavor === "kai" ? i.flavor : "red") as FlavorKey,
      palmSugarQty: Math.max(0, Number(i?.palmSugarQty) || 0),
      dingfongQty: Math.max(0, Number(i?.dingfongQty) || 0),
      syrupFlavor: (i?.syrupFlavor === "red" || i?.syrupFlavor === "silver" || i?.syrupFlavor === "kai"
        ? i.syrupFlavor
        : i?.flavor === "silver" || i?.flavor === "kai"
          ? i.flavor
          : "red") as FlavorKey,
      syrupQty: Math.max(0, Number(i?.syrupQty) || 0),
      syrupUnitCost: Math.max(0, Number(i?.syrupUnitCost ?? 60) || 0),
      iceSackQty: Math.max(0, Number(i?.iceSackQty) || 0),
      leafOtherCost: Math.max(0, Number(i?.leafOtherCost) || 0),
      bottlesYield: Math.max(1, Math.min(5000, Math.round(Number(i?.bottlesYield) || 1))),
      boilMinutes: Math.max(1, Math.min(1440, Math.round(Number(i?.boilMinutes) || 1))),
      addToStock: i?.addToStock !== false,
      logExpense: i?.logExpense === true,
      note: i?.note ? String(i.note).trim().slice(0, 140) : undefined,
      staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
      pocket: cleanPocket(i?.pocket),
      pocketAmount: i?.pocketAmount != null ? Number(i.pocketAmount) : undefined,
      pocket2: cleanPocket(i?.pocket2) ?? null,
      pocket2Amount: i?.pocket2Amount != null ? Number(i.pocket2Amount) : undefined,
      advancedBy: cleanAdvPayer(i?.advancedBy),
      requestKey: parseRequestKey(i?.requestKey),
    }),
  )
  .handler(async ({ data }) => {
    const { assertStaff } = await import("./staff.server.ts");
    await assertStaff(data.token);
    const { ensureBatchAndWithdrawalTables, recordBoilBatch } = await import("./batch.server.ts");
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);
    const { value: batch, replayed } = await saveOnce(sql, data.requestKey, "boil-batch", (tx) =>
      recordBoilBatch(tx, {
        flavor: data.flavor,
        palmSugarQty: data.palmSugarQty,
        dingfongQty: data.dingfongQty,
        syrupFlavor: data.syrupFlavor,
        syrupQty: data.syrupQty,
        syrupUnitCost: data.syrupUnitCost,
        iceSackQty: data.iceSackQty,
        leafOtherCost: data.leafOtherCost,
        bottlesYield: data.bottlesYield,
        boilMinutes: data.boilMinutes,
        addToStock: data.addToStock,
        logExpense: data.logExpense,
        note: data.note,
        staff: data.staffLabel,
        pocket: data.pocket,
        pocketAmount: data.pocketAmount,
        pocket2: data.pocket2,
        pocket2Amount: data.pocket2Amount,
        advancedBy: data.advancedBy,
      }),
    );
    if (replayed) return batch;
    const { invalidatePublicCaches, runInBackground } = await import("./bg-task.server.ts");
    if (data.addToStock) {
      invalidatePublicCaches();
    }
    runInBackground("boil-batch-telegram-sync", async () => {
      const { notifyBoilBatchToTelegram, refreshLiveBoards } = await import("./telegram.server.ts");
      const { FLAVOR_META } = await import("./batch-constants.ts");
      const flLabel = FLAVOR_META[data.flavor]?.label ?? data.flavor;
      await Promise.all([
        notifyBoilBatchToTelegram({
          flavorLabel: flLabel,
          yieldBottles: batch.bottlesYield,
          totalCost: batch.totalCost,
          costPerBottle: batch.costPerBottle,
          boilMinutes: batch.boilMinutes,
          addedToStock: Boolean(data.addToStock),
          staffLabel: data.staffLabel,
        }),
        refreshLiveBoards(),
      ]);
    });
    return batch;
  });

export const staffDeleteBoilBatch = createServerFn({ method: "POST" })
  .validator((i: { token: string; id: number }) => ({ token: String(i?.token ?? ""), id: Math.floor(Number(i?.id)) }))
  .handler(async ({ data }) => {
    const { assertOwner, staffActor } = await import("./staff.server.ts");
    await assertOwner(data.token);
    const { deleteBoilBatchInDb } = await import("./batch.server.ts");
    const sql = await getSql();
    const deleted = await deleteBoilBatchInDb(sql, data.id, await staffActor(data.token));
    const { invalidatePublicCaches, runInBackground } = await import("./bg-task.server.ts");
    if (deleted) {
      invalidatePublicCaches();
      runInBackground("delete-boil-live-board", async () => {
        const { refreshLiveBoards } = await import("./telegram.server.ts");
        await refreshLiveBoards();
      });
    }
    return { ok: true };
  });

export const staffRecordWithdrawal = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      employeeName: string;
      amount: number;
      note?: string;
      staffLabel?: string;
      pocket?: ExpensePocket;
      pocketAmount?: number | null;
      pocket2?: ExpensePocket | null;
      pocket2Amount?: number | null;
      advancedBy?: string | null;
      requestKey?: string;
    }) => ({
      token: String(i?.token ?? ""),
      employeeName: String(i?.employeeName ?? "").trim().slice(0, 40),
      amount: Math.round(Number(i?.amount) * 100) / 100,
      note: i?.note ? String(i.note).trim().slice(0, 100) : undefined,
      staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
      pocket: cleanPocket(i?.pocket),
      pocketAmount: i?.pocketAmount != null ? Number(i.pocketAmount) : undefined,
      pocket2: cleanPocket(i?.pocket2) ?? null,
      pocket2Amount: i?.pocket2Amount != null ? Number(i.pocket2Amount) : undefined,
      advancedBy: cleanAdvPayer(i?.advancedBy),
      requestKey: parseRequestKey(i?.requestKey),
    }),
  )
  .handler(async ({ data }) => {
    const { assertOwner } = await import("./staff.server.ts");
    await assertOwner(data.token);
    if (!data.employeeName) throw new Error("กรุณาระบุชื่อพนักงานที่เบิก");
    const { ensureBatchAndWithdrawalTables, recordStaffWithdrawal } = await import("./batch.server.ts");
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);
    const { value: res, replayed } = await saveOnce(sql, data.requestKey, "withdrawal", (tx) =>
      recordStaffWithdrawal(tx, {
        employeeName: data.employeeName,
        amount: data.amount,
        note: data.note,
        staff: data.staffLabel,
        pocket: data.pocket,
        pocketAmount: data.pocketAmount,
        pocket2: data.pocket2,
        pocket2Amount: data.pocket2Amount,
        advancedBy: data.advancedBy,
        autoSplit: false,
      }),
    );
    if (replayed) return res;
    const { runInBackground } = await import("./bg-task.server.ts");
    runInBackground("withdrawal-telegram-sync", async () => {
      const { notifyExpenseToTelegram, refreshLiveBoards } = await import("./telegram.server.ts");
      await Promise.all([
        notifyExpenseToTelegram({
          kind: "expense",
          category: `พนักงานเบิก (${data.employeeName})`,
          amount: data.amount,
          note: data.note,
          staffLabel: data.staffLabel,
        }),
        refreshLiveBoards(),
      ]);
    });
    return res;
  });

export const staffDeleteWithdrawal = createServerFn({ method: "POST" })
  .validator((i: { token: string; id: number }) => ({ token: String(i?.token ?? ""), id: Math.floor(Number(i?.id)) }))
  .handler(async ({ data }) => {
    const { assertOwner, staffActor } = await import("./staff.server.ts");
    await assertOwner(data.token);
    const { ensureBatchAndWithdrawalTables } = await import("./batch.server.ts");
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);
    const { withActor } = await import("./audit.server.ts");
    await withActor(sql, await staffActor(data.token), async (tx) => {
      const [row] = await tx<{ ledger_id: number | null }>`delete from staff_withdrawals where id = ${data.id} returning ledger_id::int as ledger_id`;
      if (row?.ledger_id) await tx`delete from ledger_entries where id = ${row.ledger_id}`;
    });
    const { runInBackground } = await import("./bg-task.server.ts");
    runInBackground("delete-withdrawal-live-board", async () => {
      const { refreshLiveBoards } = await import("./telegram.server.ts");
      await refreshLiveBoards();
    });
    return { ok: true };
  });

export const staffQuickMixerExpense = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      presetKey: MixerPresetKey;
      qty: number;
      customUnitPrice?: number;
      note?: string;
      staffLabel?: string;
      pocket?: ExpensePocket;
      pocketAmount?: number | null;
      pocket2?: ExpensePocket | null;
      pocket2Amount?: number | null;
      advancedBy?: string | null;
      requestKey?: string;
    }) => ({
      token: String(i?.token ?? ""),
      presetKey: String(i?.presetKey ?? "") as MixerPresetKey,
      qty: Math.max(1, Math.min(500, Math.round(Number(i?.qty) || 1))),
      customUnitPrice: i?.customUnitPrice != null && Number(i.customUnitPrice) > 0 ? Number(i.customUnitPrice) : undefined,
      note: i?.note ? String(i.note).trim().slice(0, 80) : undefined,
      staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
      pocket: cleanPocket(i?.pocket),
      pocketAmount: i?.pocketAmount != null ? Number(i.pocketAmount) : undefined,
      pocket2: cleanPocket(i?.pocket2) ?? null,
      pocket2Amount: i?.pocket2Amount != null ? Number(i.pocket2Amount) : undefined,
      advancedBy: cleanAdvPayer(i?.advancedBy),
      requestKey: parseRequestKey(i?.requestKey),
    }),
  )
  .handler(async ({ data }) => {
    const { assertOwner } = await import("./staff.server.ts");
    await assertOwner(data.token);
    const { ensureBatchAndWithdrawalTables, recordMixerPresetExpense } = await import("./batch.server.ts");
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);
    const { value: res, replayed } = await saveOnce(sql, data.requestKey, "mixer-expense", (tx) =>
      recordMixerPresetExpense(tx, {
        presetKey: data.presetKey,
        qty: data.qty,
        customUnitPrice: data.customUnitPrice,
        note: data.note,
        staff: data.staffLabel,
        pocket: data.pocket,
        pocketAmount: data.pocketAmount,
        pocket2: data.pocket2,
        pocket2Amount: data.pocket2Amount,
        advancedBy: data.advancedBy,
        autoSplit: false,
      }),
    );
    if (replayed) return res;
    const { runInBackground } = await import("./bg-task.server.ts");
    runInBackground("quick-mixer-telegram-sync", async () => {
      const { notifyExpenseToTelegram, refreshLiveBoards } = await import("./telegram.server.ts");
      const { MIXER_PRESETS } = await import("./batch-constants.ts");
      const preset = MIXER_PRESETS.find((p) => p.key === data.presetKey);
      const totalAmt = (data.customUnitPrice ?? preset?.unitPrice ?? 0) * data.qty;
      await Promise.all([
        totalAmt > 0
          ? notifyExpenseToTelegram({
              kind: "expense",
              category: `${preset?.label ?? data.presetKey} ×${data.qty}`,
              amount: totalAmt,
              note: data.note,
              staffLabel: data.staffLabel,
            })
          : Promise.resolve(),
        refreshLiveBoards(),
      ]);
    });
    return res;
  });
