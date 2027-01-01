#!/usr/bin/env node
/**
 * One-time move of the shop's data from DATABASE_URL (old) to SHOP_DATABASE_URL (new).
 * Runs inside the Render build because the old database refuses outside connections.
 *
 *   prepare  before migrate.mjs. With no SHOP_DATABASE_URL, lifts the lock that a
 *            move left on the old database, so removing the variable rolls back.
 *   copy     after migrate.mjs. Locks the old database against writes, copies every
 *            table in one transaction, compares counts and checksums, then records
 *            the move so later builds skip it. Any failure undoes the copy, unlocks
 *            the old database and fails the build, which keeps the old site running.
 *
 * After a rollback the new database is stale: drop its `_db_move` table before
 * setting SHOP_DATABASE_URL again, so the next build copies everything afresh.
 *
 * Rows travel as JSON text, never as JS values, so numerics and microseconds survive.
 */
import pg from "pg";
import { pgPoolConfig } from "./database-url.mjs";

const SKIP = new Set(["_migrations", "_db_move"]);
const BATCH = 500;
const q = (name) => `"${name.replaceAll('"', '""')}"`;
const log = (msg) => console.log(`[move-db] ${msg}`);

async function connect(url) {
  const { connectionString, connectionTimeoutMillis, ssl } = pgPoolConfig(url);
  const client = new pg.Client({ connectionString, connectionTimeoutMillis, ssl });
  client.on("error", (err) => console.error("[move-db] connection:", err.message));
  await client.connect();
  await client.query("set timezone = 'UTC'");
  return client;
}

async function tables(client) {
  const { rows } = await client.query(
    "select tablename from pg_tables where schemaname = current_schema() order by 1",
  );
  return rows.map((r) => r.tablename).filter((t) => !SKIP.has(t));
}

async function columns(client, table) {
  const { rows } = await client.query(
    "select column_name from information_schema.columns where table_schema = current_schema() and table_name = $1 order by 1",
    [table],
  );
  return rows.map((r) => r.column_name).join(",");
}

/** Parents before children, so foreign keys hold while inserting. */
async function parentsFirst(client, names) {
  const { rows } = await client.query(
    `select c.relname as child, p.relname as parent from pg_constraint k
       join pg_class c on c.oid = k.conrelid join pg_class p on p.oid = k.confrelid
      where k.contype = 'f' and k.connamespace = current_schema()::regnamespace`,
  );
  const ordered = [];
  const visit = (name, trail = []) => {
    if (ordered.includes(name)) return;
    if (trail.includes(name)) throw new Error(`foreign key cycle at ${name}`);
    for (const r of rows)
      if (r.child === name && r.parent !== name) visit(r.parent, [...trail, name]);
    ordered.push(name);
  };
  names.forEach((name) => visit(name));
  return ordered;
}

async function fingerprint(client, table) {
  const { rows } = await client.query(
    `select count(*)::int as n, coalesce(md5(string_agg(h, '' order by h collate "C")), '') as sum
       from (select md5(to_jsonb(t)::text) as h from ${q(table)} t) s`,
  );
  return rows[0];
}

async function setLock(client, locked) {
  const { rows } = await client.query("select current_database() as db");
  await client.query("set default_transaction_read_only = off");
  await client.query(
    `alter database ${q(rows[0].db)} ${locked ? "set default_transaction_read_only = on" : "reset default_transaction_read_only"}`,
  );
  if (locked) {
    // Sessions opened before the lock could still write, so close them.
    await client.query(
      "select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and usename = current_user and pid <> pg_backend_pid()",
    );
  }
}

async function isLocked(client) {
  const { rows } = await client.query("show default_transaction_read_only");
  return rows[0].default_transaction_read_only === "on";
}

export async function prepare(env = process.env) {
  if (env.SHOP_DATABASE_URL?.trim() || !env.DATABASE_URL?.trim()) return;
  const source = await connect(env.DATABASE_URL);
  try {
    if (await isLocked(source)) {
      await setLock(source, false);
      log("SHOP_DATABASE_URL is gone: old database accepts writes again.");
    }
  } finally {
    await source.end();
  }
}

export async function copy(env = process.env) {
  if (!env.SHOP_DATABASE_URL?.trim()) return;
  const target = await connect(env.SHOP_DATABASE_URL);
  let source;
  let locked = false;
  try {
    const moved = await target.query("select to_regclass('_db_move') is not null as yes");
    if (moved.rows[0].yes) return log("already moved, nothing to do.");
    if (!env.DATABASE_URL?.trim()) throw new Error("DATABASE_URL (the old database) is not set");

    source = await connect(env.DATABASE_URL);
    const same =
      "select current_database() || coalesce(inet_server_addr()::text, '') || pg_postmaster_start_time() as id";
    if ((await source.query(same)).rows[0].id === (await target.query(same)).rows[0].id)
      throw new Error("old and new database are the same");

    const names = await tables(source);
    const known = new Set(await tables(target));
    if (!names.length) throw new Error("the old database has no tables");
    for (const name of names) {
      if (!known.has(name)) throw new Error(`table ${name} is missing in the new database`);
      if ((await columns(source, name)) !== (await columns(target, name)))
        throw new Error(`table ${name} has different columns in the new database`);
    }

    locked = true;
    await setLock(source, true);
    await source.query("begin isolation level repeatable read read only");
    await target.query("begin");
    await target.query(`truncate ${[...known].map(q).join(", ")}`);

    let total = 0;
    for (const name of await parentsFirst(target, names)) {
      await source.query(
        `declare rows_out no scroll cursor for select to_jsonb(t)::text as j from ${q(name)} t`,
      );
      for (;;) {
        const batch = await source.query(`fetch forward ${BATCH} from rows_out`);
        if (!batch.rows.length) break;
        await target.query(
          `insert into ${q(name)} select r.* from unnest($1::text[]) as j(line), jsonb_populate_record(null::${q(name)}, j.line::jsonb) r`,
          [batch.rows.map((r) => r.j)],
        );
      }
      await source.query("close rows_out");

      const [a, b] = [await fingerprint(source, name), await fingerprint(target, name)];
      if (a.n !== b.n || a.sum !== b.sum)
        throw new Error(`table ${name} does not match after the copy`);
      total += a.n;
      log(`${name}: ${a.n} rows, checksum ok`);
    }

    // Carry each id counter over, so the next sale does not reuse an id.
    const serials = await target.query(
      `select s.relname as seq from pg_class s where s.relkind = 'S' and s.relnamespace = current_schema()::regnamespace`,
    );
    for (const { seq } of serials.rows) {
      const { rows } = await source.query(
        `select last_value::text as v, is_called as c from ${q(seq)}`,
      );
      await target.query("select setval($1::regclass, $2::bigint, $3)", [
        q(seq),
        rows[0].v,
        rows[0].c,
      ]);
    }

    await target.query(
      "create table _db_move (moved_at timestamptz not null default now(), rows_copied integer not null)",
    );
    await target.query("insert into _db_move (rows_copied) values ($1)", [total]);
    await target.query("commit");
    await source.query("commit");
    log(`done: ${names.length} tables, ${total} rows. The old database is now read-only.`);
  } catch (err) {
    await target.query("rollback").catch(() => {});
    if (locked) {
      await source.query("rollback").catch(() => {});
      await setLock(source, false);
      log("move failed: old database accepts writes again.");
    }
    throw err;
  } finally {
    await source?.end();
    await target.end();
  }
}

if (process.argv[1]?.endsWith("move-db.mjs")) {
  const step = { prepare, copy }[process.argv[2] ?? ""];
  if (!step) {
    console.error("usage: move-db.mjs prepare|copy");
    process.exit(2);
  }
  step().catch((err) => {
    console.error("[move-db] failed:", err?.message || err);
    process.exit(1);
  });
}
