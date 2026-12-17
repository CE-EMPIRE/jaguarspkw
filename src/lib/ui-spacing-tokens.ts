/**
 * JAGUAR SPK · Mobile-First 8pt UX Spacing, Touch Ergonomics & Tactile Audio/Haptic Tokens
 */

export const JAGUAR_SPACE_TOKENS = {
  microGapPx: 4,
  minButtonGapPx: 8,       // Minimum gap between interactive buttons (zero fat-finger mis-taps)
  dangerConfirmGapPx: 12,  // Required separation between Cancel/Danger and Confirm actions
  screenGutterPx: 16,      // Standard 390px–430px mobile horizontal gutter
  cardPaddingPx: 14,       // High-density mobile Bento card padding
  sectionGapPx: 16,        // Vertical rhythm between sections
  cardRadiusPx: 22,        // Signature Dark Glassmorphism card corner radius
} as const;

export const JAGUAR_TOUCH_TARGETS = {
  xs: 32,   // Status pill
  sm: 38,   // Filter chip & secondary pill
  md: 44,   // Standard Apple/Android ergonomic button height
  lg: 52,   // Primary POS / Checkout / OCR CTA height
  xl: 58,   // Full-width Hold-to-Confirm safety bar
  fab: 62,  // Center Notched FAB Orb
} as const;

export const JAGUAR_STICKY_STACK = {
  bottomDockHeightPx: 76,
  posCheckoutOffsetPx: 104,
  pageSafeBottomPaddingPx: 184,
} as const;

export const JAGUAR_MOTION_MS = {
  addToCartPulse: 250,
  freeRewardBurst: 350,
  telegramLaunch: 360,
  shiftCloseSeal: 380,
  slipOcrSweep: 400,
  vipCrownRipple: 420,
  posHoldConfirm: 450,
  lowStockPulse: 1500,
} as const;

export type JaguarFeedbackKind = "tap" | "success" | "gold-seal" | "warning";

let sharedAudioCtx: AudioContext | null = null;

/**
 * Triggers optional Android haptic pulse + subtle synthesized Web Audio glass click/chime
 * (Zero external audio files; respects user mute setting & browser gesture rules).
 */
export function triggerJaguarTactileFeedback(
  kind: JaguarFeedbackKind = "tap",
  options?: { sound?: boolean; haptic?: boolean },
): void {
  const enableHaptic = options?.haptic ?? true;
  const enableSound = options?.sound ?? false;

  if (enableHaptic && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      const pattern =
        kind === "success" || kind === "gold-seal"
          ? [12, 24, 18]
          : kind === "warning"
            ? [22, 30, 22]
            : 10;
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration errors on unsupported devices
    }
  }

  if (!enableSound || typeof window === "undefined") return;
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtor();
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume();
    }

    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);

    if (kind === "gold-seal" || kind === "success") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (kind === "warning") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.linearRampToValueAtTime(180, now + 0.12);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.14);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  } catch {
    // Fail silently if audio context is blocked
  }
}
