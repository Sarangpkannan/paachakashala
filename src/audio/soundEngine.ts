/**
 * Procedural Web Audio API sound effects engine for CHEF'S CHAOS.
 * Zero external audio files required — reliable, crisp, instant feedback.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterVolume = 0.75;
  private sfxVolume = 0.85;
  private muted = false;
  private lastSizzle = 0;
  private lastBubble = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume * this.sfxVolume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public configure(master: number, sfx: number, muted: boolean): void {
    this.masterVolume = master;
    this.sfxVolume = sfx;
    this.muted = muted;
    if (this.masterGain) {
      this.masterGain.gain.value = muted ? 0 : Math.max(0, Math.min(1, master * sfx));
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.2,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, volume = 0.12, type: BiquadFilterType = 'bandpass'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  public click(): void {
    this.playTone(540, 680, 0.06, 'triangle', 0.12);
  }

  public pickup(): void {
    this.playTone(340, 560, 0.09, 'sine', 0.16);
  }

  public place(): void {
    this.playTone(260, 170, 0.08, 'triangle', 0.16);
  }

  public chop(): void {
    this.playTone(170, 85, 0.065, 'square', 0.14);
    this.playNoise(0.055, 2200, 0.14, 'highpass');
  }

  public wash(): void {
    this.playNoise(0.28, 1200, 0.09, 'bandpass');
  }

  public ignite(): void {
    this.playTone(120, 60, 0.08, 'square', 0.12);
    this.playNoise(0.22, 650, 0.14, 'lowpass');
  }

  public mix(): void {
    this.playTone(300, 420, 0.12, 'sine', 0.08);
    this.playNoise(0.14, 900, 0.06, 'bandpass');
  }

  public blend(): void {
    this.playTone(180, 290, 0.28, 'sawtooth', 0.06);
    this.playNoise(0.24, 1600, 0.08, 'bandpass');
  }

  public sizzleTick(): void {
    const now = performance.now();
    if (now - this.lastSizzle < 360) return;
    this.lastSizzle = now;
    this.playNoise(0.18, 4200, 0.035, 'highpass');
  }

  public bubbleTick(): void {
    const now = performance.now();
    if (now - this.lastBubble < 480) return;
    this.lastBubble = now;
    const base = 240 + Math.random() * 140;
    this.playTone(base, base * 1.45, 0.08, 'sine', 0.045);
  }

  public plateClink(): void {
    this.playTone(1180, 1480, 0.09, 'sine', 0.11);
    this.playTone(1820, 1600, 0.12, 'sine', 0.07, 0.02);
  }

  public bellDing(): void {
    this.playTone(1320, 1320, 0.55, 'sine', 0.2);
    this.playTone(2640, 2600, 0.32, 'triangle', 0.1);
  }

  public success(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, f, 0.22, 'triangle', 0.16, idx * 0.085);
    });
  }

  public burnt(): void {
    this.playTone(220, 95, 0.35, 'sawtooth', 0.14);
    this.playNoise(0.25, 800, 0.1, 'lowpass');
  }

  public trash(): void {
    this.playTone(190, 90, 0.14, 'triangle', 0.15);
  }

  public customerHappy(): void {
    this.playTone(587.33, 880, 0.15, 'sine', 0.16);
    this.playTone(880, 1174.66, 0.2, 'sine', 0.14, 0.1);
  }

  public customerAngry(): void {
    this.playTone(240, 150, 0.22, 'sawtooth', 0.12);
    this.playTone(190, 120, 0.26, 'sawtooth', 0.12, 0.16);
  }

  public newOrder(): void {
    this.playTone(660, 880, 0.12, 'triangle', 0.11);
    this.playTone(880, 990, 0.15, 'triangle', 0.1, 0.09);
  }
}

export const soundEngine = new SoundEngine();
