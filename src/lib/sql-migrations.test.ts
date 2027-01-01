import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadSqlMigrations } from "./sql-migrations.ts";

describe("loadSqlMigrations", () => {
  it("reads repo migrations from disk when Vite glob is unavailable", async () => {
    const migrations = await loadSqlMigrations();
    const names = Object.keys(migrations);
    assert.ok(names.length > 0, "expected at least one migrations/*.sql file");
    assert.ok(names.every((name) => name.startsWith("/migrations/") && name.endsWith(".sql")));
    assert.ok(names.includes("/migrations/0002_loyalty.sql"));
    assert.equal(
      names.some((name) => name.includes("/auth/")),
      false,
      "auth schema stays in migrations/auth until copied up",
    );
  });

  it("does not throw when cwd has no migrations directory", async () => {
    const previous = process.cwd();
    const empty = mkdtempSync(join(tmpdir(), "jspk-no-migrations-"));
    mkdirSync(empty, { recursive: true });
    writeFileSync(join(empty, "placeholder.txt"), "not a migration\n");
    process.chdir(empty);
    try {
      const migrations = await loadSqlMigrations();
      // The module-relative repo path still finds the real files; the point is
      // a Netlify-like cwd (`/var/task`) must not raise ENOENT.
      assert.equal(typeof migrations, "object");
    } finally {
      process.chdir(previous);
    }
  });
});
