import { settings } from './settings.ts';

/** Every sound is synthesised, so there is nothing to download. Names are what happened, not what plays. */
type Opt = { vol?: number; at?: number; slide?: number; attack?: number; type?: OscillatorType; wet?: number };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

class Sound {
  ctx: AudioContext | null = null;
  private out!: GainNode; private sfx!: GainNode; private music!: GainNode; private echo!: ConvolverNode;
  private hiss!: AudioBuffer;
  private wind?: GainNode;
  private layer = 0;
  /** Each floor of the castle has its own notes. */
  theme = 1;
  private beat = 0;
  private timer = 0;

  /** Browsers only allow sound after a click or key press, so this is called from the first one. */
  unlock() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.build(new AudioContext()); } catch { this.ctx = null; }
  }

  private build(ctx: AudioContext) {
    this.ctx = ctx;
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -14; squash.ratio.value = 6;
    this.out = ctx.createGain(); this.out.gain.value = 0.9;
    this.out.connect(squash).connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.out);
    this.music = ctx.createGain(); this.music.connect(this.out);
    // A stone room: two seconds of fading noise.
    const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    this.echo = ctx.createConvolver(); this.echo.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.5; this.echo.connect(wet).connect(this.sfx);
    this.hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const h = this.hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
    this.volumes(); this.beds();
  }

  volumes() {
    if (!this.ctx) return;
    this.sfx.gain.setTargetAtTime(settings.sound, this.ctx.currentTime, 0.05);
    this.music.gain.setTargetAtTime(settings.music, this.ctx.currentTime, 0.05);
  }

  private tone(freq: number, dur: number, o: Opt = {}, bus: AudioNode = this.sfx) {
    const c = this.ctx!, t = c.currentTime + (o.at ?? 0), v = o.vol ?? 0.2;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack ?? 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(bus);
    if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; g.connect(w).connect(this.echo); }
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  private noise(dur: number, from: number, to: number, o: Opt & { q?: number; filter?: BiquadFilterType } = {}) {
    const c = this.ctx!, t = c.currentTime + (o.at ?? 0), v = o.vol ?? 0.2;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.hiss; f.type = o.filter ?? 'lowpass'; f.Q.value = o.q ?? 0.8;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.attack ?? 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sfx);
    if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; g.connect(w).connect(this.echo); }
    s.start(t, rnd(0, 1)); s.stop(t + dur + 0.05);
  }

  /** Struck iron: partials that don't line up. */
  private metal(base: number, dur: number, vol: number, at = 0, wet = 0.35) {
    [1, 1.47, 2.09, 2.56, 3.93].forEach((r, i) => this.tone(base * r * rnd(0.99, 1.01), dur / (1 + i * 0.45), { vol: vol / (1 + i * 0.6), at, wet }));
  }
  /** Links knocking together: a scatter of tiny bright ticks, no ringing. */
  private rattle(n: number, over: number, vol: number) {
    for (let i = 0; i < n; i++) {
      const at = rnd(0, over), v = vol * rnd(0.4, 1), f = rnd(2600, 5200);
      this.noise(rnd(0.018, 0.04), f, f * 0.8, { vol: v * 1.6, filter: 'bandpass', q: 5, at, attack: 0.002 });
      this.tone(rnd(1900, 3400), rnd(0.03, 0.07), { vol: v * 0.28, at, attack: 0.002, wet: 0.1 });
    }
  }
  /** A dull knock on wood. */
  private wood(f: number, vol: number, at = 0) {
    this.tone(f, 0.09, { type: 'triangle', vol, slide: f * 0.72, at, wet: 0.12 });
    this.noise(0.035, f * 5, f * 2, { vol: vol * 0.5, at });
  }

  private table: Record<string, (n: number) => void> = {
    step: () => this.noise(0.06, rnd(500, 800), 200, { vol: 0.16 }),
    jump: () => this.noise(0.12, 700, 1600, { vol: 0.04, filter: 'bandpass' }),
    land: () => { this.noise(0.12, 500, 120, { vol: 0.3 }); },
    links: () => this.rattle(4, 0.13, 0.12),
    taut: () => { this.rattle(7, 0.1, 0.05); this.metal(330, 0.25, 0.05); },
    yank: (n) => { this.rattle(12, 0.16, 0.06); this.metal(230 - n * 25, 0.7, 0.14); this.tone(70, 0.3, { vol: 0.4, slide: 38 }); this.noise(0.3, 900, 150, { vol: 0.16, wet: 0.4 }); },
    tear: () => { this.metal(150, 1.6, 0.24); this.rattle(20, 0.5, 0.07); this.tone(62, 0.7, { vol: 0.6, slide: 26 }); this.noise(0.6, 2600, 120, { vol: 0.4, wet: 0.7 }); for (let i = 0; i < 9; i++) this.noise(0.05, 1400, 500, { vol: 0.1, at: rnd(0.25, 1), wet: 0.3 }); },
    throw: () => { this.noise(0.2, 500, 2600, { vol: 0.12, filter: 'bandpass', q: 1.4 }); this.rattle(6, 0.18, 0.03); },
    hook: () => { this.metal(880, 0.35, 0.12); this.rattle(4, 0.08, 0.04); },
    clink: () => { this.metal(rnd(1100, 1500), 0.18, 0.07); this.noise(0.05, 2000, 500, { vol: 0.08 }); },
    thud: () => { this.tone(90, 0.2, { vol: 0.35, slide: 48, wet: 0.3 }); this.noise(0.12, 700, 160, { vol: 0.2 }); },
    creak: () => { const f = rnd(85, 130); this.tone(f, 0.22, { type: 'sawtooth', vol: 0.035, slide: f * rnd(1.15, 1.5), attack: 0.05, wet: 0.5 }); this.noise(0.2, 900, 1500, { vol: 0.03, filter: 'bandpass', q: 9 }); },
    shutter: () => { this.tone(110, 0.3, { vol: 0.5, slide: 45, wet: 0.6 }); this.noise(0.25, 1800, 200, { vol: 0.35, wet: 0.6 }); this.tone(95, 0.2, { vol: 0.3, slide: 50, at: 0.16, wet: 0.5 }); [587, 880, 1175].forEach((f, i) => this.tone(f, 2.6, { vol: 0.05, at: 0.35 + i * 0.12, attack: 0.3, wet: 0.9 })); },
    stone: (n) => { this.noise(0.4, 420, 90, { vol: 0.35, wet: 0.4 }); this.tone(64, 0.3, { vol: 0.5, slide: 40 }); this.tone([294, 349, 440, 587][n] ?? 294, 1.4, { type: 'triangle', vol: 0.1, at: 0.08, attack: 0.02, wet: 0.8 }); },
    wrong: () => { this.noise(0.4, 1300, 240, { vol: 0.3, wet: 0.3 }); [311, 294, 220].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.09, at: i * 0.1, wet: 0.5 })); },
    bolts: () => { for (let i = 0; i < 4; i++) { this.metal(170 - i * 9, 0.3, 0.15, i * 0.19); this.tone(58, 0.22, { vol: 0.45, slide: 36, at: i * 0.19 }); } this.noise(1.1, 200, 70, { vol: 0.4, wet: 0.5 }); },
    screech: () => { const f = rnd(620, 980); this.tone(f, 0.16, { type: 'sawtooth', vol: 0.02, slide: f * rnd(0.86, 1.2), attack: 0.03, wet: 0.5 }); this.noise(0.18, f * 3, f * 2, { vol: 0.07, filter: 'bandpass', q: 6, wet: 0.3 }); this.noise(0.18, 180, 90, { vol: 0.2 }); },
    clang: () => { this.metal(185, 1.8, 0.26); this.tone(60, 0.5, { vol: 0.5, slide: 30 }); this.noise(0.2, 2400, 300, { vol: 0.25, wet: 0.6 }); },
    fall: () => { this.noise(1.4, 1500, 180, { vol: 0.22, filter: 'bandpass', attack: 0.2, wet: 0.7 }); this.tone(330, 1.3, { vol: 0.06, slide: 70, wet: 0.8 }); },
    squeak: () => { for (let i = 0; i < 3; i++) this.tone(rnd(2300, 2700), 0.07, { vol: 0.05, slide: rnd(3000, 3600), at: i * 0.09, wet: 0.2 }); },
    drip: () => this.tone(rnd(850, 1000), 0.09, { vol: 0.05, slide: 1700, wet: 0.9 }),
    plink: () => this.tone(1300, 0.07, { vol: 0.04, slide: 2100, wet: 0.6 }),
    bucket: () => { this.wood(230, 0.13); this.wood(190, 0.05, 0.09); },
    bones: () => { for (let i = 0; i < 7; i++) this.tone(rnd(500, 1100), 0.05, { type: 'triangle', vol: 0.09, at: i * rnd(0.04, 0.07), wet: 0.25 }); },
    paper: () => { for (let i = 0; i < 3; i++) this.noise(0.09, 3500, 6000, { vol: 0.05, filter: 'highpass', at: i * 0.07 }); },
    whisper: () => { this.noise(1.3, 1600, 2600, { vol: 0.05, filter: 'bandpass', q: 3, attack: 0.5, wet: 1 }); this.tone(440, 1.5, { vol: 0.03, attack: 0.5, wet: 1 }); },
    note: () => { [659, 880].forEach((f, i) => this.tone(f, 0.7, { type: 'triangle', vol: 0.06, at: i * 0.09, wet: 0.7 })); },
    barrel: () => { this.wood(120, 0.16); this.tone(84, 0.13, { vol: 0.1, slide: 62 }); },
    crate: () => { for (let i = 0; i < 6; i++) this.wood(rnd(130, 420), 0.13, rnd(0, 0.16)); this.noise(0.25, 2400, 400, { vol: 0.16, wet: 0.2 }); },
    heave: () => { this.rattle(3, 0.08, 0.1); this.tone(rnd(95, 120), 0.14, { type: 'sawtooth', vol: 0.016, slide: rnd(80, 90), attack: 0.03 }); },
    splash: () => { this.noise(0.5, 1800, 350, { vol: 0.2, attack: 0.01, wet: 0.4 }); for (let i = 0; i < 6; i++) this.tone(rnd(400, 900), 0.08, { vol: 0.03, slide: rnd(900, 1700), at: rnd(0.1, 0.5) }); },
    bubble: () => { for (let i = 0; i < 4; i++) this.tone(rnd(180, 340), 0.09, { vol: 0.05, slide: rnd(420, 700), at: i * 0.07 }); },
    flood: () => { this.noise(3.4, 260, 900, { vol: 0.28, attack: 0.6, wet: 0.4 }); this.noise(3, 900, 2200, { vol: 0.07, attack: 0.9, filter: 'bandpass' }); },
    fire: () => { this.noise(0.45, 500, 1700, { vol: 0.2, attack: 0.04, filter: 'bandpass', q: 0.9, wet: 0.2 }); this.noise(0.3, 200, 90, { vol: 0.2 }); },
    burn: () => { this.noise(1.3, 1300, 500, { vol: 0.16, attack: 0.1 }); for (let i = 0; i < 14; i++) this.noise(0.02, 3000, 1200, { vol: rnd(0.04, 0.12), at: rnd(0, 1.2) }); },
    snuff: () => this.noise(0.35, 3800, 900, { vol: 0.07, filter: 'highpass' }),
    bell: () => { for (const at of [0, 0.42, 0.84]) [740, 1480, 1985, 2960].forEach((f, i) => this.tone(f, 1.5 / (1 + i * 0.6), { vol: 0.09 / (1 + i), at, wet: 0.5 })); },
    gate: () => { this.rattle(12, 0.6, 0.05); this.noise(0.7, 240, 140, { vol: 0.25, wet: 0.4 }); this.metal(140, 0.5, 0.1, 0.62); },
    guard: () => { for (let i = 0; i < 3; i++) this.tone(rnd(120, 165), 0.12, { type: 'sawtooth', vol: 0.045, slide: rnd(95, 130), at: i * 0.13, attack: 0.02, wet: 0.2 }); },
    clash: () => { this.metal(520, 0.6, 0.2); this.metal(310, 0.4, 0.12); this.tone(75, 0.2, { vol: 0.4, slide: 40 }); this.noise(0.06, 5000, 2000, { vol: 0.2 }); },
    swing: () => this.noise(0.22, 300, 1300, { vol: 0.12, filter: 'bandpass', q: 1.2 }),
    slam: () => { this.tone(72, 0.4, { vol: 0.6, slide: 28 }); this.noise(0.3, 900, 110, { vol: 0.35, wet: 0.4 }); },
    crumble: () => { this.tone(60, 0.6, { vol: 0.5, slide: 26 }); this.noise(0.9, 1600, 120, { vol: 0.4, wet: 0.5 }); for (let i = 0; i < 10; i++) this.noise(0.05, 1200, 400, { vol: 0.12, at: rnd(0.1, 0.8) }); },
    pump: () => { this.noise(0.5, 300, 900, { vol: 0.2, attack: 0.12 }); this.noise(0.5, 180, 420, { vol: 0.2, at: 0.05, attack: 0.1 }); },
    hiss: () => this.noise(0.9, 5200, 2400, { vol: 0.12, filter: 'highpass', attack: 0.02, wet: 0.2 }),
    boom: () => { this.tone(54, 1.1, { vol: 0.8, slide: 20 }); this.noise(1.2, 1500, 60, { vol: 0.5, wet: 0.7 }); },
    clunk: () => { this.metal(260, 0.16, 0.08); this.wood(140, 0.12); },
    tick: () => this.tone(720, 0.04, { type: 'triangle', vol: 0.05 }),
    claim: () => { [147, 220, 294, 370, 440, 587].forEach((f, i) => this.tone(f, 2.4 - i * 0.15, { type: 'triangle', vol: 0.12, at: i * 0.09, attack: 0.02, wet: 0.7 })); this.metal(587, 1.8, 0.05, 0.5); },
    complete: () => { [[147, 0], [220, 0], [294, 0.25], [349, 0.5], [440, 0.75], [587, 1.05], [698, 1.05], [880, 1.05]].forEach(([f, at]) => this.tone(f, 3, { type: 'triangle', vol: 0.09, at, attack: 0.03, wet: 0.8 })); },
  };

  play(name: string, n = 0) { if (this.ctx?.state === 'running') this.table[name]?.(n); }
  get names() { return Object.keys(this.table); }

  /** Music gains an instrument as the level opens up. 0 drone and plucks, 1 a slow pulse, 2 moonlit bells. */
  setLayer(n: number) { this.layer = n; if (this.ctx && this.wind) this.wind.gain.setTargetAtTime(n >= 2 ? 0.05 : 0.008, this.ctx.currentTime, 1.5); }

  private beds() {
    const c = this.ctx!;
    const low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 260; low.connect(this.music);
    for (const [f, v] of [[73.4, 0.1], [73.9, 0.08], [110, 0.05]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = v; o.connect(g).connect(low); o.start(); }
    const loop = (freq: number, q: number) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.hiss; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(g).connect(this.sfx); s.start(); return { f, g }; };
    const w = loop(420, 2.4); w.g.gain.value = 0.008; this.wind = w.g;
    const lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = 0.13; depth.gain.value = 190; lfo.connect(depth).connect(w.f.frequency); lfo.start();
    clearInterval(this.timer);
    this.timer = window.setInterval(() => { if (c.state === 'running' && !document.hidden) this.tickMusic(); }, 600);
  }

  private tickMusic() {
    const b = this.beat++, scale = { 1: [147, 175, 196, 220, 262, 294, 349], 2: [147, 165, 175, 220, 233, 294, 330], 3: [131, 147, 175, 196, 262, 294, 392], 4: [147, 156, 196, 220, 233, 294, 311] }[this.theme] ?? [147, 175, 196, 220, 262, 294, 349];
    const send = (f: number, d: number, v: number, type: OscillatorType = 'triangle') => { this.tone(f, d, { vol: v, type, attack: 0.02 }, this.music); };
    if (b % 4 === 0 && Math.random() < 0.8) send(scale[Math.floor(rnd(0, scale.length))], 2.6, 0.07);
    if (Math.random() < 0.12) send(scale[Math.floor(rnd(2, scale.length))] * 2, 1.8, 0.03);
    if (this.layer >= 1) { if (b % 4 === 0) send(55, 0.5, 0.22, 'sine'); if (b % 4 === 3) send(55, 0.3, 0.1, 'sine'); }
    if (this.layer >= 2 && b % 8 === 2) [587, 698, 880].forEach((f, i) => this.tone(f, 3, { vol: 0.022, attack: 0.05, at: i * 0.3 }, this.music));
    if (Math.random() < 0.35) this.noise(0.03, 2500, 900, { vol: 0.02, at: rnd(0, 0.5) }); // the torch
  }
}
export const audio = new Sound();
