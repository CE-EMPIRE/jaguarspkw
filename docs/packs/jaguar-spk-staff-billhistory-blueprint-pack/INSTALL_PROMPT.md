# JAGUAR SPK — `/staff` Bill & History Blueprint Implementation Prompt

Use `reference/bill-history-6cat-blueprint-9x16.jpg` as the visual blueprint and `preview/jaguarspk_bill_history_formats_v3.html` as the interactive layout reference to unify the `/staff` bill & history UI in `/home/antigravity/callmeboss721-ops/jaguarspk`.

```text
TASK: Refactor the bill list and history sections on `/staff` (plus shared `iconMap.ts` and root styles) to match `reference/bill-history-6cat-blueprint-9x16.jpg` and `preview/jaguarspk_bill_history_formats_v3.html` under one unified `Executive Dark v3.0` design system.

VISUAL BLUEPRINT (KEEP NUMBERS REAL/DYNAMIC — NEVER HARDCODE MOCKUP FIGURES):
- 6 Grouped Sections, each headed by its own frameless 3D literal icon emblem on the left (40px–44px, zero box wrapper behind PNG), title, semantic pill count, and cleanly aligned rows underneath with a matching 3px left accent bar:
  01 ขายเงินสดหน้าร้าน -> Emerald `#16A36A`
  02 โอน / PromptPay QR -> Blue `#38BDF8`
  03 เครื่องดื่ม & ขวดใส -> Amber `#F59E0B` (clear-PET natural amber tea; never green plastic)
  04 รายจ่าย & ค่าน้ำแข็ง -> Coral Red `#EF4444` (MUST use `/icons/minicons/ice-cube.png` for `น้ำแข็ง` / `ค่าน้ำแข็ง`)
  05 ปิดกะ & ตู้เซฟ -> Gold `#E0B85A`
  06 สต็อก & หม้อต้ม JG01 -> Purple `#A855F7` / `/icons/minicons/bar-mixer-set.png` & `/icons/minicons/kraft-herb-bag.png`

STEPS:
1. Extract this pack outside `public/` and run `node scripts/verify-blueprint-pack.mjs` to confirm `[PASS]`.
2. Copy `tokens/jaguarspk_theme_tokens_envato.json` -> `src/styles/tokens/jaguarspk_theme_tokens_envato.json`.
3. Copy `src/styles/jaguar-executive-dark-v3.css` (includes `@layer base` `html, body` paint fix + Tailwind v4 `@theme inline`) -> `src/styles/jaguar-executive-dark-v3.css` and import it after Tailwind CSS 4 imports. Set `data-theme="executive-dark"` on root `<html>`.
4. Copy the 5 PNGs from `public/icons/minicons/` -> `public/icons/minicons/` and lock `src/lib/iconMap.ts` (`JAGUAR_MINI_ICONS` + `resolveJaguarMiniIcon()`):
   - Always normalize `"ฝาเทา"` -> `"ฝาเงิน"` via `normalizeJaguarProductName()`.
   - Return real `/brand/menu/*` URLs untouched first.
   - `น้ำแข็ง` / `ค่าน้ำแข็ง` / `กระสอบ` / `ice` -> `/icons/minicons/ice-cube.png`.
   - `แก้วใส` / `แก้วน้ำแข็ง` / `แก้ว` -> `/icons/minicons/clear-glass-tumbler.png`.
   - `สมุนไพร` / `ใบชา` / `ถุงคราฟต์` / `วัตถุดิบ` -> `/icons/minicons/kraft-herb-bag.png`.
   - `อุปกรณ์` / `มิกเซอร์` / `หม้อต้ม` / `jg01` -> `/icons/minicons/bar-mixer-set.png`.
   - Default fallback -> `/icons/minicons/product-generic-fallback.png`.
5. Remove all conflicting legacy styles on `/staff`:
   - Kill ALL screaming solid `#A6FF00` lime pills/buttons, diagonal diamond grid textures on bill cards, and hollow neon `box-shadow` halos.
   - Align filter chip icons (16px) -> section header emblem (40–44px) -> row accent bar (3px) -> payment badge so Transfer/QR rows are consistently blue `#38BDF8` (never lime left bars).
   - Provide clean view switchers (`จัดกลุ่มหัวข้อ` default, `บิลการ์ด`, `ตารางรวม`) using calm Executive Dark active borders.
   - Preserve `tabular-nums` (`JetBrains Mono`) for all bill codes and amounts, and `padding-bottom: calc(96px + env(safe-area-inset-bottom))` so fixed bottom nav never covers the lowest card.
   - Do NOT copy `reference/` or `preview/` into production `public/`.

HARD GUARDRAILS:
- NEVER modify, replace, delete, or filter real product photos in `public/brand/menu/*`.
- ALWAYS normalize `"ฝาเทา"` -> `"ฝาเงิน"`.
- Do NOT hardcode specific baht figures into financial/accounting rules, validators, or tests — preserve accounting invariants and reconciliation logic.
- Do NOT change business logic, auth guards, or ledger calculations.
- Do NOT run `db:migrate` on prod DB or run `vercel --prod`. Use PGLite locally if needed.

VERIFICATION REQUIRED:
1. Run `typecheck`, `lint`, and unit tests (add/update `src/lib/iconMap.test.ts` verifying `ค่าน้ำแข็ง` -> `ice-cube.png`, `"ฝาเทา"` -> `"ฝาเงิน"`, `/brand/menu/*` passthrough, and fallback existence on disk).
2. Run Playwright on `/staff` (Mobile 390×844 & Desktop 1440×900):
   - Assert `getComputedStyle(document.body).backgroundColor === "rgb(9, 13, 18)"`.
   - Assert zero `#A6FF00` solid pill remnants, zero diagonal grid backgrounds, zero broken `/icons/minicons/*` images, and no bottom-nav overlap.
   - Save screenshots comparing `/staff` side-by-side with `reference/bill-history-6cat-blueprint-9x16.jpg`.
3. Report exact changed files and command outputs.
```
