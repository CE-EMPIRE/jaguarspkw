import type { Sql } from "./db.ts";
import { withTransaction } from "./sql-tx.ts";

/** Keys come from the browser, so accept only the shape `createRequestKey` makes. */
export function parseRequestKey(raw: unknown): string | null {
  return typeof raw === "string" && /^[\w-]{8,64}$/.test(raw) ? raw : null;
}

/**
 * Run `fn` once per `key` and give every repeat the first result. Call it inside a transaction:
 * a second request with the same key waits for the first, and a failed attempt leaves no trace.
 * Without a key (a page opened before this shipped) it just runs.
 */
export async function runOnce<T>(
  tx: Sql,
  key: string | null,
  kind: string,
  fn: () => Promise<T>,
): Promise<{ value: T; replayed: boolean }> {
  if (!key) return { value: await fn(), replayed: false };
  const claimed = await tx<{ key: string }>`
    insert into request_results (key, kind) values (${key}, ${kind})
    on conflict (key) do nothing returning key`;
  if (!claimed[0]) {
    const [row] = await tx<{ kind: string; result: string | null }>`
      select kind, result from request_results where key = ${key}`;
    if (row?.kind !== kind || row.result === null) throw new Error("คำขอซ้ำไม่ถูกต้อง กรุณารีเฟรชหน้าแล้วลองใหม่");
    return { value: JSON.parse(row.result) as T, replayed: true };
  }
  const value = await fn();
  await tx`update request_results set result = ${JSON.stringify(value)} where key = ${key}`;
  await tx`delete from request_results where created_at < now() - interval '7 days'`;
  return { value, replayed: false };
}

/** `runOnce` in its own transaction: everything `fn` writes is saved once, or not at all. */
export function saveOnce<T>(sql: Sql, key: string | null, kind: string, fn: (tx: Sql) => Promise<T>) {
  return withTransaction(sql, (tx) => runOnce(tx, key, kind, () => fn(tx)));
}
