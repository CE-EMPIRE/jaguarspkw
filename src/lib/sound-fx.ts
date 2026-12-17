/**
 * JAGUAR SPK — Zero-File Web Audio Tactile UI Synthesizer
 * Starts cleanly after first user tap gesture; zero MP3/WAV network overhead.
 */

class JaguarSoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureCtx(): AudioContext | null {
    if (!this.enabled || typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }

  public tap(): void {
    this.tone(680, 0.06, "sine", 0.03);
  }

  public cashSaleSuccess(): void {
    this.tone(880, 0.08, "triangle", 0.045);
    setTimeout(() => this.tone(1174.66, 0.14, "triangle", 0.045), 70);
  }

  public qrVerified(): void {
    this.tone(784, 0.07, "sine", 0.04);
    setTimeout(() => this.tone(1046.5, 0.12, "sine", 0.04), 65);
  }

  public vipStampUnlock(): void {
    [587.33, 739.99, 880, 1174.66].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.12, "triangle", 0.04), idx * 55);
    });
  }

  public alertLowStock(): void {
    this.tone(320, 0.11, "sawtooth", 0.025);
  }

  private tone(freq: number, durSec: number, type: OscillatorType, peakGain: number): void {
    try {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(peakGain, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + durSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durSec + 0.01);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }
}

export const jaguarSound = new JaguarSoundEngine();
