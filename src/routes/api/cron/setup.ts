import { createFileRoute } from "@tanstack/react-router";

/**
 * Automatic & on-demand bot setup: registers the Cyber-Chill v3.0 command menu,
 * descriptions, and webhook (respecting both DB-saved and env-configured secrets).
 * Invoked automatically after every Vercel deploy: https://<site>/api/cron/setup?key=<CRON_SECRET>
 */
export const Route = createFileRoute("/api/cron/setup")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const secret = process.env.CRON_SECRET?.trim();
        if (!secret || url.searchParams.get("key") !== secret) return new Response("forbidden", { status: 403 });
        const { TELEGRAM_BOT_COMMANDS, resolveTelegramRuntimeConfig, tgCall } = await import("@/lib/telegram.server");
        const cfg = await resolveTelegramRuntimeConfig();
        const commands = [
          ...TELEGRAM_BOT_COMMANDS,
          { command: "undo", description: "↩️ ยกเลิกบิลขายแชทล่าสุด & คืนสต๊อก" },
          { command: "login", description: "🔐 เชื่อมต่อแชทด้วยรหัส PIN พนักงาน" },
        ];
        const out: Record<string, boolean> = {
          commands: await tgCall("setMyCommands", { commands }),
          description: await tgCall("setMyDescription", {
            description:
              "🐆 JAGUAR SPK · Cyber-Chill Bot v3.0 — ขายด่วน 1 แตะ · อ่านสลิป AI OCR · เช็กเก๊ะ/กะ · เช็กแต้ม VIP 10+1 · ซิงก์หลังบ้าน 2 ทางแบบเรียลไทม์",
          }),
          shortDescription: await tgCall("setMyShortDescription", {
            short_description: "🐆 ศูนย์บัญชาการ JAGUAR SPK Cyber-Chill v3.0 (ซิงก์หลังบ้าน 2 ทาง)",
          }),
        };
        const hook = cfg.webhookSecret;
        out.webhook = await tgCall("setWebhook", {
          url: `${url.origin}/api/telegram`,
          allowed_updates: ["message", "callback_query"],
          ...(hook ? { secret_token: hook } : {}),
        });
        return new Response(JSON.stringify(out), { headers: { "content-type": "application/json" } });
      },
    },
  },
});
