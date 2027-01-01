/**
 * Load `migrations/*.sql` for the PGLite preview path.
 *
 * Vite inlines those files through `import.meta.glob`. The glob API exists only
 * at transform time: a production bundle still contains the SQL strings, but
 * `typeof import.meta.glob === "function"` is false at runtime. Checking that
 * flag therefore skips the inlined map and falls through to `readdir` of
 * `process.cwd()/migrations`. Render keeps that folder on disk; Netlify
 * functions run from `/var/task` and do not, which is the storefront ENOENT.
 *
 * Always *call* `import.meta.glob` so the bundler can replace it. Node tests
 * have no glob, so the call throws and we read from disk instead. Missing
 * directories are skipped rather than thrown — serverless cwd is not the repo.
 */
import { isMigrationFile } from "../../scripts/migration-plan.mjs";

export type SqlMigrationMap = Record<string, string>;

function viteBundledMigrations(): SqlMigrationMap | undefined {
  try {
    const bundled = import.meta.glob("/migrations/*.sql", {
      query: "?raw",
      import: "default",
      eager: true,
    }) as SqlMigrationMap;
    if (bundled && typeof bundled === "object" && Object.keys(bundled).length > 0) {
      return bundled;
    }
  } catch {
    // Node (unit tests, scripts) has no import.meta.glob.
  }
  return undefined;
}

async function readMigrationsFromDisk(): Promise<SqlMigrationMap> {
  const [fs, path, url] = await Promise.all([
    import("node:fs"),
    import("node:path"),
    import("node:url"),
  ]);
  const here = path.dirname(url.fileURLToPath(import.meta.url));
  const roots = [
    process.cwd(),
    process.env.LAMBDA_TASK_ROOT,
    "/var/task",
    here,
    path.resolve(here, ".."),
    path.resolve(here, "../.."),
    path.resolve(here, "../../.."),
  ].filter((root): root is string => Boolean(root));

  const seen = new Set<string>();
  for (const root of roots) {
    const dir = path.resolve(root, "migrations");
    if (seen.has(dir)) continue;
    seen.add(dir);
    try {
      if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) continue;
      const out: SqlMigrationMap = {};
      for (const name of fs.readdirSync(dir).filter(isMigrationFile).sort()) {
        out[`/migrations/${name}`] = fs.readFileSync(path.join(dir, name), "utf8");
      }
      if (Object.keys(out).length > 0) return out;
    } catch {
      // Try the next candidate. A missing serverless cwd must not crash boot.
    }
  }
  return {};
}

/** Inlined SQL when the bundler provided it; otherwise the first readable migrations dir. */
export async function loadSqlMigrations(): Promise<SqlMigrationMap> {
  return viteBundledMigrations() ?? (await readMigrationsFromDisk());
}
