import { getSharedAudioContext, isSfxMuted, unlockSfx } from "./sfx.ts";
import { isVoiceMuted } from "./voice.ts";

/**
 * Staff back-office Thai transaction sound.
 * Primary: bundled PremwadeeNeural clips (chime + Thai voice) under /assets/sounds/.
 * Fallback: Web Audio chime + th-TH speechSynthesis if clip playback fails.
 */

export type StaffTxCue = "sale" | "payment" | "status" | "error" | "bill_open" | "restock" | "waste" | "lounge_order";

export const STAFF_TX_PHRASES: Record<StaffTxCue, string> = {
  sale: "บันทึกรายการขายเรียบร้อยค่ะ",
  payment: "ยืนยันรับยอดชำระแล้วค่ะ",
  status: "อัปเดตสถานะรายการแล้วค่ะ",
  error: "กรุณาตรวจสอบรายการอีกครั้งค่ะ",
  bill_open: "เปิดบิลแล้วค่ะ",
  restock: "เติมสต็อกเรียบร้อยค่ะ",
  waste: "ตัดเสียแล้วค่ะ",
  lounge_order: "มีออเดอร์เลานจ์เข้าค่ะ",
};

export const STAFF_TX_SOUND_FILES: Partial<Record<StaffTxCue, string>> = {
  sale: "/assets/sounds/tx-sale-success.mp3",
  payment: "/assets/sounds/tx-payment-confirmed.mp3",
  status: "/assets/sounds/tx-new-order.mp3",
  error: "/assets/sounds/tx-alert.mp3",
};

const SOUND_MUTE_EVENT = "jg-sfx-change";
const VOICE_MUTE_EVENT = "jg-voice-mute-change";

let speechUnlocked = false;
let lastCue: StaffTxCue | null = null;
let lastAt = 0;
let activeClip: HTMLAudioElement | null = null;

export function isStaffSoundMuted(): boolean {
  return isSfxMuted() || isVoiceMuted();
}

function playChime(cue: StaffTxCue): void {
  const ctx = getSharedAudioContext();
  if (!ctx || typeof ctx.createOscillator !== "function") return;
  try {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(cue === "error" ? 0.09 : 0.12, now + 0.012);
    master.gain.exponentialRampToValueAtTime(0.0001, now + (cue === "error" ? 0.28 : 0.22));
    master.connect(ctx.destination);

    const tones =
      cue === "error"
        ? [392, 311]
        : cue === "waste"
          ? [220, 165]
          : cue === "payment"
            ? [659, 880]
            : cue === "status"
              ? [523, 698]
              : cue === "restock"
                ? [440, 554]
                : cue === "bill_open"
                  ? [523, 659]
                  : cue === "lounge_order"
                    ? [659, 988]
                    : [784, 1046];

    tones.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = cue === "error" || cue === "waste" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.0001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.9, now + i * 0.07 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.14);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.16);
    });
  } catch {
    /* ignore */
  }
}

function speakThai(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "th-TH";
    utter.rate = 1.04;
    utter.pitch = 1.08;
    const voices = synth.getVoices?.() ?? [];
    const thai =
      voices.find(
        (v) =>
          v.lang?.toLowerCase().startsWith("th") &&
          /premwadee|kanya|narisa|female|หญิง/i.test(v.name),
      ) ?? voices.find((v) => v.lang?.toLowerCase().startsWith("th"));
    if (thai) utter.voice = thai;
    synth.speak(utter);
  } catch {
    /* ignore */
  }
}

function fallbackChimeAndSpeech(cue: StaffTxCue): void {
  playChime(cue);
  window.setTimeout(() => speakThai(STAFF_TX_PHRASES[cue]), 90);
}

async function playPrimaryClip(cue: StaffTxCue): Promise<boolean> {
  if (typeof Audio === "undefined") return false;
  const src = STAFF_TX_SOUND_FILES[cue];
  if (!src) return false;
  try {
    if (activeClip) {
      activeClip.pause();
      activeClip = null;
    }
    const audio = new Audio(src);
    audio.preload = "auto";
    activeClip = audio;
    const playRes = audio.play();
    if (playRes && typeof playRes.then === "function") {
      await playRes;
    }
    audio.onended = () => {
      if (activeClip === audio) activeClip = null;
    };
    return true;
  } catch {
    activeClip = null;
    return false;
  }
}

/** Unlock Web Audio + iOS speechSynthesis from a real tap. */
export function unlockStaffTxSound(): void {
  unlockSfx();
  if (typeof window === "undefined" || speechUnlocked) return;
  speechUnlocked = true;
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.getVoices();
    const warm = new SpeechSynthesisUtterance(" ");
    warm.volume = 0;
    warm.lang = "th-TH";
    window.speechSynthesis.speak(warm);
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

export function playStaffTxSound(cue: StaffTxCue, opts?: { force?: boolean }): void {
  if (typeof window === "undefined") return;
  unlockStaffTxSound();
  if (!opts?.force && isStaffSoundMuted()) return;

  const now = Date.now();
  if (!opts?.force && lastCue === cue && now - lastAt < 280) return;
  lastCue = cue;
  lastAt = now;

  void playPrimaryClip(cue).then((ok) => {
    if (!ok) fallbackChimeAndSpeech(cue);
  });
}

export function staffTxSoundEvents(): readonly string[] {
  return [SOUND_MUTE_EVENT, VOICE_MUTE_EVENT];
}
