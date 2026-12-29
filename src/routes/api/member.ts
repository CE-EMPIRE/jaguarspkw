import { createCipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth/server";
import { getSql } from "@/lib/db";
import {
  LOCK_MINUTES,
  clearFailures,
  clientIp,
  isThrottled,
  recordFailure,
  type ThrottleKey,
} from "@/lib/login-throttle.server";

/**
 * Member auth for JAGUAR SPK:
 *  - Sign up: phone + nickname + 6-digit PIN (no OTP)
 *  - Sign in: nickname OR phone, plus the PIN. A name or a phone number is not a secret,
 *    so neither opens a card on its own.
 */
/** Customers in the shop share one Wi-Fi address, so the per-address limit is the looser one. */
const MAX_FAILURES_PER_ADDRESS = 20;
const MAX_FAILURES_PER_MEMBER = 5;
const MEMBER_DOMAIN = "member.jaguarspk.app";
const phoneEmail = (phone: string) => `${phone}@${MEMBER_DOMAIN}`;
const pinPassword = (pin: string) => `jgpin-${pin}`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function secretKey(): Buffer {
  const s = process.env.BETTER_AUTH_SECRET ?? "jaguar-spk-member-secret";
  return createHash("sha256").update(`jg-member-v1|${s}`).digest();
}

function hashPin(pin: string): string {
  return createHmac("sha256", secretKey()).update(pin).digest("hex");
}

function encryptPin(pin: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const enc = Buffer.concat([cipher.update(pin, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

let ensured = false;
async function ensureQuickTable() {
  if (ensured) return;
  const sql = await getSql();
  await sql`
    create table if not exists member_quick_keys (
      user_id text primary key references "user" ("id") on delete cascade,
      phone text not null unique,
      nickname_lower text not null unique,
      pin_hash text not null,
      pin_cipher text not null,
      created_at timestamptz not null default now()
    )`;
  ensured = true;
}

function cleanPhone(v: unknown): string | null {
  const d = String(v ?? "").replace(/\D/g, "");
  const p = d.startsWith("66") && d.length === 11 ? `0${d.slice(2)}` : d;
  return /^0\d{9}$/.test(p) ? p : null;
}
function cleanNick(v: unknown): string | null {
  const n = String(v ?? "").trim().replace(/\s+/g, " ");
  return n.length >= 1 && n.length <= 30 ? n : null;
}
function cleanPin(v: unknown): string | null {
  const p = String(v ?? "").trim();
  return /^\d{6}$/.test(p) ? p : null;
}

async function nickTaken(nick: string): Promise<boolean> {
  const sql = await getSql();
  const rows = await sql<{ n: number }>`
    select 1 as n from "user" where lower(name) = lower(${nick}) and email like ${"%@" + MEMBER_DOMAIN} limit 1`;
  return rows.length > 0;
}

async function saveQuickKey(phone: string, nick: string, pin: string) {
  await ensureQuickTable();
  const sql = await getSql();
  const email = phoneEmail(phone);
  const u = await sql<{ id: string }>`select id from "user" where email = ${email} limit 1`;
  if (!u[0]) return;
  const pHash = hashPin(pin);
  const pCipher = encryptPin(pin);
  await sql`
    insert into member_quick_keys (user_id, phone, nickname_lower, pin_hash, pin_cipher)
    values (${u[0].id}, ${phone}, ${nick.toLowerCase()}, ${pHash}, ${pCipher})
    on conflict (user_id) do update set
      phone = excluded.phone,
      nickname_lower = excluded.nickname_lower,
      pin_hash = excluded.pin_hash,
      pin_cipher = excluded.pin_cipher`;
}

async function handle(request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  }

  // ── SIGN UP (Phone + Nickname + 6-digit PIN) ──
  if (body.action === "signup") {
    const phone = cleanPhone(body.phone);
    const nick = cleanNick(body.nickname);
    const pin = cleanPin(body.pin);
    if (!phone) return json({ error: "เบอร์โทรต้องเป็น 10 หลัก เช่น 0812345678" }, 400);
    if (!nick) return json({ error: "กรอกชื่อเล่น (ไม่เกิน 30 ตัวอักษร)" }, 400);
    if (/^\d+$/.test(nick)) return json({ error: "ชื่อเล่นต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน" }, 400);
    if (!pin) return json({ error: "รหัส PIN ต้องเป็นตัวเลข 6 หลัก" }, 400);
    if (await nickTaken(nick)) {
      return json({ error: "ชื่อเล่นนี้มีคนใช้แล้ว ลองเติมตัวอักษร เช่น ต้น2 หรือ ต้นบางพลี" }, 409);
    }
    try {
      const res = await auth.api.signUpEmail({
        body: { email: phoneEmail(phone), password: pinPassword(pin), name: nick },
        headers: request.headers,
        asResponse: true,
      });
      if (res.ok) {
        await saveQuickKey(phone, nick, pin).catch(() => {});
      }
      return res;
    } catch {
      return json({ error: "สมัครไม่สำเร็จ ลองใหม่อีกครั้ง" }, 400);
    }
  }

  // ── SIGN IN (Phone OR Nickname, always together with the 6-digit PIN) ──
  if (body.action === "signin") {
    const keyRaw = String(body.key ?? body.id ?? "").trim();
    const asPhone = cleanPhone(keyRaw);
    const asNick = asPhone || /^\d+$/.test(keyRaw) ? null : cleanNick(keyRaw);
    const pin = cleanPin(body.pin);
    if (!asPhone && !asNick) return json({ error: "กรอกชื่อเล่น หรือเบอร์โทร 10 หลัก" }, 400);
    if (!pin) return json({ error: "กรอกรหัส PIN 6 หลัก", need_pin: true }, 400);

    await ensureQuickTable();
    const sql = await getSql();
    const nickLower = (asNick ?? "").toLowerCase();
    const quick = asPhone
      ? await sql<{ phone: string; email: string | null }>`
          select qk.phone, u.email
          from member_quick_keys qk
          left join "user" u on u.id = qk.user_id
          where qk.phone = ${asPhone}
          limit 1`
      : await sql<{ phone: string; email: string | null }>`
          select qk.phone, u.email
          from member_quick_keys qk
          left join "user" u on u.id = qk.user_id
          where qk.nickname_lower = ${nickLower}
          limit 1`;
    // Accounts older than member_quick_keys are found through "user" and backfilled below.
    const legacy = quick[0]
      ? []
      : asPhone
        ? await sql<{ email: string; name: string }>`
            select email, name from "user" where email = ${phoneEmail(asPhone)} limit 1`
        : await sql<{ email: string; name: string }>`
            select email, name from "user" where lower(name) = ${nickLower} and email like ${"%@" + MEMBER_DOMAIN} limit 1`;
    const loginEmail = quick[0] ? quick[0].email || phoneEmail(quick[0].phone) : (legacy[0]?.email ?? null);

    // Count by the account itself, so its phone and its nickname share one limit.
    const keys: ThrottleKey[] = [
      { key: `member-ip:${clientIp()}`, max: MAX_FAILURES_PER_ADDRESS },
      { key: `member:${loginEmail ?? asPhone ?? nickLower}`, max: MAX_FAILURES_PER_MEMBER },
    ];
    if (await isThrottled(sql, keys)) {
      return json({ error: `ใส่รหัสผิดหลายครั้ง กรุณารอ ${LOCK_MINUTES} นาทีแล้วลองใหม่` }, 429);
    }

    let res: Response | null = null;
    if (loginEmail) {
      try {
        res = await auth.api.signInEmail({
          body: { email: loginEmail, password: pinPassword(pin) },
          headers: request.headers,
          asResponse: true,
        });
      } catch {
        res = null;
      }
    }
    if (!res?.ok) {
      await recordFailure(sql, keys);
      // Same answer for an unknown member and a wrong PIN, so names cannot be probed.
      return json({ error: "ชื่อเล่น/เบอร์โทร หรือ PIN ไม่ถูกต้อง ถ้าลืม PIN ให้พนักงานตั้งใหม่ให้ที่หน้าร้าน" }, 401);
    }

    await clearFailures(sql, keys[1].key);
    if (legacy[0]) {
      const legacyPhone = legacy[0].email.split("@")[0] ?? "";
      if (/^0\d{9}$/.test(legacyPhone)) {
        await saveQuickKey(legacyPhone, legacy[0].name, pin).catch(() => {});
      }
    }
    return res;
  }

  return json({ error: "ไม่รู้จักคำสั่ง" }, 400);
}

export const Route = createFileRoute("/api/member")({
  server: { handlers: { POST: ({ request }) => handle(request) } },
});
