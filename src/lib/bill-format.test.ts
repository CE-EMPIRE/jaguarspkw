import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseStructuredBill,
  resolveMiniIconForName,
  shortenBillItemName,
} from "./bill-format.ts";
import { STAFF_BILL_SAFE_ICONS } from "./staff-bill-icons.ts";
import type { FeedItem } from "./ledger-api.ts";

describe("Space-Action Bill Formatter (bill-format)", () => {
  it("shortens verbose catalog & template names into concise memorable Thai labels", () => {
    assert.equal(shortenBillItemName("โมชิ (Moshi) 1G", "mochi"), "โมชิ 1G");
    assert.equal(shortenBillItemName("โมชิ (Moshi) 1G"), "โมชิ 1G");
    assert.equal(shortenBillItemName("บุหรี่กรองทิพย์", "kruengthip"), "กรองทิพย์");
    assert.equal(shortenBillItemName("บุหรี่ กรองทิพย์ 90"), "กรองทิพย์");
    assert.equal(shortenBillItemName("น้ำกระท่อม 1 ลิตร สูตรแดง", "red"), "ฝาแดง 1L");
    assert.equal(shortenBillItemName("น้ำกระท่อมฝาเงิน 1L"), "ฝาเงิน 1L");
    assert.equal(shortenBillItemName("แคปซูลเขียว-เหลือง"), "แคปซูล ข-ย");
    assert.equal(shortenBillItemName("ซุปเปอร์บูฟ (Superboof) 3G"), "ซุปเปอร์บูฟ 3G");
  });

  it("maps product names and SKU IDs to 1-to-1 mini-icons", () => {
    assert.equal(resolveMiniIconForName("โมชิ (Moshi) 1G", "mochi"), STAFF_BILL_SAFE_ICONS.jar);
    assert.match(resolveMiniIconForName("บุหรี่กรองทิพย์"), /smoke-kruengthip\.webp$|mini-cigarette-pack-96\.webp$/);
    assert.match(resolveMiniIconForName("ฝาแดง 1L"), /real\/formula-red-1l-128\.webp$/);
    assert.equal(resolveMiniIconForName("ฝาเทา 1L"), resolveMiniIconForName("ฝาเงิน 1L"));
  });

  it("parses structured POS transfer bill with member, operator, and product lines", () => {
    const feed: FeedItem = {
      key: "ord-101",
      id: null,
      src: "order",
      orderCode: "SPK-6B26",
      kind: "income",
      label: "บิล SPK-6B26",
      sub: "เคาน์เตอร์ · โอน/QR · โมชิ (Moshi) 1G ×6 · สมาชิก อาร์ม · โดย พนักงานกะ",
      amount: 180,
      at: "2026-12-14T20:14:00.000Z",
      area: "เคาน์เตอร์ · โอน/QR",
      note: "สมาชิก อาร์ม",
      staffLabel: "พนักงานกะ",
      items: [{ id: "mochi", name: "โมชิ (Moshi) 1G", qty: 6, price: 30 }],
      counted: true,
    };

    const parsed = parseStructuredBill(feed);
    assert.equal(parsed.billCode, "SPK-6B26");
    assert.equal(parsed.paymentGroup, "transfer");
    assert.equal(parsed.paymentLabel, "เงินโอน");
    assert.equal(parsed.actorName, "พนักงานกะ");
    assert.equal(parsed.memberName, "อาร์ม");
    assert.equal(parsed.cleanRemark, null);
    assert.equal(parsed.lines.length, 1);
    assert.equal(parsed.lines[0]?.shortName, "โมชิ 1G");
    assert.equal(parsed.lines[0]?.qty, 6);
  });

  it("parses legacy cash bill string with price override and human remark cleanly", () => {
    const feed: FeedItem = {
      key: "ord-102",
      id: null,
      src: "order",
      orderCode: "SPK-JDF5",
      kind: "income",
      label: "บิล SPK-JDF5",
      sub: "เคาน์เตอร์ · เงินสด · โมชิ (Moshi) 1G ×1 · ราคาป้าย ฿35 → รับจริง ฿20 · ขอยกเลิกบวกผิด · โดย เจ้าของร้าน",
      amount: 20,
      at: "2026-12-14T20:48:00.000Z",
      area: "เคาน์เตอร์ · เงินสด",
      note: "ราคาป้าย ฿35 → รับจริง ฿20 · ขอยกเลิกบวกผิด",
      counted: true,
    };

    const parsed = parseStructuredBill(feed);
    assert.equal(parsed.billCode, "SPK-JDF5");
    assert.equal(parsed.paymentGroup, "cash");
    assert.equal(parsed.paymentLabel, "เงินสด");
    assert.equal(parsed.actorName, "เจ้าของร้าน");
    assert.equal(parsed.priceOverrideNote, "ป้าย ฿35 → รับ ฿20");
    assert.equal(parsed.cleanRemark, "ขอยกเลิกบวกผิด");
    assert.equal(parsed.lines.length, 1);
    assert.equal(parsed.lines[0]?.shortName, "โมชิ 1G");
    assert.equal(parsed.lines[0]?.qty, 1);
  });

  it("classifies expense feed items into expense group with clear method label", () => {
    const exp: FeedItem = {
      key: "exp-55",
      id: 55,
      src: "manual",
      kind: "expense",
      label: "ค่าน้ำแข็ง",
      sub: "เก๊ะเงินสด · น้ำแข็ง 3 กระสอบ · โดย พนักงานกะ",
      amount: 150,
      at: "2026-12-14T18:00:00.000Z",
      category: "ค่าน้ำแข็ง",
      method: "cash",
      counted: true,
    };

    const parsed = parseStructuredBill(exp);
    assert.equal(parsed.paymentGroup, "expense");
    assert.equal(parsed.paymentLabel, "จ่ายเงินสด");
    assert.equal(parsed.actorName, "พนักงานกะ");
    assert.equal(parsed.lines[0]?.iconSrc, STAFF_BILL_SAFE_ICONS.ice);
  });
});
