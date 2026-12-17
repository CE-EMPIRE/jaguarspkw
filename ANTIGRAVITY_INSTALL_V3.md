# JAGUAR SPK — Motion Engine v3.0 & Ambient Backgrounds Install Guide (Post-Commit 3c32664)

แพ็กเกจนี้บรรจุไฟล์ส่วนที่เหลือทั้งหมดสำหรับติดตั้งต่อจาก commit `3c32664` บน `/home/antigravity/callmeboss721-ops/jaguarspk` โดยไม่แตะรูปถ่ายสินค้าจริงทั้ง 19 รายการ (`isProtectedRealProductPhoto`) และไม่กระทบเทสต์ `138/138` ที่ผ่านอยู่แล้ว

## 1. โครงสร้างไฟล์ใน Zip (แตกทับลง Root ของโปรเจกต์ได้ทันที · ไร้ไฟล์ซ้ำ 100%)
- `public/assets/ui/fx/` — 9 เอฟเฟกต์แสง RGBA ตัดพื้นมืดไร้ขอบขาว (`0.00%` white-matte halo, `.webp` + `.png`)
- `public/assets/ui/states/` — 9 ไอคอนสถานะเสริม 3D พื้นใส de-matted (`< 0.05%` white-matte, `.webp` + `.png`)
- `public/assets/ui/backgrounds/` — 4 พื้นหลังไร้ตัวอักษร (`1280x720` `.webp`: Smoked Bento Grid, Emerald Ice Bokeh, Obsidian 24K Silk, Pak Nam Night Bridge Hero)
- `public/assets/ui/pwa/` — `icon-192.png`, `icon-512.png`, `manifest.webmanifest`
- `src/styles/jaguar-motion-engine-v3.css` — 60fps GPU Keyframes (`transform` & `opacity` เท่านั้น + `prefers-reduced-motion: reduce`)
- `src/lib/sound-fx.ts` — Zero-File Web Audio Tactile Chord Synthesizer (`jaguarSound`)
- `src/components/ui/JaguarWebAppAssets.tsx` — `WEBAPP_AUX_ASSETS`, `<JaguarAmbientBackground />`, `<Jaguar3TierSpinner />`, `<JaguarEmptyStateCard />`

## 2. ขั้นตอนผูกเข้า `/home/antigravity/callmeboss721-ops/jaguarspk`
1. แตกไฟล์ `public/` และ `src/` ลงใน `/home/antigravity/callmeboss721-ops/jaguarspk`
2. Import `src/styles/jaguar-motion-engine-v3.css` ในไฟล์ CSS หลักหรือ `__root.tsx`
3. วาง `<JaguarAmbientBackground preset={activeTab === "pos" ? "emeraldIceBokeh" : "bentoSmokedGrid"} />` เป็นเลเยอร์พื้นหลังของ `/staff` (และ `obsidian24kSilk` / `paknamNightHero` สำหรับฝั่ง `/`) พร้อมตั้ง `shrink-0` บนการ์ดหลักใน Flex column และห้ามใส่ `isolation: isolate` ครอบเอฟเฟกต์แสง
4. ผูก `<Jaguar3TierSpinner />` กับสถานะกำลังซิงก์/ตรวจสลิป OCR, ผูก `<JaguarEmptyStateCard />` กับหน้าตะกร้าว่าง/ตัวกรองว่าง, ผูก `fx-fab-lime-shockwave.webp` กับปุ่มกลาง `JaguarCenterFabNavbar` และผูก `jaguarSound` เข้ากับสวิตช์เปิด/ปิดเสียงบน Slim Header
5. ตรวจสอบว่าไม่มี `<script src="https://grok.com/grok-app-builder/extensions.js" defer>` ค้างใน HTML Shell, รัน `tsc --noEmit`, รันเทสต์ทั้งหมดให้ผ่านครบ `138/138`, ตรวจ Browser Preview `390x844` และ Deploy ขึ้น Production
