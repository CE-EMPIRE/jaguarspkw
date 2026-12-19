# JAGUAR SPK OS — Executive Dark v3.0 Install Prompt (Antigravity / Codex)

คัดลอกข้อความด้านล่างส่งให้ Agent ใน repo `jaguarspk` (`/home/antigravity/callmeboss721-ops/jaguarspk`) เพื่อติดตั้งธีม **Executive Dark v3.0** + Design Tokens + 3D Mini-Icons จากชุดนี้:

---

```text
TASK: Install JAGUAR SPK Executive Dark v3.0 theme tokens, CSS variables, and 5 pure-3D transparent mini-icons from this pack into the repository without altering business logic or existing real product photos.

DEFAULT THEME: executive-dark (canvas #090D12, card #11181E, border #1F2730, emerald #16A36A, blue #38BDF8, gold #E0B85A, amber #F59E0B, purple #A855F7, coral #EF4444). Optional toggle: daylight.

STEPS:
1. Copy `tokens/jaguarspk_theme_tokens_envato.json` -> `src/styles/tokens/jaguarspk_theme_tokens_envato.json`.
2. Copy `src/styles/jaguar-executive-dark-v3.css` -> `src/styles/jaguar-executive-dark-v3.css` and import it once in the root stylesheet after Tailwind CSS 4 imports.
3. Copy all 5 PNGs from `public/icons/minicons/` -> `public/icons/minicons/` and wire semantic mapping (`น้ำแข็ง` -> `/icons/minicons/ice-cube.png`, unknown product fallback -> `/icons/minicons/product-generic-fallback.png`).
4. Apply Executive Dark v3.0 surface/border/semantic pill/button tokens to back-office shells (`/staff`, POS, Shift Close, Inventory) while keeping `tabular-nums` (`JetBrains Mono`) on all currency/bill figures and `calc(96px + env(safe-area-inset-bottom))` bottom padding so fixed bottom nav never covers bills.
5. Keep `mockups/` and `preview/` strictly as reference assets (do NOT bundle them into production `public/` unless explicitly asked).

HARD GUARDRAILS:
- NEVER modify, delete, or apply CSS filters to existing real product photos in `public/brand/menu/*`.
- ALWAYS normalize "ฝาเทา" -> "ฝาเงิน" via `normalizeJaguarProductName()`.
- Do NOT hardcode specific baht figures into financial/accounting rules or tests — preserve accounting invariants and reconciliation patterns.
- Do NOT run `db:migrate` on prod DB or run `vercel --prod`.
- Use PGLite locally if testing DB-backed screens.

VERIFICATION REQUIRED BEFORE REPORTING DONE:
- Run `node scripts/verify-executive-pack.mjs` (inside extracted pack folder).
- Run repo `typecheck`, `lint`, relevant `src/lib/*.test.ts`, and Playwright smoke check for `/staff`.
- Report changed files and exact command outputs.
```
