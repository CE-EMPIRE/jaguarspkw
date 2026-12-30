import assert from "node:assert/strict";
import test from "node:test";
import { MENU } from "./catalog.ts";
import { staffBillCategory } from "./staff-bill-icons.ts";

test("a bill line knows its shop category by id or by name", () => {
  assert.equal(staffBillCategory("อะไรก็ได้", "red")?.id, "bottle");
  assert.equal(staffBillCategory(MENU.find((item) => item.cat === "smoke")!.name)?.label, "บุหรี่");
  assert.equal(staffBillCategory("ค่าน้ำแข็ง"), null);
  assert.equal(staffBillCategory(" "), null);
});
