import { createFileRoute } from "@tanstack/react-router";
import {
  StaffError,
  createStaffAccount,
  listStaffAccounts,
  requireOwnerAccountSession,
  updateStaffAccount,
} from "@/lib/staff.server";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

function statusOf(e: StaffError): number {
  if (e.code === "forbidden") return 403;
  if (e.code === "expired") return 401;
  if (e.code === "locked") return 429;
  return 400;
}

/** Owner-only staff-account management (`/api/staff-accounts`): GET list, POST create, PATCH update. */
export const Route = createFileRoute("/api/staff-accounts")({
  server: {
    handlers: {
      GET: async () => {
        try {
          await requireOwnerAccountSession();
          return json({ ok: true, accounts: await listStaffAccounts() });
        } catch (e) {
          if (e instanceof StaffError) return json({ error: e.message }, statusOf(e));
          return json({ error: "เกิดข้อผิดพลาด" }, 500);
        }
      },
      POST: async ({ request }) => {
        try {
          await requireOwnerAccountSession();
          let body: Record<string, unknown> = {};
          try {
            body = (await request.json()) as Record<string, unknown>;
          } catch {
            return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
          }
          const account = await createStaffAccount(body?.name, body?.pin, body?.role);
          return json({ ok: true, account });
        } catch (e) {
          if (e instanceof StaffError) return json({ error: e.message }, statusOf(e));
          return json({ error: "เกิดข้อผิดพลาด" }, 500);
        }
      },
      PATCH: async ({ request }) => {
        try {
          await requireOwnerAccountSession();
          let body: Record<string, unknown> = {};
          try {
            body = (await request.json()) as Record<string, unknown>;
          } catch {
            return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
          }
          const account = await updateStaffAccount(body?.id, {
            pin: body?.pin,
            role: body?.role,
            active: typeof body?.active === "boolean" ? body.active : undefined,
          });
          return json({ ok: true, account });
        } catch (e) {
          if (e instanceof StaffError) return json({ error: e.message }, statusOf(e));
          return json({ error: "เกิดข้อผิดพลาด" }, 500);
        }
      },
    },
  },
});
