/**
 * Telegram bot & 2-Way Cyber-Chill Sync Engine (server-only).
 * Webhook: POST /api/telegram
 *
 * Supports BOTH environment variables (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`)
 * AND zero-redeploy database configuration (`bot_config`: `tg_bot_token`, `tg_webhook_secret`,
 * `tg_notify_matrix`). Staff link a chat with `/login <PIN>`; only linked chats can run commands.
 */
import { randomBytes } from "node:crypto";
import { getSql, type Sql } from "@/lib/db";
import { assertStaff, loginStaff, staffPin } from "@/lib/staff.server";
import { listStock, moveStock, recentMoves, resolveStockRow } from "@/lib/stock.server";
import {
  DEFAULT_TELEGRAM_NOTIFY_MATRIX,
  isValidTelegramBotToken,
  normalizeTelegramNotifyMatrix,
  parseTelegramNotifyMatrixJson,
  type TelegramNotifyMatrix,
} from "@/lib/telegram-config";

const API = process.env.TELEGRAM_API_BASE?.trim() || "https://api.telegram.org";
const baht = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;

export type TelegramRuntimeConfig = {
  botToken: string | null;
  tokenSource: "env" | "db" | null;
  webhookSecret: string | null;
  secretSource: "env" | "db" | null;
  notifyMatrix: TelegramNotifyMatrix;
};

let runtimeCache: { cfg: TelegramRuntimeConfig; exp: number } | null = null;
const RUNTIME_CACHE_TTL_MS = 15_000;

export function invalidateTelegramConfigCache(): void {
  runtimeCache = null;
}

async function ensureTelegramConfigTable(sql: Sql): Promise<void> {
  await sql`
    create table if not exists bot_config (
      key text primary key,
      value text not null,
      updated_at timestamptz not null default now()
    )`;
}

export async function resolveTelegramRuntimeConfig(sqlArg?: Sql): Promise<TelegramRuntimeConfig> {
  const now = Date.now();
  if (runtimeCache && runtimeCache.exp > now) {
    return runtimeCache.cfg;
  }

  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
  const envSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || null;

  let dbToken: string | null = null;
  let dbSecret: string | null = null;
  let matrixRaw: string | null = null;

  try {
    const sql = sqlArg ?? (await getSql());
    await ensureTelegramConfigTable(sql);
    const rows = await sql<{ key: string; value: string }>`
      select key, value
      from bot_config
      where key in ('tg_bot_token', 'tg_webhook_secret', 'tg_notify_matrix')`;
    for (const r of rows) {
      if (r.key === "tg_bot_token" && r.value.trim()) dbToken = r.value.trim();
      if (r.key === "tg_webhook_secret" && r.value.trim()) dbSecret = r.value.trim();
      if (r.key === "tg_notify_matrix") matrixRaw = r.value;
    }
  } catch {
    /* fallback to env defaults if DB unavailable */
  }

  // Prefer DB token if explicitly saved by owner in /staff UI, otherwise env token
  const botToken = dbToken || envToken;
  const tokenSource: "env" | "db" | null = dbToken ? "db" : envToken ? "env" : null;
  const webhookSecret = dbSecret || envSecret;
  const secretSource: "env" | "db" | null = dbSecret ? "db" : envSecret ? "env" : null;
  const notifyMatrix = matrixRaw
    ? parseTelegramNotifyMatrixJson(matrixRaw)
    : { ...DEFAULT_TELEGRAM_NOTIFY_MATRIX };

  const cfg: TelegramRuntimeConfig = {
    botToken,
    tokenSource,
    webhookSecret,
    secretSource,
    notifyMatrix,
  };
  runtimeCache = { cfg, exp: now + RUNTIME_CACHE_TTL_MS };
  return cfg;
}

export async function resolveTelegramBotToken(sqlArg?: Sql): Promise<string | null> {
  const cfg = await resolveTelegramRuntimeConfig(sqlArg);
  return cfg.botToken;
}

export async function telegramActive(sqlArg?: Sql): Promise<boolean> {
  return Boolean(await resolveTelegramBotToken(sqlArg));
}

/** Synchronous fast check (env or warm runtime cache). */
export function telegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim() || runtimeCache?.cfg.botToken);
}

export async function saveTelegramCredentialsInDb(
  sql: Sql,
  opts: { botToken?: string; webhookSecret?: string; clearToken?: boolean; autoGenerateSecret?: boolean },
): Promise<TelegramRuntimeConfig> {
  await ensureTelegramConfigTable(sql);

  if (opts.clearToken) {
    await sql`delete from bot_config where key in ('tg_bot_token', 'tg_webhook_secret')`;
    invalidateTelegramConfigCache();
    return resolveTelegramRuntimeConfig(sql);
  }

  if (opts.botToken !== undefined && opts.botToken.trim() !== "") {
    const cleanToken = opts.botToken.trim();
    if (!isValidTelegramBotToken(cleanToken)) {
      throw new Error("รูปแบบ Bot Token ไม่ถูกต้อง (ตัวอย่าง 123456789:ABCdef...)");
    }
    await sql`
      insert into bot_config (key, value, updated_at)
      values ('tg_bot_token', ${cleanToken}, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
  }

  if (opts.webhookSecret !== undefined && opts.webhookSecret.trim() !== "") {
    const cleanSecret = opts.webhookSecret.trim().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 128);
    if (cleanSecret) {
      await sql`
        insert into bot_config (key, value, updated_at)
        values ('tg_webhook_secret', ${cleanSecret}, now())
        on conflict (key) do update set value = excluded.value, updated_at = now()`;
    }
  } else if (opts.autoGenerateSecret) {
    const current = await resolveTelegramRuntimeConfig(sql);
    if (!current.webhookSecret) {
      const generated = `jgspk_${randomBytes(18).toString("hex")}`;
      await sql`
        insert into bot_config (key, value, updated_at)
        values ('tg_webhook_secret', ${generated}, now())
        on conflict (key) do update set value = excluded.value, updated_at = now()`;
    }
  }

  invalidateTelegramConfigCache();
  return resolveTelegramRuntimeConfig(sql);
}

export async function saveTelegramNotifyMatrixInDb(
  sql: Sql,
  matrixInput: unknown,
): Promise<TelegramNotifyMatrix> {
  await ensureTelegramConfigTable(sql);
  const normalized = normalizeTelegramNotifyMatrix(matrixInput);
  await sql`
    insert into bot_config (key, value, updated_at)
    values ('tg_notify_matrix', ${JSON.stringify(normalized)}, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
  invalidateTelegramConfigCache();
  return normalized;
}

export const TELEGRAM_BOT_COMMANDS = [
  { command: "pos", description: "⚡ ขายด่วน 1 แตะ & ตัดสต๊อก" },
  { command: "today", description: "💰 สรุปยอดขาย-รายจ่าย-กำไรวันนี้" },
  { command: "shift", description: "🔐 เช็กยอดเงินสดในเก๊ะ & เตรียมปิดกะ" },
  { command: "stock", description: "📦 เช็กสต๊อกคงเหลือทั้ง 18 SKU" },
  { command: "low", description: "⚠️ ดูรายการสินค้าใกล้หมด" },
  { command: "vip", description: "👑 เช็กแต้มบัตร VIP 10+1 ลูกค้า" },
  { command: "boil", description: "🫖 บันทึกหม้อต้ม & คำนวณต้นทุนขวด" },
  { command: "draw", description: "👷 บันทึกพนักงานเบิกเงิน" },
  { command: "vault", description: "🏦 ดูยอดตู้เซฟ & กระเป๋าเงิน 3 ส่วน" },
  { command: "orders", description: "🛵 ดูคิวออเดอร์รอรับหน้าร้าน" },
  { command: "live", description: "📡 ปักหมุดการ์ดสรุปยอดสด LIVE" },
  { command: "help", description: "🐆 คู่มือคำสั่งบอท JAGUAR SPK" },
] as const;

export async function syncTelegramBotCommands(tokenOverride?: string | null): Promise<boolean> {
  const token = tokenOverride || (await resolveTelegramBotToken());
  if (!token) return false;
  try {
    const r = await fetch(`${API}/bot${token}/setMyCommands`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ commands: TELEGRAM_BOT_COMMANDS }),
      signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

export type Kb = { text: string; callback_data: string }[][];

export async function sendTelegram(chatId: string | number, text: string, kb?: Kb) {
  const token = await resolveTelegramBotToken();
  if (!token) return false;
  try {
    const r = await fetch(`${API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        ...(kb ? { reply_markup: { inline_keyboard: kb } } : {}),
      }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** Raw Bot API call (JSON). Never throws. */
export async function tgCall(method: string, body: Record<string, unknown>) {
  const token = await resolveTelegramBotToken();
  if (!token) return false;
  try {
    const r = await fetch(`${API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** Upload a PNG card (sendPhoto multipart). Never throws. */
export async function sendPhotoTg(chatId: string | number, png: Buffer, caption: string, kb?: Kb, replyTo?: number) {
  const token = await resolveTelegramBotToken();
  if (!token) return false;
  try {
    const f = new FormData();
    f.set("chat_id", String(chatId));
    f.set("caption", caption.slice(0, 1000));
    f.set("parse_mode", "HTML");
    if (replyTo) f.set("reply_to_message_id", String(replyTo));
    if (kb) f.set("reply_markup", JSON.stringify({ inline_keyboard: kb }));
    f.set("photo", new Blob([new Uint8Array(png)], { type: "image/png" }), "card.png");
    const r = await fetch(`${API}/bot${token}/sendPhoto`, { method: "POST", body: f });
    return r.ok;
  } catch {
    return false;
  }
}

/** Upload an animation (GIF). Never throws. */
export async function sendAnimationTg(
  chatId: string | number,
  gif: Buffer,
  caption: string,
  dims: { width: number; height: number },
  kb?: Kb,
) {
  const token = await resolveTelegramBotToken();
  if (!token) return false;
  try {
    const f = new FormData();
    f.set("chat_id", String(chatId));
    f.set("caption", caption.slice(0, 1000));
    f.set("parse_mode", "HTML");
    f.set("width", String(dims.width));
    f.set("height", String(dims.height));
    if (kb) f.set("reply_markup", JSON.stringify({ inline_keyboard: kb }));
    f.set("animation", new Blob([new Uint8Array(gif)], { type: "image/gif" }), "card.gif");
    const r = await fetch(`${API}/bot${token}/sendAnimation`, { method: "POST", body: f });
    if (!r.ok) {
      console.error("sendAnimation http", r.status, await r.text());
      return false;
    }
    const j = (await r.json().catch(() => null)) as { result?: { message_id?: number } } | null;
    return j?.result?.message_id ?? true;
  } catch (e) {
    console.error("sendAnimation failed", e);
    return false;
  }
}

/** Push an alert to every linked staff chat. Never throws. */
export async function notifyStaff(text: string, kb?: Kb): Promise<number> {
  try {
    const sql = await getSql();
    const token = await resolveTelegramBotToken(sql);
    if (!token) return 0;
    const rows = await sql<{ chat_id: string }>`select chat_id from telegram_chats where notify`;
    if (!rows.length) return 0;
    const results = await Promise.all(rows.map((r) => sendTelegram(r.chat_id, text, kb)));
    return results.filter(Boolean).length;
  } catch {
    return 0;
  }
}

/** Card to every linked staff chat; falls back to plain text if rendering/upload fails. */
export async function notifyStaffCard(
  render: () => Promise<Buffer>,
  caption: string,
  kb?: Kb,
  renderGif?: () => Promise<Gif>,
) {
  try {
    const sql = await getSql();
    const token = await resolveTelegramBotToken(sql);
    const hasFb = Boolean(process.env.FB_PAGE_ACCESS_TOKEN?.trim());
    if (!token && !hasFb) return;
    const rows = token ? await sql<{ chat_id: string }>`select chat_id from telegram_chats where notify` : [];
    if (!rows.length && !hasFb) return;
    let anim: Gif | null = null;
    let png: Buffer | null = null;
    if (renderGif && rows.length > 0) {
      try {
        anim = await renderGif();
      } catch (e) {
        console.error("gif render failed", e);
      }
    }
    if (!anim) {
      try {
        png = await render();
      } catch (e) {
        console.error("card render failed", e);
      }
    }
    await Promise.all([
      ...rows.map(
        async (r) =>
          (anim && (await sendAnimationTg(r.chat_id, anim.gif, caption, anim, kb))) ||
          (png && (await sendPhotoTg(r.chat_id, png, caption, kb))) ||
          (await sendTelegram(r.chat_id, caption, kb)),
      ),
      (async () => {
        const { broadcastMessengerCard } = await import("@/lib/messenger.server");
        await broadcastMessengerCard(async () => png ?? (await render()), caption);
      })(),
    ]);
  } catch {
    /* best-effort */
  }
}

/* ---------------- Live board: one pinned animated card per chat, edited in place on every change ---------------- */
type Gif = { gif: Buffer; width: number; height: number };

async function liveCaption(sql: Sql) {
  const { ledgerSnapshot } = await import("@/lib/ledger.server");
  const snap = await ledgerSnapshot(sql);
  const t = new Date().toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" });
  const caption =
    `📡 <b>CYBER-CHILL LIVE · สรุปยอดวันนี้</b> (${t} น.)\n` +
    `🟢 รายรับ <b>${baht(snap.income)}</b> · 🔴 รายจ่าย <b>${baht(snap.expense)}</b>\n` +
    `🟡 กำไรสุทธิ <b>${baht(snap.income - snap.expense)}</b> · 🧾 บิล ${snap.orders} · รอรับ ${snap.pending}`;
  return { snap, caption };
}

/** Send + pin a live board in this chat. Returns false when Telegram rejected it. */
export async function startLiveBoard(chatId: string | number) {
  const sql = await getSql();
  const { summaryGif } = await import("@/lib/bot-cards.server");
  const { snap, caption } = await liveCaption(sql);
  const g = await summaryGif(snap, null);
  const id = await sendAnimationTg(chatId, g.gif, caption, g, MAIN_KB);
  if (typeof id !== "number") return false;
  await tgCall("pinChatMessage", { chat_id: chatId, message_id: id, disable_notification: true });
  await sql`insert into telegram_live (chat_id, kind, message_id) values (${String(chatId)}, 'today', ${id})
    on conflict (chat_id, kind) do update set message_id = excluded.message_id, updated_at = now()`;
  return true;
}

export async function stopLiveBoard(chatId: string | number) {
  const sql = await getSql();
  const rows = await sql<{ message_id: string }>`delete from telegram_live where chat_id = ${String(chatId)} returning message_id`;
  for (const r of rows) await tgCall("unpinChatMessage", { chat_id: chatId, message_id: Number(r.message_id) });
  return rows.length > 0;
}

/** Re-render the animated summary and swap it into every pinned live board. Never throws. */
export async function refreshLiveBoards() {
  try {
    const sql = await getSql();
    const token = await resolveTelegramBotToken(sql);
    if (!token) return;
    const boards = await sql<{ chat_id: string; message_id: string }>`select chat_id, message_id from telegram_live`;
    if (!boards.length) return;
    const { summaryGif } = await import("@/lib/bot-cards.server");
    const { snap, caption } = await liveCaption(sql);
    const g = await summaryGif(snap, null);
    await Promise.all(
      boards.map(async (b) => {
        const f = new FormData();
        f.set("chat_id", b.chat_id);
        f.set("message_id", String(b.message_id));
        f.set(
          "media",
          JSON.stringify({
            type: "animation",
            media: "attach://anim",
            caption,
            parse_mode: "HTML",
            width: g.width,
            height: g.height,
          }),
        );
        f.set("reply_markup", JSON.stringify({ inline_keyboard: MAIN_KB }));
        f.set("anim", new Blob([new Uint8Array(g.gif)], { type: "image/gif" }), "live.gif");
        const r = await fetch(`${API}/bot${token}/editMessageMedia`, { method: "POST", body: f }).catch(() => null);
        if (!r) return;
        if (r.ok) return void (await sql`update telegram_live set updated_at = now() where chat_id = ${b.chat_id}`);
        const txt = await r.text();
        if (/message to edit not found|chat not found|bot was kicked|MESSAGE_ID_INVALID/i.test(txt)) {
          await sql`delete from telegram_live where chat_id = ${b.chat_id}`;
        } else if (!/not modified/i.test(txt)) {
          console.error("live board edit", r.status, txt);
        }
      }),
    );
  } catch (e) {
    console.error("live board refresh failed", e);
  }
}

function chunk<T>(a: T[], n = 2): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
  return out;
}

export const MAIN_KB: Kb = [
  [
    { text: "⚡ ขายด่วน", callback_data: "c:pos" },
    { text: "💰 ยอดวันนี้", callback_data: "c:today" },
  ],
  [
    { text: "🔐 เช็กเก๊ะ/กะ", callback_data: "c:shift" },
    { text: "👑 เช็กแต้ม VIP", callback_data: "c:vip" },
  ],
  [
    { text: "📦 สต๊อก 18 SKU", callback_data: "c:stock" },
    { text: "🫖 ต้มหม้อ/ทุน", callback_data: "c:boil" },
  ],
  [
    { text: "🧾 ลงรายจ่าย/มิกเซอร์", callback_data: "c:exp" },
    { text: "👷 พนักงานเบิก", callback_data: "c:draw" },
  ],
  [
    { text: "🏦 เซฟ & กระเป๋า", callback_data: "c:vault" },
    { text: "➕ รับของเข้า", callback_data: "c:recv" },
  ],
  [
    { text: "⚠️ ใกล้หมด", callback_data: "c:low" },
    { text: "🛵 ออเดอร์ค้าง", callback_data: "c:orders" },
  ],
];

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function notifyNewOrder(o: {
  code: string;
  total: number;
  items: { name: string; qty: number }[];
  area: string | null;
}) {
  const cfg = await resolveTelegramRuntimeConfig();
  if (!cfg.notifyMatrix.notifyNewOrder) return;
  const lines = o.items.map((i) => `• ${esc(i.name)} ×${i.qty}`).join("\n");
  const caption = `🛵 <b>ออเดอร์หน้าเว็บใหม่ #${o.code}</b>\n${lines}\nรวม <b>${baht(o.total)}</b>${o.area ? `\n📍 ${esc(o.area)}` : ""}`;
  await notifyStaffCard(
    async () => {
      const { orderCard } = await import("@/lib/bot-cards.server");
      const rows = await listStock();
      return orderCard({
        ...o,
        items: o.items.map((i) => ({ ...i, image: rows.find((r) => r.name === i.name)?.image })),
      });
    },
    caption,
    [
      [
        { text: "🧊 กำลังแพ็กน้ำแข็ง", callback_data: `o:go:${o.code}` },
        { text: "✅ ลูกค้ารับแล้ว", callback_data: `o:done:${o.code}` },
      ],
    ],
    async () => {
      const { orderGif } = await import("@/lib/bot-cards.server");
      const rows = await listStock();
      return orderGif({
        ...o,
        items: o.items.map((i) => ({ ...i, image: rows.find((r) => r.name === i.name)?.image })),
      });
    },
  );
}

export async function notifyLowStock(low: { id: string; qty: number }[]) {
  if (!low.length) return;
  const cfg = await resolveTelegramRuntimeConfig();
  if (!cfg.notifyMatrix.notifyLowStock) return;
  const rows = await listStock();
  const text = low
    .map((l) => `${l.qty <= 0 ? "🔴 หมด" : "🟠 ใกล้หมด"} ${esc(rows.find((r) => r.id === l.id)?.name ?? l.id)} เหลือ ${l.qty}`)
    .join("\n");
  await notifyStaffCard(
    async () => {
      const { stockCard } = await import("@/lib/bot-cards.server");
      const ids = new Set(low.map((l) => l.id));
      return stockCard(rows.filter((r) => ids.has(r.id)), "สต๊อกแจ้งเตือน");
    },
    `⚠️ <b>สต๊อกแจ้งเตือน · JAGUAR SPK</b>\n${text}`,
    chunk(
      low.map((l) => ({
        text: `➕ ${rows.find((r) => r.id === l.id)?.name ?? l.id} +10`,
        callback_data: `s:add:${l.id}:10`,
      })),
    ),
    async () => {
      const { stockGif } = await import("@/lib/bot-cards.server");
      const ids = new Set(low.map((l) => l.id));
      return stockGif(rows.filter((r) => ids.has(r.id)), "สต๊อกแจ้งเตือน");
    },
  );
}

/** Non-blocking Web POS Sale → Telegram sync alert obeying notifyPosSale switch. */
export async function notifyPosSaleToTelegram(sale: {
  orderCode: string;
  total: number;
  paymentMethod: "cash" | "qr";
  items: { name: string; qty: number; price: number }[];
  staffLabel: string;
  memberName?: string | null;
  kratomEarned?: number;
  cannabisEarned?: number;
  note?: string | null;
}): Promise<void> {
  const cfg = await resolveTelegramRuntimeConfig();
  if (!cfg.botToken || !cfg.notifyMatrix.notifyPosSale) return;

  const payTag = sale.paymentMethod === "qr" ? "🏦 โอน/QR" : "💵 เงินสด";
  const lines = sale.items.map((i) => `• ${esc(i.name)} ×${i.qty}`).join("\n");
  const stampParts: string[] = [];
  if ((sale.kratomEarned ?? 0) > 0) stampParts.push(`น้ำ +${sale.kratomEarned}`);
  if ((sale.cannabisEarned ?? 0) > 0) stampParts.push(`กัญชา +${sale.cannabisEarned}`);
  const memberLine = sale.memberName
    ? `\n👑 สมาชิก: <b>${esc(sale.memberName)}</b>${stampParts.length ? ` (${stampParts.join(" · ")} แต้ม)` : ""}`
    : "";

  const msg =
    `⚡ <b>ขายหน้าร้าน POS #${esc(sale.orderCode)}</b>\n` +
    `${payTag} · ยอดสุทธิ <b>${baht(sale.total)}</b> · โดย <b>${esc(sale.staffLabel)}</b>\n` +
    `${lines}${memberLine}`;
  await notifyStaff(msg);
}

/** Non-blocking Web Expense / Withdrawal → Telegram sync alert obeying notifyExpense switch. */
export async function notifyExpenseToTelegram(entry: {
  kind: "income" | "expense";
  category: string;
  amount: number;
  pocketLabel?: string | null;
  note?: string | null;
  staffLabel?: string | null;
}): Promise<void> {
  const cfg = await resolveTelegramRuntimeConfig();
  if (!cfg.botToken || !cfg.notifyMatrix.notifyExpense) return;
  const icon = entry.kind === "income" ? "🟢" : "🔴";
  const title = entry.kind === "income" ? "บันทึกรายรับเสริม" : "บันทึกรายจ่ายหน้าร้าน";
  const lines = [
    `${icon} <b>${title} · ${esc(entry.category)}</b>`,
    `จำนวนเงิน: <b>${baht(entry.amount)}</b>${entry.pocketLabel ? ` (${esc(entry.pocketLabel)})` : ""}`,
    ...(entry.staffLabel ? [`ผู้ทำรายการ: <b>${esc(entry.staffLabel)}</b>`] : []),
    ...(entry.note ? [`หมายเหตุ: ${esc(entry.note)}`] : []),
  ];
  await notifyStaff(lines.join("\n"));
}

/** Non-blocking Web Boil Batch → Telegram sync alert obeying notifyBoilBatch switch. */
export async function notifyBoilBatchToTelegram(batch: {
  flavorLabel: string;
  yieldBottles: number;
  totalCost: number;
  costPerBottle: number;
  boilMinutes?: number | null;
  addedToStock?: boolean;
  staffLabel?: string | null;
}): Promise<void> {
  const cfg = await resolveTelegramRuntimeConfig();
  if (!cfg.botToken || !cfg.notifyMatrix.notifyBoilBatch) return;
  const msg = [
    `🫖 <b>บันทึกต้มหม้อสำเร็จ · ${esc(batch.flavorLabel)}</b>`,
    `จำนวนที่ได้: <b>${batch.yieldBottles} ขวด</b> · ต้นทุนรวม <b>${baht(batch.totalCost)}</b> (<b>฿${batch.costPerBottle.toFixed(1)}/ขวด</b>)`,
    ...(batch.boilMinutes ? [`เวลาต้ม: ${batch.boilMinutes} นาที`] : []),
    ...(batch.addedToStock ? [`📦 เติมเข้าสต๊อกอัตโนมัติแล้ว`] : []),
    ...(batch.staffLabel ? [`โดย: <b>${esc(batch.staffLabel)}</b>`] : []),
  ].join("\n");
  await notifyStaff(msg);
}

/** Non-blocking VIP 10+1 Redemption → Telegram sync alert obeying notifyVipRedeem switch. */
export async function notifyVipRedeemToTelegram(redeem: {
  memberName: string;
  kind: "kratom" | "cannabis";
  remainingPoints: number;
  staffLabel: string;
}): Promise<void> {
  const cfg = await resolveTelegramRuntimeConfig();
  if (!cfg.botToken || !cfg.notifyMatrix.notifyVipRedeem) return;
  const cardLabel = redeem.kind === "cannabis" ? "บัตรกัญชา 10 แถม 1" : "บัตรน้ำสมุนไพร 1L 10 แถม 1";
  const msg =
    `🎁 <b>แลกสิทธิ์ฟรี VIP 10+1 สำเร็จ!</b>\n` +
    `ลูกค้า: <b>${esc(redeem.memberName)}</b> · ${cardLabel}\n` +
    `แต้มคงเหลือ: <b>${redeem.remainingPoints}/10</b> · ผู้ทำรายการ: <b>${esc(redeem.staffLabel)}</b>`;
  await notifyStaff(msg);
}

export const HELP = `🐆 <b>JAGUAR SPK · CYBER-CHILL BOT v3.0</b>

<b>⚡ ขายด่วน & สลิป AI OCR (ซิงก์หลังบ้านทันที)</b>
• พิมพ์ <code>น้ำ1</code> · <code>แดง2</code> · <code>คิง1 โอน</code> → ปิดบิล + ตัดสต๊อก + การ์ดใบเสร็จ
• 📷 ส่งรูปสลิปลูกค้า / รูปแบงก์เงินสด → บอทอ่านยอด & จับคู่สินค้าตรงยอด 1 แตะจบ!
• พิมพ์ <code>ยกเลิกบิล</code> หรือ /undo เพื่อยกเลิกบิลล่าสุด

<b>🧪 รายจ่าย · มิกเซอร์ · พนักงานเบิก · หม้อต้ม</b>
• 🧾 กดปุ่มลงมิกเซอร์: น้ำตาลสด · ติ่งฟง · น้ำแข็ง · ไซรัป หรือพิมพ์ <code>ค่าน้ำแข็ง 100 พักทุน</code>
• 👷 พิมพ์ <code>เบิก บอย 300</code> หรือ /draw → บันทึกพนักงานเบิกตามชื่อ
• 🫖 กด /boil → คำนวณต้นทุนหม้อ ได้กี่ขวด ต้มกี่นาที

<b>👑 กะเงินสด & บัตรสมาชิก VIP 10+1</b>
• 🔐 /shift → เช็กยอดเงินสดที่ต้องมีในเก๊ะ + ยอดโอนกะนี้แบบสดๆ
• 👑 /vip หรือ <code>/vip ชื่อลูกค้า</code> → เช็กแต้มสะสมน้ำสมุนไพร & กัญชาทันที

<b>📊 คำสั่งลัด</b>
/pos ขายด่วน · /today สรุปยอด · /shift เช็กเก๊ะ · /vip เช็กแต้ม
/vault เซฟ & กระเป๋า · /stock สต๊อก · /orders ออเดอร์ · /live ปักหมุดยอดสด`;

const linkedCache = new Map<string, { ok: boolean; exp: number }>();

export async function isLinked(sql: Sql, chatId: string) {
  const hit = linkedCache.get(chatId);
  if (hit && hit.exp > Date.now()) return hit.ok;
  const ok = (await sql`select 1 from telegram_chats where chat_id = ${chatId}`).length > 0;
  linkedCache.set(chatId, { ok, exp: Date.now() + 60_000 });
  return ok;
}

function stockLine(r: { shortCode: string; name: string; id: string; qty: number; low: number; tracked: boolean }) {
  if (!r.tracked) return `⚪ <code>${r.shortCode}</code> ${esc(r.name)} — ไม่ติดตาม`;
  const icon = r.qty <= 0 ? "🔴" : r.qty <= r.low ? "🟠" : "🟢";
  return `${icon} <code>${r.shortCode}</code> ${esc(r.name)} — <b>${r.qty}</b>`;
}

async function buildLiveShiftBrief(sql: Sql): Promise<string> {
  const [{ ledgerSnapshot }, { getPocketBalances }] = await Promise.all([
    import("@/lib/ledger.server"),
    import("@/lib/batch.server"),
  ]);
  const [snap, pockets] = await Promise.all([ledgerSnapshot(sql), getPocketBalances(sql)]);
  const t = new Date().toLocaleTimeString("th-TH", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
  });
  return [
    `🔐 <b>สถานะเก๊ะ & กะปัจจุบัน (${t} น.)</b>`,
    `────────────────`,
    `💵 เงินสดหน้าเก๊ะพร้อมใช้: <b>${baht(pockets.counterCash.available)}</b>`,
    `🏦 เงินพักทุน (โอนเข้าวันนี้ซิงก์สด): <b>${baht(pockets.workingCapital.available)}</b>`,
    `💳 สำรองจ่ายรอคืน: <b>${baht(pockets.advance.pendingReimburse)}</b>`,
    `────────────────`,
    `🟢 รายรับวันนี้รวม: <b>${baht(snap.income)}</b> (${snap.orders} บิล)`,
    `🔴 รายจ่ายวันนี้รวม: <b>${baht(snap.expense)}</b>`,
    `🟡 กำไรสุทธิวันนี้: <b>${baht(snap.income - snap.expense)}</b>`,
  ].join("\n");
}

async function lookupVipSummary(sql: Sql, queryRaw: string): Promise<string> {
  const q = queryRaw.trim();
  if (!q) {
    const rows = await sql<{
      name: string | null;
      member_code: string;
      kratom: number;
      cannabis: number;
    }>`
      select
        u.name,
        m.member_code,
        coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'kratom'), 0)::int as kratom,
        coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'cannabis'), 0)::int as cannabis
      from members m
      left join "user" u on u.id = m.user_id
      order by (coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'kratom'), 0) +
                coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'cannabis'), 0)) desc,
               m.created_at desc
      limit 8`;
    if (!rows.length) {
      return `👑 <b>บัตรสมาชิก VIP 10+1</b>\nยังไม่มีข้อมูลสมาชิก · พิมพ์ <code>/vip ชื่อลูกค้า</code> เพื่อค้นหา`;
    }
    const lines = rows.map((r) => {
      const ready = r.kratom >= 10 || r.cannabis >= 10 ? " 🎁<b>พร้อมแลกฟรี!</b>" : "";
      return `• <b>${esc(r.name || r.member_code)}</b> — น้ำ <b>${r.kratom}/10</b> · กัญชา <b>${r.cannabis}/10</b>${ready}`;
    });
    return `👑 <b>สมาชิก VIP แต้มสูงสุด (10 แถม 1)</b>\n${lines.join("\n")}\n\n💡 ค้นหารายคน: พิมพ์ <code>/vip ชื่อหรือเบอร์</code>`;
  }

  const like = `%${q.replace(/[%_]/g, "")}%`;
  const rows = await sql<{
    name: string | null;
    email: string | null;
    member_code: string;
    kratom: number;
    cannabis: number;
  }>`
    select
      u.name,
      u.email,
      m.member_code,
      coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'kratom'), 0)::int as kratom,
      coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'cannabis'), 0)::int as cannabis
    from members m
    left join "user" u on u.id = m.user_id
    where u.name ilike ${like} or u.email ilike ${like} or m.member_code ilike ${like}
    order by m.created_at desc
    limit 6`;
  if (!rows.length) {
    return `🔍 ไม่พบสมาชิกที่ตรงกับ "<b>${esc(q)}</b>"\n(หากลูกค้าซื้อหน้าร้าน POS พิมพ์ชื่อลูกค้าในช่องสมาชิก ระบบจะสร้างบัตรให้อัตโนมัติทันที)`;
  }
  const lines = rows.map((r) => {
    const ready = r.kratom >= 10 || r.cannabis >= 10 ? " 🎁<b>แลกฟรีได้ทันที!</b>" : "";
    return `• <b>${esc(r.name || r.member_code)}</b> (<code>${esc(r.member_code)}</code>)\n  🧃 น้ำสมุนไพร: <b>${r.kratom}/10</b> · 🌿 กัญชา: <b>${r.cannabis}/10</b>${ready}`;
  });
  return `👑 <b>ผลการค้นหาบัตร VIP (${rows.length} ท่าน)</b>\n${lines.join("\n")}`;
}

export async function handleTelegramMessage(chatId: string, name: string, textRaw: string): Promise<string> {
  const sql = await getSql();
  const [cmdRaw, ...args] = textRaw.trim().split(/\s+/);
  const cmd = cmdRaw.toLowerCase().replace(/@.*$/, "");

  if (cmd === "/start") {
    const linked = await isLinked(sql, chatId);
    if (!linked && args[0] === "connect") {
      return (
        `🐆 <b>ยินดีต้อนรับสู่ JAGUAR SPK · CYBER-CHILL BOT</b>\n\n` +
        `สวัสดีคุณ <b>${esc(name)}</b>! แชทนี้พร้อมผูกเข้ากับระบบหลังบ้านร้านแล้ว\n` +
        `👉 พิมพ์คำสั่งนี้เพื่อยืนยันตัวตนพนักงาน:\n` +
        `<code>/login รหัสPINร้าน</code>\n\n` +
        `<i>เมื่อผูกสำเร็จ จะรับการ์ดแจ้งเตือนยอดขาย สต๊อก สลิป OCR และสั่งงานบอทได้ทันที</i>`
      );
    }
    return HELP + (linked ? "" : "\n\n🔐 เริ่มผูกแชทพนักงานด้วย <code>/login PIN</code>");
  }
  if (cmd === "/help") return HELP + ((await isLinked(sql, chatId)) ? "" : "\n\n🔐 เริ่มด้วย <code>/login PIN</code>");
  if (cmd === "/login") {
    if (!staffPin()) return "ยังไม่ได้ตั้งค่า STAFF_PIN";
    try {
      const { token } = await loginStaff(args[0] ?? "");
      assertStaff(token);
    } catch (e) {
      return `❌ ${esc(e instanceof Error ? e.message : "PIN ไม่ถูกต้อง")}`;
    }
    await sql`insert into telegram_chats (chat_id, name) values (${chatId}, ${name})
      on conflict (chat_id) do update set name = excluded.name`;
    linkedCache.set(chatId, { ok: true, exp: Date.now() + 60_000 });
    return `✅ เชื่อมต่อระบบหลังบ้าน JAGUAR SPK สำเร็จ! ยินดีต้อนรับคุณ <b>${esc(name)}</b>\n\n${HELP}`;
  }
  if (!(await isLinked(sql, chatId))) return "🔐 ส่ง <code>/login PIN</code> เพื่อเริ่มใช้งาน";

  const staff = `tg:${name}`.slice(0, 40);
  switch (cmd) {
    case "/logout":
      await sql`delete from telegram_chats where chat_id = ${chatId}`;
      linkedCache.delete(chatId);
      return "👋 ยกเลิกการเชื่อมต่อแชทนี้แล้ว";
    case "/stock": {
      const rows = await listStock(sql);
      return `📦 <b>สต๊อกสินค้า JAGUAR SPK</b>\n${rows.map(stockLine).join("\n")}`;
    }
    case "/low": {
      const rows = (await listStock(sql)).filter((r) => r.tracked && r.qty <= r.low);
      return rows.length ? `⚠️ <b>สินค้าใกล้หมด</b>\n${rows.map(stockLine).join("\n")}` : "✅ สต๊อกทุกรายการอยู่ในเกณฑ์ปกติ";
    }
    case "/shift":
      return buildLiveShiftBrief(sql);
    case "/vip":
      return lookupVipSummary(sql, args.join(" "));
    case "/add":
    case "/sell":
    case "/set": {
      const qCode = args[0] ?? "";
      const n = Math.floor(Number(args[1]));
      const rows = await listStock(sql);
      const row = resolveStockRow(rows, qCode);
      if (!row) return `ไม่พบรหัส <code>${esc(qCode)}</code> — ใช้รหัสย่อเช่น <code>${cmd} JSPK-1 10</code> หรือดูรหัสบนการ์ด /stock`;
      if (!Number.isFinite(n) || n < (cmd === "/set" ? 0 : 1) || n > 100000) {
        return `จำนวนไม่ถูกต้อง เช่น <code>${cmd} ${row.shortCode} 10</code>`;
      }
      const r = await moveStock(sql, {
        itemId: row.id,
        kind: cmd === "/add" ? "receive" : cmd === "/sell" ? "sale" : "adjust",
        amount: cmd === "/sell" ? -n : n,
        mode: cmd === "/set" ? "set" : "delta",
        staff,
        ref: "telegram",
      });
      const verb = cmd === "/add" ? "รับเข้า" : cmd === "/sell" ? "ตัดขาย" : "นับใหม่";
      return `✅ ${verb} <code>${row.shortCode}</code> ${esc(row.name)} ${cmd === "/set" ? "" : n}\nคงเหลือ <b>${r.qty}</b>${r.qty <= row.low ? " ⚠️ ใกล้หมด" : ""}`;
    }
    case "/today":
      return dailySummary(sql);
    case "/orders": {
      const rows = await sql<{ order_code: string; total: number; area: string | null; status: string }>`
        select order_code, total, area, status from orders where status in ('received','delivering')
        order by created_at asc limit 15`;
      return rows.length
        ? `🛵 <b>คิวออเดอร์รอรับ</b>\n${rows.map((o) => `<code>${o.order_code}</code> ${baht(o.total)} ${o.status === "delivering" ? "🧊แพ็กแล้ว" : "🆕ใหม่"} ${esc(o.area ?? "")}`).join("\n")}`
        : "✅ ไม่มีออเดอร์ค้างในคิว";
    }
    case "/done": {
      const code = (args[0] ?? "").toUpperCase();
      const r = await sql<{ order_code: string }>`
        update orders set status = 'delivered', staff_label = ${staff}, updated_at = now()
        where order_code = ${code} and status in ('received','delivering') returning order_code`;
      return r[0] ? `✅ ปิดออเดอร์ ${code} เรียบร้อยแล้ว` : `ไม่พบออเดอร์ค้าง ${esc(code)}`;
    }
    case "/log": {
      const mv = await recentMoves(10);
      return mv.length
        ? `🧾 <b>ความเคลื่อนไหวสต๊อกล่าสุด</b>\n${mv.map((m) => `${m.delta > 0 ? "＋" : "－"}${Math.abs(m.delta)} <code>${m.itemId}</code> (${m.kind}) → ${m.qtyAfter}`).join("\n")}`
        : "ยังไม่มีความเคลื่อนไหว";
    }
    default:
      return HELP;
  }
}

export async function dailySummary(sql: Sql, title = "สรุปยอดวันนี้") {
  const [s] = await sql<{ n: number; total: number }>`
    select count(*)::int as n, coalesce(sum(total),0)::int as total from orders
    where status <> 'cancelled' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`;
  const [p] = await sql<{ n: number }>`select count(*)::int as n from orders where status in ('received','delivering')`;
  const low = (await listStock(sql)).filter((r) => r.tracked && r.qty <= r.low);
  return `💰 <b>${title}</b>\nออเดอร์ ${s.n} บิล · ยอดขายรวม <b>${baht(s.total)}</b>\n🛵 รอรับหน้าร้าน ${p.n}${
    low.length ? `\n⚠️ ใกล้หมด: ${low.map((r) => `${esc(r.name)} (${r.qty})`).join(", ")}` : "\n✅ สต๊อกพร้อมขายทุกรายการ"
  }`;
}

/** Cron / Manual Broadcast entry: push the summary card to every linked chat. */
export async function sendDailySummary(customTitle = "สรุปยอดประจำวัน") {
  const sql = await getSql();
  const text = await dailySummary(sql, customTitle);
  await notifyStaffCard(
    async () => {
      const { summaryCard } = await import("@/lib/bot-cards.server");
      const { ledgerSnapshot } = await import("@/lib/ledger.server");
      return summaryCard(await ledgerSnapshot(sql), customTitle);
    },
    text,
    MAIN_KB,
    async () => {
      const { summaryGif } = await import("@/lib/bot-cards.server");
      const { ledgerSnapshot } = await import("@/lib/ledger.server");
      return summaryGif(await ledgerSnapshot(sql), null);
    },
  );
}

/** Inline-button presses. Returns the reply (and optional toast text). */
export async function handleCallback(chatId: string, name: string, data: string): Promise<{ text: string; kb?: Kb } | null> {
  const sql = await getSql();
  if (!(await isLinked(sql, chatId))) return { text: "🔐 ส่ง <code>/login PIN</code> เพื่อเริ่มใช้งาน" };
  const [kind, a, b, c] = data.split(":");
  const staff = `tg:${name}`.slice(0, 40);
  if (kind === "c") {
    const text = await handleTelegramMessage(chatId, name, `/${a}`);
    return { text, kb: MAIN_KB };
  }
  if (kind === "o" && (a === "done" || a === "go")) {
    const status = a === "done" ? "delivered" : "delivering";
    const r = await sql<{ order_code: string }>`
      update orders set status = ${status}, staff_label = ${staff}, updated_at = now()
      where order_code = ${b} and status in ('received','delivering') returning order_code`;
    const { invalidatePublicCaches } = await import("@/lib/bg-task.server");
    invalidatePublicCaches();
    return {
      text: r[0]
        ? `${a === "done" ? "✅ ลูกค้ารับแล้ว" : "🧊 กำลังแพ็กน้ำแข็ง"} ${esc(b ?? "")} โดย ${esc(name)}`
        : `ไม่พบออเดอร์ค้าง ${esc(b ?? "")}`,
    };
  }
  if (kind === "s" && a === "add") {
    const n = Math.min(1000, Math.max(1, Math.floor(Number(c)) || 10));
    const row = (await listStock(sql)).find((r) => r.id === b);
    if (!row) return { text: "ไม่พบสินค้า" };
    const r = await moveStock(sql, { itemId: row.id, kind: "receive", amount: n, staff, ref: "telegram" });
    const { invalidatePublicCaches } = await import("@/lib/bg-task.server");
    invalidatePublicCaches();
    return { text: `✅ รับเข้า ${esc(row.name)} +${n} → คงเหลือ <b>${r.qty}</b>` };
  }
  return null;
}
