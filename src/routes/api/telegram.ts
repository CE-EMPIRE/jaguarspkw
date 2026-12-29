import { createFileRoute } from "@tanstack/react-router";

/** Telegram webhook. Supports both TELEGRAM_WEBHOOK_SECRET env var and DB-managed secret_token. */
export const Route = createFileRoute("/api/telegram")({
  server: {
    handlers: {
      GET: async () => {
        const { resolveTelegramRuntimeConfig } = await import("@/lib/telegram.server");
        const cfg = await resolveTelegramRuntimeConfig();
        return new Response(
          JSON.stringify({
            ok: true,
            bot: "jaguar-spk-cyber-chill-v3",
            configured: Boolean(cfg.botToken),
            tokenSource: cfg.tokenSource,
          }),
          { headers: { "content-type": "application/json" } },
        );
      },
      POST: async ({ request }) => {
        const { resolveTelegramRuntimeConfig } = await import("@/lib/telegram.server");
        const cfg = await resolveTelegramRuntimeConfig();
        if (!cfg.webhookSecret || request.headers.get("x-telegram-bot-api-secret-token") !== cfg.webhookSecret) {
          return new Response("forbidden", { status: 403 });
        }
        const [{ handleUpdate }, { invalidatePublicCaches }] = await Promise.all([
          import("@/lib/telegram-flow.server"),
          import("@/lib/bg-task.server"),
        ]);
        try {
          await handleUpdate(await request.json());
          invalidatePublicCaches();
        } catch (e) {
          console.error("telegram webhook", e);
        }
        return new Response("ok");
      },
    },
  },
});
