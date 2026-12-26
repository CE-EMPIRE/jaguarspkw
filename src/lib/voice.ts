import { useCallback, useEffect, useState } from "react";
import { getSharedAudioContext, isSfxMuted, unlockSfx } from "./sfx.ts";
import { fireActionFx, fxForVoice } from "./action-fx.ts";

/**
 * JAGUAR SPK — Studio Thai Female Voice Transaction Announcer (th-TH-PremwadeeNeural)
 *
 * Plays crystal-clear natural polite Thai female voice confirmations ("...เรียบร้อยค่ะ")
 * on every transaction across POS, Stamp Cards, Expenses, Safe Vault, Stock, Boil,
 * Menu Management, Orders, Shift Close, and Storefront Checkout.
 *
 * Architecture for 0ms lag & 100% iOS/Android/Desktop reliability:
 * 1. Decodes compact (~14–24 KB) neural MP3s into Web Audio `AudioBuffer` cache on the
 *    shared gesture-unlocked `AudioContext` (bypasses iOS Safari post-await autoplay blocks).
 * 2. Falls back to `HTMLAudioElement`, and then `window.speechSynthesis` (`th-TH` female)
 *    if audio fetch is unavailable.
 * 3. Smart priority guard prevents generic `record_saved` from cutting off a specific
 *    announcement (`pos_stamp_sale`, `expense_saved`, etc.) triggered in the same tick.
 */

export type VoiceKind =
  | "pos_stamp_sale"
  | "pos_sale"
  | "pos_vip_reward"
  | "pos_quota"
  | "pos_giveaway"
  | "pos_staff_buy"
  | "expense_saved"
  | "capital_saved"
  | "advance_saved"
  | "vault_deposit"
  | "vault_withdraw"
  | "shift_opened"
  | "shift_closed"
  | "stamp_added"
  | "stamp_redeemed"
  | "member_created"
  | "stock_in"
  | "stock_waste"
  | "stock_audit"
  | "boil_saved"
  | "menu_saved"
  | "menu_deleted"
  | "menu_restored"
  | "order_new"
  | "order_updated"
  | "order_delivered"
  | "tx_cancelled"
  | "record_saved"
  | "front_order_ok"
  | "staff_welcome";

export interface VoiceEntry {
  kind: VoiceKind;
  src: string;
  text: string;
  label: string;
}

export const VOICE_MAP: Record<VoiceKind, VoiceEntry> = {
  pos_stamp_sale: {
    kind: "pos_stamp_sale",
    src: "/assets/voice/pos-stamp-sale.mp3",
    text: "ทำรายการปั๊มแต้ม และบันทึกรายการเรียบร้อยค่ะ",
    label: "ขาย POS + ปั๊มแต้ม",
  },
  pos_sale: {
    kind: "pos_sale",
    src: "/assets/voice/pos-sale.mp3",
    text: "บันทึกรายการขายเรียบร้อยค่ะ",
    label: "ขาย POS ปกติ",
  },
  pos_vip_reward: {
    kind: "pos_vip_reward",
    src: "/assets/voice/pos-vip-reward.mp3",
    text: "ปั๊มแต้มครบสิบแต้ม รับสิทธิ์แถมฟรี และบันทึกรายการเรียบร้อยค่ะ",
    label: "ครบ 10 แต้ม แถมฟรี",
  },
  pos_quota: {
    kind: "pos_quota",
    src: "/assets/voice/pos-quota.mp3",
    text: "ทำรายการใช้โควต้าพนักงาน และบันทึกรายการเรียบร้อยค่ะ",
    label: "ใช้โควต้าพนักงาน",
  },
  pos_giveaway: {
    kind: "pos_giveaway",
    src: "/assets/voice/pos-giveaway.mp3",
    text: "บันทึกรายการแจกแถมเรียบร้อยค่ะ",
    label: "รายการแจก/แถม",
  },
  pos_staff_buy: {
    kind: "pos_staff_buy",
    src: "/assets/voice/pos-staff-buy.mp3",
    text: "บันทึกรายการพนักงานซื้อราคาทุนเรียบร้อยค่ะ",
    label: "พนักงานซื้อราคาทุน",
  },
  expense_saved: {
    kind: "expense_saved",
    src: "/assets/voice/expense-saved.mp3",
    text: "ลงรายจ่ายเรียบร้อยค่ะ",
    label: "ลงรายจ่าย",
  },
  capital_saved: {
    kind: "capital_saved",
    src: "/assets/voice/capital-saved.mp3",
    text: "บันทึกเงินพักทุนเรียบร้อยค่ะ",
    label: "บันทึกเงินพักทุน",
  },
  advance_saved: {
    kind: "advance_saved",
    src: "/assets/voice/advance-saved.mp3",
    text: "บันทึกรายการสำรองจ่ายเรียบร้อยค่ะ",
    label: "สำรองจ่าย",
  },
  vault_deposit: {
    kind: "vault_deposit",
    src: "/assets/voice/vault-deposit.mp3",
    text: "บันทึกนำเงินเข้าตู้เซฟเรียบร้อยค่ะ",
    label: "นำเงินเข้าตู้เซฟ",
  },
  vault_withdraw: {
    kind: "vault_withdraw",
    src: "/assets/voice/vault-withdraw.mp3",
    text: "บันทึกเบิกเงินตู้เซฟเรียบร้อยค่ะ",
    label: "เบิกเงินตู้เซฟ",
  },
  shift_opened: {
    kind: "shift_opened",
    src: "/assets/voice/shift-opened.mp3",
    text: "เปิดกะพร้อมขายเรียบร้อยค่ะ",
    label: "เปิดกะ",
  },
  shift_closed: {
    kind: "shift_closed",
    src: "/assets/voice/shift-closed.mp3",
    text: "ปิดกะและบันทึกรายการเรียบร้อยค่ะ",
    label: "ปิดกะ",
  },
  stamp_added: {
    kind: "stamp_added",
    src: "/assets/voice/stamp-added.mp3",
    text: "ทำรายการปั๊มแต้มเรียบร้อยค่ะ",
    label: "ปั๊มแต้มสมาชิก",
  },
  stamp_redeemed: {
    kind: "stamp_redeemed",
    src: "/assets/voice/stamp-redeemed.mp3",
    text: "แลกสิทธิ์ฟรีหนึ่งขวด และบันทึกรายการเรียบร้อยค่ะ",
    label: "แลกสิทธิ์ฟรี 1 ขวด",
  },
  member_created: {
    kind: "member_created",
    src: "/assets/voice/member-created.mp3",
    text: "สร้างบัตรสะสมแต้มลูกค้าใหม่เรียบร้อยค่ะ",
    label: "สร้างบัตรสมาชิกใหม่",
  },
  stock_in: {
    kind: "stock_in",
    src: "/assets/voice/stock-in.mp3",
    text: "บันทึกรับสินค้าเข้าสต๊อกเรียบร้อยค่ะ",
    label: "รับสินค้าเข้าสต๊อก",
  },
  stock_waste: {
    kind: "stock_waste",
    src: "/assets/voice/stock-waste.mp3",
    text: "บันทึกตัดของเสียเรียบร้อยค่ะ",
    label: "ตัดของเสีย",
  },
  stock_audit: {
    kind: "stock_audit",
    src: "/assets/voice/stock-audit.mp3",
    text: "บันทึกเช็กนับสต๊อกเรียบร้อยค่ะ",
    label: "เช็กนับสต๊อก",
  },
  boil_saved: {
    kind: "boil_saved",
    src: "/assets/voice/boil-saved.mp3",
    text: "บันทึกรอบต้มและต้นทุนเรียบร้อยค่ะ",
    label: "บันทึกรอบต้ม",
  },
  menu_saved: {
    kind: "menu_saved",
    src: "/assets/voice/menu-saved.mp3",
    text: "บันทึกเมนูสินค้าเรียบร้อยค่ะ",
    label: "บันทึกเมนูสินค้า",
  },
  menu_deleted: {
    kind: "menu_deleted",
    src: "/assets/voice/menu-deleted.mp3",
    text: "ลบเมนูสินค้าเรียบร้อยค่ะ",
    label: "ลบเมนูสินค้า",
  },
  menu_restored: {
    kind: "menu_restored",
    src: "/assets/voice/menu-restored.mp3",
    text: "กู้คืนเมนูสินค้าเรียบร้อยค่ะ",
    label: "กู้คืนเมนูสินค้า",
  },
  order_new: {
    kind: "order_new",
    src: "/assets/voice/order-new.mp3",
    text: "มีออเดอร์ใหม่เข้ามาค่ะ",
    label: "ออเดอร์ใหม่เข้า",
  },
  order_updated: {
    kind: "order_updated",
    src: "/assets/voice/order-updated.mp3",
    text: "อัปเดตสถานะออเดอร์เรียบร้อยค่ะ",
    label: "อัปเดตออเดอร์",
  },
  order_delivered: {
    kind: "order_delivered",
    src: "/assets/voice/order-delivered.mp3",
    text: "ส่งมอบออเดอร์เรียบร้อยค่ะ",
    label: "ส่งมอบออเดอร์",
  },
  tx_cancelled: {
    kind: "tx_cancelled",
    src: "/assets/voice/tx-cancelled.mp3",
    text: "ยกเลิกรายการเรียบร้อยค่ะ",
    label: "ยกเลิกรายการ",
  },
  record_saved: {
    kind: "record_saved",
    src: "/assets/voice/record-saved.mp3",
    text: "บันทึกรายการเรียบร้อยค่ะ",
    label: "บันทึกรายการทั่วไป",
  },
  front_order_ok: {
    kind: "front_order_ok",
    src: "/assets/voice/front-order-ok.mp3",
    text: "ส่งออเดอร์เรียบร้อยค่ะ ขอบคุณที่ใช้บริการจากัวร์ เอสพีเค ค่ะ",
    label: "สั่งซื้อหน้าร้านสำเร็จ",
  },
  staff_welcome: {
    kind: "staff_welcome",
    src: "/assets/voice/staff-welcome.mp3",
    text: "เข้าสู่ระบบจัดการร้านเรียบร้อยค่ะ",
    label: "เข้าสู่ระบบหลังบ้าน",
  },
};

export const VOICE_PREVIEW_LIST: readonly VoiceEntry[] = [
  VOICE_MAP.pos_stamp_sale,
  VOICE_MAP.pos_sale,
  VOICE_MAP.expense_saved,
  VOICE_MAP.pos_quota,
  VOICE_MAP.stamp_redeemed,
  VOICE_MAP.stock_in,
  VOICE_MAP.boil_saved,
  VOICE_MAP.vault_deposit,
  VOICE_MAP.shift_closed,
  VOICE_MAP.order_new,
  VOICE_MAP.menu_saved,
  VOICE_MAP.menu_deleted,
];

const VOICE_MUTE_KEY = "jg-voice-muted";
const VOICE_CHANGE_EVENT = "jg-voice-mute-change";
const VOICE_SPEAKING_EVENT = "jg-voice-speaking";

const bufferCache = new Map<VoiceKind, AudioBuffer>();
const rawBytesCache = new Map<VoiceKind, ArrayBuffer>();
const inflightMap = new Map<VoiceKind, Promise<AudioBuffer | null>>();

let activeSource: AudioBufferSourceNode | null = null;
let activeGain: GainNode | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let lastSpecificAt = 0;
let lastKind: VoiceKind | null = null;
let lastPlayedAt = 0;
let speakingTimer: ReturnType<typeof setTimeout> | null = null;
let currentSpeakingText: string | null = null;

export function isVoiceMuted(): boolean {
  if (typeof window === "undefined") return false;
  if (isSfxMuted()) return true;
  try {
    return localStorage.getItem(VOICE_MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setVoiceMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(VOICE_MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* ignore */
  }
  if (muted) stopActiveVoice();
  try {
    window.dispatchEvent(new Event(VOICE_CHANGE_EVENT));
  } catch {
    /* ignore */
  }
}

export function toggleVoiceMuted(): boolean {
  const next = !isVoiceMuted();
  setVoiceMuted(next);
  return next;
}

function emitSpeaking(text: string | null): void {
  currentSpeakingText = text;
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(
      new CustomEvent(VOICE_SPEAKING_EVENT, { detail: { text } }),
    );
  } catch {
    /* ignore */
  }
}

export function stopActiveVoice(): void {
  if (speakingTimer) {
    clearTimeout(speakingTimer);
    speakingTimer = null;
  }
  if (activeSource) {
    try {
      const ctx = getSharedAudioContext();
      if (ctx && activeGain) {
        activeGain.gain.setValueAtTime(activeGain.gain.value, ctx.currentTime);
        activeGain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.025);
      }
      activeSource.stop(ctx ? ctx.currentTime + 0.03 : 0);
    } catch {
      try {
        activeSource.stop();
      } catch {
        /* ignore */
      }
    }
    activeSource = null;
    activeGain = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      /* ignore */
    }
    activeHtmlAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }
  emitSpeaking(null);
}

async function loadVoiceBuffer(kind: VoiceKind): Promise<AudioBuffer | null> {
  const cached = bufferCache.get(kind);
  if (cached) return cached;

  const existing = inflightMap.get(kind);
  if (existing) return existing;

  const entry = VOICE_MAP[kind];
  if (!entry || typeof window === "undefined" || typeof fetch !== "function") {
    return null;
  }

  const promise = (async (): Promise<AudioBuffer | null> => {
    try {
      let bytes = rawBytesCache.get(kind);
      if (!bytes) {
        const res = await fetch(entry.src, { cache: "force-cache" });
        if (!res.ok) return null;
        bytes = await res.arrayBuffer();
        if (bytes.byteLength < 512) return null;
        rawBytesCache.set(kind, bytes);
      }
      const ctx = getSharedAudioContext();
      if (!ctx || typeof ctx.decodeAudioData !== "function") return null;
      const copy = bytes.slice(0);
      const decoded = await ctx.decodeAudioData(copy);
      bufferCache.set(kind, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      inflightMap.delete(kind);
    }
  })();

  inflightMap.set(kind, promise);
  return promise;
}

function speakFallbackWebSpeech(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "th-TH";
    utter.rate = 1.06;
    utter.pitch = 1.12;
    const voices = synth.getVoices?.() ?? [];
    const thaiFemale =
      voices.find(
        (v) =>
          v.lang?.toLowerCase().startsWith("th") &&
          /premwadee|kanya|narisa|female|หญิง/i.test(v.name),
      ) ?? voices.find((v) => v.lang?.toLowerCase().startsWith("th"));
    if (thaiFemale) utter.voice = thaiFemale;
    utter.onend = () => emitSpeaking(null);
    utter.onerror = () => emitSpeaking(null);
    emitSpeaking(text);
    synth.speak(utter);
  } catch {
    /* ignore */
  }
}

/**
 * Announces a completed transaction with a polite, crystal-clear Thai female voice.
 * Automatically waits `delayMs` (default 75ms) so any cashier/stamp chime sparkles right before she speaks.
 */
export function announceVoice(
  kind: VoiceKind,
  opts?: { delayMs?: number; force?: boolean },
): void {
  if (typeof window === "undefined") return;
  fireActionFx(fxForVoice(kind));
  if (!opts?.force && isVoiceMuted()) return;

  const entry = VOICE_MAP[kind];
  if (!entry) return;

  const now = Date.now();
  // Deduplicate identical announcement fired twice in the same 320ms tick
  if (!opts?.force && lastKind === kind && now - lastPlayedAt < 320) {
    return;
  }
  // Prevent generic "record_saved" from cutting off a specific transaction phrase fired moments ago
  if (!opts?.force && kind === "record_saved" && now - lastSpecificAt < 650) {
    return;
  }

  if (kind !== "record_saved") {
    lastSpecificAt = now;
  }
  lastKind = kind;
  lastPlayedAt = now;

  unlockSfx();
  try {
    const ctx = getSharedAudioContext();
    if (ctx && typeof ctx.createOscillator === "function") {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(kind.includes("order") ? 698 : 880, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  } catch {
    /* ignore */
  }
  const delayMs = opts?.delayMs ?? 75;

  window.setTimeout(() => {
    if (!opts?.force && isVoiceMuted()) return;
    void (async () => {
      const buf = await loadVoiceBuffer(kind);
      const ctx = getSharedAudioContext();

      if (buf && ctx && typeof ctx.createBufferSource === "function") {
        stopActiveVoice();
        try {
          if (ctx.state === "suspended") {
            void Promise.resolve(ctx.resume()).catch(() => {});
          }
          const src = ctx.createBufferSource();
          const gain = ctx.createGain();
          src.buffer = buf;
          gain.gain.setValueAtTime(1.05, ctx.currentTime);
          src.connect(gain);
          gain.connect(ctx.destination);
          activeSource = src;
          activeGain = gain;
          emitSpeaking(entry.text);

          src.onended = () => {
            if (activeSource === src) {
              activeSource = null;
              activeGain = null;
              emitSpeaking(null);
            }
          };
          src.start(0);
          speakingTimer = setTimeout(
            () => {
              if (activeSource === src) emitSpeaking(null);
            },
            Math.ceil((buf.duration + 0.25) * 1000),
          );
          return;
        } catch {
          /* fall through to HTMLAudio */
        }
      }

      // Secondary fallback: HTMLAudioElement
      try {
        if (typeof Audio !== "undefined") {
          stopActiveVoice();
          const audio = new Audio(entry.src);
          audio.preload = "auto";
          activeHtmlAudio = audio;
          emitSpeaking(entry.text);
          audio.onended = () => {
            if (activeHtmlAudio === audio) {
              activeHtmlAudio = null;
              emitSpeaking(null);
            }
          };
          audio.onerror = () => {
            if (activeHtmlAudio === audio) activeHtmlAudio = null;
            speakFallbackWebSpeech(entry.text);
          };
          const playRes = audio.play();
          if (playRes && typeof playRes.catch === "function") {
            playRes.catch(() => {
              speakFallbackWebSpeech(entry.text);
            });
          }
          return;
        }
      } catch {
        /* fall through */
      }

      speakFallbackWebSpeech(entry.text);
    })();
  }, delayMs);
}

/** Preloads hot counter voice MP3s in idle time so the first POS/Expense save speaks in 0ms. */
let preloadedOnce = false;
export function preloadHotVoices(): void {
  if (typeof window === "undefined" || preloadedOnce) return;
  preloadedOnce = true;

  const hot: VoiceKind[] = [
    "pos_stamp_sale",
    "pos_sale",
    "expense_saved",
    "stamp_added",
    "stock_in",
    "vault_deposit",
    "shift_closed",
    "record_saved",
  ];

  const runner = () => {
    for (const k of hot) {
      if (rawBytesCache.has(k)) continue;
      fetch(VOICE_MAP[k].src, { cache: "force-cache" })
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((b) => {
          if (b && b.byteLength > 512) rawBytesCache.set(k, b);
        })
        .catch(() => {});
    }
  };

  if ("requestIdleCallback" in window) {
    (window as Window & { requestIdleCallback: (cb: () => void) => number }).requestIdleCallback(
      runner,
    );
  } else {
    setTimeout(runner, 600);
  }
}

/** React hook for live female voice speaking subtitle & mute state in Top Header / Settings. */
export function useVoiceAnnouncer(): {
  speakingText: string | null;
  voiceMuted: boolean;
  toggleVoice: () => void;
} {
  const [speakingText, setSpeakingText] = useState<string | null>(currentSpeakingText);
  const [voiceMuted, setMutedState] = useState<boolean>(false);

  useEffect(() => {
    const syncMute = () => setMutedState(isVoiceMuted());
    const onSpeak = (e: Event) => {
      const detail = (e as CustomEvent<{ text: string | null }>).detail;
      setSpeakingText(detail?.text ?? null);
    };
    syncMute();
    window.addEventListener(VOICE_CHANGE_EVENT, syncMute);
    window.addEventListener("jg-sfx-change", syncMute);
    window.addEventListener(VOICE_SPEAKING_EVENT, onSpeak);
    return () => {
      window.removeEventListener(VOICE_CHANGE_EVENT, syncMute);
      window.removeEventListener("jg-sfx-change", syncMute);
      window.removeEventListener(VOICE_SPEAKING_EVENT, onSpeak);
    };
  }, []);

  const toggleVoice = useCallback(() => {
    const nextMuted = toggleVoiceMuted();
    if (!nextMuted) {
      unlockSfx();
      announceVoice("record_saved", { force: true, delayMs: 20 });
    }
  }, []);

  return { speakingText, voiceMuted, toggleVoice };
}
