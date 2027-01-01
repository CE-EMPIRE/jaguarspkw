/**
 * Server-only Staff & Owner PIN Authorization.
 *
 * Security model:
 *  - Compares entered PIN against OWNER_PIN and STAFF_PIN (server-only env vars,
 *    never exposed to the client) using constant-time SHA-256 + timingSafeEqual.
 *  - No per-user accounts or Better Auth sessions are used for staff/owner login.
 *  - Issues an HMAC-SHA256 signed token `role.expiresAt.sig` stored in a Secure,
 *    HttpOnly, SameSite=Lax cookie (`jg_staff_auth`), AND returned for preview-iframe
 *    fallback compatibility.
 *  - Failed attempts are IP rate-limited (5 failures / 15 min) with a generic
 *    error message so attackers cannot enumerate PINs or remaining attempts.
 *  - Every staff server action verifies via `assertStaff()` and every owner-only
 *    server action verifies via `assertOwner()` on the server.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { getCookie, setCookie } from "@tanstack/react-start/server";
import { dbSource, getSql } from "./db.ts";
import { clearFailures, clientIp, isThrottled, recordFailure, type ThrottleKey } from "./login-throttle.server.ts";

export const PREVIEW_PIN = "2468";
export const STAFF_COOKIE_NAME = "jg_staff_auth";
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12-hour shift
const MAX_FAILURES = 5;
/** Per account, across all addresses. Above MAX_FAILURES so one bad device cannot lock out the others. */
const MAX_ACCOUNT_FAILURES = 15;

export type StaffRole = "staff" | "owner";

export class StaffError extends Error {
  public code: "not_configured" | "bad_pin" | "locked" | "expired" | "forbidden";

  constructor(
    message: string,
    code: "not_configured" | "bad_pin" | "locked" | "expired" | "forbidden",
  ) {
    super(message);
    this.code = code;
  }
}

function isPreview() {
  return dbSource === "pglite" && !process.env.VERCEL;
}

export function staffPin(): string | null {
  const pin = process.env.STAFF_PIN?.trim();
  if (pin && /^\d{4,12}$/.test(pin)) return pin;
  return isPreview() ? PREVIEW_PIN : null;
}

export function hasExplicitOwnerPin(): boolean {
  const pin = process.env.OWNER_PIN?.trim();
  return Boolean(pin && /^\d{4,12}$/.test(pin));
}

export function ownerPin(): string | null {
  const pin = process.env.OWNER_PIN?.trim();
  if (pin && /^\d{4,12}$/.test(pin)) return pin;
  // Single-PIN shop or preview mode: when no separate OWNER_PIN is configured,
  // the single configured PIN grants full owner/menu-management permissions.
  return staffPin();
}

export function staffMode() {
  const configured = staffPin() !== null || hasExplicitOwnerPin();
  const usingPreviewPin = configured && !process.env.STAFF_PIN && !process.env.OWNER_PIN && isPreview();
  return { configured, previewPin: usingPreviewPin ? PREVIEW_PIN : null };
}

function pinFor(role: string) {
  return role === "owner" ? ownerPin() : role === "staff" ? staffPin() : null;
}

function key(pin: string) {
  const salt = process.env.BETTER_AUTH_SECRET ?? "jaguar-spk-preview";
  return createHash("sha256").update(`${pin}|${salt}|staff`).digest();
}

function sign(pin: string, payload: string) {
  return createHmac("sha256", key(pin)).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Constant-time PIN comparison via fixed-length SHA-256 digests + timingSafeEqual. */
function constantTimePinMatch(input: string, target: string | null): boolean {
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(target ?? "__unset_pin_sentinel__").digest();
  const eq = timingSafeEqual(a, b);
  return target !== null && eq;
}

export function writeStaffAuthCookie(token: string, expiresAt: number) {
  try {
    const maxAge = Math.max(1, Math.floor((expiresAt - Date.now()) / 1000));
    setCookie(STAFF_COOKIE_NAME, token, {
      path: "/",
      httpOnly: true,
      secure: Boolean(process.env.VERCEL || process.env.NODE_ENV === "production"),
      sameSite: "lax",
      maxAge,
    });
  } catch {
    /* non-HTTP context (e.g. Telegram webhook) */
  }
}

export function clearStaffAuthCookie() {
  try {
    setCookie(STAFF_COOKIE_NAME, "", {
      path: "/",
      httpOnly: true,
      secure: Boolean(process.env.VERCEL || process.env.NODE_ENV === "production"),
      sameSite: "lax",
      maxAge: 0,
    });
  } catch {
    /* ignore */
  }
}

export function readStaffCookieToken(): string | undefined {
  try {
    return getCookie(STAFF_COOKIE_NAME) ?? undefined;
  } catch {
    return undefined;
  }
}

export async function loginStaff(pinInput: string): Promise<{ token: string; expiresAt: number; role: StaffRole }> {
  const sPin = staffPin();
  const oPin = ownerPin();
  if (!sPin && !oPin) throw new StaffError("ยังไม่ได้ตั้งรหัส PIN ในระบบ", "not_configured");

  const sql = await getSql();
  const keys: ThrottleKey[] = [
    { key: clientIp(), max: MAX_FAILURES },
    { key: "staff:shared-pin", max: MAX_ACCOUNT_FAILURES },
  ];
  if (await isThrottled(sql, keys)) {
    throw new StaffError("ใส่รหัสผิดเกินกำหนด กรุณารอสักครู่แล้วลองใหม่", "locked");
  }

  // Evaluate BOTH constant-time comparisons every time so timing never leaks which PIN is set
  const matchOwner = constantTimePinMatch(pinInput, oPin);
  const matchStaff = constantTimePinMatch(pinInput, sPin);
  const role: StaffRole | null = matchOwner ? "owner" : matchStaff ? "staff" : null;

  if (!role) {
    await recordFailure(sql, keys);
    // Generic error message (never reveals remaining attempts or whether owner vs staff failed)
    throw new StaffError("รหัส PIN ไม่ถูกต้อง", "bad_pin");
  }

  for (const { key } of keys) await clearFailures(sql, key);
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = `${role}.${exp}`;
  const token = `${payload}.${sign(pinFor(role)!, payload)}`;
  writeStaffAuthCookie(token, exp);
  return { token, expiresAt: exp, role };
}

export function verifyStaffToken(explicitToken?: string): { role: StaffRole; expiresAt: number; token: string } | null {
  const raw = readStaffCookieToken() || explicitToken;
  if (!raw) return null;
  const accountSession = verifyAccountTokenSync(raw);
  if (accountSession) {
    return { role: accountSession.role, expiresAt: accountSession.expiresAt, token: accountSession.token };
  }
  if (!staffPin() && !ownerPin()) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const role = parts[0] === "owner" || parts[0] === "staff" ? parts[0] : null;
  const pin = role ? pinFor(role) : null;
  if (!role || !pin) return null;
  const exp = Number(parts[1]);
  const payload = `${role}.${parts[1]}`;
  if (!Number.isFinite(exp) || exp < Date.now() || !safeEqual(parts[2], sign(pin, payload))) {
    return null;
  }
  return { role, expiresAt: exp, token: raw };
}

/**
 * Require a valid `staff` OR `owner` session (from signed HttpOnly cookie or explicit token).
 * Personal accounts are re-read from the DB, so deactivating or demoting one applies at once.
 */
export async function assertStaff(token?: string): Promise<StaffRole> {
  const verified = verifyStaffToken(token);
  if (!verified) {
    if (!staffPin() && !ownerPin()) throw new StaffError("ยังไม่ได้ตั้งรหัส PIN ในระบบ", "not_configured");
    throw new StaffError("กรุณาใส่ PIN ใหม่", "expired");
  }
  if (isAccountToken(verified.token)) {
    const fresh = await freshAccountSession(verified);
    if (!fresh?.active) throw new StaffError("บัญชีนี้ถูกปิดใช้งาน กรุณาติดต่อเจ้าของร้าน", "expired");
    return fresh.role;
  }
  return verified.role;
}

/** In single-PIN mode (no separate OWNER_PIN), upgrade an existing `staff.` cookie to `owner.` seamlessly. */
export function upgradeSinglePinSessionIfNeeded(
  session: { role: StaffRole; expiresAt: number; token: string } | null,
): { role: StaffRole; expiresAt: number; token: string } | null {
  if (!session || session.role === "owner" || hasExplicitOwnerPin() || isAccountToken(session.token)) return session;
  const oPin = ownerPin();
  if (!oPin) return session;
  const payload = `owner.${session.expiresAt}`;
  const token = `${payload}.${sign(oPin, payload)}`;
  writeStaffAuthCookie(token, session.expiresAt);
  return { role: "owner", expiresAt: session.expiresAt, token };
}

/**
 * Require a verified `owner` session on the server. A `staff` personal account is always
 * rejected; only a shared-PIN session in a shop with a single PIN counts as the owner.
 */
export async function assertOwner(token?: string): Promise<"owner"> {
  const role = await assertStaff(token);
  const sharedSinglePin = !hasExplicitOwnerPin() && !isAccountToken(verifyStaffToken(token)?.token);
  if (role !== "owner" && !sharedSinglePin) {
    throw new StaffError("เฉพาะเจ้าของร้าน (Owner) เท่านั้น", "forbidden");
  }
  return "owner";
}

// ─────────────────────────────────────────────────────────────────────────────
// Per-person staff accounts (name + PIN, owner-managed via /staff-accounts).
//
// Security model:
//  - Each account row stores only a salted SHA-256 PIN hash (never the PIN).
//  - Account sessions use a distinct token shape `a.<id>.<o|s>.<exp>.<sig>`
//    signed with HMAC-SHA256 over BETTER_AUTH_SECRET, so every existing
//    `assertStaff()` / `assertOwner()` call site keeps working unchanged.
//  - Account active/role changes are re-checked against the DB by every
//    `assertStaff()` / `assertOwner()`, so a deactivated account stops at once.
//  - Login rate limiting: 5 fails per address and 15 per account name in 15 min.
// ─────────────────────────────────────────────────────────────────────────────

const ACCOUNT_TOKEN_PREFIX = "a";

function accountTokenKey() {
  const salt = process.env.BETTER_AUTH_SECRET ?? "jaguar-spk-preview";
  return createHash("sha256").update(`${salt}|staff-account`).digest();
}

function accountHashPin(pin: string): string {
  const salt = process.env.BETTER_AUTH_SECRET ?? "jaguar-spk-preview";
  return createHash("sha256").update(`${pin}|${salt}|staff-account`).digest("hex");
}

function constantTimeHashMatch(pin: string, storedHash: string): boolean {
  // Must use the same salted hash that account creation stores.
  const a = Buffer.from(accountHashPin(pin), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function normalizeAccountName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().replace(/\s+/g, " ").slice(0, 40);
  return name.length >= 2 ? name : null;
}

export function isValidAccountPin(pin: unknown): pin is string {
  return typeof pin === "string" && /^\d{4,12}$/.test(pin);
}

export async function staffAccountsCount(): Promise<number> {
  const sql = await getSql();
  const [{ n }] = await sql<{ n: number }>`select count(*)::int as n from staff_accounts`;
  return n;
}

/** True once at least one staff account exists (per-person login takes over from env PINs). */
export async function staffAccountsMode(): Promise<boolean> {
  try {
    return (await staffAccountsCount()) > 0;
  } catch {
    return false;
  }
}

export function isAccountToken(token: string | null | undefined): boolean {
  return typeof token === "string" && token.startsWith(`${ACCOUNT_TOKEN_PREFIX}.`);
}

function signAccountToken(accountId: number, role: StaffRole, exp: number): string {
  const payload = `${ACCOUNT_TOKEN_PREFIX}.${accountId}.${role === "owner" ? "o" : "s"}.${exp}`;
  return createHmac("sha256", accountTokenKey()).update(payload).digest("base64url");
}

function issueAccountToken(accountId: number, role: StaffRole, exp: number): string {
  return `${ACCOUNT_TOKEN_PREFIX}.${accountId}.${role === "owner" ? "o" : "s"}.${exp}.${signAccountToken(accountId, role, exp)}`;
}

/** Crypto-only sync verification for account tokens (DB freshness is checked separately). */
function verifyAccountTokenSync(raw: string): { role: StaffRole; accountId: number; expiresAt: number; token: string } | null {
  const parts = raw.split(".");
  if (parts.length !== 5 || parts[0] !== ACCOUNT_TOKEN_PREFIX) return null;
  const accountId = Number(parts[1]);
  const role: StaffRole | null = parts[2] === "o" ? "owner" : parts[2] === "s" ? "staff" : null;
  const exp = Number(parts[3]);
  if (!Number.isInteger(accountId) || accountId <= 0 || !role) return null;
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  if (!safeEqual(parts[4], signAccountToken(accountId, role, exp))) return null;
  return { role, accountId, expiresAt: exp, token: raw };
}

/** Fresh DB check for an account session: is the account still active, and what is its current role/name? */
export async function freshAccountSession(
  session: { role: StaffRole; token: string },
): Promise<{ accountId: number; name: string; role: StaffRole; active: boolean } | null> {
  const verified = verifyAccountTokenSync(session.token);
  if (!verified) return null;
  const sql = await getSql();
  const rows = await sql<{ accountId: number; name: string; role: StaffRole; active: boolean }>`
    select id as "accountId", name, role, active from staff_accounts where id = ${verified.accountId} limit 1`;
  return rows[0] ?? null;
}

/** Name to record against an edit: the personal account, or the shared PIN's role. */
export async function staffActor(token?: string): Promise<string> {
  const session = verifyStaffToken(token);
  const account = session && (await freshAccountSession(session));
  return account?.name ?? (session?.role === "owner" ? "เจ้าของร้าน (PIN ร่วม)" : "พนักงาน (PIN ร่วม)");
}

export type StaffAccountRow = {
  id: number;
  name: string;
  role: StaffRole;
  active: boolean;
  created_at: string;
  updated_at: string;
};

async function accountFailureGuard(name: string) {
  const sql = await getSql();
  const keys: ThrottleKey[] = [
    { key: clientIp(), max: MAX_FAILURES },
    { key: `staff:${name.toLowerCase()}`, max: MAX_ACCOUNT_FAILURES },
  ];
  if (await isThrottled(sql, keys)) {
    throw new StaffError("ใส่รหัสผิดเกินกำหนด กรุณารอสักครู่แล้วลองใหม่", "locked");
  }
  return { sql, keys };
}

/** Login with a personal account (name + PIN). Used once any account exists. */
export async function loginStaffAccount(
  nameInput: string,
  pin: string,
): Promise<{ token: string; expiresAt: number; role: StaffRole; name: string; accountId: number }> {
  const name = normalizeAccountName(nameInput);
  if (!name) throw new StaffError("กรุณาระบุชื่อผู้ใช้ (อย่างน้อย 2 ตัวอักษร)", "bad_pin");
  if (!isValidAccountPin(pin)) throw new StaffError("รหัส PIN ไม่ถูกต้อง", "bad_pin");
  const { sql, keys } = await accountFailureGuard(name);
  const rows = await sql<{ id: number; name: string; pin_hash: string; role: StaffRole; active: boolean }>`
    select id, name, pin_hash, role, active from staff_accounts
    where lower(name) = lower(${name}) limit 1`;
  const account = rows[0] ?? null;
  const match = account ? constantTimeHashMatch(pin, account.pin_hash) : false;
  if (!account || !match || !account.active) {
    await recordFailure(sql, keys);
    // Generic message: never reveals whether the name or the PIN was wrong.
    throw new StaffError("ชื่อผู้ใช้หรือรหัส PIN ไม่ถูกต้อง", "bad_pin");
  }
  for (const { key } of keys) await clearFailures(sql, key);
  const exp = Date.now() + TOKEN_TTL_MS;
  const token = issueAccountToken(account.id, account.role, exp);
  writeStaffAuthCookie(token, exp);
  return { token, expiresAt: exp, role: account.role, name: account.name, accountId: account.id };
}

/**
 * First-run bootstrap: when no account exists yet, the first name+PIN login
 * becomes the owner account. Single-statement atomic guard so two concurrent
 * claims can never both succeed.
 */
export async function claimFirstOwnerAccount(
  nameInput: string,
  pin: string,
): Promise<{ token: string; expiresAt: number; role: StaffRole; name: string; accountId: number }> {
  const name = normalizeAccountName(nameInput);
  if (!name) throw new StaffError("กรุณาระบุชื่อผู้ใช้ (อย่างน้อย 2 ตัวอักษร)", "bad_pin");
  if (!isValidAccountPin(pin)) throw new StaffError("รหัส PIN ไม่ถูกต้อง", "bad_pin");
  const { sql, keys } = await accountFailureGuard(name);
  const hash = accountHashPin(pin);
  const rows = await sql<{ id: number; name: string }>`
    insert into staff_accounts (name, pin_hash, role)
    select ${name}, ${hash}, 'owner'
    where not exists (select 1 from staff_accounts)
    returning id, name`;
  const row = rows[0] ?? null;
  if (!row) {
    await recordFailure(sql, keys);
    throw new StaffError("ระบบมีบัญชีเจ้าของแล้ว กรุณาล็อกอินด้วยบัญชีของคุณ", "bad_pin");
  }
  for (const { key } of keys) await clearFailures(sql, key);
  const exp = Date.now() + TOKEN_TTL_MS;
  const token = issueAccountToken(row.id, "owner", exp);
  writeStaffAuthCookie(token, exp);
  return { token, expiresAt: exp, role: "owner", name: row.name, accountId: row.id };
}

/** Owner-only guard for the /staff-accounts admin API: crypto verify + fresh DB check. */
export async function requireOwnerAccountSession(): Promise<{ role: "owner"; expiresAt: number; token: string }> {
  const session = verifyStaffToken();
  if (!session || session.role !== "owner") {
    throw new StaffError("เฉพาะเจ้าของร้าน (Owner) เท่านั้น", "forbidden");
  }
  if (isAccountToken(session.token)) {
    const fresh = await freshAccountSession(session);
    if (!fresh || !fresh.active || fresh.role !== "owner") {
      throw new StaffError("เซสชันไม่ถูกต้อง กรุณาล็อกอินใหม่", "expired");
    }
  }
  return { role: "owner", expiresAt: session.expiresAt, token: session.token };
}

export async function listStaffAccounts(): Promise<StaffAccountRow[]> {
  const sql = await getSql();
  return sql<StaffAccountRow>`select id, name, role, active, created_at, updated_at
    from staff_accounts order by active desc, role asc, name asc`;
}

export async function createStaffAccount(
  nameInput: unknown,
  pin: unknown,
  roleInput: unknown,
): Promise<StaffAccountRow> {
  const name = normalizeAccountName(nameInput);
  if (!name) throw new StaffError("ชื่อผู้ใช้ต้องมีความยาว 2-40 ตัวอักษร", "bad_pin");
  if (!isValidAccountPin(pin)) throw new StaffError("รหัส PIN ต้องเป็นตัวเลข 4-12 หลัก", "bad_pin");
  const role: StaffRole = roleInput === "owner" ? "owner" : "staff";
  const sql = await getSql();
  const dupe = await sql<{ n: number }>`select count(*)::int as n from staff_accounts where lower(name) = lower(${name})`;
  if ((dupe[0]?.n ?? 0) > 0) throw new StaffError("มีชื่อผู้ใช้นี้อยู่แล้ว", "bad_pin");
  const rows = await sql<StaffAccountRow>`
    insert into staff_accounts (name, pin_hash, role) values (${name}, ${accountHashPin(pin)}, ${role})
    returning id, name, role, active, created_at, updated_at`;
  return rows[0];
}

export async function updateStaffAccount(
  idInput: unknown,
  patch: { pin?: unknown; role?: unknown; active?: unknown },
): Promise<StaffAccountRow> {
  const id = Number(idInput);
  if (!Number.isInteger(id) || id <= 0) throw new StaffError("ไม่พบบัญชีผู้ใช้", "bad_pin");
  const sql = await getSql();
  const currentRows = await sql<{ id: number; name: string; role: StaffRole; active: boolean; pin_hash: string }>`
    select id, name, role, active, pin_hash from staff_accounts where id = ${id} limit 1`;
  const current = currentRows[0] ?? null;
  if (!current) throw new StaffError("ไม่พบบัญชีผู้ใช้", "bad_pin");

  const nextRole: StaffRole = patch.role === "owner" ? "owner" : patch.role === "staff" ? "staff" : current.role;
  const nextActive = typeof patch.active === "boolean" ? patch.active : current.active;
  if (current.role === "owner" && (nextRole !== "owner" || !nextActive)) {
    const [{ n }] = await sql<{ n: number }>`
      select count(*)::int as n from staff_accounts
      where role = 'owner' and active and id <> ${id}`;
    if (n <= 0) {
      throw new StaffError("ต้องเหลือบัญชีเจ้าของที่เปิดใช้งานอย่างน้อย 1 บัญชี", "forbidden");
    }
  }
  const nextHash = isValidAccountPin(patch.pin) ? accountHashPin(patch.pin) : current.pin_hash;
  const rows = await sql<StaffAccountRow>`
    update staff_accounts
    set pin_hash = ${nextHash}, role = ${nextRole}, active = ${nextActive}, updated_at = now()
    where id = ${id}
    returning id, name, role, active, created_at, updated_at`;
  return rows[0];
}
