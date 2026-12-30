import { createFileRoute } from "@tanstack/react-router";

/**
 * Scheduler tick. Called every few minutes by .github/workflows/scheduler-tick.yml (Render's free plan
 * has no cron). It runs only jobs that are due, once per Bangkok day each, so a stranger calling it
 * can do nothing the schedule would not. It returns names and outcomes only, never message text.
 */
async function tick() {
  try {
    const { getSql } = await import("@/lib/db");
    const { runDueJobs } = await import("@/lib/scheduler.server");
    const ran = await runDueJobs(await getSql());
    return Response.json({ ok: true, ran }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("[scheduler] tick failed", e);
    return Response.json({ ok: false }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}

export const Route = createFileRoute("/api/cron/tick")({
  server: { handlers: { GET: tick, POST: tick } },
});
