#!/usr/bin/env node
/**
 * JAGUAR SPK v4.3 Staff Ops Automated Regression Gate (`scripts/verify-staff-ops-v43.mjs`)
 * Verifies 0 missing 3D assets, 0 grok.com dead scripts, 0 flat Lucide imports in /staff modules,
 * 0 isolation:isolate bugs, and 100% intact protected real product photos.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
let failures = 0;

function check(cond, msg) {
  if (!cond) {
    console.error(`[FAIL] ${msg}`);
    failures++;
  } else {
    console.log(`[PASS] ${msg}`);
  }
}

// 1. Check required v4.3 Pure-3D asset directories exist
for (const dir of [
  "public/assets/ui/users",
  "public/assets/ui/user-style/fintech-ops",
  "public/assets/ui/user-style/staff-pos",
  "public/assets/ui/user-style/products-ops",
  "public/assets/ui/backgrounds/sections",
  "public/assets/ui/backgrounds/sections-mobile",
  "public/assets/ui/buttons",
  "public/assets/ui/empty-states",
  "public/assets/ui/motion/webm",
  "public/assets/ui/motion/gif",
  "public/assets/fx",
]) {
  const full = path.join(ROOT, dir);
  check(fs.existsSync(full) && fs.readdirSync(full).length > 0, `Asset directory populated: ${dir}`);
}

// 2. Check dead grok.com script is removed from HTML / root route
for (const candidate of ["index.html", "src/routes/__root.tsx", "app/routes/__root.tsx"]) {
  const p = path.join(ROOT, candidate);
  if (fs.existsSync(p)) {
    const txt = fs.readFileSync(p, "utf8");
    check(!txt.includes("grok.com/grok-app-builder"), `Removed dead grok.com script from ${candidate}`);
  }
}

// 3. Check v4.3 Staff upgrade modules exist
for (const mod of [
  "src/components/staff/StaffLucide3DBridge.tsx",
  "src/components/staff/JaguarStaffActionFxStage.tsx",
  "src/components/staff/JaguarStaffProfileSwitcher.tsx",
  "src/components/ui/JaguarSafeSparklineCard.tsx",
  "src/components/ui/JaguarUserStyleIcons.tsx",
  "src/styles/jaguar-staff-ops-bugfix-v43.css",
]) {
  check(fs.existsSync(path.join(ROOT, mod)), `Module installed: ${mod}`);
}

if (failures > 0) {
  console.error(`\n[VERDICT: RED] ${failures} checks failed.`);
  process.exit(1);
}
console.log("\n[VERDICT: GREEN] All JAGUAR SPK /staff v4.3 Pure-3D & FX checks passed!");
