# Coding Agent Prompt — JAGUAR SPK Telegram Bot & Mini App Upgrade

ใช้ Prompt นี้สั่ง Coding Agent (เช่น Mistral Vibe หรือ Cursor) เพื่ออัปเกรด Telegram Bot ตามชุดภาพและไฟล์ `telegram_bot_menus.json` โดยยึดแนวทาง surgical changes และไม่ deploy production หรือ migrate DB โดยไม่ได้รับอนุญาต

```text
โปรดอัปเกรดระบบ Telegram Bot ของโปรเจกต์ JAGUAR SPK (อ้างอิงไฟล์ telegram_bot_menus.json ที่แนบมา) โดยแก้เฉพาะขอบเขตที่จำเป็นดังนี้:

1. แก้บั๊กจริงจากสกรีนช็อตระบบเดิม (1582.png):
   - แก้ชื่อแสดงผลจาก "BOT🐯jagaur" เป็น "BOT · jaguar_spk" (และตรวจคำสั่ง BotFather: /start, /pos, /menu, /staff)
   - รวมการแสดงชื่อสินค้าและไอคอนทุกข้อความ Telegram Bot ให้เรียก normalizeJaguarProductName() เป็น single source of truth เพื่อให้ "ฝาเทา" / "ฝาเทา 1L" แสดงเป็น "ฝาเงิน" / "ฝาเงิน 1L" เสมอ (ห้ามแก้ไฟล์รูปถ่ายสินค้าจริงทั้ง 19 รายการใน public/brand/menu/*)
   - แก้หมวดรายจ่ายไม่ให้บันทึกปน (เคสจริง: หมวด "ค่าน้ำแข็ง" แต่หมายเหตุเป็น "น้ำตาลสดx3") โดยบังคับเลือก 1 ใน 4 หมวด (ice, mixer_nectar, ingredients, equipment_other) ก่อนกรอกจำนวนเงิน และเพิ่ม validation/test ป้องกัน category-note mismatch

2. ปรับคีย์บอร์ดหน้าแชท:
   - ลดจาก 12 ปุ่มที่ข้อความขาด ("ลงรายจ่าย/มิกเซอ") เหลือ Reply Keyboard 3x2 จำนวน 6 ปุ่มตาม telegram_bot_menus.json
   - แตกเมนูย่อยทั้งหมดเป็น Inline Keyboard callbacks (menu:pos, menu:summary, menu:orders, menu:expense, menu:stock, menu:vault)
   - ใส่ปุ่มเปิด Telegram Mini App ชี้ไปที่ https://jaguarspk-ops.vercel.app/staff

3. สิทธิ์และธีม:
   - ตรวจสิทธิ์ owner-only actions (vault_deposit, shift_close, export_csv, staff_withdrawal_approve) ด้วย server-verified session.role === "owner" เท่านั้น ห้าม infer role จาก token.startsWith("owner.")
   - ผูกแบนเนอร์แจ้งเตือนตามประเภท:
     * images/01_bot_avatar_1x1.jpg -> Bot avatar
     * images/02_alert_daily_summary_16x9.jpg -> สรุปยอด 21:00 น. / ปิดกะ
     * images/04_alert_fast_delivery_clean_16x9.jpg -> ออเดอร์ค้างส่ง / เดลิเวอรี่
     * images/05_alert_low_stock_expense_clean_16x9.jpg -> สต็อกใกล้หมด / บันทึกรายจ่าย

4. ข้อจำกัดและเกณฑ์การรายงานผล:
   - ห้าม hardcode ตัวเลขยอดขายตัวอย่างลงในโค้ด accounting/validator/tests
   - ห้าม deploy production (--prod) หรือรัน DB migration บน prod DB
   - เมื่อแก้เสร็จให้รัน typecheck, lint และ unit tests (รวมเคส normalize "ฝาเทา" -> "ฝาเงิน" และ expense category mismatch) แล้วแนบ command output จริงประกอบก่อนสรุปว่าผ่าน
```
