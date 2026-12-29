import { createServerFn } from "@tanstack/react-start";
import { getSql } from "./db.ts";
import {
  normalizeHistoryPeriod,
  type HistoryPeriodPreset,
  type UnifiedHistorySummary,
} from "./history-hub.ts";

export const staffUnifiedHistory = createServerFn({ method: "POST" })
  .validator((input: { token: string; preset?: HistoryPeriodPreset | string | null }) => ({
    token: String(input?.token ?? ""),
    preset: normalizeHistoryPeriod(input?.preset),
  }))
  .handler(async ({ data }): Promise<UnifiedHistorySummary> => {
    const { assertStaff } = await import("./staff.server.ts");
    await assertStaff(data.token);
    const sql = await getSql();
    const { queryUnifiedHistoryInDb } = await import("./history-hub.server.ts");
    return queryUnifiedHistoryInDb(sql, data.preset);
  });
