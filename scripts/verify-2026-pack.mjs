import fs from 'node:fs';
import path from 'node:path';

const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
const missing = [];
for (const [key, item] of Object.entries(manifest.semanticIcons)) {
  const rel = item.path.replace(/^\//, '');
  const full = path.join('public', rel);
  if (!fs.existsSync(full)) missing.push({ key, full });
}
if (missing.length > 0) {
  console.error('[FAIL] Missing icon files:', missing);
  process.exit(1);
}
console.log('[PASS] All manifest mini-icons verified on disk:', Object.keys(manifest.semanticIcons).length);
