import { createFileRoute } from "@tanstack/react-router";
import {
  StaffError,
  requireOwnerAccountSession,
} from "@/lib/staff.server";
import {
  PipedreamError,
  createConnectToken,
  deleteConnectedAccount,
  listConnectedAccounts,
  pipedreamEnabled,
} from "@/lib/pipedream.server";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

function statusOf(e: unknown): number {
  if (e instanceof PipedreamError) return e.status;
  if (e instanceof StaffError) {
    if (e.code === "forbidden") return 403;
    if (e.code === "expired") return 401;
    if (e.code === "locked") return 429;
  }
  return 400;
}

/** Owner-only Pipedream Connect endpoints (/api/pipedream): GET accounts, POST connect token, DELETE account. */
export const Route = createFileRoute("/api/pipedream")({
  server: {
    handlers: {
      GET: async () => {
        try {
          await requireOwnerAccountSession();
          if (!pipedreamEnabled()) {
            return json({ error: "ยังไม่ได้ตั้งค่า PIPEDREAM_CLIENT_ID / PIPEDREAM_CLIENT_SECRET" }, 503);
          }
          return json({ ok: true, accounts: await listConnectedAccounts() });
        } catch (e) {
          if (e instanceof StaffError || e instanceof PipedreamError) {
            return json({ error: e.message }, statusOf(e));
          }
          return json({ error: "เกิดข้อผิดพลาด" }, 500);
        }
      },
      POST: async () => {
        try {
          await requireOwnerAccountSession();
          const result = await createConnectToken();
          return json({ ok: true, ...result });
        } catch (e) {
          if (e instanceof StaffError || e instanceof PipedreamError) {
            return json({ error: e.message }, statusOf(e));
          }
          return json({ error: "เกิดข้อผิดพลาด" }, 500);
        }
      },
      DELETE: async ({ request }) => {
        try {
          await requireOwnerAccountSession();
          let body: Record<string, unknown> = {};
          try {
            body = (await request.json()) as Record<string, unknown>;
          } catch {
            return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
          }
          const id = typeof body?.id === "string" ? body.id : "";
          if (!id) return json({ error: "ต้องระบุ id ของบัญชี" }, 400);
          await deleteConnectedAccount(id);
          return json({ ok: true });
        } catch (e) {
          if (e instanceof StaffError || e instanceof PipedreamError) {
            return json({ error: e.message }, statusOf(e));
          }
          return json({ error: "เกิดข้อผิดพลาด" }, 500);
        }
      },
    },
  },
});
