# JAGUAR SPK — 2026 Install Prompt (Drop-In Pack)

ติดตั้งไฟล์จากแพ็กนี้ลงใน repo `jaguarspk` (branch `audit/staff-finance-assets` หรือ branch ใหม่สำหรับ UI 2026) โดยปฏิบัติตามลำดับและข้อห้ามอย่างเคร่งครัด

## ข้อห้ามเด็ดขาด
- ห้ามแก้ไข ลบ ครอป บีบอัด หรือใส่ฟิลเตอร์ (รวม sepia) กับรูปสินค้าจริงใน `public/brand/menu/*`
- คง `normalizeJaguarProductName()` (`"ฝาเทา"` → `"ฝาเงิน"`) ทุกจุด
- ห้ามรัน `db:migrate` กับ production DB (ใช้ PGLite สำหรับทดสอบในเครื่องเท่านั้น)
- ห้าม deploy `--prod` (ใช้ Preview เท่านั้น)

## ขั้นตอนติดตั้ง
1. คัดลอก `src/styles/jaguar-2026-design-system.css` เข้าโปรเจกต์และ import ใน root stylesheet
2. คัดลอก `public/icons/minicons/*.png` ทั้ง 5 ไฟล์เข้าโฟลเดอร์ `public/icons/minicons/` แล้วอัปเดต `iconMap.ts` ให้ดึงจาก `manifest.json` เดียวกัน:
   - น้ำแข็ง → `/icons/minicons/ice-cube.png`
   - แก้วใส → `/icons/minicons/clear-glass-tumbler.png`
   - ถุงกระดาษคราฟท์สมุนไพร → `/icons/minicons/kraft-herb-bag.png`
   - ชุดเชคเกอร์บาร์มิกเซอร์ → `/icons/minicons/bar-mixer-set.png`
   - Fallback (สินค้าไม่ตรงคำ) → `/icons/minicons/product-generic-fallback.png` (เลิก fallback เป็น `bottle-gold`)
3. อัปเกรดปุ่มทั้ง 6 สไตล์ (`.jg-btn-lime`, `.jg-btn-gold`, `.jg-btn-obsidian`, `.jg-btn-blue`, `.jg-btn-coral`, `.jg-btn-orbit`), การ์ดกระจก `.jg-glass`, Border Beam `.jg-beam`, และ safe-area `.jg-safe-scroll-pad` ตามตัวอย่างใน `demos/`
4. ติดตั้ง/ผูกเอฟเฟกต์ทั้ง 16 ชุด (Member + Staff) ผ่าน `jg-action-fx` listener และล็อก modal/bottom-sheet ทุกตัวไว้ใต้ `.fy-dark`
5. ใช้กฎคำนวณการเงินแบบ Single Source of Truth (แยกงบกำไรขาดทุน vs กระแสเงินสด, แยกช่วงเวลา vs สะสม, ไม่นับรายรับ/ต้นทุนซ้ำ, ไม่ซ่อนส่วนต่างเงินสด) และเขียน invariant tests รันบน PGLite
6. แก้ `T2-07` จากหลักฐานจริง (console/network/server logs/DOM snapshot) ห้ามแก้ด้วยการดัน timeout

## การตรวจรับงาน (ต้องรันจริง)
- `node scripts/verify-2026-pack.mjs`
- `npm run typecheck && npm run lint`
- `node --experimental-strip-types --test src/lib/*.test.ts`
- Playwright เช็กทั้ง Mobile (`9:16`) และ Desktop (`16:9`) ว่าไม่มี 404, ไม่มี console error, แถบเมนูล่างไม่บังบิลสุดท้าย และรูป `public/brand/menu/*` ไม่ถูกดัดแปลง
