import type { Sql } from "./db.ts";
import { findProduct } from "./catalog.ts";
import type { ValidatedOrderLine } from "./ops-validators.ts";

/** Check a customer's cart against the shop's own menu, and take names and prices from there. */
export async function priceCustomerItems(sql: Sql, items: ValidatedOrderLine[]): Promise<ValidatedOrderLine[]> {
  const rows = await sql<{ id: string; name: string; price: number; in_stock: boolean; is_deleted: boolean }>`
    select id, name, price::float8 as price, in_stock, is_deleted from menu_items_custom`;
  const custom = new Map(rows.map((r) => [r.id, r]));
  return items.map((line) => {
    const own = custom.get(line.id);
    const product = own ?? findProduct(line.id);
    if (!product || own?.is_deleted || own?.in_stock === false) {
      throw new Error(`“${line.name}” ไม่มีขายแล้ว กรุณารีเฟรชหน้าแล้วเลือกใหม่`);
    }
    if (product.price !== line.price) {
      throw new Error(`ราคา “${product.name}” เปลี่ยนเป็น ฿${product.price} แล้ว กรุณารีเฟรชหน้าก่อนสั่ง`);
    }
    return { id: line.id, name: product.name, qty: line.qty, price: product.price };
  });
}
