import { createServerFn } from "@tanstack/react-start";
import { getSql } from "./db.ts";
import type { MenuCat } from "./catalog.ts";
import {
  computeSalesAnalysis,
  formatSalesAnalysisReport,
  normalizePeriod,
  normalizeScheduleConfig,
  resolveAnalysisWindow,
  type AnalysisOrderLine,
  type AnalysisOrderRecord,
  type AnalysisPeriod,
  type AnalysisScheduleConfig,
  type SalesAnalysisResult,
} from "./sales-analysis.ts";

const SCHEDULE_KEY = "sales_analysis_schedule";

export type SalesAnalysisResponse = {
  analysis: SalesAnalysisResult;
  schedule: AnalysisScheduleConfig;
};

export const staffSalesAnalysis = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token: string;
      period?: AnalysisPeriod | string | null;
      fromDate?: string | null;
      toDate?: string | null;
      startTime?: string | null;
      endTime?: string | null;
    }) => ({
      token: String(input?.token ?? ""),
      period: normalizePeriod(input?.period),
      fromDate: input?.fromDate ? String(input.fromDate).trim().slice(0, 10) : null,
      toDate: input?.toDate ? String(input.toDate).trim().slice(0, 10) : null,
      startTime: input?.startTime ? String(input.startTime).trim().slice(0, 5) : null,
      endTime: input?.endTime ? String(input.endTime).trim().slice(0, 5) : null,
    }),
  )
  .handler(async ({ data }): Promise<SalesAnalysisResponse> => {
    const { assertStaff } = await import("./staff.server.ts");
    const { ensureBatchAndWithdrawalTables } = await import("./batch.server.ts");
    const { listStock } = await import("./stock.server.ts");
    await assertStaff(data.token);
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);

    const win = resolveAnalysisWindow({
      period: data.period,
      fromDate: data.fromDate,
      toDate: data.toDate,
      startTime: data.startTime,
      endTime: data.endTime,
    });

    const [orderRows, customCats, schedRows, stockRows] = await Promise.all([
      sql<{
        order_code: string;
        items_json: string;
        total: number;
        status: string;
        area: string | null;
        note: string | null;
        created_at: string;
      }>`
        select order_code, items_json, total::float8 as total, status, area, note, created_at::text as created_at
        from orders
        where status <> 'cancelled'
          and created_at >= ${win.fromIso}::timestamptz
          and created_at <= ${win.toIso}::timestamptz
        order by created_at desc
        limit 3000`,
      sql<{ id: string; cat: MenuCat }>`select id, cat from menu_items_custom`.catch(() => [] as { id: string; cat: MenuCat }[]),
      sql<{ value: string }>`select value from accounting_config where key = ${SCHEDULE_KEY}`.catch(() => [] as { value: string }[]),
      listStock(sql).catch(() => []),
    ]);

    const extraCatMap = new Map<string, MenuCat>(customCats.map((c) => [c.id.toLowerCase(), c.cat]));
    const stockMap = new Map(
      stockRows.map((s) => [
        s.id.toLowerCase(),
        {
          unitCost: Math.max(0, Number(s.cost) || 0),
          stockQty: Number(s.qty) || 0,
          lowThreshold: Number(s.low) || 0,
          tracked: Boolean(s.tracked),
        },
      ]),
    );
    const parsedOrders: AnalysisOrderRecord[] = orderRows.map((r) => {
      let items: AnalysisOrderLine[] = [];
      try {
        const p = JSON.parse(r.items_json);
        if (Array.isArray(p)) items = p;
      } catch {
        items = [];
      }
      return {
        orderCode: r.order_code,
        items,
        total: Number(r.total) || 0,
        status: r.status,
        area: r.area,
        note: r.note,
        createdAt: r.created_at,
      };
    });

    let schedule = normalizeScheduleConfig(null);
    if (schedRows[0]?.value) {
      try {
        schedule = normalizeScheduleConfig(JSON.parse(schedRows[0].value));
      } catch {
        /* use default */
      }
    }

    const analysis = computeSalesAnalysis(
      parsedOrders,
      {
        period: win.period,
        fromDate: win.fromDate,
        toDate: win.toDate,
        startTime: win.startTime,
        endTime: win.endTime,
      },
      { extraCatMap, stockMap },
    );

    return { analysis, schedule };
  });

export const staffSaveAnalysisSchedule = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token: string;
      dailyEnabled?: boolean;
      dailyTime?: string;
      weeklyEnabled?: boolean;
      weeklyDay?: number;
      weeklyTime?: string;
    }) => ({
      token: String(input?.token ?? ""),
      schedule: normalizeScheduleConfig(input),
    }),
  )
  .handler(async ({ data }): Promise<AnalysisScheduleConfig> => {
    const { assertOwner } = await import("./staff.server.ts");
    const { ensureBatchAndWithdrawalTables } = await import("./batch.server.ts");
    await assertOwner(data.token);
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);

    const payload = JSON.stringify(data.schedule);
    await sql`
      insert into accounting_config (key, value, updated_at)
      values (${SCHEDULE_KEY}, ${payload}, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
    return data.schedule;
  });

export const staffSendAnalysisTelegram = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token: string;
      period?: AnalysisPeriod | string | null;
      fromDate?: string | null;
      toDate?: string | null;
      startTime?: string | null;
      endTime?: string | null;
    }) => ({
      token: String(input?.token ?? ""),
      period: normalizePeriod(input?.period),
      fromDate: input?.fromDate ? String(input.fromDate).trim().slice(0, 10) : null,
      toDate: input?.toDate ? String(input.toDate).trim().slice(0, 10) : null,
      startTime: input?.startTime ? String(input.startTime).trim().slice(0, 5) : null,
      endTime: input?.endTime ? String(input.endTime).trim().slice(0, 5) : null,
    }),
  )
  .handler(async ({ data }): Promise<{ sent: boolean; text: string }> => {
    const { assertStaff } = await import("./staff.server.ts");
    const { ensureBatchAndWithdrawalTables } = await import("./batch.server.ts");
    const { listStock } = await import("./stock.server.ts");
    const { notifyStaff, telegramConfigured } = await import("./telegram.server.ts");
    await assertStaff(data.token);
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);

    const win = resolveAnalysisWindow({
      period: data.period,
      fromDate: data.fromDate,
      toDate: data.toDate,
      startTime: data.startTime,
      endTime: data.endTime,
    });

    const [orderRows, customCats, stockRows] = await Promise.all([
      sql<{
        order_code: string;
        items_json: string;
        total: number;
        status: string;
        area: string | null;
        note: string | null;
        created_at: string;
      }>`
        select order_code, items_json, total::float8 as total, status, area, note, created_at::text as created_at
        from orders
        where status <> 'cancelled'
          and created_at >= ${win.fromIso}::timestamptz
          and created_at <= ${win.toIso}::timestamptz
        order by created_at desc
        limit 3000`,
      sql<{ id: string; cat: MenuCat }>`select id, cat from menu_items_custom`.catch(() => [] as { id: string; cat: MenuCat }[]),
      listStock(sql).catch(() => []),
    ]);

    const extraCatMap = new Map<string, MenuCat>(customCats.map((c) => [c.id.toLowerCase(), c.cat]));
    const stockMap = new Map(
      stockRows.map((s) => [
        s.id.toLowerCase(),
        {
          unitCost: Math.max(0, Number(s.cost) || 0),
          stockQty: Number(s.qty) || 0,
          lowThreshold: Number(s.low) || 0,
          tracked: Boolean(s.tracked),
        },
      ]),
    );
    const parsedOrders: AnalysisOrderRecord[] = orderRows.map((r) => {
      let items: AnalysisOrderLine[] = [];
      try {
        const p = JSON.parse(r.items_json);
        if (Array.isArray(p)) items = p;
      } catch {
        items = [];
      }
      return {
        orderCode: r.order_code,
        items,
        total: Number(r.total) || 0,
        status: r.status,
        area: r.area,
        note: r.note,
        createdAt: r.created_at,
      };
    });

    const analysis = computeSalesAnalysis(parsedOrders, win, { extraCatMap, stockMap });
    const text = formatSalesAnalysisReport(analysis);
    if (telegramConfigured()) {
      const safeHtml = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      await notifyStaff(safeHtml);
      return { sent: true, text };
    }
    return { sent: false, text };
  });
