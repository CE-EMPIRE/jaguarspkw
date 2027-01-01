import assert from "node:assert/strict";
import { test } from "node:test";
import {
  normalizePgConnectionString,
  pgPoolConfig,
  readRuntimeEnv,
  resolveDatabaseUrl,
} from "./database-url.mjs";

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
});
