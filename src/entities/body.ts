/** The hero's movement, with no graphics, on a fixed 60 Hz step. Positions are the point between the feet. */
export const STEP = 1 / 60;
export const RUN = 112;
export const HALF = 6;
export const TALL = 34;
const GRAVITY = 900, JUMP = 285, JUMP_CUT = 110, LEAP = 300;
const COYOTE = 0.1, BUFFER = 0.12;
/** How far the feet hang below the surface when floating. */
export const DRAUGHT = 24;

export interface Rect { x: number; y: number; w: number; h: number }
export interface Platform { from: number; to: number; top: number }
export interface World {
  solids: Rect[];
  /** One-way: jump up through them, press down to drop. */
  platforms: Platform[];
  /** Height of the water's surface, or null when dry. */
  water: number | null;
  /** Boots on: walk along the bottom instead of floating. */
  heavy: boolean;
}
export interface Move { dir: number; jump: boolean; jumpHeld: boolean; down: boolean }

/** Turns a tile map into as few rectangles as possible. '.' and ' ' are open, anything else is solid. */
export function solidsOf(map: string[], size = 16): Rect[] {
  const out: Rect[] = [], open = (c: string) => c === '.' || c === ' ';
  map.forEach((row, j) => {
    for (let i = 0; i < row.length;) {
      if (open(row[i])) { i++; continue; }
      const from = i;
      while (i < row.length && !open(row[i])) i++;
      const x = from * size, w = (i - from) * size, y = j * size;
      const above = out.find((r) => r.x === x && r.w === w && r.y + r.h === y);
      if (above) above.h += size; else out.push({ x, y, w, h: size });
    }
  });
  return out;
}

export class Body {
  x: number; y: number; vx = 0; vy = 0;
  grounded = true;
  wet = false;
  /** Coming down hard on purpose, with the boots. */
  stomping = false;
  /** Set for one step, for sounds and dust. */
  jumped = false; landed = 0; slammed = false;
  private coyote = 0; private buffer = 0; private dropping = 0; private leap = 0;

  constructor(x: number, y: number) { this.x = x; this.y = y; }

  put(x: number, y: number) { this.x = x; this.y = y; this.vx = this.vy = 0; this.stomping = false; this.coyote = this.buffer = this.leap = 0; }

  get floating() { return this.wet && !this.grounded; }

  step(m: Move, w: World) {
    this.jumped = this.slammed = false; this.landed = 0;
    const depth = w.water === null ? -1 : this.y - w.water;
    this.wet = depth > 14;
    const afloat = this.wet && !w.heavy;

    const target = this.stomping ? 0 : m.dir * (afloat ? 84 : this.wet ? 76 : RUN);
    const rate = (this.grounded ? 1500 : this.wet ? 420 : 1000) * STEP;
    this.vx += Math.max(-rate, Math.min(rate, target - this.vx));

    const level = w.water === null ? 0 : w.water + DRAUGHT;
    const ready = this.grounded || (afloat && Math.abs(this.y - level) < 12);
    this.buffer = m.jump ? BUFFER : Math.max(0, this.buffer - STEP);
    this.coyote = ready ? COYOTE : Math.max(0, this.coyote - STEP);
    this.dropping = m.down ? 0.15 : Math.max(0, this.dropping - STEP);
    this.leap = Math.max(0, this.leap - STEP);
    if (this.buffer > 0 && this.coyote > 0 && !this.stomping) {
      this.vy = -(afloat ? LEAP : JUMP); this.leap = afloat ? 0.35 : 0;
      this.buffer = this.coyote = 0; this.grounded = false; this.jumped = true;
    }
    if (!m.jumpHeld && this.vy < -JUMP_CUT && !this.wet) this.vy = -JUMP_CUT;

    if (afloat && !this.leap) {
      this.vy += (Math.max(-420, Math.min(420, (level - this.y) * 22)) - this.vy * 5.5) * STEP;
      this.stomping = false;
    } else if (this.wet && w.heavy) this.vy = Math.min(this.stomping ? 300 : 130, this.vy + 520 * STEP);
    else this.vy = Math.min(this.stomping ? 520 : 420, this.vy + GRAVITY * STEP);

    this.across(w);
    this.along(w);
  }

  private across(w: World) {
    const from = this.x;
    this.x += this.vx * STEP;
    for (const s of w.solids) {
      if (this.y <= s.y + 0.01 || this.y - TALL >= s.y + s.h - 0.01 || this.x + HALF <= s.x || this.x - HALF >= s.x + s.w) continue;
      const left = from < s.x + s.w / 2;
      this.x = left ? s.x - HALF : s.x + s.w + HALF;
      if (left === this.vx > 0) this.vx = 0;
    }
  }

  private along(w: World) {
    const before = this.y;
    this.y += this.vy * STEP;
    const over = (a: number, b: number) => this.x + HALF - 0.5 > a && this.x - HALF + 0.5 < b;
    let ground = Infinity;
    for (const s of w.solids) {
      if (!over(s.x, s.x + s.w)) continue;
      if (this.vy >= 0 && before <= s.y + 1) ground = Math.min(ground, s.y);
      else if (this.vy < 0 && before - TALL >= s.y + s.h - 1 && this.y - TALL < s.y + s.h) { this.y = s.y + s.h + TALL; this.vy = 0; }
    }
    if (this.vy >= 0 && this.dropping <= 0) for (const p of w.platforms) if (over(p.from + 5, p.to - 5) && before <= p.top + 1.5) ground = Math.min(ground, p.top);
    const was = this.grounded;
    this.grounded = this.vy >= 0 && this.y >= ground;
    if (this.grounded) {
      if (!was) this.landed = this.vy;
      if (this.stomping) { this.slammed = true; this.stomping = false; }
      this.y = ground; this.vy = 0;
    }
  }
}
