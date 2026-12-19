# JAGUAR SPK — Full UI Blueprint v3.2 Master Install Prompt

ใช้แพ็กนี้เป็น Source of Truth เดียวในการปรับปรุง `/staff` และโครงสร้างเมนู/flow ทั้งระบบใน `/home/antigravity/callmeboss721-ops/jaguarspk`

```text
TASK: Implement the unified JAGUAR SPK `Executive Dark v3.0` + operational SOP block UI across all 4 `/staff` pages (`Overview`, `POS`, `Shift Close & Vault`, `Inventory & JG01`) and the 6-category Bills & History view, following `previews/jaguarspk_full_sitemap_wireframe_v3.html` (8 flows, 12 screens) and `reference/00–04*.jpg` as visual blueprints.

STEPS:
1. Extract this pack outside `public/` and run `node scripts/verify-ultimate-pack.mjs` to confirm `[PASS]`.
2. Copy `tokens/jaguarspk_theme_tokens_envato.json` -> `src/styles/tokens/jaguarspk_theme_tokens_envato.json`.
3. Copy `src/styles/jaguar-executive-dark-v3.css` (includes `@layer base` `html, body` viewport paint fix + Tailwind v4 `@theme inline`) -> `src/styles/jaguar-executive-dark-v3.css` and import after Tailwind CSS 4 imports. Set `data-theme="executive-dark"` on root `<html>`.
4. Copy the 5 PNGs from `public/icons/minicons/` -> `public/icons/minicons/` and lock `src/lib/iconMap.ts` (`JAGUAR_MINI_ICONS` + `resolveJaguarMiniIcon()`):
   - Always normalize `"ฝาเทา"` -> `"ฝาเงิน"` via `normalizeJaguarProductName()`.
   - Return real `/brand/menu/*` URLs untouched first.
   - `น้ำแข็ง` / `ค่าน้ำแข็ง` / `กระสอบ` / `ice` -> `/icons/minicons/ice-cube.png`.
   - `แก้วใส` / `แก้วน้ำแข็ง` / `แก้ว` -> `/icons/minicons/clear-glass-tumbler.png`.
   - `สมุนไพร` / `ใบชา` / `ถุงคราฟต์` / `วัตถุดิบ` -> `/icons/minicons/kraft-herb-bag.png`.
   - `อุปกรณ์` / `มิกเซอร์` / `หม้อต้ม` / `jg01` -> `/icons/minicons/bar-mixer-set.png`.
   - Default fallback -> `/icons/minicons/product-generic-fallback.png`.
5. Align screens to `previews/jaguarspk_full_sitemap_wireframe_v3.html` and `reference/00–04`:
   - `Overview`: 2×2 matte KPI grid, 4 restrained action buttons (`ขาย/POS` emerald, `ลงจ่าย` coral, `ซื้อของ` ghost, `ปิดกะ` gold), donut + reconciliation card.
   - `POS`: matte category pills, 2-col product grid preserving `/brand/menu/*`, sticky cart bar + Quick Cash + dual checkout (Cash emerald / QR blue).
   - `Shift Close`: 4 numbered SOP steps (`01 นับเงินสด`, `02 หักรายจ่าย/ค่าน้ำแข็ง` with `ice-cube.png`, `03 ตรวจ QR`, `04 นำส่งตู้เซฟ`) + reconciliation equation + brushed gold seal button.
   - `Inventory & JG01`: 3-step brewing flow (natural amber tea pot, never green/purple liquid), locked frameless 3D mini-icons, low-stock coral badge.
   - `Bills & History`: 6 grouped categories headed by frameless 3D icons (40–44px) with matching 3px left bar (Transfer/QR rows MUST be blue `#38BDF8`, never lime) and calm view switchers (`จัดกลุ่มหัวข้อ` default, `บิลการ์ด`, `ตารางรวม`).
   - Keep `tabular-nums` (`JetBrains Mono`) on all codes/figures and `padding-bottom: calc(96px + env(safe-area-inset-bottom))` so fixed bottom nav never covers cards.
   - Do NOT copy `reference/` or `previews/` into production `public/`.

HARD GUARDRAILS:
- NEVER modify, delete, replace, or filter real product photos in `public/brand/menu/*`.
- Kill ALL legacy `#A6FF00` plastic button/pill fills, diagonal diamond grid textures, and hollow neon `box-shadow` halos.
- Do NOT hardcode mockup baht figures into business/accounting rules, validators, or tests — preserve live data and accounting invariants.
- Do NOT run `db:migrate` on prod DB or run `vercel --prod`. Use PGLite locally if needed.

VERIFICATION REQUIRED:
- Run `typecheck`, `lint`, and unit tests (including `src/lib/iconMap.test.ts`).
- Capture Playwright Mobile (390×844) & Desktop (1440×900) screenshots across all 4 `/staff` pages + Bills/History confirming dark painted `body`, zero `#A6FF00` plastic remnants, zero broken `/icons/minicons/*` images, and zero bottom-nav overlap.
- Return exact changed files and command outputs.
```


DECORATIVE ASSETS (`public/brand/decor/` -> copy verbatim to repo `public/brand/decor/`):
- `hero-banner-panther-16x9.jpg`: Use behind Hero Storefront/Staff Overview banners (wide clean left copy space).
- `app-ambient-wallpaper-9x16.jpg`: Optional subtle fixed background layer behind Executive Dark cards (`opacity: 0.45–0.65`, `pointer-events: none`).
- `gold-crown-crest.png`: Frameless decorative crest for VIP Pass, Shift Close Seal, or section headers.
- `crystal-ice-leaf-garnish.png`: Decorative corner garnish for drink/ice category headers and promo cards (never touch `/brand/menu/*`).
