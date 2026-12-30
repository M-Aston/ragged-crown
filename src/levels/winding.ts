import type { Puzzle, Rule, State } from '../puzzles/machine.ts';
import { bottom, build, cellX, cellY, doorsOf, FINDS, floorOf, KINDS, make, MID, PX, rng, type Door, type Kind, type Maze, type Place } from './maze.ts';
import type { LevelDef } from './Room.ts';

type At = [x: number, y: number];
/** What each kind of place is made of, and how dark it is in there. */
export const LOOK: Record<Kind, { tiles: string; ambient: number }> = {
  gate: { tiles: 'dungeon', ambient: 0x34365a }, corridor: { tiles: 'dungeon', ambient: 0x2c2c48 }, crawl: { tiles: 'meadow', ambient: 0x1c1a28 }, shaft: { tiles: 'cistern', ambient: 0x2a3c50 }, library: { tiles: 'library', ambient: 0x3a2e3c },
  garden: { tiles: 'hedge', ambient: 0x5c6a9c }, gallery: { tiles: 'throne', ambient: 0x3c3458 }, stair: { tiles: 'chapel', ambient: 0x38426a }, hall: { tiles: 'dungeon', ambient: 0x34365a }, works: { tiles: 'forge', ambient: 0x3a2a30 },
  catacomb: { tiles: 'bones', ambient: 0x2a2430 }, roof: { tiles: 'keep', ambient: 0x4c5488 }, nook: { tiles: 'dungeon', ambient: 0x34304c }, out: { tiles: 'cistern', ambient: 0x3a4c64 },
};
/** No two corridors are the same: one of locked doors, one the servants used, and one for the guards. */
const HALLS: { tiles: string; floor: string[] }[] = [{ tiles: 'dungeon', floor: ['door_0', 'door_0', 'barrel_0', 'door_0', 'skeleton_0'] }, { tiles: 'forge', floor: ['barrel_0', 'crate_0', 'bucket_0', 'barrel_0', 'chest_0'] }, { tiles: 'keep', floor: ['armstand_0', 'window_4', 'suit_0', 'window_4'] }];
const hallOf = (m: Maze, p: Place) => HALLS[(m.places.filter((q) => q.kind === 'corridor' && q.id < p.id).length + m.seed) % HALLS.length];
const ROOMS: Record<string, string> = { fire: 'dungeon', den: 'library', cell: 'dungeon', head: 'throne', hand: 'chapel', supper: 'library' };
export const tilesOf = (m: Maze, p: Place) => (p.find ? ROOMS[p.find] : p.kind === 'corridor' ? hallOf(m, p).tiles : LOOK[p.kind].tiles);
export const ALL_TILES = [...new Set([...Object.values(LOOK).map((l) => l.tiles), ...HALLS.map((h) => h.tiles), ...Object.values(ROOMS)])];

type Decor = [frame: string, x: number, y: number, depth: number][];
/** What's in the small rooms, either side of `x`. The fire and the door are put in by the scene, because they change. */
const FIND: Record<string, (x: number, F: number) => Decor> = {
  fire: (x, F) => [['barrel_0', x - 40, F, 4]], den: (x, F) => [['cloth_0', x - 6, F, 3], ['bed_0', x + 4, F, 5]], cell: (x, F) => [['tally_0', x, F - 46, 3], ['bed_0', x + 4, F, 5], ['bucket_0', x - 34, F, 5]],
  head: (x, F) => [['stonehead_0', x, F, 6], ['candle_0', x - 28, F, 5], ['candle_3', x + 28, F, 5]], hand: () => [], supper: (x, F) => [['table_0', x, F, 5], ['supper_0', x, F - 31, 6], ['chair_0', x - 34, F, 5]],
};
/** Things to stand about in each kind of place. The first list goes on the floor, the second on the wall. */
const FLOOR: Partial<Record<Kind, string[]>> = {
  gate: ['rack_0', 'barrel_0'], crawl: ['skull_0', 'rathole_0', 'web_0', 'roots_0'], library: ['lectern_0', 'globe_0'], garden: ['tree_0', 'statue_0', 'tree_1', 'fence_0', 'kingstat_2', 'flower_1'],
  gallery: ['kingstat_1', 'candle_0', 'candle_2'], hall: ['column_0', 'kingstat_2', 'column_0', 'statue_1'], works: ['boiler_0', 'furnace_0', 'bellows_0', 'anvil_0'], catacomb: ['skeleton_1', 'candle_1', 'grave_0', 'skeleton_2'], roof: ['gargoyle_0', 'standard_0', 'gargoyle_0', 'banner_3'],
};
const WALL: Partial<Record<Kind, [string, number][]>> = { stair: [['lancet_0', 24], ['banner_0', 26]], hall: [['banner_2', 30]], shaft: [['vine_0', 60], ['vine_1', 40]] };

/** Where a door is from inside a place, and where its star goes: low down, just beside it. */
const doorAt = (d: Door, p: number): At => (d.way === 'H' ? [cellX(d.c + 1), floorOf(d.r) - 20] : [cellX(d.c) + MID, d.a === p ? floorOf(d.r) : floorOf(d.r) + 20]);
export const starAt = (m: Maze, d: Door, p: number): At => (d.way === 'H' ? [cellX(d.c + 1) + (d.a === p ? -40 : 40), floorOf(d.r) - 20] : [cellX(d.c) + MID + 50, floorOf(d.a === p ? d.r : bottom(m.places[p])) - 20]);

/** Everything there is to see in one place. If two of these are the same, nothing needs drawing again. */
export interface Dressing {
  decor: Decor; torches: At[]; candles: At[]; glows: [x: number, y: number, r: number, color: number, k: number][]; cogs: [x: number, y: number, big: boolean][]; ledges: At[];
  arrows: { x: number; y: number; turn: number; board: boolean }[]; star: At | null;
  /** Gaps between shelves, big enough to stand in, and statues of the king. */
  gaps: number[]; kings: number[];
}
/** The way an arrow has to turn to point at a door. */
function turnTo(d: Door, p: number, x: number, y: number) {
  const [dx, dy] = doorAt(d, p), flat = d.way === 'H' && Math.abs(dy - y) < 60;
  return flat ? (dx > x ? 0 : Math.PI) : d.way === 'V' && Math.abs(dx - x) < 40 ? ((dy > y ? 1 : -1) * Math.PI) / 2 : Math.round(Math.atan2(dy - y, dx - x) / (Math.PI / 4)) * (Math.PI / 4);
}

/** Turns a maze into walls and everything in them. */
export function furnish(m: Maze) {
  const { map, ledges } = build(m), rnd = rng(m.seed + 5), out = m.places[m.end], exit = { x: cellX(out.c) + 190, y: floorOf(out.r) }, solid = (x: number, y: number) => map[Math.floor(y / 16)]?.[Math.floor(x / 16)] === '#';
  const rooms = m.places.map((p): Dressing => {
    const F = floorOf(bottom(p)), x0 = cellX(p.c), x1 = x0 + p.w * PX, ds = doorsOf(m, p.id), low = KINDS[p.kind].tall < 6, mine: At[] = [];
    const q: Dressing = { decor: [], torches: [], candles: [], glows: [], cogs: [], arrows: [], star: null, gaps: [], kings: [], ledges: ledges.filter(([x, y]) => x > x0 && x < x1 && y > cellY(p.r) && y <= F) }, { decor, torches, candles, glows } = q;
    if (p.kind === 'out') { decor.push(['arch_1', exit.x - 10, F, 4]); glows.push([exit.x - 10, F - 36, 120, 0xffe0a0, 2.2]); return q; }
    if (p.find) { const x = findAt(m, p); decor.push(...FIND[p.find](x, F)); if (p.find !== 'fire') glows.push([x, F - 40, 110, 0xffc890, 1.1]); return q; }
    // The lie is told at both ends of anywhere long, so that you meet it whichever way you came in.
    if (m.arrow[p.id]) { const y = F - (p.kind === 'crawl' || p.kind === 'roof' ? 28 : low || p.kind === 'garden' || p.kind === 'works' ? 42 : 56); if (p.kind === 'stair') mine.push([p.up > 0 ? x0 + 66 : x1 - 66, y]); else if (p.w === 1) mine.push([x0 + 50, y]); else mine.push([x0 + 76, y], [x1 - 60, y]); }
    q.arrows = mine.map(([x, y]) => ({ x, y, turn: turnTo(m.arrow[p.id]!, p.id, x, y), board: p.kind === 'garden' || p.kind === 'works' }));
    // The wind on the roof has had whatever was chalked up there.
    const star = m.star[p.id] ? starAt(m, m.star[p.id]!, p.id) : null, used: number[] = [], rungs = [...new Set([...q.ledges.map(([x]) => x), ...ds.filter((d) => d.way === 'V').map((d) => cellX(d.c) + MID)])], busy = [...mine.map(([x]) => x), ...rungs], spots: number[] = [];
    if (p.kind !== 'roof') q.star = star;
    for (let i = 0; i < p.w; i++) for (const s of [56, MID, 190]) { const x = cellX(p.c + i) + s; if (busy.every((b) => Math.abs(b - x) > (p.kind === 'corridor' ? 40 : 52)) && !(star && Math.abs(star[0] - x) < 30) && !solid(x - 14, F - 8) && !solid(x + 14, F - 8)) spots.push(x); }
    const on = p.kind === 'corridor' ? hallOf(m, p).floor : FLOOR[p.kind] ?? [], up = WALL[p.kind] ?? [], k = Math.floor(rnd() * 9);
    if (p.kind !== 'stair') spots.forEach((x, i) => { if (on.length && (i + k) % 4 !== (p.kind === 'corridor' ? 9 : 3)) { const f = on[(i + k) % on.length]; used.push(x); if (f.startsWith('candle')) candles.push([x, F]); else decor.push([f, x, f === 'window_4' ? F - 8 : F, 3]); if (f.startsWith('kingstat')) q.kings.push(x); } });
    // Things on the walls go in the gaps between.
    if (up.length) for (let i = 0; i < p.w; i++) for (let j = 0; j < p.h; j++) for (const s of p.kind === 'shaft' ? [28, 210] : [92, 164]) { const x = cellX(p.c + i) + s, [f, h] = up[(i * 2 + j + k + (s > 120 ? 1 : 0)) % up.length], y = floorOf(p.r + j) - h; if (!solid(x, y - 4) && !solid(x, y - 40) && mine.every(([ax, ay]) => Math.abs(ax - x) > 50 || Math.abs(ay - y + 30) > 60) && rungs.every((u) => Math.abs(u - x) > 54) && (p.h > 1 || used.every((u) => Math.abs(u - x) > 54))) decor.push([f, x, y, 2]); }
    // Shelves along every bit of wall there's room for, with a gap here and there.
    if (p.kind === 'library') {
      const clear = (x: number) => rungs.every((u) => Math.abs(u - x) > 68) && mine.every(([ax]) => Math.abs(ax - x) > 58) && !(star && Math.abs(star[0] - x) < 42) && x < x1 - 40;
      for (let x = x0 + 50, i = k; x < x1 - 40; x += 4) if (clear(x)) {
        decor.push([['bookcase_0', 'bookcase_1', 'stack_0'][i++ % 3], x + (i % 3 === 0 ? 8 : 0), F, 2]); x += i % 3 === 0 ? 76 : 62;
        const g = x - (i % 3 === 0 ? 14 : 8); if (q.gaps.every((o) => Math.abs(o - g) > 150) && clear(g) && [-20, 0, 20].every((d) => !solid(g + d, F - 8))) { q.gaps.push(g); x = g + 52; }
      }
    }
    if (p.kind === 'gallery') for (let x = x0 + 50, i = 0; x < x1 - 44; x += 4) if (rungs.every((u) => Math.abs(u - x) > 64) && mine.every(([ax]) => Math.abs(ax - x) > 54) && used.every((u) => Math.abs(u - x) > 50)) { decor.push([i++ % 3 === 2 ? 'curtain_0' : 'portrait_0', x, F - (i % 3 === 0 ? 18 : 36), 2]); x += 66; }
    const mid = (x0 + x1) / 2;
    if (p.kind === 'corridor') for (let i = 0; i < p.w; i += 2) torches.push([cellX(p.c + i) + 222, F - 18]);
    else if (p.kind === 'gate' || p.kind === 'hall' || p.kind === 'stair') for (const x of p.kind === 'gate' ? [mid] : [x0 + 90, x1 - 90]) { const y = F - (p.kind === 'stair' ? 196 : 40); if (!solid(x, y) && mine.every(([ax]) => Math.abs(ax - x) > 40)) torches.push([x, y]); }
    else if (p.kind === 'garden' || p.kind === 'roof') for (let i = 0; i < p.w; i++) glows.push([cellX(p.c + i) + 120, F - 110, 220, 0x9ab4ff, 1.5]);
    else if (p.kind === 'library') for (let i = 0; i < p.w; i++) glows.push([cellX(p.c + i) + 120, F - 70, 130, 0xffb060, 1.3]);
    else if (p.kind === 'gallery') for (let i = 0; i < p.w; i++) glows.push([cellX(p.c + i) + 120, F - 70, 140, i % 2 ? 0xffc890 : 0xb490ff, 1.3]);
    else if (p.kind === 'shaft') for (let j = 0; j < p.h; j++) glows.push([mid, floorOf(p.r + j) - 70, 120, 0x70c8d8, 1.2]);
    else if (p.kind === 'catacomb') { for (let i = 0; i < p.w; i++) candles.push([cellX(p.c + i) + 60, F], [cellX(p.c + i) + 190, F]); }
    else if (p.kind === 'works') for (let i = 0; i < p.w; i++) { glows.push([cellX(p.c + i) + 120, F - 30, 170, 0xff7838, 2]); q.cogs.push([cellX(p.c + i) + 66, F - 72, true], [cellX(p.c + i) + 122, F - 44, false], [cellX(p.c + i) + 186, F - 84, true]); }
    return q;
  });
  return { map, ledges, rooms, exit };
}
/** Where the thing in a small room is: on the far side from its door. */
export function findAt(m: Maze, p: Place) { const d = doorsOf(m, p.id)[0], x0 = cellX(p.c); return d.way === 'V' ? x0 + 54 : d.a === p.id ? x0 + 84 : x0 + 156; }

/** The fire belongs to the maze it's in. The rest you only have to find once. */
export const SEEN = FINDS.filter((f) => f !== 'fire');
const any = (s: State) => !!(s.caught || s.fire || s.out || SEEN.some((f) => s[f]));
const rules: Rule[] = [
  { on: 'find:fire', when: { fire: false }, set: { fire: true }, emit: ['find:fire', 'save'] },
  ...SEEN.map((f): Rule => ({ on: `find:${f}`, when: { [f]: false }, set: { [f]: true }, emit: [`find:${f}`, 'save'] })),
  // With a fire lit it puts you down beside it, and leaves the maze as it is.
  { on: 'caught', when: { fire: true }, set: { caught: true }, emit: ['carried', 'save'] },
  { on: 'caught', when: { fire: false }, set: { caught: true }, emit: ['again', 'save'] },
  { on: 'escape', when: { out: false }, set: { out: true }, emit: ['level:complete', 'save'] },
];
export const PUZZLE: Puzzle = {
  /** `seed` says which maze this is. Nought means it hasn't been picked yet. */
  initial: { seed: 0, fire: false, ...Object.fromEntries(SEEN.map((f) => [f, false])), caught: false, out: false }, goal: { out: true }, rules,
  hints: [
    { when: { out: false, caught: false }, focus: [0, 0], lines: ['The arrows are in your handwriting.', 'Somebody shorter than you has been here.', 'Look low down beside the doors, with the lantern.'] },
    { when: { out: false }, focus: [0, 0], lines: ['It comes to the light.', 'Follow the stars, not the arrows.', 'Find a star with the lantern, then put the lantern away while you walk.'] },
  ],
};
export const LEVEL: LevelDef = {
  n: 19, key: 'Winding', name: 'The Winding', tiles: 'dungeon', ambient: 0x34365a, sky: 'high', map: [], start: [0, 0], puzzle: PUZZLE,
  gear: () => ['chain', 'lantern'], outfit: () => 'jerkin', sheets: ['jerkin_none', 'jerkin_lantern', 'prisoner'],
  journal: [
    { when: any, page: 'left', entry: { sketch: 'sk_lies', scale: 0.9, alt: 'An arrow scratched into a wall, with a small star chalked below it' } },
    { when: any, page: 'left', entry: { text: 'The arrows are in my handwriting. They\'re all wrong.' } },
    { when: (s) => !!s.caught, page: 'right', entry: { sketch: 'sk_minder', scale: 0.8, alt: 'A huge stooping suit of armour with an apron, a ring of keys and very big hands' } },
    { when: (s) => !!s.caught, page: 'right', entry: { text: 'It just put me back.' } },
    { when: (s) => !!s.den, page: 'left', entry: { text: 'Somebody small sleeps in here. There\'s chalk on the blanket.' } },
    { when: (s) => !!s.cell, page: 'left', entry: { text: 'This is my cell. The same bed, the same scratches.' } },
    { when: (s) => !!s.head, page: 'right', entry: { text: 'A king I don\'t know, in the same crown.' } },
    { when: (s) => !!s.supper, page: 'right', entry: { text: 'A table laid for one.' } },
    { when: (s) => !!s.hand, page: 'right', entry: { text: 'Two handprints, too far apart.' } },
  ],
};
/** Makes the level be this maze. */
export function layOut(m: Maze) {
  const f = furnish(m); LEVEL.map = f.map; LEVEL.start = [cellX(0) + 70, floorOf(m.places[0].r)]; for (const h of PUZZLE.hints) h.focus = [f.exit.x, f.exit.y - 30];
  return f;
}
layOut(make(1));
