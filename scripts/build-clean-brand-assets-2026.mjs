#!/usr/bin/env node
/**
 * Builds the 2026 Clean Light Brand Asset Pack:
 *  1. Slices the 4x3 3D mini icon sheet (`raw-icons/clean-finance-promo-4x3-2026.jpg`)
 *     removing pure white (#FFFFFF) outer backdrop into 12 crisp 256x256 `.webp` icons
 *     in `public/icons/3d/` + 512x512 product artwork in `public/brand/menu/`.
 *  2. Encodes the newly generated Clean Brand Light-Mode backgrounds & header FX
 *     into `public/brand/fx/clean-2026/*.webp`.
 *  3. Processes the user-attached 3D Brand Wordmark & Jaguar Crown Medallion Avatar
 *     into transparent `.webp` brand assets.
 */
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const ARTIFACT_DIR =
  "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/a853b044-c483-417e-a8c1-380662a9b941";

const SRC_ICON_SHEET_ARTIFACT = path.join(ARTIFACT_DIR, "jg_clean_mini_icons_4x3_1797166836550.jpg");
const SRC_BG_DESKTOP_ARTIFACT = path.join(ARTIFACT_DIR, "jg_clean_bg_desktop_1797166837643.jpg");
const SRC_BG_MOBILE_ARTIFACT = path.join(ARTIFACT_DIR, "jg_clean_bg_mobile_1797166838637.jpg");
const SRC_FX_HEADER_ARTIFACT = path.join(ARTIFACT_DIR, "jg_clean_fx_header_1797166840368.jpg");

const ATTACHED_WORDMARK =
  "/home/antigravity/upload/efb52403-07af-4320-807e-9fb17b90fe5d/1797092075589.png";
const ATTACHED_AVATAR =
  "/home/antigravity/upload/efb52403-07af-4320-807e-9fb17b90fe5d/1797110818561.png";

const RAW_SHEET = path.join(ROOT, "raw-icons/clean-finance-promo-4x3-2026.jpg");
const OUT_ICON_DIR = path.join(ROOT, "public/icons/3d");
const OUT_MENU_DIR = path.join(ROOT, "public/brand/menu");
const OUT_FX_DIR = path.join(ROOT, "public/brand/fx/clean-2026");

export const CLEAN_4X3_CELLS = [
  // Row 1: New Promo Green-Yellow Category Products
  "pro-cap-gy",
  "pro-fatech",
  "pro-set-150",
  "pro-set-200",
  // Row 2: Safe & Reserve Controls
  "fin-safe-edit",
  "fin-safe-in",
  "fin-safe-out",
  "fin-reserve",
  // Row 3: Cashier, Transfer, Financial Setup & Promo Category
  "fin-cashier",
  "fin-transfer",
  "fin-setup",
  "pro-cat-gy",
];

const PRODUCT_MENU_EXPORTS = new Set([
  "pro-cap-gy",
  "pro-fatech",
  "pro-set-150",
  "pro-set-200",
]);

/** Flood-fill remove white/near-white studio backdrop connected to cell borders. */
function removeOuterWhiteBackdrop(rgbaBuf, width, height) {
  const data = Buffer.from(rgbaBuf);
  const visited = new Uint8Array(width * height);
  const bgMask = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const isOuterWhitePixel = (idx) => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const min = Math.min(r, g, b);
    const max = Math.max(r, g, b);
    // Pure white or soft neutral studio shadow outside the vivid gold ring
    if (min >= 232) return true;
    if (min >= 205 && max - min <= 20) return true;
    return false;
  };

  const enqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (!isOuterWhitePixel(idx)) return;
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
        const min = Math.min(r, g, b);
        const sat = Math.max(r, g, b) - min;
        if (min > 175 && sat < 45) {
          const alphaScale = Math.max(0, Math.min(1, (235 - min) / 60));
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

/** Flood-fill remove black studio corners outside circular gold avatar medallion. */
function removeOuterBlackBackdrop(rgbaBuf, width, height) {
  const data = Buffer.from(rgbaBuf);
  const visited = new Uint8Array(width * height);
  const bgMask = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const isDark = (idx) => {
    const p = idx * 4;
    return Math.max(data[p], data[p + 1], data[p + 2]) <= 34;
  };

  const enqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (!isDark(idx)) return;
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

async function renderCenteredMedallion(cleaned, srcW, srcH, bbox, outSize, diameter, outPath) {
  const trimmed = await sharp(cleaned, {
    raw: { width: srcW, height: srcH, channels: 4 },
  })
    .extract(bbox)
    .resize(diameter, diameter, {
      fit: "contain",
      kernel: sharp.kernel.lanczos3,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  const pad = Math.floor((outSize - diameter) / 2);
  await sharp({
    create: {
      width: outSize,
      height: outSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: trimmed, left: pad, top: pad }])
    .webp({ quality: 92, alphaQuality: 96 })
    .toFile(outPath);
}

async function main() {
  await fs.mkdir(path.dirname(RAW_SHEET), { recursive: true });
  await fs.mkdir(OUT_ICON_DIR, { recursive: true });
  await fs.mkdir(OUT_MENU_DIR, { recursive: true });
  await fs.mkdir(OUT_FX_DIR, { recursive: true });

  if (existsSync(SRC_ICON_SHEET_ARTIFACT)) {
    await fs.copyFile(SRC_ICON_SHEET_ARTIFACT, RAW_SHEET);
  }
  if (!existsSync(RAW_SHEET)) {
    throw new Error(`Missing icon sheet at ${RAW_SHEET}`);
  }

  // 1. Slice 4x3 mini icon sheet
  const meta = await sharp(RAW_SHEET).metadata();
  const cols = 4;
  const rows = 3;
  const cellW = Math.floor((meta.width || 1) / cols);
  const cellH = Math.floor((meta.height || 1) / rows);

  for (let i = 0; i < CLEAN_4X3_CELLS.length; i++) {
    const name = CLEAN_4X3_CELLS[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const left = col * cellW;
    const top = row * cellH;
    const width = col === cols - 1 ? (meta.width || cellW) - left : cellW;
    const height = row === rows - 1 ? (meta.height || cellH) - top : cellH;

    const { data: rawRgba, info } = await sharp(RAW_SHEET)
      .extract({ left, top, width, height })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { data: cleaned, bbox } = removeOuterWhiteBackdrop(rawRgba, info.width, info.height);

    await renderCenteredMedallion(
      cleaned,
      info.width,
      info.height,
      bbox,
      256,
      240,
      path.join(OUT_ICON_DIR, `${name}.webp`),
    );

    if (PRODUCT_MENU_EXPORTS.has(name)) {
      await renderCenteredMedallion(
        cleaned,
        info.width,
        info.height,
        bbox,
        512,
        472,
        path.join(OUT_MENU_DIR, `${name}.webp`),
      );
    }
  }

  // 2. Encode newly generated Clean Brand Light-Mode backgrounds & header FX
  if (existsSync(SRC_BG_DESKTOP_ARTIFACT)) {
    await sharp(SRC_BG_DESKTOP_ARTIFACT)
      .resize(1920, 1080, { fit: "cover" })
      .webp({ quality: 86 })
      .toFile(path.join(OUT_FX_DIR, "bg-clean-desktop-16x9.webp"));
  }
  if (existsSync(SRC_BG_MOBILE_ARTIFACT)) {
    await sharp(SRC_BG_MOBILE_ARTIFACT)
      .resize(1080, 1920, { fit: "cover" })
      .webp({ quality: 86 })
      .toFile(path.join(OUT_FX_DIR, "bg-clean-mobile-9x16.webp"));
  }
  if (existsSync(SRC_FX_HEADER_ARTIFACT)) {
    await sharp(SRC_FX_HEADER_ARTIFACT)
      .resize(1600, 900, { fit: "cover" })
      .webp({ quality: 86 })
      .toFile(path.join(OUT_FX_DIR, "fx-clean-header-ribbon.webp"));
  }

  // 3. Process attached 3D Wordmark & Crowned Jaguar Avatar Medallion
  if (existsSync(ATTACHED_WORDMARK)) {
    const { data: rawW, info: infoW } = await sharp(ATTACHED_WORDMARK)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { data: cleanW, bbox: bboxW } = removeOuterWhiteBackdrop(rawW, infoW.width, infoW.height);
    const outWordmarkDir = path.join(ROOT, "public/brand/logo-hd-2026");
    await fs.mkdir(outWordmarkDir, { recursive: true });
    await sharp(cleanW, { raw: { width: infoW.width, height: infoW.height, channels: 4 } })
      .extract(bboxW)
      .resize({ width: 840, withoutEnlargement: true })
      .webp({ quality: 92, alphaQuality: 96 })
      .toFile(path.join(outWordmarkDir, "logo-clean-2026.webp"));
  }

  if (existsSync(ATTACHED_AVATAR)) {
    const { data: rawA, info: infoA } = await sharp(ATTACHED_AVATAR)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { data: cleanA, bbox: bboxA } = removeOuterBlackBackdrop(rawA, infoA.width, infoA.height);
    const outMascotDir = path.join(ROOT, "public/brand/mascot");
    await fs.mkdir(outMascotDir, { recursive: true });
    await renderCenteredMedallion(
      cleanA,
      infoA.width,
      infoA.height,
      bboxA,
      256,
      248,
      path.join(outMascotDir, "avatar-medallion-2026.webp"),
    );
  }

  console.log("Built 12 3D mini icons, 4 product cards, 3 clean light backgrounds/FX, and 2 brand marks.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
