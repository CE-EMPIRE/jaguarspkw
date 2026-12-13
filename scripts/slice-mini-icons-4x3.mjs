#!/usr/bin/env node
/**
 * Auto-Slice & Alpha Cutout for the 2026 4x3 3D Mobile UI Mini Icon Sheet (`raw-icons/mini-4x3-2026.jpg`).
 *
 * Grid (4 cols x 3 rows = 12 medallions):
 *   Row 1: ui-plus, ui-trash-red, ui-verify, ui-telegram
 *   Row 2: pot-boil, raw-ice, raw-syrup, raw-bottles
 *   Row 3: cnb-scale, krt-gold-fire, set-combo150, ui-export
 *
 * Pipeline:
 *   1. Divides the 4x3 sheet into 12 equal cells.
 *   2. Border-connected flood fill removes the solid black (#000000) studio backdrop outside each
 *      Royal Gold (#FFC400) ring without touching dark shadows inside the medallion.
 *   3. Softly de-fringes 1-2px outer anti-aliased edge pixels touching the removed backdrop.
 *   4. Auto-centers the medallion bounding box into a 256x256 transparent `.webp` in `public/icons/3d/`.
 */
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC_SHEET = path.join(ROOT, "raw-icons/mini-4x3-2026.jpg");
const OUT_DIR = path.join(ROOT, "public/icons/3d");
const OUT_SIZE = 256;
const TARGET_DIAMETER = 240;

export const MINI_4X3_CELLS = [
  // Row 1
  "ui-plus",
  "ui-trash-red",
  "ui-verify",
  "ui-telegram",
  // Row 2
  "pot-boil",
  "raw-ice",
  "raw-syrup",
  "raw-bottles",
  // Row 3
  "cnb-scale",
  "krt-gold-fire",
  "set-combo150",
  "ui-export",
];

function removeOuterDarkBackdrop(rgbaBuf, width, height) {
  const data = Buffer.from(rgbaBuf);
  const visited = new Uint8Array(width * height);
  const bgMask = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const isOuterDarkPixel = (idx) => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const max = Math.max(r, g, b);
    // Pure black / near-black studio backdrop outside the bright gold ring (including soft cast shadow)
    if (max <= 28) return true;
    // Slight warm/neutral dark falloff right outside the gold rim
    if (max <= 48 && r - b <= 24 && g - b <= 22) return true;
    return false;
  };

  const enqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (!isOuterDarkPixel(idx)) return;
    bgMask[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < width; x++) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    enqueue(x - 1, y);
    enqueue(x + 1, y);
    enqueue(x, y - 1);
    enqueue(x, y + 1);
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const p = idx * 4;
      if (bgMask[idx]) {
        data[p + 3] = 0;
        continue;
      }

      const touchesBg =
        (x > 0 && bgMask[idx - 1]) ||
        (x + 1 < width && bgMask[idx + 1]) ||
        (y > 0 && bgMask[idx - width]) ||
        (y + 1 < height && bgMask[idx + width]);

      if (touchesBg) {
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const lum = Math.max(r, g, b);
        if (lum < 110) {
          // Smoothly feather dark anti-aliased edge pixels touching the removed black backdrop
          const alphaScale = Math.max(0, Math.min(1, (lum - 36) / 74));
          data[p + 3] = Math.round(data[p + 3] * alphaScale);
        }
      }

      if (data[p + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  return {
    data,
    bbox:
      maxX >= minX && maxY >= minY
        ? { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 }
        : { left: 0, top: 0, width, height },
  };
}

async function main() {
  if (!existsSync(SRC_SHEET)) {
    throw new Error(`Missing 4x3 icon sheet at ${SRC_SHEET}`);
  }
  await fs.mkdir(OUT_DIR, { recursive: true });

  const meta = await sharp(SRC_SHEET).metadata();
  if (!meta.width || !meta.height) {
    throw new Error(`Unable to read dimensions of ${SRC_SHEET}`);
  }

  const cols = 4;
  const rows = 3;
  const cellW = Math.floor(meta.width / cols);
  const cellH = Math.floor(meta.height / rows);

  for (let i = 0; i < MINI_4X3_CELLS.length; i++) {
    const name = MINI_4X3_CELLS[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const left = col * cellW;
    const top = row * cellH;
    const width = col === cols - 1 ? meta.width - left : cellW;
    const height = row === rows - 1 ? meta.height - top : cellH;

    const { data: rawRgba, info } = await sharp(SRC_SHEET)
      .extract({ left, top, width, height })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { data: cleaned, bbox } = removeOuterDarkBackdrop(rawRgba, info.width, info.height);

    const trimmedMedallion = await sharp(cleaned, {
      raw: { width: info.width, height: info.height, channels: 4 },
    })
      .extract(bbox)
      .resize(TARGET_DIAMETER, TARGET_DIAMETER, {
        fit: "contain",
        kernel: sharp.kernel.lanczos3,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();

    const pad = Math.floor((OUT_SIZE - TARGET_DIAMETER) / 2);
    const outPath = path.join(OUT_DIR, `${name}.webp`);

    await sharp({
      create: {
        width: OUT_SIZE,
        height: OUT_SIZE,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: trimmedMedallion, left: pad, top: pad }])
      .webp({ quality: 94, alphaQuality: 100, smartSubsample: true })
      .toFile(outPath);

    const outMeta = await sharp(outPath).metadata();
    console.log(
      `[sliced] ${name}.webp -> ${outMeta.width}x${outMeta.height} hasAlpha=${outMeta.hasAlpha} (bbox=${bbox.width}x${bbox.height})`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
