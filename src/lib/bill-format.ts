import { MENU } from "./catalog.ts";
import { BRAND_ASSETS, getModernProductIcon } from "./brand-assets.ts";
import type { FeedItem } from "./ledger-api.ts";
import { normalizeJaguarProductName } from "./asset-map.ts";
import { JAGUAR_MINI_ICONS, resolveJaguarMiniIcon, resolveProductIcon } from "./iconMap.ts";

/**
 * JAGUAR SPK — Space-Action Hierarchical Bill Formatter
 *
 * 1. Reduces verbose template & product names into short, memorable labels.
 * 2. Extracts structured hierarchy from any FeedItem (structured or legacy `sub` text):
 *    - Sequential Bill Number (`รายการที่ #N`)
 *    - Operator (`ผู้ทำรายการ`) & Member (`สมาชิก`)
 *    - Payment Group (`เงินสด` vs `เงินโอน` vs `รายจ่าย`)
 *    - Airy Product Lines with 1-to-1 mini-icons
 *    - Clean remarks & price override badges
 */

export interface StructuredBillLine {
  id?: string;
  shortName: string;
  rawName: string;
  qty: number;
  price?: number;
  iconSrc: string;
}

export type BillPaymentGroup = "cash" | "transfer" | "expense";

export interface StructuredBillView {
  billCode: string | null;
  shortHeaderTitle: string;
  paymentGroup: BillPaymentGroup;
  paymentLabel: string;
  paymentSubLabel: string | null;
  actorName: string;
  memberName: string | null;
  vipTag: string | null;
  priceOverrideNote: string | null;
  cleanRemark: string | null;
  lines: StructuredBillLine[];
}

const SHORT_NAME_BY_ID: Record<string, string> = {
  red: "ฝาแดง 1L",
  silver: "ฝาเงิน 1L",
  kai: "ฝาไก่ 1L",
  "palm-fresh": "น้ำตาลสด",
  "cap-gy": "แคปซูล ข-ย",
  "fatech-syrup": "ฟาเทค",
  "set-150-cap2fa1": "เซตโปร 150",
  "set-200-cap3fa1": "เซตโปร 200",
  king: "คิง 1G",
  superboof: "ซุปเปอร์บูฟ 3G",
  superboof1: "ซุปเปอร์บูฟ 1G",
  mochi: "โมชิ 1G",
  miami: "ไมอามี่ 1G",
  trim: "ทริม 1G",
  "vess-red": "Vess แดง",
  "vess-green": "Vess เขียว",
  kruengthip: "กรองทิพย์",
  "texas-blue": "Texas ฟ้า",
  "combo-150": "คอมโบ 150",
  "pos-trio-mix": "เซต 3 ขวด",
  "combo-120": "คู่ดูโอ้ 120",
};

const SHORT_NAME_REPLACERS: readonly [RegExp, string][] = [
  [/น้ำกระท่อม\s*(?:1\s*ลิตร|1L)?\s*สูตรแดง|น้ำกระท่อมฝาแดง\s*1L?/gi, "ฝาแดง 1L"],
  [/น้ำกระท่อม\s*(?:1\s*ลิตร|1L)?\s*สูตรเงิน|น้ำกระท่อมฝาเงิน\s*1L?/gi, "ฝาเงิน 1L"],
  [/น้ำกระท่อม\s*(?:1\s*ลิตร|1L)?\s*สูตรไก่|น้ำกระท่อมฝา(?:ทอง|ไก่)\s*1L?/gi, "ฝาไก่ 1L"],
  [/น้ำตาลสดแท้(?:แช่เย็น)?/gi, "น้ำตาลสด"],
  [/แคปซูลเขียว-?เหลือง/gi, "แคปซูล ข-ย"],
  [/ไซรัปฟาเทค|ฟาเทค\s*ไซรัป/gi, "ฟาเทค"],
  [/บุหรี่\s*กรองทิพย์(?:\s*90)?/gi, "กรองทิพย์"],
  [/บุหรี่\s*Vess\s*แดง/gi, "Vess แดง"],
  [/บุหรี่\s*Vess\s*เขียว/gi, "Vess เขียว"],
  [/บุหรี่\s*Texas\s*ฟ้า/gi, "Texas ฟ้า"],
  [/\s*\([A-Za-z0-9\s.'-]{2,24}\)/g, ""], // strip English parentheticals e.g. "(Moshi)", "(Superboof)"
];

export function shortenBillItemName(rawName: string, id?: string): string {
  if (id && SHORT_NAME_BY_ID[id]) {
    return SHORT_NAME_BY_ID[id];
  }
  let s = normalizeJaguarProductName(String(rawName || "").trim());
  if (!s) return "สินค้า";

  const exactCatalog = MENU.find((m) => m.name === s || (id && m.id === id));
  if (exactCatalog && SHORT_NAME_BY_ID[exactCatalog.id]) {
    return SHORT_NAME_BY_ID[exactCatalog.id];
  }

  for (const [rx, rep] of SHORT_NAME_REPLACERS) {
    s = s.replace(rx, rep);
  }
  s = s.replace(/\s{2,}/g, " ").trim();
  return s.length > 26 ? `${s.slice(0, 25).trim()}…` : s;
}

export function resolveMiniIconForName(rawName: string, id?: string): string {
  const semanticIcon = resolveJaguarMiniIcon(rawName);
  if (semanticIcon !== JAGUAR_MINI_ICONS.GENERIC_FALLBACK) return semanticIcon;
  if (id === "ice-cup") return JAGUAR_MINI_ICONS.ICE_CUBE;
  if (id === "palm-fresh") return JAGUAR_MINI_ICONS.BAR_MIXER_SET;
  if (id) {
    const known = MENU.find((m) => m.id === id);
    if (known || ["combo-150", "pos-trio-mix", "combo-120"].includes(id)) {
      return getModernProductIcon(id, known?.cat);
    }
  }
  const clean = rawName.toLowerCase();
  const found = MENU.find(
    (m) =>
      rawName.includes(m.name) ||
      (SHORT_NAME_BY_ID[m.id] && rawName.includes(SHORT_NAME_BY_ID[m.id])),
  );
  if (found) return getModernProductIcon(found.id, found.cat);

  if (clean.includes("ฝาแดง") || clean.includes("สูตรแดง")) return BRAND_ASSETS.pos_mini.kratom_red_1l;
  if (clean.includes("ฝาเงิน") || clean.includes("สูตรเงิน")) return BRAND_ASSETS.pos_mini.kratom_silver_1l;
  if (clean.includes("ฝาไก่") || clean.includes("สูตรไก่") || clean.includes("ฝาทอง"))
    return BRAND_ASSETS.pos_mini.kratom_kai_1l;
  if (clean.includes("vess") || clean.includes("กรองทิพย์") || clean.includes("บุหรี่") || clean.includes("texas") || clean.includes("ซอง"))
    return resolveProductIcon(rawName);
  if (clean.includes("โมชิ") || clean.includes("moshi") || clean.includes("mochi"))
    return BRAND_ASSETS.pos_mini.flower_mochi_1g;
  if (clean.includes("ซุปเปอร์บูฟ") || clean.includes("superboof"))
    return clean.includes("3g")
      ? BRAND_ASSETS.pos_mini.flower_superboof_3g
      : BRAND_ASSETS.pos_mini.flower_superboof_1g;
  if (clean.includes("คิง") || clean.includes("king")) return BRAND_ASSETS.pos_mini.flower_king_1g;
  if (clean.includes("ไมอามี่") || clean.includes("miami")) return BRAND_ASSETS.pos_mini.flower_miami_1g;
  if (clean.includes("ทริม") || clean.includes("trim")) return BRAND_ASSETS.pos_mini.flower_trim_1g;
  if (clean.includes("กรองทิพย์")) return BRAND_ASSETS.pos_mini.smoke_krongthip;
  if (clean.includes("vess") && clean.includes("เขียว")) return BRAND_ASSETS.pos_mini.smoke_vess_green;
  if (clean.includes("vess")) return BRAND_ASSETS.pos_mini.smoke_vess_red;
  if (clean.includes("texas")) return BRAND_ASSETS.pos_mini.smoke_texas_blue;
  if (clean.includes("น้ำตาลสด")) return BRAND_ASSETS.pos_mini.palm_fresh;
  if (clean.includes("ฟาเทค")) return BRAND_ASSETS.pos_mini.pro_fatech;
  if (clean.includes("แคปซูล") || clean.includes("เขียว-เหลือง")) return BRAND_ASSETS.pos_mini.pro_cap_gy;
  if (clean.includes("คอมโบ")) return BRAND_ASSETS.pos_mini.combo_150;
  return resolveJaguarMiniIcon(rawName);
}

function parseLineToken(tok: string): StructuredBillLine | null {
  const clean = tok.trim();
  if (!clean) return null;
  const qtyMatch = clean.match(/^(.*?)\s*[×xX]\s*(\d+)\s*$/);
  const rawName = (qtyMatch ? qtyMatch[1] : clean).trim();
  const qty = qtyMatch ? Math.max(1, Number(qtyMatch[2]) || 1) : 1;
  if (!rawName) return null;
  return {
    rawName,
    shortName: shortenBillItemName(rawName),
    qty,
    iconSrc: resolveMiniIconForName(rawName),
  };
}

export function parseStructuredBill(item: FeedItem): StructuredBillView {
  const combined = `${item.label ?? ""} ${item.area ?? ""} ${item.method ?? ""} ${item.sub ?? ""}`.toLowerCase();

  // 1. Payment Group ("เงินสด" vs "เงินโอน" vs "รายจ่าย")
  let paymentGroup: BillPaymentGroup = "cash";
  let paymentLabel = "เงินสด";
  let paymentSubLabel: string | null = null;

  if (item.kind === "expense") {
    paymentGroup = "expense";
    paymentLabel = item.method === "transfer" || combined.includes("พักทุน") || combined.includes("โอน")
      ? "จ่ายโอน"
      : "จ่ายเงินสด";
    paymentSubLabel = item.category ? shortenBillItemName(item.category) : "รายจ่ายร้าน";
  } else if (
    item.src === "slip" ||
    item.method === "qr" ||
    item.method === "transfer" ||
    combined.includes("qr") ||
    combined.includes("โอน") ||
    combined.includes("สลิป")
  ) {
    paymentGroup = "transfer";
    paymentLabel = "เงินโอน";
    paymentSubLabel = item.src === "slip" ? "สลิปธนาคาร" : "QR / ธนาคาร";
  } else {
    paymentGroup = "cash";
    paymentLabel = "เงินสด";
    paymentSubLabel = "รับสดหน้าเคาน์เตอร์";
  }

  // 2. Bill Code & Short Title
  const codeMatch =
    item.orderCode ||
    item.label.match(/SPK-[A-Z0-9]+/i)?.[0]?.toUpperCase() ||
    null;

  const shortHeaderTitle = codeMatch
    ? codeMatch
    : shortenBillItemName(item.label.replace(/^บิล\s+/i, ""));

  // 3. Parse sub segments (`·` separated) for operator, member, price override, remarks & fallback product lines
  const segments = (item.sub ?? "")
    .split("·")
    .map((s) => s.trim())
    .filter(Boolean);

  let actorName = item.staffLabel?.trim() || "";
  let memberName: string | null = null;
  let priceOverrideNote: string | null = null;
  const remarkParts: string[] = [];
  const parsedFallbackLines: StructuredBillLine[] = [];

  for (const seg of segments) {
    if (/^(เคาน์เตอร์|หน้าร้าน|เงินสด|โอน\/?qr|โอน|qr|เดลิเวอรี่)$/i.test(seg)) {
      continue;
    }
    const staffMatch = seg.match(/^โดย\s+(.+)$/);
    if (staffMatch) {
      if (!actorName) actorName = staffMatch[1].trim();
      continue;
    }
    const memberMatch = seg.match(/^สมาชิก\s+(.+)$/);
    if (memberMatch) {
      memberName = memberMatch[1].trim();
      continue;
    }
    if (/ราคาป้าย.*→.*รับจริง/.test(seg)) {
      priceOverrideNote = seg
        .replace("ราคาป้าย", "ป้าย")
        .replace("รับจริง", "รับ")
        .trim();
      continue;
    }

    // Detect product-item segments in `sub` (populate fallback lines if `item.items` absent, always exclude from remarks)
    if (item.kind === "income") {
      const strippedPlus = seg.replace(/\s*\+\d+\s*$/, "");
      const subTokens = strippedPlus.split(",").map((t) => t.trim()).filter(Boolean);
      const looksLikeItems =
        subTokens.length > 0 &&
        subTokens.every(
          (t) =>
            /[×xX]\s*\d+$/.test(t) ||
            MENU.some((m) => t.includes(m.name)) ||
            (item.items?.some((it) => t.includes(it.name)) ?? false) ||
            /1L|1G|3G|ฝาแดง|ฝาเงิน|ฝาไก่|กรองทิพย์|vess|texas|โมชิ|คิง|ไมอามี่|ซุปเปอร์บูฟ|ทริม|แคปซูล|ฟาเทค|น้ำตาลสด|คอมโบ/i.test(
              t,
            ),
        );
      if (looksLikeItems) {
        if (!item.items?.length && parsedFallbackLines.length === 0) {
          for (const tok of subTokens) {
            const pl = parseLineToken(tok);
            if (pl) parsedFallbackLines.push(pl);
          }
        }
        continue;
      }
    }

    remarkParts.push(seg);
  }

  // Also check explicit `item.note` if it has member / price override / human remark
  if (item.note) {
    const noteSegs = item.note.split("·").map((s) => s.trim()).filter(Boolean);
    for (const ns of noteSegs) {
      const mm = ns.match(/^สมาชิก\s+(.+)$/);
      if (mm) {
        if (!memberName) memberName = mm[1].trim();
        continue;
      }
      if (/ราคาป้าย.*→.*รับจริง/.test(ns)) {
        if (!priceOverrideNote) {
          priceOverrideNote = ns.replace("ราคาป้าย", "ป้าย").replace("รับจริง", "รับ").trim();
        }
        continue;
      }
      if (!remarkParts.includes(ns)) {
        remarkParts.push(ns);
      }
    }
  }

  if (!actorName) {
    actorName =
      item.advancedBy?.trim() ||
      (item.src === "telegram" ? "บอท Telegram" : item.src === "slip" ? "สแกนสลิป" : "พนักงานหน้าร้าน");
  }

  // 4. Structured Product Lines
  const expenseIcon = resolveJaguarMiniIcon(
    `${item.category ?? ""} ${item.label ?? ""} ${item.sub ?? ""}`,
  );
  const expenseFallbackLines: StructuredBillLine[] =
    item.kind === "expense" && !item.items?.length && expenseIcon !== JAGUAR_MINI_ICONS.GENERIC_FALLBACK
      ? [{
          id: item.id == null ? undefined : String(item.id),
          rawName: item.category || item.label,
          shortName: shortenBillItemName(item.category || item.label),
          qty: 1,
          iconSrc: expenseIcon,
        }]
      : [];
  const lines: StructuredBillLine[] =
    item.items && item.items.length > 0
      ? item.items.map((it) => ({
          id: it.id,
          rawName: it.name,
          shortName: shortenBillItemName(it.name, it.id),
          qty: Math.max(1, Number(it.qty) || 1),
          price: typeof it.price === "number" ? it.price : undefined,
          iconSrc: resolveMiniIconForName(it.name, it.id),
        }))
      : parsedFallbackLines.length > 0
        ? parsedFallbackLines
        : expenseFallbackLines;

  // Deduplicate remarkParts
  const uniqueRemarks = Array.from(new Set(remarkParts)).filter(
    (r) => r && !r.startsWith("โดย ") && !r.startsWith("สมาชิก "),
  );

  return {
    billCode: codeMatch,
    shortHeaderTitle,
    paymentGroup,
    paymentLabel,
    paymentSubLabel,
    actorName,
    memberName,
    vipTag: item.vipTag?.trim() || null,
    priceOverrideNote,
    cleanRemark: uniqueRemarks.length > 0 ? uniqueRemarks.join(" · ") : null,
    lines,
  };
}
