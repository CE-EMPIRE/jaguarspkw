import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isSupabaseHost,
  normalizePgConnectionString,
  pgPoolConfig,
  readRuntimeEnv,
  resolveDatabaseCa,
  resolveDatabaseUrl,
  stripSslQueryParams,
} from "./database-url.mjs";
import { SUPABASE_ROOT_CA_PEM } from "./supabase-ca.mjs";

test("prefers the canonical unprefixed DATABASE_URL", () => {
  assert.equal(
    resolveDatabaseUrl({
      DATABASE_URL: "postgres://canonical/db",
      JSPK_DATABASE_URL: "postgres://prefixed/db",
    }),
    "postgres://canonical/db",
  );
});

test("prefers SHOP_DATABASE_URL, the database the shop moved to", () => {
  assert.equal(
    resolveDatabaseUrl({
      DATABASE_URL: "postgres://old/db",
      SHOP_DATABASE_URL: "postgres://new/db",
    }),
    "postgres://new/db",
  );
  assert.equal(
    resolveDatabaseUrl({ DATABASE_URL: "postgres://old/db", SHOP_DATABASE_URL: " " }),
    "postgres://old/db",
  );
});

test("trims whitespace and treats blank values as unset", () => {
  assert.equal(
    resolveDatabaseUrl({ DATABASE_URL: "  postgres://canonical/db \n" }),
    "postgres://canonical/db",
  );
  assert.equal(resolveDatabaseUrl({ DATABASE_URL: "   " }), undefined);
  assert.equal(
    resolveDatabaseUrl({
      DATABASE_URL: "   ",
      JSPK_DATABASE_URL: "postgres://prefixed/db",
    }),
    "postgres://prefixed/db",
  );
});

test("finds a Vercel Neon prefixed DATABASE_URL when unprefixed is absent", () => {
  assert.equal(
    resolveDatabaseUrl({
      JSPK_DATABASE_URL: "postgres://prefixed/db",
      JSPK_DATABASE_URL_UNPOOLED: "postgres://direct/db",
      JSPK_POSTGRES_URL: "postgres://postgres/db",
      JSPK_NODE_ENV: "production",
    }),
    "postgres://prefixed/db",
  );
});

test("falls back through prefixed pooled aliases, then direct URLs", () => {
  assert.equal(
    resolveDatabaseUrl({ JAGUAR_SPK_POSTGRES_URL: "postgres://postgres/db" }),
    "postgres://postgres/db",
  );
  assert.equal(
    resolveDatabaseUrl({
      JSPK_POSTGRES_URL_NON_POOLING: "postgres://direct/db",
      JSPK_POSTGRES_URL_NO_SSL: "postgres://nossl/db",
    }),
    "postgres://direct/db",
  );
});

test("ignores values that are not Postgres connection strings", () => {
  assert.equal(
    resolveDatabaseUrl({
      DATABASE_URL: "not-a-url",
      JSPK_DATABASE_URL: "https://example.com",
      JSPK_POSTGRES_URL: "postgresql://user:pass@host:6543/db?sslmode=require",
    }),
    "postgresql://user:pass@host:6543/db?sslmode=require",
  );
});

test("rewrites deprecated sslmodes to explicit verify-full, preserving the rest of the URL", () => {
  const base = "postgresql://user:p%40ss@ep-x-pooler.us-east-1.aws.neon.tech:5432/neondb";
  for (const mode of ["prefer", "require", "verify-ca", "REQUIRE"]) {
    assert.equal(
      normalizePgConnectionString(`${base}?sslmode=${mode}&channel_binding=require`),
      `${base}?sslmode=verify-full&channel_binding=require`,
    );
  }
  assert.equal(
    normalizePgConnectionString(`${base}?sslmode=disable`),
    `${base}?sslmode=disable`,
  );
  assert.equal(
    normalizePgConnectionString(`${base}?sslmode=verify-full`),
    `${base}?sslmode=verify-full`,
  );
  assert.equal(
    normalizePgConnectionString(`${base}?sslmode=require&uselibpqcompat=true`),
    `${base}?sslmode=require&uselibpqcompat=true`,
  );
  assert.equal(normalizePgConnectionString(base), base);
});

test("readRuntimeEnv fills DATABASE_URL from Netlify.env when process.env lacks it", () => {
  const previous = globalThis.Netlify;
  const original = process.env.DATABASE_URL;
  try {
    delete process.env.DATABASE_URL;
    globalThis.Netlify = {
      env: {
        get(key) {
          return key === "DATABASE_URL" ? "postgres://netlify-runtime/db" : undefined;
        },
      },
    };
    assert.equal(readRuntimeEnv()?.DATABASE_URL, "postgres://netlify-runtime/db");
    assert.equal(resolveDatabaseUrl(), "postgres://netlify-runtime/db");
    assert.equal(
      resolveDatabaseUrl({ DATABASE_URL: "postgres://explicit/db" }),
      "postgres://explicit/db",
    );
  } finally {
    if (original === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = original;
    if (previous === undefined) delete globalThis.Netlify;
    else globalThis.Netlify = previous;
  }
});

test("pgPoolConfig normalizes the URL and applies serverless-safe defaults", () => {
  const config = pgPoolConfig(
    "postgresql://user:pass@host:6543/db?sslmode=require&channel_binding=require",
  );
  assert.equal(
    config.connectionString,
    "postgresql://user:pass@host:6543/db?sslmode=verify-full&channel_binding=require",
  );
  assert.equal(config.max, 5);
  assert.equal(config.idleTimeoutMillis, 10_000);
  assert.equal(config.connectionTimeoutMillis, 10_000);
  assert.equal(config.allowExitOnIdle, true);
  assert.equal(config.keepAlive, true);

  const migrateConfig = pgPoolConfig("postgres://host/db", { max: 1 });
  assert.equal(migrateConfig.max, 1);
  assert.equal(migrateConfig.idleTimeoutMillis, 10_000);
  assert.equal(migrateConfig.ssl, undefined);
});

test("Supabase hosts get the bundled CA and keep certificate verification on", () => {
  const url =
    "postgresql://jaguarspk_app:secret@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require";
  assert.equal(isSupabaseHost("aws-0-ap-southeast-1.pooler.supabase.com"), true);
  assert.equal(resolveDatabaseCa(url, {}), SUPABASE_ROOT_CA_PEM);
  const config = pgPoolConfig(url);
  assert.equal(
    config.connectionString,
    "postgresql://jaguarspk_app:secret@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres",
  );
  assert.equal(config.ssl?.rejectUnauthorized, true);
  assert.equal(config.ssl?.ca, SUPABASE_ROOT_CA_PEM);
});

test("non-Supabase hosts keep the platform trust store", () => {
  const url = "postgresql://user:pass@ep-x-pooler.us-east-1.aws.neon.tech:5432/neondb?sslmode=require";
  assert.equal(isSupabaseHost("ep-x-pooler.us-east-1.aws.neon.tech"), false);
  assert.equal(resolveDatabaseCa(url, {}), undefined);
  const config = pgPoolConfig(url);
  assert.equal(
    config.connectionString,
    "postgresql://user:pass@ep-x-pooler.us-east-1.aws.neon.tech:5432/neondb?sslmode=verify-full",
  );
  assert.equal(config.ssl, undefined);
});

test("DATABASE_CA_CERT overrides the bundled CA without disabling verification", () => {
  const pem = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----";
  const url = "postgresql://user:pass@db.example.supabase.co:5432/postgres?sslmode=require";
  assert.equal(resolveDatabaseCa(url, { DATABASE_CA_CERT: pem }), pem);
  assert.equal(
    stripSslQueryParams(`${url}&channel_binding=require`),
    "postgresql://user:pass@db.example.supabase.co:5432/postgres?channel_binding=require",
  );
});
