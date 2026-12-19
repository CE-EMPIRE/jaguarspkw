import fs from "node:fs";
import path from "node:path";

const manifestPath = path.resolve("manifest.json");
if (!fs.existsSync(manifestPath)) {
  console.error("[FAIL] manifest.json not found in current directory.");
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const checks = [
  manifest.tokensFile,
  manifest.cssFile,
  manifest.livePreviewFile,
  ...manifest.miniIcons.map((i) => i.file),
  ...manifest.mockups.map((m) => m.file),
];

let missing = 0;
for (const rel of checks) {
  if (!fs.existsSync(path.resolve(rel))) {
    console.error(`[MISS] ${rel}`);
    missing += 1;
  }
}

if (missing > 0) {
  console.error(`[FAIL] Missing ${missing} file(s).`);
  process.exit(1);
}

console.log(`[PASS] Verified ${checks.length} files (${manifest.miniIcons.length} mini-icons, ${manifest.mockups.length} mockups).`);
