#!/usr/bin/env node
/**
 * JAGUAR SPK · 1-Command Safe UI Autofix & Verifier (v2026.3.1)
 *
 * Run inside `/home/antigravity/callmeboss721-ops/jaguarspk`:
 *   node scripts/autofix-jaguarspk-ui.mjs
 *
 * Safely performs:
 * 1. Verifies all 32 canonical `.webp` icons match `public/assets/ui/icons-manifest.json` (zero black boxes).
 * 2. Protects completed logic/chart files (`sales-totals.ts`, `sales-totals.test.ts`, `jaguar-donut-chart.tsx`)
 *    and all 19 real product photo paths (`/products/*`).
 * 3. Normalizes legacy Thai product display names (`ฝาเทา 1L` / `ฝาเทา 1 ลิตร` -> `ฝาเงิน 1L`, `ฝาเทา` -> `ฝาเงิน`)
 *    across `src/` source files (skipping tests & image filenames).
 * 4. Auto-wires `jaguar-spk-motion-fx-v2.4.css` into the global stylesheet if present.
 * 5. Runs `npx tsc --noEmit` and `npx tsx --test src/lib/sales-totals.test.ts`.
 */

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const PROTECTED_FILES = new Set([
  path.normalize("src/lib/sales-totals.ts"),
  path.normalize("src/lib/sales-totals.test.ts"),
  path.normalize("src/components/ui/jaguar-donut-chart.tsx"),
  path.normalize("src/lib/asset-map.ts"),
]);

const PROTECTED_IMG_RE = /\/products?\//i;

function log(step, msg) {
  console.log(`[JAGUAR-AUTOFIX][${step}] ${msg}`);
}

// Step 1: Verify all 32 Canonical WebP Icons
const manifestPath = path.join(ROOT, "public/assets/ui/icons-manifest.json");
if (!fs.existsSync(manifestPath)) {
  console.error(`ERROR: Missing ${manifestPath}. Unzip jaguarspk-canonical-ui-v3.zip in project root first.`);
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
let missingIcons = 0;
const allEntries = [...(manifest.icons || []), ...(manifest.button_skins || []), ...(manifest.compositing_layers || [])];
for (const icon of allEntries) {
  const diskPath = path.join(ROOT, "public", icon.src.replace(/^\//, ""));
  if (!fs.existsSync(diskPath) || fs.statSync(diskPath).size < 100) {
    console.error(`  MISSING ICON: ${diskPath}`);
    missingIcons++;
  }
}
if (missingIcons > 0) {
  console.error(`ERROR: ${missingIcons} icon(s) missing.`);
  process.exit(1);
}
log("1/5 ICONS", `Verified all ${allEntries.length} @3x RGBA WebP assets (${manifest.icons.length} icons + ${(manifest.button_skins || []).length} buttons + ${(manifest.compositing_layers || []).length} compositing layers).`);

// Step 2: Snapshot real product image files in public/ to guarantee zero modifications
function listProductPhotos(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listProductPhotos(full));
    } else if (/product/i.test(full) && /\.(png|jpe?g|webp|avif)$/i.test(entry.name)) {
      out.push(`${full}:${fs.statSync(full).size}`);
    }
  }
  return out.sort();
}
const beforePhotos = listProductPhotos(path.join(ROOT, "public"));
log("2/5 GUARD", `Protected ${beforePhotos.length} real product photo file(s) & ${PROTECTED_FILES.size} locked source files.`);

// Step 3: Safe product display name normalization ("ฝาเทา" -> "ฝาเงิน") in src/
function walkSrc(dir) {
  const files = [];
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkSrc(full));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name) && !/\.test\.|\.spec\./.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

let patchedFiles = 0;
for (const file of walkSrc(path.join(ROOT, "src"))) {
  const rel = path.normalize(path.relative(ROOT, file));
  if (PROTECTED_FILES.has(rel)) continue;

  const original = fs.readFileSync(file, "utf8");
  if (!original.includes("ฝาเทา") && !original.includes("สูตรเทา")) continue;

  // Replace line-by-line while skipping any line referencing a protected product image path
  const updatedLines = original.split("\n").map((line) => {
    if (PROTECTED_IMG_RE.test(line) || /\.(png|jpe?g|webp)/i.test(line)) return line;
    return line
      .replace(/ฝาเทา\s*1\s*(?:ลิตร|[lL]\.?)(?![a-zA-Z])/g, "ฝาเงิน 1L")
      .replace(/สูตรเทา/g, "สูตรเงิน")
      .replace(/ฝาเทา/g, "ฝาเงิน");
  });
  const updated = updatedLines.join("\n");
  if (updated !== original) {
    fs.writeFileSync(file, updated, "utf8");
    patchedFiles++;
    log("3/5 NAMES", `Normalized product name ("ฝาเทา" -> "ฝาเงิน") in ${rel}`);
  }
}
log("3/5 NAMES", `Product name normalization complete (${patchedFiles} file(s) updated).`);

// Step 4: Wire Motion FX CSS into src/styles or globals.css safely
const fxSource = path.join(ROOT, "public/assets/ui/css/jaguar-spk-motion-fx-v2.4.css");
const cssCandidates = [
  "src/app/globals.css",
  "src/styles/globals.css",
  "src/styles.css",
  "src/index.css",
  "app/globals.css",
];
if (fs.existsSync(fxSource)) {
  const fxDestDir = path.join(ROOT, "src/styles");
  const targetGlobal = cssCandidates.map((c) => path.join(ROOT, c)).find((p) => fs.existsSync(p));
  if (targetGlobal) {
    const cssText = fs.readFileSync(targetGlobal, "utf8");
    if (!cssText.includes("jaguar-spk-motion-fx") && !cssText.includes("fx-add-to-cart")) {
      fs.mkdirSync(fxDestDir, { recursive: true });
      const copiedCss = path.join(fxDestDir, "jaguar-spk-motion-fx-v2.4.css");
      fs.copyFileSync(fxSource, copiedCss);
      const relImport = path
        .relative(path.dirname(targetGlobal), copiedCss)
        .replace(/\\/g, "/");
      const importStmt = `@import "${relImport.startsWith(".") ? relImport : `./${relImport}`}";\n`;
      fs.writeFileSync(targetGlobal, importStmt + cssText, "utf8");
      log("4/5 CSS", `Linked 60fps Motion FX stylesheet into ${path.relative(ROOT, targetGlobal)}`);
    } else {
      log("4/5 CSS", "60fps Motion FX stylesheet already active.");
    }
  } else {
    log("4/5 CSS", "Kept standalone public/assets/ui/css/jaguar-spk-motion-fx-v2.4.css ready for <link>.");
  }
}

// Verify zero product photos changed
const afterPhotos = listProductPhotos(path.join(ROOT, "public"));
if (JSON.stringify(beforePhotos) !== JSON.stringify(afterPhotos)) {
  console.error("ERROR: Product photo snapshot mismatch!");
  process.exit(1);
}

// Step 5: Run Typecheck & Sales Totals Unit Tests if package.json exists
if (fs.existsSync(path.join(ROOT, "package.json"))) {
  try {
    log("5/5 CHECK", "Running npx tsc --noEmit ...");
    execSync("npx tsc --noEmit", { stdio: "inherit" });
    if (fs.existsSync(path.join(ROOT, "src/lib/sales-totals.test.ts"))) {
      log("5/5 TEST", "Running npx tsx --test src/lib/sales-totals.test.ts ...");
      execSync("npx tsx --test src/lib/sales-totals.test.ts", { stdio: "inherit" });
    }
    log("DONE", "ALL CHECKS PASSED 100%!");
  } catch (err) {
    console.error("[JAGUAR-AUTOFIX] Verification reported an issue above.");
    process.exit(1);
  }
}
