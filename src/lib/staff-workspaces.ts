import type { LegacyOwnerView } from "./staff-views.ts";

/** Colour of the light behind a workspace. Values live in staff-living-surface-v1.css. */
export type StaffScene = "sales" | "service" | "stock" | "product" | "money" | "system";
export type WorkspaceTone = "mint" | "sky" | "gold" | "neutral";
export interface StaffWorkspace {
  view: LegacyOwnerView;
  label: string;
  /** One short line for the menu cards; the full text is `description`. */
  summary: string;
  description: string;
  action: string;
  icon: string;
  tone: WorkspaceTone;
  scene: StaffScene;
  /** Extra search terms for tasks that live as tabs inside this destination. */
  keywords?: string;
}

/**
 * Views that are tabs of one real panel, not separate destinations.
 * Deep links (`?view=freebie`, `?view=quota`) keep working and land on the
 * merged destination; navigation only ever shows the destination once.
 */
export const STAFF_WORKSPACE_ALIASES: Partial<Record<LegacyOwnerView, LegacyOwnerView>> = {
  freebie: "perks",
  quota: "perks",
};

export function canonicalStaffWorkspaceView(view: LegacyOwnerView): LegacyOwnerView {
  return STAFF_WORKSPACE_ALIASES[view] ?? view;
}

/** One destination per task, shared by the sidebar, home cards and mobile menu. */
export const STAFF_WORKSPACES: readonly StaffWorkspace[] = [
  {
    view: "dash",
    label: "ภาพรวมร้าน",
    summary: "ยอดขายและกำไร",
    description: "ดูยอดขาย กำไร และความเคลื่อนไหวของร้าน",
    action: "ดูภาพรวม",
    icon: "/assets/icons/chips/cash.webp",
    tone: "mint",
    scene: "sales",
  },
  {
    view: "pos",
    label: "ขายหน้าร้าน",
    summary: "เปิดบิลขายใหม่",
    description: "เลือกสินค้า รับเงิน และเปิดบิลขายใหม่",
    action: "เปิดบิลขาย",
    icon: "/assets/icons/chips/pos.webp",
    tone: "mint",
    scene: "sales",
  },
  {
    view: "orders",
    label: "ออเดอร์ลูกค้า",
    summary: "รับและตรวจบิล",
    description: "รับออเดอร์ อัปเดตสถานะ และตรวจรายการบิล",
    action: "จัดการออเดอร์",
    icon: "/assets/icons/chips/scooter.webp",
    tone: "sky",
    scene: "service",
  },
  {
    view: "ledger",
    label: "รายรับ–รายจ่าย",
    summary: "เงินเข้าและเงินออก",
    description: "บันทึกรายการเงินเข้า เงินออก และสำรองจ่าย",
    action: "เปิดบัญชีร้าน",
    icon: "/assets/icons/chips/cash-drawer.webp",
    tone: "gold",
    scene: "money",
  },
  {
    view: "vault",
    label: "ตู้เซฟ",
    summary: "เติม เบิก โยกเงิน",
    description: "ตรวจยอด เติม–เบิก และโยกเงินกับเก๊ะตามสิทธิ์",
    action: "เปิดตู้เซฟ",
    icon: "/assets/icons/chips/safe.webp",
    tone: "gold",
    scene: "money",
  },
  {
    view: "shift",
    label: "สรุปและปิดกะ",
    summary: "นับเงินสดและบันทึกยอดสิ้นกะ",
    description: "นับเงินสด ตรวจส่วนต่าง และบันทึกยอดปิดกะ",
    action: "ตรวจยอดกะ",
    icon: "/assets/icons/chips/shift-lock.webp",
    tone: "gold",
    scene: "money",
  },
  {
    view: "stock",
    label: "สต็อกสินค้า",
    summary: "คงเหลือและรับของ",
    description: "ตรวจคงเหลือ รับของเข้า และปรับจำนวนสินค้า",
    action: "เปิดคลังสินค้า",
    icon: "/assets/icons/chips/stock.webp",
    tone: "sky",
    scene: "stock",
  },
  {
    view: "boil",
    label: "หม้อต้มและต้นทุน",
    summary: "แผนผลิตและต้นทุน",
    description: "วางแผนผลิต คำนวณต้นทุน และนำเข้าสต็อก",
    action: "วางแผนผลิต",
    icon: "/assets/icons/chips/brew-pot.webp",
    tone: "sky",
    scene: "stock",
  },
  {
    view: "menu",
    label: "สินค้าและราคา",
    summary: "เพิ่มสินค้า ตั้งราคา",
    description: "เพิ่ม–แก้สินค้า ตั้งราคา และเปิด–ปิดการขาย",
    action: "จัดการสินค้า",
    icon: "/assets/icons/chips/bottle-b2.webp",
    tone: "sky",
    scene: "product",
  },
  {
    view: "stamp",
    label: "สมาชิกและแต้ม",
    summary: "ค้นหาและปั๊มแต้ม",
    description: "ค้นหาสมาชิก ปั๊มแต้ม และดูข้อมูลลูกค้า",
    action: "เปิดรายชื่อสมาชิก",
    icon: "/assets/icons/chips/vip-card.webp",
    tone: "mint",
    scene: "money",
  },
  {
    view: "perks",
    label: "แจก แถม และโควต้า",
    summary: "บันทึกของแจกแถม",
    description: "แจกฟรี/ให้ชิม ของแถมตามโปร และโควต้าพนักงาน — เลือกหมวดในหน้าเดียว ตัดสต็อกจริงทุกครั้งที่บันทึก",
    action: "บันทึกแจก แถม หรือโควต้า",
    icon: "/assets/icons/chips/crown.webp",
    tone: "mint",
    scene: "money",
    keywords: "แจกสินค้า แจกฟรี ให้ชิม ของแถมลูกค้า แถม โปรโมชัน โควต้าพนักงาน โควต้า perks freebie quota",
  },
  {
    view: "staffbuy",
    label: "พนักงานซื้อราคาทุน",
    summary: "บันทึกซื้อราคาทุน",
    description: "เปิดรายการซื้อราคาทุน ระบุจำนวนและยอดเงิน",
    action: "บันทึกซื้อราคาทุน",
    icon: "/assets/icons/chips/basket.webp",
    tone: "gold",
    scene: "sales",
  },
  {
    view: "logs",
    label: "ประวัติทั้งหมด",
    summary: "ค้นหาย้อนหลัง",
    description: "ค้นหาย้อนหลังและตรวจรายการจากทุกระบบ",
    action: "ค้นหาประวัติ",
    icon: "/assets/icons/chips/history.webp",
    tone: "neutral",
    scene: "service",
  },
  {
    view: "bot",
    label: "Telegram",
    summary: "บอทและแจ้งเตือน",
    description: "ตรวจสถานะบอทและการแจ้งเตือนของร้าน",
    action: "เปิดศูนย์แจ้งเตือน",
    icon: "/assets/icons/chips/telegram.webp",
    tone: "neutral",
    scene: "service",
  },
  {
    view: "settings",
    label: "ตั้งค่าระบบ",
    summary: "การเงิน เสียง ผู้ใช้",
    description: "ตั้งต้นการเงิน เสียงแจ้งเตือน และข้อมูลผู้ใช้กะ",
    action: "เปิดการตั้งค่า",
    icon: "/assets/icons/chips/settings.webp",
    tone: "neutral",
    scene: "system",
  },
  {
    view: "media",
    label: "อัลบั้มและจัดระเบียบไฟล์",
    summary: "สลิป ใบเสร็จ เอกสาร",
    description: "เลือกจากอัลบั้มมือถือ วิเคราะห์สลิป ใบเสร็จ สต็อก และเอกสาร",
    action: "เปิดอัลบั้มไฟล์",
    icon: "/assets/icons/chips/qr-scan.webp",
    tone: "sky",
    scene: "service",
    keywords: "อัลบั้ม ไฟล์ รูป สลิป ใบเสร็จ จัดระเบียบ media album organizer",
  },
];

export function findStaffWorkspace(view: LegacyOwnerView): StaffWorkspace {
  const canonical = canonicalStaffWorkspaceView(view);
  return STAFF_WORKSPACES.find((item) => item.view === canonical) ?? STAFF_WORKSPACES[0];
}

export function filterStaffWorkspaces(query: string): readonly StaffWorkspace[] {
  const key = query.trim().toLocaleLowerCase("th-TH");
  return key
    ? STAFF_WORKSPACES.filter((item) =>
        `${item.label} ${item.summary} ${item.description} ${item.action} ${item.view} ${item.keywords ?? ""}`
          .toLocaleLowerCase("th-TH")
          .includes(key),
      )
    : STAFF_WORKSPACES;
}

/** Visual sections only: every destination remains one click away. */
export const STAFF_WORKSPACE_SECTIONS = [
  {
    id: "overview",
    label: "ภาพรวมและตรวจสอบ",
    short: "ภาพรวม",
    icon: "/assets/icons/chips/cash.webp",
    scene: "sales",
    description: "ดูสถานการณ์ร้านและค้นหารายการย้อนหลัง",
    views: ["dash", "logs"],
  },
  {
    id: "sales",
    label: "ขายและออเดอร์",
    short: "ขาย",
    icon: "/assets/icons/chips/pos.webp",
    scene: "sales",
    description: "เปิดบิลหน้าร้านและดูแลออเดอร์ลูกค้า",
    views: ["pos", "orders"],
  },
  {
    id: "inventory",
    label: "สินค้าและการผลิต",
    short: "สินค้า",
    icon: "/assets/icons/chips/stock.webp",
    scene: "stock",
    description: "คงเหลือ ต้นทุนผลิต เมนูและราคา",
    views: ["stock", "boil", "menu"],
  },
  {
    id: "money",
    label: "เงินและปิดกะ",
    short: "เงิน",
    icon: "/assets/icons/chips/safe.webp",
    scene: "money",
    description: "บัญชีร้าน ตู้เซฟ และตรวจยอดสิ้นกะ",
    views: ["ledger", "vault", "shift"],
  },
  {
    id: "people",
    label: "สมาชิกและพนักงาน",
    short: "สมาชิก",
    icon: "/assets/icons/chips/crown.webp",
    scene: "money",
    description: "แต้มลูกค้า แจก แถม และสิทธิ์พนักงาน",
    views: ["stamp", "perks", "staffbuy"],
  },
  {
    id: "system",
    label: "ระบบและการแจ้งเตือน",
    short: "ระบบ",
    icon: "/assets/icons/chips/settings.webp",
    scene: "system",
    description: "Telegram และการตั้งค่าหลังบ้าน",
    views: ["bot", "settings", "media"],
  },
] as const satisfies readonly {
  id: string;
  label: string;
  short: string;
  icon: string;
  scene: StaffScene;
  description: string;
  views: readonly LegacyOwnerView[];
}[];

export function groupStaffWorkspaces(query = "") {
  const matches = new Map(filterStaffWorkspaces(query).map((item) => [item.view, item]));
  return STAFF_WORKSPACE_SECTIONS.map((section) => ({
    ...section,
    items: section.views.flatMap((view) => {
      const item = matches.get(view);
      return item ? [item] : [];
    }),
  })).filter((section) => section.items.length > 0);
}
