import { createFileRoute } from "@tanstack/react-router";
import {
  StaffError,
  claimFirstOwnerAccount,
  clearStaffAuthCookie,
  freshAccountSession,
  isAccountToken,
  loginStaff,
  loginStaffAccount,
  staffAccountsCount,
  staffMode,
  upgradeSinglePinSessionIfNeeded,
  verifyStaffToken,
} from "@/lib/staff.server";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

/**
 * Dedicated Staff / Owner PIN Server Route (`/api/staff-pin`):
 *  - GET: returns configured mode (env PINs and/or per-person accounts) + active
 *    session from the signed HttpOnly cookie (if any). Account sessions are
 *    re-checked against the DB here, so a deactivated account is logged out on
 *    the gate's next focus poll.
 *  - POST `{ pin, name? }`:
 *      accounts exist      → per-person login (name + PIN)
 *      no accounts + name   → first login becomes the owner account (bootstrap)
 *      no accounts, no name→ legacy env-PIN login (STAFF_PIN / OWNER_PIN)
 *  - DELETE: clears the HttpOnly cookie on lock/logout
 */
export const Route = createFileRoute("/api/staff-pin")({
  server: {
    handlers: {
      GET: async () => {
        const mode = staffMode();
        let accountCount = 0;
        try {
          accountCount = await staffAccountsCount();
        } catch {
          accountCount = 0;
        }
        const accountsMode = accountCount > 0;
        const needsFirstAccount = accountCount === 0;
        let session = upgradeSinglePinSessionIfNeeded(verifyStaffToken());
        let name: string | null = null;
        if (session && isAccountToken(session.token) && accountsMode) {
          const fresh = await freshAccountSession(session);
          if (!fresh || !fresh.active) {
            clearStaffAuthCookie();
            session = null;
          } else {
            name = fresh.name;
            session = { role: fresh.role, expiresAt: session.expiresAt, token: session.token };
          }
        }
        return json({
          ...mode,
          configured: mode.configured || accountsMode || needsFirstAccount,
          accountsMode,
          needsFirstAccount,
          authenticated: Boolean(session),
          role: session?.role ?? null,
          name,
          expiresAt: session?.expiresAt ?? null,
          token: session?.token ?? null,
        });
      },
      POST: async ({ request }) => {
        let body: { pin?: unknown; name?: unknown };
        try {
          body = (await request.json()) as { pin?: unknown; name?: unknown };
        } catch {
          return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
        }
        const pin = String(body?.pin ?? "").trim();
        const name = typeof body?.name === "string" ? body.name.trim() : "";
        if (!/^\d{4,12}$/.test(pin)) {
          return json({ error: "รหัส PIN ไม่ถูกต้อง" }, 401);
        }
        let accountsMode = false;
        try {
          accountsMode = (await staffAccountsCount()) > 0;
        } catch {
          accountsMode = false;
        }
        try {
          if (accountsMode) {
            if (!name) return json({ error: "กรุณาระบุชื่อผู้ใช้" }, 400);
            const res = await loginStaffAccount(name, pin);
            return json({ ok: true, role: res.role, name: res.name, expiresAt: res.expiresAt, token: res.token });
          }
          if (name) {
            const res = await claimFirstOwnerAccount(name, pin);
            return json({ ok: true, role: res.role, name: res.name, expiresAt: res.expiresAt, token: res.token });
          }
          const res = await loginStaff(pin);
          return json({ ok: true, role: res.role, expiresAt: res.expiresAt, token: res.token });
        } catch (e) {
          if (e instanceof StaffError) {
            const status = e.code === "locked" ? 429 : e.code === "not_configured" ? 503 : 401;
            return json({ error: e.message }, status);
          }
          return json({ error: "รหัส PIN ไม่ถูกต้อง" }, 401);
        }
      },
      DELETE: async () => {
        clearStaffAuthCookie();
        return json({ ok: true });
      },
    },
  },
});
