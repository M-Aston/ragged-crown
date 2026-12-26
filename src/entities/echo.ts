import Phaser from 'phaser';

/** Six seconds at sixty steps a second. */
export const LONGEST = 360;
const GAP = 14;

/** What the hero did: where, in which pose, and anything they touched. Positions rather than key presses, so a replay can never drift. */
export class Tape {
  n = 0;
  readonly x = new Float32Array(LONGEST); readonly y = new Float32Array(LONGEST); readonly face = new Int8Array(LONGEST); readonly frame = new Int16Array(LONGEST);
  readonly hx = new Float32Array(LONGEST); readonly hy = new Float32Array(LONGEST);
  /** Which way the shield was turned, or NaN with it down. */
  readonly guard = new Float32Array(LONGEST);
  readonly sheet: string[] = [];
  readonly events: { at: number; run: () => void }[] = [];

  add(x: number, y: number, face: number, frame: number, sheet: string, hand: { x: number; y: number }, guard: number | null) {
    const i = this.n++;
    this.x[i] = x; this.y[i] = y; this.face[i] = face; this.frame[i] = frame; this.sheet[i] = sheet; this.hx[i] = hand.x; this.hy[i] = hand.y; this.guard[i] = guard ?? NaN;
    return this.n >= LONGEST;
  }
}

/** Plays a tape over and over until it is dismissed. */
export class Echo {
  t = 0;
  private rest = 0;
  readonly sprite: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, readonly tape: Tape) {
    this.sprite = scene.add.sprite(0, 0, `hero-${tape.sheet[0]}`).setDepth(19).setTint(0x8fe8ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6);
  }

  get x() { return this.tape.x[this.t]; }
  get y() { return this.tape.y[this.t]; }
  get guard() { const g = this.tape.guard[this.t]; return Number.isNaN(g) ? null : { x: this.tape.hx[this.t], y: this.tape.hy[this.t], out: g }; }

  step() {
    if (this.rest > 0) { if (--this.rest === 0) this.t = 0; else return; } else if (++this.t >= this.tape.n) { this.t = this.tape.n - 1; this.rest = GAP; return; }
    for (const e of this.tape.events) if (e.at === this.t) e.run();
  }

  draw(clock: number, origin: [number, number], size: [number, number]) {
    const { tape, t } = this, left = tape.face[t] < 0, [ox, oy] = origin, [w, h] = size;
    this.sprite.setTexture(`hero-${tape.sheet[t]}`, tape.frame[t]).setFlipX(left).setOrigin(left ? 1 - ox / w : ox / w, oy / h).setPosition(Math.round(tape.x[t]), Math.round(tape.y[t]))
      .setAlpha((this.rest ? this.rest / GAP : Math.min(1, t / 10)) * (0.52 + 0.1 * Math.sin(clock * 9)));
  }
}
