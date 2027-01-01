// @ts-check
/**
 * Database connection helpers shared by the runtime (`src/lib/db.ts`,
 * `src/lib/auth/server.ts`, `src/lib/auth/verify.server.ts`) and the deploy-time
 * migrator (`scripts/migrate.mjs`).
 */

import { readFileSync } from "node:fs";
import { SUPABASE_ROOT_CA_PEM } from "./supabase-ca.mjs";

/**
 * @typedef {{ env?: { get?: (key: string) => string | undefined } }} NetlifyRuntime
 */

/** @type {typeof globalThis & { Netlify?: NetlifyRuntime }} */
const runtimeGlobal = globalThis;

/** Pooled URL env names, in priority order (suffixes). */
const PREFERRED_SUFFIXES = ["_DATABASE_URL", "_POSTGRES_URL", "_POSTGRES_PRISMA_URL"];
/** Direct URL env names, used only when no pooled URL is present. */
const FALLBACK_SUFFIXES = ["_DATABASE_URL_UNPOOLED", "_POSTGRES_URL_NON_POOLING"];

/**
 * @param {unknown} value
 * @returns {string | undefined}
 */
function asPostgresUrl(value) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return /^postgres(ql)?:\/\//i.test(trimmed) ? trimmed : undefined;
}

/**
 * Runtime env for DB URL lookup. Starts from `process.env`, then fills any
 * missing keys from Netlify Functions' `Netlify.env` getter when that exists.
 * Explicit `env` arguments (unit tests) are left unchanged.
 *
 * @param {Record<string, string | undefined>} [env]
 * @returns {Record<string, string | undefined> | undefined}
 */
export function readRuntimeEnv(env = process.env) {
  if (!env) return undefined;
  if (env !== process.env) return env;

  const getter = runtimeGlobal.Netlify?.env?.get;
  if (typeof getter !== "function") return env;

  const merged = { ...env };
  for (const key of [
    "SHOP_DATABASE_URL",
    "DATABASE_URL",
    "POSTGRES_URL",
    "POSTGRES_PRISMA_URL",
    "DATABASE_URL_UNPOOLED",
    "POSTGRES_URL_NON_POOLING",
    "DATABASE_CA_CERT",
  ]) {
    if (asPostgresUrl(merged[key])) continue;
    try {
      const value = getter(key);
      if (typeof value === "string" && value.trim()) merged[key] = value;
    } catch {
      // Ignore a missing Netlify getter; process.env remains the source of truth.
    }
  }
  return merged;
}

/**
 * Resolve the Postgres connection string for this app.
 *
 * `SHOP_DATABASE_URL` wins over everything: it is the database the shop moved to
 * (see `scripts/move-db.mjs`), while `DATABASE_URL` still names the old one.
 *
 * Prefers the canonical unprefixed names (`DATABASE_URL`, `POSTGRES_URL`,
 * `POSTGRES_PRISMA_URL`). Vercel's Neon integration can prefix its env vars
 * (e.g. `JSPK_DATABASE_URL`, `JAGUAR_SPK_POSTGRES_URL`), so fall back to any
 * prefixed pooled alias before the direct/unpooled ones. Whitespace-only values
 * count as unset — a blank env var in a deploy UI must not silently select the
 * PGLite preview fallback in production.
 *
 * @param {Record<string, string | undefined>} [env]
 * @returns {string | undefined}
 */
export function resolveDatabaseUrl(env = readRuntimeEnv()) {
  if (!env) return undefined;

  for (const key of ["SHOP_DATABASE_URL", "DATABASE_URL", "POSTGRES_URL", "POSTGRES_PRISMA_URL"]) {
    const url = asPostgresUrl(env[key]);
    if (url) return url;
  }

  const keys = Object.keys(env).sort();
  for (const suffix of PREFERRED_SUFFIXES) {
    for (const key of keys) {
      if (!key.endsWith(suffix)) continue;
      const url = asPostgresUrl(env[key]);
      if (url) return url;
    }
  }

  for (const suffix of FALLBACK_SUFFIXES) {
    for (const key of keys) {
      if (!key.endsWith(suffix)) continue;
      const url = asPostgresUrl(env[key]);
      if (url) return url;
    }
  }

  return undefined;
}

/**
 * node-postgres v8 treats `sslmode=prefer|require|verify-ca` as `verify-full`,
 * but emits a process warning on every cold start. Rewrite those modes to the
 * explicit `verify-full` spelling so TLS behavior is unchanged and production
 * logs aren't flooded. Non-URL strings, missing/already-explicit modes, and
 * libpq-compat opt-ins return unchanged.
 *
 * @param {string} connectionString
 * @returns {string}
 */
export function normalizePgConnectionString(connectionString) {
  if (!/^postgres(ql)?:\/\//i.test(connectionString)) return connectionString;
  const queryStart = connectionString.indexOf("?");
  if (queryStart === -1) return connectionString;

  const head = connectionString.slice(0, queryStart);
  const rest = connectionString.slice(queryStart + 1);
  const hashStart = rest.indexOf("#");
  const query = hashStart === -1 ? rest : rest.slice(0, hashStart);
  const tail = hashStart === -1 ? "" : rest.slice(hashStart);

  const params = new URLSearchParams(query);
  if (params.get("uselibpqcompat") === "true") return connectionString;

  const sslmode = params.get("sslmode")?.toLowerCase();
  if (sslmode !== "prefer" && sslmode !== "require" && sslmode !== "verify-ca") {
    return connectionString;
  }

  params.set("sslmode", "verify-full");
  return `${head}?${params.toString()}${tail}`;
}

/**
 * @param {string} connectionString
 * @returns {string | undefined}
 */
export function postgresHost(connectionString) {
  try {
    return new URL(connectionString).hostname.toLowerCase();
  } catch {
    return undefined;
  }
}

/**
 * @param {string | undefined} host
 * @returns {boolean}
 */
export function isSupabaseHost(host) {
  if (!host) return false;
  return (
    host === "supabase.com" ||
    host.endsWith(".supabase.com") ||
    host === "supabase.co" ||
    host.endsWith(".supabase.co")
  );
}

/**
 * `DATABASE_CA_CERT` may be a PEM blob or a filesystem path to one.
 * @param {string | undefined} value
 * @returns {string | undefined}
 */
export function readCaCertOverride(value) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes("-----BEGIN CERTIFICATE-----")) return trimmed;
  try {
    const pem = readFileSync(trimmed, "utf8").trim();
    return pem.includes("-----BEGIN CERTIFICATE-----") ? pem : undefined;
  } catch {
    return undefined;
  }
}

/**
 * node-postgres copies sslmode from the connection string over `config.ssl`.
 * Strip those query keys when we supply an explicit verified CA.
 * @param {string} connectionString
 * @returns {string}
 */
export function stripSslQueryParams(connectionString) {
  if (!/^postgres(ql)?:\/\//i.test(connectionString)) return connectionString;
  const queryStart = connectionString.indexOf("?");
  if (queryStart === -1) return connectionString;

  const head = connectionString.slice(0, queryStart);
  const rest = connectionString.slice(queryStart + 1);
  const hashStart = rest.indexOf("#");
  const query = hashStart === -1 ? rest : rest.slice(0, hashStart);
  const tail = hashStart === -1 ? "" : rest.slice(hashStart);
  const params = new URLSearchParams(query);
  for (const key of ["sslmode", "ssl", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat"]) {
    params.delete(key);
  }
  const next = params.toString();
  return next ? `${head}?${next}${tail}` : `${head}${tail}`;
}

/**
 * CA used for verified TLS. `DATABASE_CA_CERT` wins; otherwise Supabase hosts
 * get the bundled Root 2021 CA. Other hosts keep the platform trust store
 * (Neon on Render/Vercel).
 *
 * @param {string} connectionString
 * @param {Record<string, string | undefined>} [env]
 * @returns {string | undefined}
 */
export function resolveDatabaseCa(connectionString, env = readRuntimeEnv()) {
  const override = readCaCertOverride(env?.DATABASE_CA_CERT);
  if (override) return override;
  if (isSupabaseHost(postgresHost(connectionString))) return SUPABASE_ROOT_CA_PEM;
  return undefined;
}

/**
 * Pool options tuned for serverless Postgres (Vercel functions + Neon's pooled
 * endpoint): a small per-process pool, short idle lifetime so server-side idle
 * disconnects never race the pool, bounded connect time, keepalive, and
 * `allowExitOnIdle` so frozen/idle instances release sockets instead of keeping
 * the event loop alive.
 *
 * Supabase hosts also get `ssl: { ca, rejectUnauthorized: true }` so
 * `sslmode=require` can be verified against the Supabase Root 2021 CA. The
 * connection-string sslmode is stripped in that case because node-postgres
 * would otherwise replace the explicit `ssl` object.
 *
 * @param {string} connectionString
 * @param {import("pg").PoolConfig} [overrides]
 * @returns {import("pg").PoolConfig}
 */
export function pgPoolConfig(connectionString, overrides = {}) {
  const ca = resolveDatabaseCa(connectionString);
  const normalized = normalizePgConnectionString(connectionString);
  return {
    connectionString: ca ? stripSslQueryParams(normalized) : normalized,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: true,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
    ...(ca ? { ssl: { ca, rejectUnauthorized: true } } : {}),
    ...overrides,
  };
}
