import { parseSlipText } from "./slip-ocr.ts";

export const STAFF_MEDIA_STORE_KEY = "jg-staff-media-organizer-v1";
export const STAFF_MEDIA_MAX_ITEMS = 80;
export const STAFF_MEDIA_THUMB_MAX = 96;

export const STAFF_MEDIA_CATEGORIES = [
  "slip",
  "receipt",
  "stock",
  "docs",
  "other",
] as const;

export type StaffMediaCategory = (typeof STAFF_MEDIA_CATEGORIES)[number];

export const STAFF_MEDIA_CATEGORY_LABEL: Record<StaffMediaCategory, string> = {
  slip: "สลิปโอนเงิน",
  receipt: "ใบเสร็จค่าใช้จ่าย",
  stock: "รูปสต็อก-สินค้า",
  docs: "เอกสาร-ตาราง",
  other: "อื่นๆ",
};

export interface StaffMediaRecord {
  id: string;
  name: string;
  suggestedName: string;
  mime: string;
  size: number;
  category: StaffMediaCategory;
  tags: string[];
  width: number | null;
  height: number | null;
  addedAt: string;
  notes: string;
  thumb: string | null;
}

export interface StaffMediaAnalysisInput {
  name: string;
  mime: string;
  size: number;
  width?: number | null;
  height?: number | null;
  text?: string | null;
}

export interface StaffMediaAnalysis {
  category: StaffMediaCategory;
  tags: string[];
  suggestedName: string;
  notes: string;
}

const SLIP_NAME = /slip|สลิป|โอน|promptpay|พร้อมเพย์|kbank|scb|k\+|truemoney|payment/i;
const RECEIPT_NAME = /receipt|invoice|ใบเสร็จ|ใบกำกับ|ค่าใช้จ่าย|expense|7-eleven|makro|lotus|vat/i;
const STOCK_NAME = /stock|สต[็อ]อก|สินค้า|product|sku|คลัง|inventory|ชั้นวาง/i;
const DOC_EXT = /\.(pdf|csv|xlsx|xls|txt|json)$/i;
const IMAGE_MIME = /^image\//i;

function extOf(name: string): string {
  const m = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m?.[1] ?? "";
}

function stampName(category: StaffMediaCategory, original: string, when = new Date()): string {
  const ext = extOf(original) || (IMAGE_MIME.test(original) ? "jpg" : "dat");
  const y = when.getFullYear();
  const mo = String(when.getMonth() + 1).padStart(2, "0");
  const d = String(when.getDate()).padStart(2, "0");
  const hh = String(when.getHours()).padStart(2, "0");
  const mm = String(when.getMinutes()).padStart(2, "0");
  const prefix =
    category === "slip"
      ? "slip"
      : category === "receipt"
        ? "receipt"
        : category === "stock"
          ? "stock"
          : category === "docs"
            ? "doc"
            : "file";
  return `${prefix}-${y}${mo}${d}-${hh}${mm}.${ext}`;
}

function uniqueTags(tags: string[]): string[] {
  return [...new Set(tags.map((t) => t.trim()).filter(Boolean))].slice(0, 8);
}

export function analyzeStaffMedia(input: StaffMediaAnalysisInput): StaffMediaAnalysis {
  const name = input.name || "untitled";
  const mime = input.mime || "";
  const text = (input.text ?? "").trim();
  const width = input.width ?? null;
  const height = input.height ?? null;
  const tallShot = Boolean(width && height && height / width >= 1.55);
  const tags: string[] = [];
  let category: StaffMediaCategory = "other";
  let notes = "จัดจากชื่อไฟล์และชนิดไฟล์";

  if (DOC_EXT.test(name) || /pdf|csv|sheet|excel|json|text\/plain/i.test(mime)) {
    category = "docs";
    tags.push("เอกสาร");
    notes = "เอกสารหรือตารางจากชนิดไฟล์";
  }

  if (SLIP_NAME.test(name) || (IMAGE_MIME.test(mime) && tallShot && !STOCK_NAME.test(name))) {
    category = "slip";
    tags.push("สลิป");
    if (tallShot) tags.push("ภาพแนวตั้ง");
    notes = tallShot ? "ภาพแนวตั้งแบบสลิปมือถือ" : "ชื่อไฟล์เข้าข่ายสลิปโอนเงิน";
  } else if (RECEIPT_NAME.test(name)) {
    category = "receipt";
    tags.push("ใบเสร็จ");
    notes = "ชื่อไฟล์เข้าข่ายใบเสร็จค่าใช้จ่าย";
  } else if (STOCK_NAME.test(name)) {
    category = "stock";
    tags.push("สต็อก");
    notes = "ชื่อไฟล์เข้าข่ายรูปสต็อกหรือสินค้า";
  } else if (IMAGE_MIME.test(mime) && category === "other" && !tallShot) {
    category = "stock";
    tags.push("สต็อก");
    notes = "รูปภาพทั่วไป จัดเป็นรูปสต็อก-สินค้า";
  }

  if (text) {
    const slip = parseSlipText(text);
    if (slip.bank || slip.sourceType === "slip" || /โอนเงิน|รายการโอน|promptpay/i.test(text)) {
      category = "slip";
      tags.push("OCR สลิป");
      if (slip.bank) tags.push(slip.bank);
      if (slip.amount) tags.push(`฿${slip.amount}`);
      notes = slip.amount
        ? `OCR พบยอด ${slip.amount.toLocaleString("th-TH")} บาท`
        : "OCR พบข้อความสลิปโอนเงิน";
    } else if (slip.sourceType === "receipt" || RECEIPT_NAME.test(text)) {
      category = "receipt";
      tags.push("OCR ใบเสร็จ");
      notes = "OCR พบข้อความใบเสร็จ";
    } else if (STOCK_NAME.test(text)) {
      category = "stock";
      tags.push("OCR สต็อก");
      notes = "OCR พบข้อความสต็อกหรือสินค้า";
    }
  }

  if (IMAGE_MIME.test(mime)) tags.push("รูปภาพ");
  if (mime.includes("pdf")) tags.push("PDF");
  if (/csv|sheet|excel/i.test(mime) || /\.(csv|xlsx|xls)$/i.test(name)) tags.push("ตาราง");

  return {
    category,
    tags: uniqueTags(tags),
    suggestedName: stampName(category, name),
    notes,
  };
}

export function summarizeStaffMedia(items: readonly StaffMediaRecord[]) {
  const counts = Object.fromEntries(STAFF_MEDIA_CATEGORIES.map((c) => [c, 0])) as Record<
    StaffMediaCategory,
    number
  >;
  let totalSize = 0;
  for (const item of items) {
    counts[item.category] += 1;
    totalSize += item.size;
  }
  return { counts, totalSize, total: items.length };
}

export function formatStaffMediaBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function staffMediaManifestJson(items: readonly StaffMediaRecord[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      summary: summarizeStaffMedia(items),
      items: items.map(({ thumb: _thumb, ...rest }) => rest),
    },
    null,
    2,
  );
}

export function staffMediaManifestCsv(items: readonly StaffMediaRecord[]): string {
  const header = ["id", "name", "suggestedName", "category", "tags", "mime", "size", "width", "height", "notes"];
  const rows = items.map((item) =>
    [
      item.id,
      item.name,
      item.suggestedName,
      STAFF_MEDIA_CATEGORY_LABEL[item.category],
      item.tags.join("|"),
      item.mime,
      String(item.size),
      item.width ?? "",
      item.height ?? "",
      item.notes,
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

export function staffMediaChecklist(items: readonly StaffMediaRecord[]): string {
  const summary = summarizeStaffMedia(items);
  const lines = [
    `อัลบั้มและจัดระเบียบไฟล์ · ${summary.total} รายการ · ${formatStaffMediaBytes(summary.totalSize)}`,
    ...STAFF_MEDIA_CATEGORIES.map(
      (c) => `- ${STAFF_MEDIA_CATEGORY_LABEL[c]}: ${summary.counts[c]}`,
    ),
    "",
    ...items.map(
      (item) =>
        `• [${STAFF_MEDIA_CATEGORY_LABEL[item.category]}] ${item.name} → ${item.suggestedName} (${item.tags.join(", ") || "ไม่มีแท็ก"})`,
    ),
  ];
  return lines.join("\n");
}

function isRecord(value: unknown): value is StaffMediaRecord {
  if (!value || typeof value !== "object") return false;
  const row = value as StaffMediaRecord;
  return typeof row.id === "string" && typeof row.name === "string" && STAFF_MEDIA_CATEGORIES.includes(row.category);
}

export function loadStaffMediaRecords(): StaffMediaRecord[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STAFF_MEDIA_STORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRecord).slice(0, STAFF_MEDIA_MAX_ITEMS);
  } catch {
    return [];
  }
}

export function saveStaffMediaRecords(items: readonly StaffMediaRecord[]): void {
  if (typeof localStorage === "undefined") return;
  const slim = items.slice(0, STAFF_MEDIA_MAX_ITEMS).map((item) => ({
    ...item,
    thumb: item.thumb && item.thumb.length < 24_000 ? item.thumb : null,
  }));
  try {
    localStorage.setItem(STAFF_MEDIA_STORE_KEY, JSON.stringify(slim));
  } catch {
    try {
      localStorage.setItem(
        STAFF_MEDIA_STORE_KEY,
        JSON.stringify(slim.map((item) => ({ ...item, thumb: null }))),
      );
    } catch {
      /* quota still exceeded — keep in-memory only */
    }
  }
}

export async function makeStaffMediaThumb(file: File): Promise<{
  thumb: string | null;
  width: number | null;
  height: number | null;
}> {
  if (typeof document === "undefined" || !file.type.startsWith("image/")) {
    return { thumb: null, width: null, height: null };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image"));
      el.src = url;
    });
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const scale = Math.min(1, STAFF_MEDIA_THUMB_MAX / Math.max(width, height, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return { thumb: null, width, height };
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { thumb: canvas.toDataURL("image/jpeg", 0.62), width, height };
  } catch {
    return { thumb: null, width: null, height: null };
  } finally {
    URL.revokeObjectURL(url);
  }
}
