import type { GameEvent } from '../core/types';

const PENTA = [0, 2, 4, 7, 9];

/** Ambiance procédurale (houle + musique douce) et bruitages, sans aucun fichier audio. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sea: GainNode | null = null;
  private music: GainNode | null = null;
  private nextNote = 0;
  private step = 0;
  enabled = true;
  night = 0;

  /** À appeler depuis un geste utilisateur (contrainte des navigateurs mobiles). */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.8 : 0;
    this.master.connect(ctx.destination);
    // Houle : bruit brun filtré, modulé lentement.
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    this.sea = ctx.createGain();
    this.sea.gain.value = 0.25;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.12;
    lfo.connect(lfoGain).connect(this.sea.gain);
    src.connect(lp).connect(this.sea).connect(this.master);
    src.start();
    lfo.start();
    this.music = ctx.createGain();
    this.music.gain.value = 0.12;
    this.music.connect(this.master);
    this.nextNote = ctx.currentTime + 0.5;
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.enabled ? 0.8 : 0, this.ctx.currentTime, 0.1);
    return this.enabled;
  }

  suspend(): void {
    void this.ctx?.suspend();
  }

  resume(): void {
    void this.ctx?.resume();
  }

  private tone(freq: number, at: number, dur: number, type: OscillatorType, vol: number, out?: AudioNode): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(out ?? this.master);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  private noise(at: number, dur: number, freq: number, vol: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start(at);
  }

  /** Petite boîte à musique pentatonique : plus grave et lente la nuit. */
  tick(): void {
    const ctx = this.ctx;
    if (!ctx || !this.music || !this.enabled) return;
    while (this.nextNote < ctx.currentTime + 0.3) {
      const root = this.night > 0.5 ? 196 : 262;
      const beat = this.night > 0.5 ? 0.75 : 0.5;
      const phrase = [0, 2, 4, 2, 3, 1, 4, 0];
      const deg = phrase[this.step % phrase.length] ?? 0;
      if (this.step % 8 !== 7) {
        const semi = PENTA[deg % PENTA.length] ?? 0;
        this.tone(root * Math.pow(2, semi / 12), this.nextNote, beat * 1.8, 'triangle', 0.5, this.music);
      }
      if (this.step % 4 === 0) this.tone(root / 2, this.nextNote, beat * 3.5, 'sine', 0.6, this.music);
      this.nextNote += beat;
      this.step++;
    }
  }

  play(e: GameEvent): void {
    const ctx = this.ctx;
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    switch (e.type) {
      case 'cast':
        this.noise(t, 0.25, 1800, 0.5);
        break;
      case 'bite':
        this.tone(880, t, 0.12, 'square', 0.15);
        this.tone(1175, t + 0.1, 0.18, 'square', 0.15);
        break;
      case 'hook':
        this.noise(t, 0.35, 900, 0.7);
        break;
      case 'surge':
        this.noise(t, 0.2, 400, 0.5);
        break;
      case 'catch':
        [0, 4, 7, 12].forEach((s, i) => this.tone(523 * Math.pow(2, s / 12), t + i * 0.09, 0.4, 'triangle', 0.25));
        break;
      case 'lost':
        this.tone(330, t, 0.25, 'sawtooth', 0.12);
        this.tone(247, t + 0.15, 0.35, 'sawtooth', 0.1);
        break;
      case 'bottle':
        [0, 7, 12, 16, 19].forEach((s, i) => this.tone(659 * Math.pow(2, s / 12), t + i * 0.12, 0.8, 'sine', 0.2));
        break;
      case 'sell':
        [0, 5].forEach((s, i) => this.tone(1047 * Math.pow(2, s / 12), t + i * 0.08, 0.25, 'square', 0.08));
        break;
      case 'buy':
        [0, 4, 7].forEach((s, i) => this.tone(392 * Math.pow(2, s / 12), t + i * 0.1, 0.5, 'triangle', 0.25));
        break;
      case 'blocked':
        this.noise(t, 0.4, 250, 0.6);
        break;
      case 'ending':
        [0, 4, 7, 11, 14, 19, 23, 24].forEach((s, i) => this.tone(262 * Math.pow(2, s / 12), t + i * 0.22, 1.6, 'sine', 0.22));
        break;
      default:
        break;
    }
  }
}
