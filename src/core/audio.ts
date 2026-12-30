import { SCORES, type Part, type Score, type ScoreName } from './score.ts';
import { settings } from './settings.ts';

/** Every sound is synthesised, so there is nothing to download. Names are what happened, not what plays. */
type Opt = { vol?: number; at?: number; slide?: number; attack?: number; type?: OscillatorType; wet?: number };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** D minor, and what it turns into. */
const THEME = [294, 349, 440, 392, 330, 294], BRIGHT = [294, 370, 440, 494, 440, 587];
type Simple = 'chase' | 'climb' | 'mirror';
export type SongName = Simple | ScoreName;
interface Song { bpm: number; drums: string; bass: number[]; pulse: number[]; lead: number[]; under?: number[]; hold: number; pad?: boolean }
const long = (...n: number[]) => n.flatMap((f) => [f, 0, 0, 0]);
/** Counted in eighth notes: one bass note to the bar. */
const SONGS: Record<Simple, Song> = {
  chase: { bpm: 156, drums: 'KTTKTTKT', bass: [73.4, 73.4, 77.8, 69.3], pulse: [0, 2, 3, 5, 6], lead: [0], hold: 1 },
  climb: { bpm: 128, drums: 'K..TK.T.K..TK.TT', bass: [73.4, 65.4, 58.3, 55], pulse: [0, 3, 6], lead: [...long(294, 349), ...long(440, 392), ...long(330, 294), ...long(277, 0)], hold: 3, pad: true },
  // The tune and its reflection, at the same time.
  mirror: { bpm: 112, drums: 'K..h..h.S..h.h..', bass: [73.4, 73.4, 69.3, 69.3, 65.4, 65.4, 58.3, 55], pulse: [0, 4, 7], lead: [...long(...THEME), 0, 0, 0, 0, 0, 0, 0, 0], under: [...long(...[...THEME].reverse().map((f) => f * 2)), 0, 0, 0, 0, 0, 0, 0, 0], hold: 3.4 },
};

class Sound {
  private hall?: ConvolverNode; private band?: GainNode; private wet?: GainNode; private songName: SongName | '' = ''; private at8 = 0; private nextAt = 0; private beatTimer = 0;
  get playing() { return this.songName; }
  ctx: BaseAudioContext | null = null;
  private out!: GainNode; private sfx!: GainNode; private music!: GainNode; private echo!: ConvolverNode;
  private hiss!: AudioBuffer;
  private wind?: GainNode; private fire?: GainNode;
  private layer = 0;
  /** Each floor of the castle has its own notes. */
  theme = 1;
  private beat = 0;
  private timer = 0;

  /** Browsers only allow sound after a click or key press, so this is called from the first one. */
  unlock() {
    if (this.ctx) { void (this.ctx as AudioContext).resume(); return; }
    try { this.build(new AudioContext()); } catch { this.ctx = null; }
  }

  private live = true;
  private build(ctx: BaseAudioContext, live = true) {
    this.live = live;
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

  private noise(dur: number, from: number, to: number, o: Opt & { q?: number; filter?: BiquadFilterType } = {}, bus: AudioNode = this.sfx) {
    const c = this.ctx!, t = c.currentTime + (o.at ?? 0), v = o.vol ?? 0.2;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.hiss; f.type = o.filter ?? 'lowpass'; f.Q.value = o.q ?? 0.8;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.attack ?? 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus);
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
    // A blow that did nothing: a hard, flat ring.
    ward: () => { this.metal(1480, 0.7, 0.17); this.metal(740, 0.45, 0.13); this.tone(2960, 0.35, { vol: 0.03, wet: 0.5 }); this.noise(0.05, 7000, 3000, { vol: 0.2, filter: 'highpass' }); },
    swing: () => this.noise(0.22, 300, 1300, { vol: 0.12, filter: 'bandpass', q: 1.2 }),
    slam: () => { this.tone(72, 0.4, { vol: 0.6, slide: 28 }); this.noise(0.3, 900, 110, { vol: 0.35, wet: 0.4 }); },
    crumble: () => { this.tone(60, 0.6, { vol: 0.5, slide: 26 }); this.noise(0.9, 1600, 120, { vol: 0.4, wet: 0.5 }); for (let i = 0; i < 10; i++) this.noise(0.05, 1200, 400, { vol: 0.12, at: rnd(0.1, 0.8) }); },
    pump: () => { this.noise(0.5, 300, 900, { vol: 0.2, attack: 0.12 }); this.noise(0.5, 180, 420, { vol: 0.2, at: 0.05, attack: 0.1 }); },
    hiss: () => this.noise(0.9, 5200, 2400, { vol: 0.12, filter: 'highpass', attack: 0.02, wet: 0.2 }),
    boom: () => { this.tone(54, 1.1, { vol: 0.8, slide: 20 }); this.noise(1.2, 1500, 60, { vol: 0.5, wet: 0.7 }); },
    clunk: () => { this.metal(260, 0.16, 0.08); this.wood(140, 0.12); },
    record: () => { [330, 495, 660].forEach((f, i) => this.tone(f, 0.5, { vol: 0.05, slide: f * 1.5, at: i * 0.06, attack: 0.03, wet: 0.6 })); },
    echo: () => { [990, 660, 495, 330].forEach((f, i) => this.tone(f, 0.5, { vol: 0.05, at: i * 0.07, attack: 0.02, wet: 0.9 })); this.noise(0.5, 3000, 700, { vol: 0.04, filter: 'bandpass', q: 3, attack: 0.1, wet: 0.7 }); },
    vanish: () => this.tone(660, 0.4, { vol: 0.05, slide: 220, wet: 0.8 }),
    zap: () => { for (let i = 0; i < 6; i++) this.noise(0.05, rnd(2500, 6000), 900, { vol: 0.16, filter: 'bandpass', q: 1.5, at: i * 0.028 }); this.tone(110, 0.25, { type: 'sawtooth', vol: 0.06, slide: 55 }); this.tone(1900, 0.12, { type: 'square', vol: 0.012, slide: 300 }); },
    // Current running through something big: a hum with spits in it.
    live: () => { [100, 200.8, 301].forEach((f, i) => this.tone(f, 1.3, { type: 'sawtooth', vol: 0.03 / (1 + i), attack: 0.02, wet: 0.3 })); for (let i = 0; i < 16; i++) this.noise(rnd(0.015, 0.04), rnd(3000, 7000), 1200, { vol: rnd(0.04, 0.12), filter: 'bandpass', q: 1.6, at: rnd(0, 1.15) }); },
    thunder: (n) => { const k = n ? 0.3 : 1; this.noise(0.12, 5000, 700, { vol: 0.35 * k, wet: 0.6 }); this.tone(48, 1.4, { vol: 0.6 * k, slide: 22, at: 0.04 }); this.noise(2.2, 700, 60, { vol: 0.4 * k, at: 0.05, attack: 0.04, wet: 0.8 }); },
    crackle: () => { for (let i = 0; i < 5; i++) this.noise(0.02, 4500, 1800, { vol: 0.05, at: rnd(0, 0.4), filter: 'bandpass', q: 2 }); },
    charged: () => { this.tone(520, 0.6, { type: 'triangle', vol: 0.07, slide: 780, attack: 0.02, wet: 0.6 }); this.tone(1040, 0.4, { vol: 0.03, at: 0.1, wet: 0.7 }); },
    chime: (n) => { const f = [784, 587, 494, 330][n] ?? 587; [1, 2, 2.76, 5.4].forEach((r, i) => this.tone(f * r, 2 / (1 + i * 0.7), { vol: 0.13 / (1 + i * 1.3), wet: 0.6 })); },
    mirror: () => { this.metal(1250, 0.25, 0.05); this.tone(300, 0.08, { type: 'triangle', vol: 0.08 }); },
    light: () => { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 1.2, { vol: 0.045, at: i * 0.06, attack: 0.03, wet: 0.8 })); },
    shatter: () => { this.noise(0.3, 7000, 2000, { vol: 0.3, filter: 'highpass', wet: 0.5 }); for (let i = 0; i < 22; i++) this.tone(rnd(1800, 5200), rnd(0.08, 0.3), { vol: 0.035, at: rnd(0, 0.7), wet: 0.4 }); this.tone(70, 0.5, { vol: 0.5, slide: 30 }); },
    parry: () => { this.metal(980, 0.5, 0.16); this.tone(1480, 0.5, { type: 'triangle', vol: 0.07, wet: 0.5 }); },
    hurt: () => { this.tone(180, 0.2, { type: 'triangle', vol: 0.25, slide: 80 }); this.noise(0.14, 1200, 300, { vol: 0.2 }); },
    dark: () => { this.tone(196, 0.4, { type: 'sawtooth', vol: 0.045, slide: 92, wet: 0.6 }); this.noise(0.3, 900, 300, { vol: 0.12, wet: 0.4 }); },
    // Six ways of saying what the king is about to do. A blade dragged on stone, a growl, a bright whine, a bell under the floor, a breath going backwards, a horn.
    tell: (n) => [
      () => { this.noise(0.7, 2400, 1100, { vol: 0.13, filter: 'bandpass', q: 4, attack: 0.1, wet: 0.2 }); this.tone(1180, 0.6, { type: 'sawtooth', vol: 0.012, slide: 860, attack: 0.1 }); },
      () => { this.tone(52, 0.65, { type: 'sawtooth', vol: 0.12, slide: 118, attack: 0.1, wet: 0.3 }); this.tone(55, 0.6, { type: 'sawtooth', vol: 0.09, slide: 112, attack: 0.1 }); },
      () => { [622, 659].forEach((f) => this.tone(f, 0.6, { type: 'triangle', vol: 0.05, slide: f * 1.5, attack: 0.25, wet: 0.7 })); },
      () => { [58, 116, 160, 247].forEach((f, i) => this.tone(f, 2 / (1 + i * 0.5), { vol: 0.34 / (1 + i * 1.4), wet: 0.6 })); },
      () => { this.noise(0.55, 700, 4200, { vol: 0.12, filter: 'bandpass', q: 1.5, attack: 0.48, wet: 0.7 }); },
      () => { [55, 58.3, 82.4, 110].forEach((f, i) => this.tone(f, 1.5, { type: 'sawtooth', vol: 0.06 / (1 + i * 0.4), attack: 0.12, wet: 0.7 })); },
    ][n]?.(),
    thorn: (n) => { if (n) { this.noise(0.14, 5200, 900, { vol: 0.24, wet: 0.2 }); this.metal(420, 0.35, 0.09); this.tone(84, 0.22, { vol: 0.4, slide: 36 }); } else { this.tone(70, 0.5, { type: 'sawtooth', vol: 0.03, slide: 96, attack: 0.1 }); this.noise(0.4, 300, 700, { vol: 0.07, attack: 0.2 }); } },
    crush: () => { this.tone(46, 1.8, { vol: 0.95, slide: 18 }); this.noise(1.4, 2600, 60, { vol: 0.5, wet: 0.8 }); this.metal(73, 2.4, 0.2, 0, 0.8); this.noise(0.05, 7000, 2000, { vol: 0.25 }); },
    gather: () => { this.tone(92, 0.7, { type: 'sawtooth', vol: 0.035, slide: 210, attack: 0.3, wet: 0.5 }); },
    // Something enormous getting to its feet, and a breath drawn in before a blow.
    loom: () => { this.tone(41, 2.6, { type: 'sawtooth', vol: 0.12, slide: 62, attack: 0.7, wet: 0.8 }); this.tone(36.7, 2.8, { vol: 0.5, attack: 0.5 }); [110, 116.5, 155.6].forEach((f) => this.tone(f, 2.4, { type: 'sawtooth', vol: 0.02, slide: f * 1.12, attack: 0.9, wet: 0.9 })); this.noise(2.2, 160, 900, { vol: 0.12, attack: 1.2, wet: 0.7 }); },
    // Lightning finding him: a struck anvil the size of a church, and the ground answering.
    arrive: () => { this.metal(98, 3.4, 0.3, 0, 0.8); this.metal(147, 2.4, 0.16, 0.02, 0.8); this.tone(55, 1.9, { vol: 0.9, slide: 22 }); this.noise(0.5, 6000, 200, { vol: 0.4, wet: 0.8 }); [73.4, 110, 116.5].forEach((f) => this.tone(f, 2.6, { type: 'sawtooth', vol: 0.035, slide: f * 0.97, attack: 0.03, wet: 0.7 })); },
    inhale: () => { this.noise(1.3, 300, 5200, { vol: 0.16, filter: 'bandpass', q: 1.1, attack: 1.1, wet: 0.4 }); this.tone(73, 1.3, { type: 'sawtooth', vol: 0.05, slide: 220, attack: 1.1 }); },
    burst: () => { this.tone(58, 1, { vol: 0.8, slide: 24 }); this.noise(0.9, 5000, 120, { vol: 0.4, wet: 0.7 }); [294, 440, 587, 880].forEach((f, i) => this.tone(f, 1.6, { type: 'triangle', vol: 0.09, at: i * 0.025, wet: 0.8 })); },
    wood: () => this.wood(rnd(150, 190), 0.12),
    tick: () => this.tone(720, 0.04, { type: 'triangle', vol: 0.05 }),
    claim: () => { [147, 220, 294, 370, 440, 587].forEach((f, i) => this.tone(f, 2.4 - i * 0.15, { type: 'triangle', vol: 0.12, at: i * 0.09, attack: 0.02, wet: 0.7 })); this.metal(587, 1.8, 0.05, 0.5); },
    // The king's tune. Six notes, and everything that matters is made out of them.
    memory: () => { THEME.forEach((f, i) => { this.tone(f * 2, 2.2, { vol: 0.05, at: 0.2 + i * 0.42, attack: 0.008, wet: 0.9 }); this.tone(f * 6, 0.5, { vol: 0.008, at: 0.2 + i * 0.42, attack: 0.004, wet: 0.6 }); }); this.tone(73.4, 4, { vol: 0.06, attack: 1.2, wet: 0.5 }); },
    theme: (n) => { const f = THEME[n % 6]; this.tone(f * 2, 2.6, { vol: 0.07, attack: 0.008, wet: 0.9 }); this.tone(f, 2.2, { type: 'triangle', vol: 0.06, attack: 0.02, wet: 0.7 }); },
    dawnnote: (n) => { const f = BRIGHT[n % 6]; this.tone(f, 3.4, { type: 'triangle', vol: 0.09, attack: 0.03, wet: 0.7 }); this.tone(f * 2, 2.8, { vol: 0.05, attack: 0.01, wet: 0.9 }); this.tone(f / 2, 3, { vol: 0.07, attack: 0.1 }); },
    brightend: () => { BRIGHT.forEach((f, i) => { this.tone(f, 2.6, { type: 'triangle', vol: 0.09, at: i * 0.46, attack: 0.03, wet: 0.7 }); this.tone(f * 2, 2.4, { vol: 0.035, at: i * 0.46, wet: 0.9 }); }); [[147, 0], [185, 0], [220, 0], [123, 1.38], [147, 1.38], [185, 1.38], [147, 2.76], [220, 2.76], [294, 2.76], [370, 2.76]].forEach(([f, at]) => this.tone(f, 3.4, { type: 'triangle', vol: 0.045, at, attack: 0.25, wet: 0.5 })); },
    darkend: () => { THEME.forEach((f, i) => { this.tone(f / 2, 2.8, { type: 'triangle', vol: 0.12, at: i * 0.8, attack: 0.05, wet: 0.7 }); this.tone(f / 4, 2.8, { type: 'sawtooth', vol: 0.025, at: i * 0.8, attack: 0.1, wet: 0.5 }); }); },
    don: () => { [147, 220, 294].forEach((f, i) => this.tone(f, 1.6, { type: 'triangle', vol: 0.09, at: i * 0.07, attack: 0.3, wet: 0.6 })); for (let i = 0; i < 4; i++) { this.metal(420 + i * 90, 0.2, 0.05, 0.15 + i * 0.17, 0.2); this.noise(0.08, 1600, 600, { vol: 0.07, at: 0.15 + i * 0.17 }); } },
    gain: () => { [294, 440, 587].forEach((f, i) => this.tone(f, 1.5, { type: 'triangle', vol: 0.09, at: i * 0.08, attack: 0.01, wet: 0.7 })); },
    heart: () => { this.tone(62, 0.16, { vol: 0.5, slide: 40 }); this.tone(56, 0.18, { vol: 0.36, slide: 36, at: 0.2 }); },
    // The people on the wall. Steel coming out, a bow bending, a string let go, an arrow in stone, and a suit of armour with nobody in it hitting the floor.
    unsheathe: () => { this.noise(0.34, 2600, 6200, { vol: 0.1, filter: 'bandpass', q: 5, attack: 0.06, wet: 0.25 }); this.tone(1320, 0.4, { vol: 0.028, slide: 1980, attack: 0.08, wet: 0.5 }); },
    string: () => { for (let i = 0; i < 5; i++) this.noise(0.05, 500 + i * 90, 380 + i * 90, { vol: 0.09, filter: 'bandpass', q: 7, at: i * 0.13 }); this.tone(150, 0.8, { type: 'sawtooth', vol: 0.014, slide: 310, attack: 0.3 }); },
    loose: () => { this.tone(196, 0.16, { type: 'triangle', vol: 0.2, slide: 120 }); this.noise(0.2, 1800, 4200, { vol: 0.09, filter: 'bandpass', q: 2 }); },
    thunk: () => { this.wood(260, 0.12); this.noise(0.06, 3000, 900, { vol: 0.1 }); },
    clatter: () => { for (let i = 0; i < 6; i++) this.metal(rnd(260, 620), 0.22, 0.06, i * rnd(0.05, 0.08), 0.2); this.noise(0.2, 700, 160, { vol: 0.2 }); },
    lift: () => { this.noise(0.5, 400, 1500, { vol: 0.13, filter: 'bandpass', q: 1, attack: 0.2 }); [110, 164.8].forEach((f) => this.tone(f, 0.9, { type: 'sawtooth', vol: 0.03, attack: 0.15, wet: 0.6 })); },
    freed: () => { [294, 440, 587, 740].forEach((f, i) => this.tone(f, 1.9, { type: 'triangle', vol: 0.07, at: i * 0.11, attack: 0.02, wet: 0.8 })); this.noise(0.9, 2200, 5200, { vol: 0.03, filter: 'bandpass', q: 2, attack: 0.3, wet: 0.9 }); },
    horn: () => { [98, 146.8, 147.6].forEach((f) => this.tone(f, 1.3, { type: 'sawtooth', vol: 0.05, attack: 0.12, wet: 0.7 })); this.tone(196, 1.1, { type: 'triangle', vol: 0.05, attack: 0.16, wet: 0.7 }); },
    // The Captain's five warnings: steel, a grunt behind a shield, boots, a pole dragged round, a flag cracking overhead.
    warn: (n) => [
      () => { this.noise(0.4, 1900, 3800, { vol: 0.12, filter: 'bandpass', q: 5, attack: 0.08, wet: 0.2 }); this.tone(990, 0.45, { vol: 0.03, slide: 1480, attack: 0.08 }); },
      () => { this.tone(92, 0.4, { type: 'sawtooth', vol: 0.09, slide: 66, attack: 0.05 }); this.metal(240, 0.25, 0.08); },
      () => { for (let i = 0; i < 4; i++) { this.tone(74, 0.14, { vol: 0.42, slide: 40, at: i * 0.18 }); this.noise(0.06, 900, 300, { vol: 0.14, at: i * 0.18 }); } this.tone(65, 0.8, { type: 'sawtooth', vol: 0.05, slide: 124, attack: 0.3 }); },
      () => { this.noise(0.6, 380, 900, { vol: 0.2, filter: 'bandpass', q: 3, attack: 0.1 }); this.tone(220, 0.55, { type: 'triangle', vol: 0.05, slide: 146 }); },
      () => { for (let i = 0; i < 3; i++) this.noise(0.07, 2400, 700, { vol: 0.17, at: i * 0.16, wet: 0.3 }); [73.4, 77.8].forEach((f) => this.tone(f, 0.8, { type: 'sawtooth', vol: 0.05, slide: f * 1.5, attack: 0.3, wet: 0.4 })); },
    ][n]?.(),
    // The Minder. A step, from right beside you (0) to several rooms off (3), and the keys on its belt.
    tread: (n) => { const k = [1, 0.5, 0.24, 0.1][n] ?? 0.06; this.tone(rnd(50, 56), 0.42, { vol: 0.6 * k, slide: 27, wet: 0.2 + n * 0.25 }); this.noise(0.2, 420 - n * 90, 90, { vol: 0.24 * k, wet: 0.2 + n * 0.2 }); if (n < 2) { this.metal(rnd(150, 170), 0.3, 0.035 * k, 0.03); this.rattle(2, 0.12, 0.022 * k); } },
    // It's seen the light: two notes hummed through a helmet.
    notice: (n) => { const k = n ? 0.5 : 1; [98, 116.5].forEach((f, i) => { this.tone(f, 0.75, { type: 'triangle', vol: 0.15 * k, at: i * 0.34, attack: 0.1, wet: 0.6 }); this.tone(f * 2.01, 0.6, { vol: 0.035 * k, at: i * 0.34, attack: 0.1, wet: 0.8 }); }); },
    // Half of the king's tune, slowly, the way you'd hum it to get somebody to sleep.
    hum: () => { [294, 349, 440, 392].forEach((f, i) => { this.tone(f / 2, 0.95, { type: 'triangle', vol: 0.13, at: i * 0.46, attack: 0.12, wet: 0.6 }); this.tone(f, 0.8, { vol: 0.022, at: i * 0.46, attack: 0.14, wet: 0.9 }); }); },
    armful: () => { this.metal(170, 0.5, 0.09); this.noise(0.35, 500, 1100, { vol: 0.12, attack: 0.08 }); this.tone(74, 0.4, { vol: 0.3, slide: 52 }); },
    stoop: () => { this.metal(rnd(150, 180), 0.6, 0.05); this.noise(0.5, 260, 130, { vol: 0.12, attack: 0.12, wet: 0.3 }); },
    // A wall moving, somewhere you aren't.
    elsewhere: () => { this.noise(1.1, 210, 95, { vol: 0.13, attack: 0.25, wet: 1 }); this.tone(47, 0.9, { vol: 0.14, slide: 36, at: 0.75, wet: 0.9 }); },
    gust: () => { this.noise(1.5, 420, 1500, { vol: 0.13, filter: 'bandpass', q: 1.3, attack: 0.4, wet: 0.4 }); this.noise(0.25, 3600, 900, { vol: 0.05, filter: 'highpass', at: 0.35 }); },
    kneel: () => { this.metal(rnd(210, 260), 0.35, 0.06); this.noise(0.1, 500, 160, { vol: 0.16 }); },
    giggle: () => { [880, 1047, 988, 1175].forEach((f, i) => this.tone(f * rnd(0.98, 1.02), 0.12, { vol: 0.022, slide: f * 1.12, at: i * 0.11, attack: 0.02, wet: 0.9 })); },
    birds: () => { for (let i = 0; i < 5; i++) this.tone(rnd(2100, 3200), 0.09, { vol: 0.018, slide: rnd(2400, 3900), at: i * rnd(0.09, 0.16), attack: 0.01, wet: 0.5 }); },
    scratch: () => { this.noise(0.22, 2600, 4200, { vol: 0.1, filter: 'bandpass', q: 3, attack: 0.03 }); },
    rummage: () => { for (let i = 0; i < 4; i++) { this.noise(0.12, rnd(900, 2200), 500, { vol: 0.1, at: i * 0.14 }); } this.wood(170, 0.08, 0.2); },
    complete: () => { [[147, 0], [220, 0], [294, 0.25], [349, 0.5], [440, 0.75], [587, 1.05], [698, 1.05], [880, 1.05]].forEach(([f, at]) => this.tone(f, 3, { type: 'triangle', vol: 0.09, at, attack: 0.03, wet: 0.8 })); },
  };

  play(name: string, n = 0) { if (this.ctx?.state === 'running') this.table[name]?.(n); }
  get names() { return Object.keys(this.table); }

  /** Music gains an instrument as the level opens up. 0 drone and plucks, 1 a slow pulse, 2 moonlit bells. Fights have songs of their own. */
  setLayer(n: number) { this.layer = n; if (this.ctx && this.wind) this.wind.gain.setTargetAtTime(n >= 2 ? 0.05 : 0.008, this.ctx.currentTime, 1.5); }

  /** Something big and burning, from 0 (nothing) to 1 (right behind you). */
  roar(k: number) { if (this.ctx && this.fire) this.fire.gain.setTargetAtTime(k * 0.5, this.ctx.currentTime, 0.15); }

  /** Rain on stone, 0 to 1. */
  rain(k: number) { if (this.ctx && this.wet) this.wet.gain.setTargetAtTime(k * 0.09, this.ctx.currentTime, 0.5); }

  /** Starts a proper piece of music over the drone, or with no name, lets it die away and gives the room back. */
  song(name: SongName | '' = '', bar = 0) {
    if (name === this.songName) return;
    this.songName = name;
    if (!this.ctx || !this.band) return;
    const t = this.ctx.currentTime;
    this.band.gain.cancelScheduledValues(t); this.band.gain.setTargetAtTime(name ? this.level : 0, t, name ? 0.05 : 0.7);
    this.at8 = bar * 16; this.nextAt = t + 0.03;
  }
  /** How loud the piece that's playing should sit. */
  private get level() { return (this.songName in SCORES && (SCORES[this.songName as ScoreName] as Score).vol) || 1; }
  /** Pulls the music down for a moment, so whatever is about to happen can be heard coming. */
  duck(seconds: number, to = 0.4) {
    if (!this.ctx || !this.band || !this.songName) return;
    const t = this.ctx.currentTime, g = this.band.gain; g.cancelScheduledValues(t); g.setTargetAtTime(this.level * to, t, 0.06); g.setTargetAtTime(this.level, t + seconds, 0.25);
  }
  /** Plays whatever falls due in the next moment. Looks ahead, so a busy frame never drops a beat. */
  private perform() {
    if (this.songName in SCORES) { this.conduct(this.songName as ScoreName); return; }
    const c = this.ctx!, s = this.songName ? SONGS[this.songName as Simple] : null;
    if (!s || c.state !== 'running') return;
    if (this.nextAt < c.currentTime - 0.5) this.nextAt = c.currentTime + 0.05;
    while (this.nextAt < c.currentTime + 0.22) {
      const at = Math.max(0, this.nextAt - c.currentTime), i = this.at8, len = 30 / s.bpm, d = s.drums[i % s.drums.length], bass = s.bass[(i >> 3) % s.bass.length];
      if (d === 'K') { this.tone(82, 0.24, { vol: 0.5, slide: 38, at }, this.band); this.noise(0.03, 1800, 500, { vol: 0.06, at }, this.band); } else if (d === 'S') { this.noise(0.13, 2600, 700, { vol: 0.13, at }, this.band); this.tone(170, 0.09, { vol: 0.12, slide: 90, at }, this.band); } else if (d === 'T') this.tone(rnd(104, 112), 0.2, { vol: 0.3, slide: 62, at }, this.band); else if (d === 'h') this.noise(0.025, 7000, 5000, { vol: 0.03, filter: 'highpass', at }, this.band);
      if (s.pulse.includes(i % 8)) { this.tone(bass, len * 0.95, { type: 'triangle', vol: 0.2, at, attack: 0.01 }, this.band); this.tone(bass * 2, len * 0.8, { type: 'sawtooth', vol: 0.018, at, attack: 0.01 }, this.band); }
      if (s.pad && i % 8 === 0) for (const r of [2, 2.4, 3]) this.tone(bass * r, len * 8, { type: 'triangle', vol: 0.028, at, attack: len * 1.5 }, this.band);
      const lead = s.lead[i % s.lead.length]; if (lead) { this.tone(lead, len * s.hold, { type: 'triangle', vol: 0.085, at, attack: 0.015, wet: 0.25 }, this.band); this.tone(lead * 1.004, len * s.hold, { type: 'square', vol: 0.011, at, attack: 0.02 }, this.band); }
      const back = s.under?.[i % s.under.length]; if (back) this.tone(back, len * s.hold, { vol: 0.05, at, attack: 0.02, wet: 0.5 }, this.band);
      this.at8++; this.nextAt += len;
    }
  }

  /** Plays a written-out score, a sixteenth at a time. */
  private conduct(name: ScoreName, ahead = 0.22) {
    const c = this.ctx!, s = SCORES[name], len = 15 / s.bpm, all = s.parts.reduce((n, p) => n + p.bars * 16, 0);
    if (c.state !== 'running' && ahead < 1) return;
    if (this.nextAt < c.currentTime - 0.5) this.nextAt = c.currentTime + 0.05;
    for (; this.nextAt < c.currentTime + ahead; this.at8++, this.nextAt += len) {
      if (this.at8 >= all && !s.loop) return;
      let i = this.at8 % all; const p = s.parts.find((q) => { if (i < q.bars * 16) return true; i -= q.bars * 16; return false; })!;
      this.sixteenth(p, i, len, Math.max(0, this.nextAt - c.currentTime));
    }
  }
  private sixteenth(p: Part, i: number, len: number, at: number) {
    const band = this.band!, q = i % 16, notes = p.chords[Math.floor(i / 16) % p.chords.length], bar = len * (p.cut ?? 16), accent = q % 4 === 0 ? 1 : 0.62;
    if (q === 0) {
      this.tone(notes[0], bar, { type: 'triangle', vol: 0.17, at, attack: 0.02 }, band);
      if (p.choir) notes.slice(1).forEach((f, k) => this.voice(f, bar * 1.04, 0.05 * p.choir!, at, k));
      if (p.organ) for (const f of notes) [1, 2, 3, 4].forEach((r) => this.tone(f * r, bar * 1.02, { vol: (0.03 * p.organ!) / r, at, attack: 0.25 }, band));
      if (p.crash && i === 0) { this.noise(2.6, 9000, 3500, { vol: 0.13, filter: 'highpass', at }, band); this.tone(55, 1.1, { vol: 0.5, slide: 28, at }, band); }
      if (p.rise && i === (p.bars - 1) * 16) this.noise(bar, 300, 6000, { vol: 0.12, filter: 'bandpass', q: 0.9, at, attack: len * 11 }, band);
    }
    const n = p.strings?.[i % p.strings.length];
    if (n && n !== '.') { const k = Number(n), f = notes[1 + (k % 3)] * (k > 2 ? (k > 5 ? 4 : 2) : 1); this.reed(f, len * 0.92, 0.036 * accent, at, 900 + 1500 * accent, 0.006); if (accent === 1) this.tone(notes[0] * 2, len * 0.9, { type: 'sawtooth', vol: 0.03, at, attack: 0.005 }, band); }
    for (const [t, f, l] of p.brass ?? []) if (t === i) { this.reed(f, len * l * 0.96, 0.085, at, 2300, 0.05, true); this.reed(f / 2, len * l * 0.96, 0.06, at, 1100, 0.04, true); }
    for (const [t, f, l] of p.bell ?? []) if (t === i) { this.tone(f, len * l * 1.6, { vol: 0.055, at, attack: 0.004 }, band); this.tone(f * 2.76, len * 5, { vol: 0.012, at, attack: 0.003 }, band); this.tone(f, len * l * 1.4, { vol: 0.05, at, attack: 0.004 }, this.hall); }
    this.drum(p.drums?.[i % p.drums.length], at, p.rise ? Math.min(1, 0.4 + (i / (p.bars * 16)) * 0.6) : 1);
  }
  private drum(d: string | undefined, at: number, k: number) {
    const b = this.band!;
    if (d === 'K') { this.tone(98, 0.42, { vol: 0.62 * k, slide: 36, at }, b); this.noise(0.09, 900, 160, { vol: 0.26 * k, at }, b); this.tone(70, 0.3, { vol: 0.2 * k, slide: 40, at }, this.hall); }
    else if (d === 'k') this.tone(76, 0.34, { vol: 0.34 * k, slide: 34, at }, b);
    else if (d === 'T') { this.tone(rnd(128, 136), 0.26, { vol: 0.4 * k, slide: 66, at }, b); this.noise(0.05, 1500, 400, { vol: 0.12 * k, at }, b); }
    else if (d === 'S') { this.noise(0.24, 4200, 900, { vol: 0.24 * k, at }, b); this.tone(190, 0.12, { vol: 0.26, slide: 90, at }, b); this.noise(0.2, 3000, 800, { vol: 0.14 * k, at }, this.hall); }
    else if (d === 'A') { [620, 911, 1296, 1587].forEach((f, i) => this.tone(f, 0.5 / (1 + i * 0.4), { vol: 0.085 / (1 + i * 0.6), at }, b)); this.tone(98, 0.3, { vol: 0.4, slide: 40, at }, b); }
    else if (d === 'r') { this.tone(rnd(82, 90), 0.16, { vol: 0.24 * k, slide: 52, at }, b); this.noise(0.05, 1100, 300, { vol: 0.08 * k, at }, b); }
  }
  /** Bowed or blown: two rough edges a hair apart, with the top opened up and let fall. `wet` puts it in the hall as well. */
  private reed(f: number, dur: number, vol: number, at: number, bright: number, attack: number, wet = false) {
    const c = this.ctx!, t = c.currentTime + at, g = c.createGain(), low = c.createBiquadFilter(); low.type = 'lowpass'; low.Q.value = 0.9;
    low.frequency.setValueAtTime(bright * 0.35, t); low.frequency.linearRampToValueAtTime(bright, t + attack + 0.03); low.frequency.exponentialRampToValueAtTime(bright * 0.45, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.setValueAtTime(vol, t + Math.max(attack, dur * 0.7)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const k of [0.997, 1.0035]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * k; o.connect(low); o.start(t); o.stop(t + dur + 0.03); }
    low.connect(g).connect(this.band!); if (wet) g.connect(this.hall!);
  }
  /** A line of people singing "ah", or near enough. */
  private voice(f: number, dur: number, vol: number, at: number, seat: number) {
    const c = this.ctx!, t = c.currentTime + at, g = c.createGain(), sway = c.createOscillator(), deep = c.createGain();
    sway.frequency.value = 4.6 + seat * 0.35; deep.gain.value = f * 0.006; sway.connect(deep); sway.start(t); sway.stop(t + dur + 0.1);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.28, dur * 0.3)); g.gain.setValueAtTime(vol, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const throats = [[720, 3.2, 1], [1150, 4.5, 0.55], [2600, 6, 0.16]].map(([hz, q, k]) => { const b = c.createBiquadFilter(), v = c.createGain(); b.type = 'bandpass'; b.frequency.value = hz; b.Q.value = q; v.gain.value = k * 2.4; b.connect(v).connect(g); return b; });
    for (const k of [0.995, 1.006]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * k; deep.connect(o.frequency); throats.forEach((b) => o.connect(b)); o.start(t); o.stop(t + dur + 0.05); }
    g.connect(this.band!); g.connect(this.hall!);
  }
  /** Renders a piece to samples without playing it, so its loudness can be measured. For the dev console. */
  static async render(name: ScoreName, seconds: number) {
    const s = new Sound(), c = new OfflineAudioContext(2, 44100 * seconds, 44100); s.songName = name; s.build(c, false); s.nextAt = 0.02; s.at8 = 0; s.conduct(name, seconds); return c.startRendering();
  }

  private beds() {
    const c = this.ctx!;
    const low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 260; low.connect(this.music);
    for (const [f, v] of [[73.4, 0.1], [73.9, 0.08], [110, 0.05]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = v; o.connect(g).connect(low); o.start(); }
    const loop = (freq: number, q: number) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.hiss; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(g).connect(this.sfx); s.start(); return { f, g }; };
    const w = loop(420, 2.4); w.g.gain.value = 0.008; this.wind = w.g;
    const p = loop(2400, 0.4); p.g.gain.value = 0; this.wet = p.g; this.band = c.createGain(); this.band.gain.value = this.songName ? this.level : 0; this.band.connect(this.music); this.nextAt = 0;
    this.hall = c.createConvolver(); this.hall.buffer = this.echo.buffer; const far = c.createGain(); far.gain.value = 0.55; this.hall.connect(far).connect(this.band);
    if (!this.live) return;
    clearInterval(this.beatTimer); this.beatTimer = window.setInterval(() => { if (!document.hidden) this.perform(); }, 60);
    const r = loop(95, 0.6); r.g.gain.value = 0; this.fire = r.g;
    const lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = 0.13; depth.gain.value = 190; lfo.connect(depth).connect(w.f.frequency); lfo.start();
    clearInterval(this.timer);
    this.timer = window.setInterval(() => { if (c.state === 'running' && !document.hidden) this.tickMusic(); }, 600);
  }

  private tickMusic() {
    const b = this.beat++, scale = { 9: [139, 147, 175, 208, 220, 277, 294], 1: [147, 175, 196, 220, 262, 294, 349], 2: [147, 165, 175, 220, 233, 294, 330], 3: [131, 147, 175, 196, 262, 294, 392], 4: [147, 156, 196, 220, 233, 294, 311], 5: [147, 165, 196, 220, 247, 294, 330], 6: [131, 156, 175, 196, 233, 262, 311], 7: [165, 185, 220, 247, 277, 330, 370], 8: [147, 175, 185, 220, 262, 277, 349] }[this.theme] ?? [147, 175, 196, 220, 262, 294, 349];
    const send = (f: number, d: number, v: number, type: OscillatorType = 'triangle') => { this.tone(f, d, { vol: v, type, attack: 0.02 }, this.music); };
    if (this.songName) return; // a piece is playing; the drone stays, the idle notes don't
    if (b % 4 === 0 && Math.random() < 0.8) send(scale[Math.floor(rnd(0, scale.length))], 2.6, 0.07);
    if (Math.random() < 0.12) send(scale[Math.floor(rnd(2, scale.length))] * 2, 1.8, 0.03);
    if (this.layer >= 1) { if (b % 4 === 0) send(55, 0.5, 0.22, 'sine'); if (b % 4 === 3) send(55, 0.3, 0.1, 'sine'); }
    if (this.layer >= 2 && b % 8 === 2) [587, 698, 880].forEach((f, i) => this.tone(f, 3, { vol: 0.022, attack: 0.05, at: i * 0.3 }, this.music));
    if (Math.random() < 0.35) this.noise(0.03, 2500, 900, { vol: 0.02, at: rnd(0, 0.5) }); // the torch
  }
}
export const audio = new Sound();
export const render = Sound.render;
