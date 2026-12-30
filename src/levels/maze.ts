import { carve, type Cut } from './map.ts';

/**
 * The shape of the Winding, with no graphics. It isn't a grid of rooms: it's grown, for every seed, out of places with very different shapes.
 * Everything sits on a grid of small cells, half a screen wide and half a screen high, so that a corridor can be four long and one high, and a shaft one wide and three high.
 * Two signs in each place: a scratched arrow that lies, and a chalk star, low down by the door that's really the way out.
 */
export const COLS = 13, ROWS = 6, CW = 15, CH = 9, PX = CW * 16, PY = CH * 16;
/** Rock all the way round, in tiles, so that a place at the edge can still sit in the middle of the screen. */
export const OX = 8, OY = 4;
export const cellX = (c: number) => (OX + c * CW) * 16, cellY = (r: number) => (OY + r * CH) * 16;
/** Where a ladder of ledges goes in a cell, and how far apart the ledges are. Four of them make one storey. */
export const MID = 128, RUNG = 36;
export type Kind = 'gate' | 'corridor' | 'crawl' | 'shaft' | 'library' | 'garden' | 'gallery' | 'stair' | 'hall' | 'works' | 'catacomb' | 'roof' | 'nook' | 'out';
interface Shape { w: [number, number]; h: [number, number]; /** Tiles from floor to ceiling. */ tall: number; /** How many there can be, and how likely. */ max: number; odds: number; sky?: boolean }
export const KINDS: Record<Kind, Shape> = {
  gate: { w: [2, 2], h: [1, 1], tall: 7, max: 0, odds: 0 },
  corridor: { w: [2, 4], h: [1, 1], tall: 4, max: 3, odds: 5 },
  crawl: { w: [1, 2], h: [1, 1], tall: 3, max: 2, odds: 3 },
  shaft: { w: [1, 1], h: [2, 3], tall: 7, max: 3, odds: 5 },
  library: { w: [2, 3], h: [1, 1], tall: 7, max: 2, odds: 3 },
  garden: { w: [3, 4], h: [1, 1], tall: 7, max: 1, odds: 6, sky: true },
  gallery: { w: [3, 4], h: [1, 1], tall: 7, max: 1, odds: 4 },
  stair: { w: [2, 2], h: [2, 2], tall: 7, max: 2, odds: 4 },
  hall: { w: [2, 2], h: [2, 2], tall: 7, max: 1, odds: 3 },
  works: { w: [2, 3], h: [1, 1], tall: 7, max: 1, odds: 5 },
  catacomb: { w: [2, 3], h: [1, 1], tall: 5, max: 1, odds: 4 },
  roof: { w: [2, 3], h: [1, 1], tall: 7, max: 1, odds: 6, sky: true },
  nook: { w: [1, 1], h: [1, 1], tall: 7, max: 0, odds: 0 },
  out: { w: [1, 1], h: [1, 1], tall: 7, max: 0, odds: 0 },
};
export const FINDS = ['fire', 'den', 'cell', 'head', 'hand', 'supper'];
export interface Place { id: number; kind: Kind; c: number; r: number; w: number; h: number; /** Which way a staircase goes up. */ up: 1 | -1; find?: string }
/** A way from `a` to `b`. Side to side it's between columns c and c + 1; up and down it's between rows r and r + 1. */
export interface Door { a: number; b: number; way: 'H' | 'V'; c: number; r: number }
export interface Maze { seed: number; places: Place[]; /** Everywhere there could be a door, and the ones that are open. */ could: Door[]; open: Set<number>; start: number; end: number; far: number[]; star: (Door | null)[]; arrow: (Door | null)[] }

export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const other = (d: Door, p: number) => (d.a === p ? d.b : d.a);
export const floorOf = (r: number) => (OY + r * CH + 8) * 16;
/** The floor of the place itself, which for a tall one is a long way below its upper doors. */
export const bottom = (p: Place) => p.r + p.h - 1;
export const doorsOf = (m: Pick<Maze, 'could' | 'open'>, p: number) => m.could.filter((d, i) => m.open.has(i) && (d.a === p || d.b === p));

/** Whether a place can have a door on that side of one of its cells. */
function side(p: Place, right: boolean, r: number) { return p.kind !== 'stair' || r === ((p.up > 0) === right ? p.r : bottom(p)); }
const upDown = (p: Place) => p.kind !== 'stair' && p.kind !== 'out';
function between(a: Place, b: Place): Door[] {
  const out: Door[] = [], add = (p: Place, q: Place, way: 'H' | 'V', c: number, r: number) => out.push({ a: p.id, b: q.id, way, c, r });
  for (const [p, q] of [[a, b], [b, a]]) {
    if (p.c + p.w === q.c) for (let r = Math.max(p.r, q.r); r <= Math.min(bottom(p), bottom(q)); r++) if (side(p, true, r) && side(q, false, r)) add(p, q, 'H', q.c - 1, r);
    if (bottom(p) + 1 === q.r && upDown(p) && upDown(q)) for (let c = Math.max(p.c, q.c); c < Math.min(p.c + p.w, q.c + q.w); c++) add(p, q, 'V', c, bottom(p));
  }
  return out;
}
function steps(m: Pick<Maze, 'could' | 'open' | 'places'>, to: number) { const far = m.places.map(() => -1); far[to] = 0; const q = [to]; for (const p of q) for (const d of doorsOf(m, p)) { const n = other(d, p); if (far[n] < 0) { far[n] = far[p] + 1; q.push(n); } } return far; }
/** Works out both signs for every place. The star is always right. An arrow always takes you further from the way out, until there's nowhere further to go. */
function signed(m: Omit<Maze, 'far' | 'star' | 'arrow'>): Maze {
  const far = steps(m, m.end), to = (p: number, k: number) => doorsOf(m, p).filter((d) => far[other(d, p)] === k);
  return { ...m, far, star: far.map((k, p) => (p === m.end ? null : to(p, k - 1)[0] ?? null)), arrow: far.map((k, p) => (p === m.end ? null : to(p, k + 1).sort((d, e) => (m.places[other(e, p)].find ? 1 : 0) - (m.places[other(d, p)].find ? 1 : 0))[0] ?? null)) };
}
export function trail(m: Maze) { const p = [m.start]; while (p[p.length - 1] !== m.end && p.length < 99) p.push(other(m.star[p[p.length - 1]]!, p[p.length - 1])); return p; }

export function make(seed: number): Maze {
  for (let n = 0; n < 6000; n++) { const m = grow(seed, rng(seed * 1009 + n)); if (m) return m; }
  throw new Error(`no maze for ${seed}`);
}
function grow(seed: number, rnd: () => number): Maze | null {
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)], span = ([a, b]: [number, number]) => a + Math.floor(rnd() * (b - a + 1));
  const places: Place[] = [], took = new Set<number>(), could: Door[] = [], open = new Set<number>();
  const free = (c: number, r: number, w: number, h: number) => { if (c < 0 || r < 0 || c + w > COLS || r + h > ROWS) return false; for (let i = c; i < c + w; i++) for (let j = r; j < r + h; j++) if (took.has(j * 99 + i)) return false; return true; };
  const add = (p: Omit<Place, 'id'>) => { const q = { ...p, id: places.length }; places.push(q); for (let i = q.c; i < q.c + q.w; i++) for (let j = q.r; j < q.r + q.h; j++) took.add(j * 99 + i); return q; };
  const join = (d: Door) => { open.add(could.push(d) - 1); };
  add({ kind: 'gate', c: 0, r: 2 + Math.floor(rnd() * 2), w: 2, h: 1, up: 1 });
  // Keep trying places at random spots, and keep the ones that touch what's already there. Nothing opens into another place of its own kind.
  const bag = (Object.keys(KINDS) as Kind[]).flatMap((k) => Array<Kind>(KINDS[k].odds).fill(k)), count = (k: Kind) => places.filter((p) => p.kind === k).length;
  for (let i = 0; i < 900 && places.length < 16; i++) {
    const kind = pick(bag), k = KINDS[kind]; if (count(kind) >= k.max) continue;
    const w = span(k.w), h = span(k.h), c = Math.floor(rnd() * (COLS - w + 1)), r = k.sky ? 0 : Math.floor(rnd() * (ROWS - h + 1)); if (!free(c, r, w, h)) continue;
    const p: Place = { id: places.length, kind, c, r, w, h, up: rnd() < 0.5 ? 1 : -1 }, ways = places.filter((q) => q.kind !== kind).flatMap((q) => between(p, q)); if (!ways.length) continue;
    add(p); join(pick(ways));
  }
  if (places.length < 14 || !count('garden') || !count('works') || !count('corridor') || !count('shaft') || new Set(places.map((p) => p.kind)).size < 9) return null;
  // A few ways round in a circle, and everywhere else a door might open later.
  const big = places.length, linked = (a: number, b: number) => could.some((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a)), spare: number[] = [];
  for (let a = 0; a < big; a++) for (let b = a + 1; b < big; b++) if (!linked(a, b) && places[a].kind !== places[b].kind) { const w = between(places[a], places[b]); if (w.length) spare.push(could.push(pick(w)) - 1); }
  if (spare.length < 5) return null;
  for (let i = 0; i < 3; i++) open.add(pick(spare));
  // Small rooms with one door each: the way out, over on the far side, and one for each thing there is to find.
  const small = (kind: Kind, from: number, find?: string) => {
    const at: [number, number][] = []; for (let c = from; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (free(c, r, 1, 1)) at.push([c, r]);
    for (let i = 0; i < 40 && at.length; i++) { const [c, r] = at.splice(Math.floor(rnd() * at.length), 1)[0], p: Place = { id: places.length, kind, c, r, w: 1, h: 1, up: 1, find }, ways = places.slice(1, big).flatMap((q) => between(p, q)).filter((d) => kind !== 'out' || (d.way === 'H' && d.b === p.id)); if (ways.length) { add(p); join(pick(ways)); return p.id; } }
    return -1;
  };
  const end = small('out', COLS - 4); if (end < 0) return null;
  for (const f of FINDS) if (small('nook', 0, f) < 0) return null;
  const m = signed({ seed, places, could, open, start: 0, end }), path = trail(m), kinds = new Set(path.map((p) => places[p].kind));
  if (m.far.some((k) => k < 0) || m.far[0] < 7 || m.far[0] > 11 || !m.arrow[0] || path.filter((p) => m.arrow[p]).length < 4 || kinds.size < 7) return null;
  // Being fooled by the first arrow has to be worth it.
  let p = 0; while (m.arrow[p]) p = other(m.arrow[p]!, p); return places[p].find ? m : null;
}
/** What happens behind you: one door you can't see shuts and another opens, and the signs are put right (and wrong) again. Nothing changes where you are, or where `also` is. Null if there's no safe way to do it. */
export function shift(m: Maze, at: number, rnd: () => number, also = at): Maze | null {
  const can = m.could.map((_, i) => i).filter((i) => { const d = m.could[i]; return [at, also].every((p) => d.a !== p && d.b !== p) && !m.places[d.a].find && !m.places[d.b].find && d.a !== m.end && d.b !== m.end; }), on = can.filter((i) => m.open.has(i)), off = can.filter((i) => !m.open.has(i));
  for (let i = 0; i < 16 && on.length && off.length; i++) {
    const open = new Set(m.open); open.delete(on[Math.floor(rnd() * on.length)]); open.add(off[Math.floor(rnd() * off.length)]); const s = signed({ ...m, open });
    // The way out is always exactly as far off as it was, nowhere is cut off, and the signs in front of you stay as they are.
    if (s.far.every((k) => k >= 0) && s.far[at] === m.far[at] && s.star[at] === m.star[at] && s.arrow[at] === m.arrow[at]) return s;
  }
  return null;
}

/** Steps on a staircase: how far along, and how high above the bottom, in tiles. */
export const STAIRS: [x: number, up: number][] = [[8, 2], [11, 4], [14, 6], [17, 8], [20, 9]];
/** Turns the plan into walls, and says where the ledges go. */
export function build(m: Maze) {
  const cuts: Cut[] = [], rungs = new Map<string, [number, number]>(), rnd = rng(m.seed + 77);
  const ladder = (p: Place, c: number, top: number) => { const x = cellX(c) + MID; for (let y = floorOf(bottom(p)) - RUNG; y >= top; y -= RUNG) rungs.set(`${x},${y}`, [x, y]); };
  for (const p of m.places) {
    const k = KINDS[p.kind], x0 = OX + p.c * CW, y0 = OY + p.r * CH, x1 = x0 + p.w * CW, y1 = OY + (p.r + p.h) * CH - 1;
    if (k.sky) cuts.push([x0, x1, y0, y0 + 1, ' '], [x0 + 1, x1 - 1, y0, y1, ' '], [x0 + 1, x1 - 1, y1 - (p.kind === 'garden' ? 4 : 3), y1]); else cuts.push([x0 + 1, x1 - 1, p.h > 1 ? y0 + 1 : y1 - k.tall, y1]);
    if (p.kind === 'stair') { for (const [x, up] of STAIRS) p.up > 0 ? cuts.push([x0 + x, x1, y1 - up, y1 + 1, '#']) : cuts.push([x0, x1 - x, y1 - up, y1 + 1, '#']); }
    // Something to climb over here and there, never where a ladder comes down.
    const n = { corridor: 0.45, library: 0.35, garden: 0.8, works: 0.5, catacomb: 0.4, roof: 0.4 }[p.kind as string] ?? 0, two = p.kind === 'garden' || p.kind === 'works';
    for (let c = 0; c < p.w; c++) if (rnd() < n) { const x = x0 + c * CW + (c === 0 && p.w > 1 ? 11 : c === p.w - 1 && p.w > 1 ? 3 : rnd() < 0.5 ? 3 : 11), wide = p.kind === 'garden' ? 1 : 2; cuts.push([x, x + wide, y1 - (two ? 2 : 1), y1, '#']); }
  }
  for (const [i, d] of m.could.entries()) if (m.open.has(i)) {
    const [p, q] = [m.places[d.a], m.places[d.b]], F = OY + d.r * CH + 8;
    if (d.way === 'H') {
      const low = Math.min(KINDS[p.kind].tall, KINDS[q.kind].tall, 4), x = OX + (d.c + 1) * CW; cuts.push([x - 1, x + 1, F - low, F]);
      // An upper door in somewhere tall opens on to a small balcony, with a ladder up to it.
      for (const [t, right] of [[p, true], [q, false]] as [Place, boolean][]) if (t.h > 1 && t.kind !== 'stair' && d.r < bottom(t)) { const c = right ? d.c : d.c + 1, x0 = OX + c * CW; cuts.push(right ? [x0 + 11, x0 + 14, F, F + 1, '#'] : [x0 + 1, x0 + 4, F, F + 1, '#']); ladder(t, c, floorOf(d.r)); }
    } else { const x = OX + d.c * CW + 6, low = m.places[d.b], top = OY + (low.h > 1 ? low.r * CH + 1 : bottom(low) * CH + 8 - KINDS[low.kind].tall); cuts.push([x, x + 4, F, Math.max(F + 2, top)]); ladder(low, d.c, floorOf(d.r)); }
  }
  // Two high doors facing each other across the hall: what's left of a walkway between them.
  for (const p of m.places) if (p.kind === 'hall') { const x = cellX(p.c) + MID, y = floorOf(p.r); if (rungs.has(`${x},${y}`) && rungs.has(`${x + PX},${y}`)) for (const d of [80, 160]) rungs.set(`${x + d},${y}`, [x + d, y]); }
  // And in every hall, something to climb over the top of whoever's in there with you.
  for (const p of m.places) if (p.kind === 'hall') { const x = cellX(p.c) + PX, F = floorOf(bottom(p)); for (const [d, up] of [[-64, 1], [64, 1], [0, 2]]) rungs.set(`${x + d},${F - RUNG * up}`, [x + d, F - RUNG * up]); }
  return { map: carve(COLS * CW + OX * 2, ROWS * CH + OY * 2, cuts), ledges: [...rungs.values()] };
}

/** Which place this spot is in, or null out in the rock. */
export function placeAt(m: Maze, x: number, y: number) { const c = Math.floor((x - cellX(0)) / PX), r = Math.floor((y - cellY(0)) / PY); return m.places.find((p) => c >= p.c && c < p.c + p.w && r >= p.r && r < p.r + p.h) ?? null; }
/** How many doors apart two places are. */
export function apart(m: Maze, a: number, b: number) { return steps(m, b)[a]; }
