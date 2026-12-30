import { solidsOf, STEP, type Rect } from '../entities/body.ts';
import { apart, bottom, cellX, doorsOf, floorOf, MID, other, placeAt, PX, type Door, type Maze, type Place } from './maze.ts';

/** What it can tell about you just now. */
export interface You { x: number; y: number; /** The place you're in. */ at: number; /** Lantern in hand. */ lit: boolean; moving: boolean; /** Out of sight between two shelves. */ hid: boolean }
export type Mood = 'walk' | 'look' | 'under' | 'bow' | 'leave' | 'gone';
/** Seconds. */
const LOOK = 3.2, UNDER = 5, BOW = 2.6, LEAVE = 1.1, SULK = 9;
/** Half as fast as you run. */
export const PACE = 54;
/** How far it walks for one turn of its legs. */
const STRIDE = 56;
/** How high it can reach over its own feet, and how far in front. */
const REACH = { up: 46, side: 22 };

/**
 * The Minder, with no graphics: a huge suit of armour with one order, which is to bring you back.
 * It comes towards light. It's too big for crawlspaces, it can't climb, and it falls down holes on purpose.
 */
export class Minder {
  x = 0; y = 0; facing = 1; at = -1; mood: Mood = 'gone'; t = 0;
  /** How far its legs have gone round. */
  walked = 0;
  /** Things that happened this step, for sounds: tread, land, bow, notice, look, leave. */
  events: string[] = [];
  private vy = 0; private goal: { at: number; x: number } | null = null; private sulk = 0; private knew = false; private hole = false; private bowed = new Set<number>(); private stuck = 0; private solids: Rect[]; private maze: Maze; private kings: number[][]; private rnd: () => number;

  constructor(m: Maze, map: string[], kings: number[][], rnd: () => number = Math.random) { this.maze = m; this.solids = solidsOf(map); this.kings = kings; this.rnd = rnd; }
  /** The doors have changed. */
  rebuild(m: Maze, map: string[], kings: number[][]) { this.maze = m; this.solids = solidsOf(map); this.kings = kings; }

  /** Whether it fits. */
  private fits(p: Place) { return p.kind !== 'crawl' && p.kind !== 'out'; }
  /** The doors it can use to leave a place, once it's standing on the floor of it. */
  private ways(p: number): Door[] {
    const q = this.maze.places[p];
    return doorsOf(this.maze, p).filter((d) => this.fits(this.maze.places[other(d, p)]) && (d.way === 'H' ? q.kind === 'stair' || d.r === bottom(q) : d.a === p));
  }
  /** The first door on the shortest way there, and how many doors it is. */
  route(from: number, to: number): { door: Door | null; n: number } | null {
    if (from === to) return { door: null, n: 0 };
    const first = new Map<number, Door>(), far = new Map([[from, 0]]), q = [from];
    for (const p of q) for (const d of this.ways(p)) { const n = other(d, p); if (far.has(n)) continue; far.set(n, far.get(p)! + 1); first.set(n, first.get(p) ?? d); if (n === to) return { door: first.get(n)!, n: far.get(n)! }; q.push(n); }
    return null;
  }
  /** The place it can get to that's nearest to somewhere it can't. */
  private nearest(to: number) {
    let best = this.at, least = apart(this.maze, this.at, to);
    for (const p of this.maze.places) if (this.fits(p) && this.route(this.at, p.id)) { const k = apart(this.maze, p.id, to); if (k < least) { least = k; best = p.id; } }
    return best;
  }
  /** Turns up somewhere it can walk to you from, at least one whole place away. It has all the keys.
   *  Behind you or off to the side if it can, so that it's after you and not in your way. */
  arrive(you: You) {
    const all = this.maze.places.filter((p) => this.fits(p) && !p.find && p.id && p.id !== you.at && p.kind !== 'stair').map((p) => ({ p, r: this.route(p.id, you.at), k: apart(this.maze, p.id, you.at) })).filter((q) => q.k >= 2), good = all.filter((q) => q.r && q.r.n <= 6), after = good.filter((q) => this.maze.far[q.p.id] >= this.maze.far[you.at]), from = after.length ? after : good.length ? good : all;
    if (!from.length) return false;
    const { p } = from[Math.floor(this.rnd() * from.length)]; this.put(p.id, cellX(p.c) + MID); this.mood = 'walk'; this.goal = null; this.sulk = 0; this.knew = false; return true;
  }
  put(at: number, x: number, y = floorOf(bottom(this.maze.places[at]))) { this.at = at; this.x = x; this.y = y; this.vy = 0; this.t = this.stuck = 0; this.hole = false; this.bowed = new Set(); }
  leave() { this.mood = 'gone'; this.t = 0; this.goal = null; }

  /** Whether it can tell where you are. */
  private knows(you: You) {
    if (you.hid || this.sulk > 0) return false;
    const kind = this.maze.places[you.at].kind, d = Math.abs(you.x - this.x), here = you.at === this.at;
    if (you.lit && kind !== 'roof' && kind !== 'catacomb') return true;
    if (!here) return false;
    if (kind === 'garden') return true;
    return (d < 100 && Math.sign(you.x - this.x) === this.facing) || (you.moving && d < 190 && kind !== 'works' && kind !== 'catacomb' && kind !== 'roof');
  }
  /** Close enough to pick you up. */
  has(you: You) { return !['bow', 'leave', 'gone'].includes(this.mood) && !you.hid && you.at === this.at && Math.abs(you.x - this.x) < REACH.side && you.y > this.y - REACH.up && you.y < this.y + 24; }

  /** What it's standing over. Boards across a hole hold it up, but not little ledges. */
  private ground(x: number, y: number) {
    let f = Infinity; for (const s of this.solids) if (x > s.x && x < s.x + s.w && s.y >= y - 34) f = Math.min(f, s.y);
    if (!this.hole && this.at >= 0) { const F = floorOf(bottom(this.maze.places[this.at])); if (F >= y - 34 && doorsOf(this.maze, this.at).some((d) => d.way === 'V' && d.a === this.at && Math.abs(x - cellX(d.c) - MID) < 33)) f = Math.min(f, F); }
    return f;
  }

  step(you: You) {
    this.events = []; this.t += STEP; if (this.mood === 'gone') return;
    this.sulk = Math.max(0, this.sulk - STEP);
    const under = Math.min(...[-10, 0, 10].map((d) => this.ground(this.x + d, this.y)));
    if (under > this.y + 1) { this.vy = Math.min(460, this.vy + 760 * STEP); this.y = Math.min(under, this.y + this.vy * STEP); if (this.y === under) { if (this.vy > 160) this.events.push('land'); this.vy = 0; } } else { this.vy = 0; this.y = Math.max(under, this.y - 130 * STEP); }
    const now = placeAt(this.maze, this.x, this.y - 12); if (now && now.id !== this.at && this.fits(now)) { this.at = now.id; this.hole = false; this.bowed = new Set(); this.stuck = 0; }
    const p = this.maze.places[this.at], knows = this.knows(you);
    if (knows && !this.knew) this.events.push('notice'); this.knew = knows;

    if (this.mood === 'leave') { if (this.t > LEAVE) this.leave(); return; }
    if (this.mood === 'bow') { if (this.t > BOW) this.go('walk'); return; }
    if (this.mood === 'under') {
      // Standing where you'd land, looking up.
      if (!knows || you.at !== this.at || you.y > this.y - REACH.up) this.go('walk'); else if (this.t > UNDER) this.giveUp(you); else if (Math.abs(you.x - this.x) > 14) this.walk(you.x); return;
    }
    if (this.mood === 'look') { if (knows && this.reachable(you)) { this.go('walk'); return; } const k = Math.floor(this.t / 1.1); if (k !== Math.floor((this.t - STEP) / 1.1)) this.facing = -this.facing; if (this.t > LOOK) this.giveUp(you); return; }

    const king = this.kings[this.at]?.find((x) => Math.abs(x - this.x) < 5 && !this.bowed.has(x)); if (king !== undefined && this.vy === 0) { this.bowed.add(king); this.go('bow'); this.events.push('bow'); return; }
    if (knows) this.goal = { at: you.at, x: you.x };
    const goal = this.goal ??= this.wander(you); if (!goal) { this.go('leave'); this.events.push('leave'); return; }
    // Up on a balcony with nowhere to go but down.
    const F = floorOf(bottom(p)); if (p.kind !== 'stair' && this.y < F - 40) { this.walk(cellX(p.c + Math.floor((this.x - cellX(p.c)) / PX)) + MID); return; }
    const to = this.route(this.at, goal.at) ? goal.at : this.nearest(goal.at);
    if (to === this.at) {
      if (to !== goal.at) { if (this.walk(this.towards(goal.at))) this.go('look'); return; }
      const high = knows && you.y < this.y - REACH.up && Math.abs(you.y - this.ground(you.x, you.y)) > 60;
      if (this.walk(goal.x)) { if (knows && high) { this.go('under'); this.events.push('look'); } else if (!knows) { this.go('look'); this.events.push('look'); } }
      return;
    }
    const d = this.route(this.at, to)!.door!;
    if (d.way === 'H') this.walk(cellX(d.c + 1) + (d.a === this.at ? 26 : -26)); else if (this.walk(cellX(d.c) + MID) && !this.hole) this.hole = true;
  }
  private go(mood: Mood) { this.mood = mood; this.t = 0; }
  private reachable(you: You) { return !!this.route(this.at, you.at); }
  /** The door nearest to where you've gone, so that it can stand and look at it. */
  private towards(to: number) { const d = doorsOf(this.maze, this.at).sort((a, b) => apart(this.maze, other(a, this.at), to) - apart(this.maze, other(b, this.at), to))[0]; if (!d) return this.x; return d.way === 'V' ? cellX(d.c) + MID : cellX(d.c + 1) + (d.a === this.at ? -34 : 34); }
  /** Somewhere to go when there's nothing to follow. */
  private wander(you: You) { const all = this.maze.places.filter((p) => p.id !== this.at && !p.find && this.fits(p) && (this.route(this.at, p.id)?.n ?? 99) <= 3 && !(this.sulk > 0 && p.id === you.at)), p = all[Math.floor(this.rnd() * all.length)]; return p ? { at: p.id, x: cellX(p.c) + MID } : null; }
  /** Goes off to find another way round. If you're not there to see, it's simply gone. If you are, and there's no way out, it lets itself out. */
  private giveUp(you: You) {
    if (you.at !== this.at && !this.reachable(you)) { this.leave(); return; }
    this.sulk = you.at === this.at ? SULK : 0; this.goal = this.wander(you); this.go(this.goal && this.ways(this.at).length ? 'walk' : 'leave'); if (this.mood === 'leave') this.events.push('leave');
  }
  /** One step that way. True once it's there. */
  private walk(x: number) {
    const d = x - this.x; if (Math.abs(d) < 3) { this.stuck = 0; return true; }
    this.facing = Math.sign(d); if (this.vy > 0 && this.hole) return false;
    const v = PACE * STEP * (Math.min(...[-10, 0, 10].map((k) => this.ground(this.x + k, this.y))) < this.y - 4 ? 0.45 : 1);
    // Never into a wall: it waits for a moment, and then thinks again.
    const nx = this.x + this.facing * Math.min(v, Math.abs(d)); if (this.solids.some((s) => nx + this.facing * 8 > s.x && nx + this.facing * 8 < s.x + s.w && this.y - 36 > s.y && this.y - 36 < s.y + s.h)) { if ((this.stuck += STEP) > 0.7) { this.goal = null; this.go('look'); } return false; }
    this.stuck = 0; const was = Math.floor((this.walked / STRIDE) * 2); this.x = nx; this.walked += v; if (Math.floor((this.walked / STRIDE) * 2) !== was) this.events.push('tread');
    return false;
  }
  /** Which picture of its walk, out of eight. */
  get foot() { return Math.floor((this.walked / STRIDE) * 8) % 8; }
}
