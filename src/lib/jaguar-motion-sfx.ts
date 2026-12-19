/**
 * Zero-file Web Audio SFX paired 1:1 with JAGUAR SPK Action Effects v2.4 (8 Actions).
 */
class JaguarMotionSfx {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private tone(freq: number, dur: number, type: OscillatorType = "sine", peak = 0.04) {
    if (!this.enabled || typeof window === "undefined") return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === "suspended") this.ctx.resume();
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, this.ctx.currentTime);
      g.gain.setValueAtTime(peak, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0008, this.ctx.currentTime + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start();
      o.stop(this.ctx.currentTime + dur + 0.015);
    } catch {
      void 0;
    }
  }

  addToCart() { this.tone(760, 0.07, "triangle"); setTimeout(() => this.tone(1046, 0.1, "triangle"), 60); }
  vipStamp(unlocked = false) {
    if (unlocked) [587, 740, 880, 1175].forEach((f, i) => setTimeout(() => this.tone(f, 0.11, "triangle"), i * 55));
    else this.tone(880, 0.08, "sine");
  }
  slipOcrVerified() { this.tone(640, 0.08); setTimeout(() => this.tone(1046, 0.12, "triangle"), 85); }
  freeRewardBurst() { [659, 880, 1175, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 0.1, "triangle"), i * 45)); }
  posConfirmed() { this.tone(880, 0.08, "triangle", 0.045); setTimeout(() => this.tone(1174.66, 0.14, "triangle", 0.045), 70); }
  shiftVaultSeal() { this.tone(392, 0.1, "triangle"); setTimeout(() => this.tone(587, 0.16, "triangle"), 85); }
  lowStockPulse() { this.tone(280, 0.12, "sawtooth", 0.025); }
  telegramDispatch() { this.tone(600, 0.08); setTimeout(() => this.tone(980, 0.12, "triangle"), 75); }
}
export const jaguarMotionSfx = new JaguarMotionSfx();
