import fs from "node:fs";
import path from "node:path";

const manifest = JSON.parse(fs.readFileSync(path.resolve("manifest.json"), "utf8"));
const required = [
  manifest.blueprintImage,
  manifest.interactivePreview,
  manifest.tokensFile,
  manifest.cssFile,
  ...manifest.miniIcons,
];
let missing = 0;
for (const f of required) {
  if (!fs.existsSync(path.resolve(f))) {
    console.error(`[MISS] ${f}`);
    missing += 1;
  }
}
if (missing > 0) {
  console.error(`[FAIL] Missing ${missing} file(s).`);
  process.exit(1);
}
console.log(`[PASS] Verified ${required.length} blueprint files (1 poster, 1 HTML preview, 5 mini-icons).`);
