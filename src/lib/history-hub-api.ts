import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import {
  normalizeHistoryPeriod,
  type HistoryPeriodPreset,
  type UnifiedHistorySummary,
} from "@/lib/history-hub";

export const staffUnifiedHistory = createServerFn({ method: "POST" })
  .validator((input: { token: string; preset?: HistoryPeriodPreset | string | null }) => ({
    token: String(input?.token ?? ""),
    preset: normalizeHistoryPeriod(input?.preset),
  }))
  .handler(async ({ data }): Promise<UnifiedHistorySummary> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const sql = await getSql();
    const { queryUnifiedHistoryInDb } = await import("@/lib/history-hub.server");
    return queryUnifiedHistoryInDb(sql, data.preset);
  });
