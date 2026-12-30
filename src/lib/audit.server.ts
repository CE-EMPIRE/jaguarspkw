import type { Sql } from "./db.ts";
import { withTransaction } from "./sql-tx.ts";

/** Run edits or deletes in one transaction and tell the audit triggers (migration 0026) who made them. */
export async function withActor<T>(sql: Sql, actor: string, fn: (tx: Sql) => Promise<T>): Promise<T> {
  return withTransaction(sql, async (tx) => {
    await tx`select set_config('jaguar.actor', ${actor.slice(0, 60)}, true)`;
    return fn(tx);
  });
}
