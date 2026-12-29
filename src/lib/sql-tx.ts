import type { Sql } from "./db.ts";

type TxExecutor = <T>(fn: (tx: Sql) => Promise<T>) => Promise<T>;

// Kept on the handle itself: the shared pool outlives this module when the dev server reloads it.
const OPEN = Symbol.for("jaguar.sql.open-tx");
const ROOT = Symbol.for("jaguar.sql.root");
type Handle = Sql & { [OPEN]?: TxExecutor; [ROOT]?: Sql };

/** Teach `withTransaction` how to open a transaction for this handle. */
export function setTxExecutor(sql: Sql, open: TxExecutor): void {
  (sql as Handle)[OPEN] = (fn) =>
    open((tx: Handle) => {
      // Inside a transaction, nested calls join it instead of opening another one.
      tx[OPEN] = (inner) => inner(tx);
      tx[ROOT] = sql;
      return fn(tx);
    });
}

/**
 * Run `fn` inside a single database transaction bound to one connection.
 * All queries must use the provided `tx` handle: the outer `sql` would escape it.
 */
export async function withTransaction<T>(sql: Sql, fn: (tx: Sql) => Promise<T>): Promise<T> {
  const open = (sql as Handle)[OPEN];
  if (!open) throw new Error("withTransaction: Sql handle does not support transactions");
  return open(fn);
}

/** True when a one-time schema check already ran for this handle, or for the one its transaction came from. */
export function schemaReady(done: WeakSet<object>, sql: Sql): boolean {
  return done.has(sql) || done.has((sql as Handle)[ROOT] ?? sql);
}
