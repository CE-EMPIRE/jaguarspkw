/**
 * Server-only brute-force guard shared by staff and member login.
 * Failures live in `staff_pin_failures`; its `ip` column holds the throttle key.
 * Each login is counted per network address AND per account, so changing
 * address does not give unlimited guesses at one account.
 */
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import type { Sql } from "./db.ts";

export const LOCK_MINUTES = 15;

export type ThrottleKey = { key: string; max: number };

/**
 * Prefer the address set by the edge: Cloudflare (in front of Render) overwrites
 * `cf-connecting-ip`, while the first `x-forwarded-for` entry is sent by the client.
 */
export function clientIp(): string {
  try {
    return getRequestHeader("cf-connecting-ip")?.trim() || getRequestIP({ xForwardedFor: true }) || "unknown";
  } catch {
    return "unknown";
  }
}

export async function isThrottled(sql: Sql, keys: readonly ThrottleKey[]): Promise<boolean> {
  for (const { key, max } of keys) {
    const [{ n }] = await sql<{ n: number }>`
      select count(*)::int as n from staff_pin_failures
      where ip = ${key} and created_at > now() - make_interval(mins => ${LOCK_MINUTES})`;
    if (n >= max) return true;
  }
  return false;
}

export async function recordFailure(sql: Sql, keys: readonly ThrottleKey[]): Promise<void> {
  for (const { key } of keys) await sql`insert into staff_pin_failures (ip) values (${key})`;
  void sql`delete from staff_pin_failures where created_at < now() - interval '1 day'`.catch(() => {});
}

export async function clearFailures(sql: Sql, key: string): Promise<void> {
  await sql`delete from staff_pin_failures where ip = ${key}`;
}
