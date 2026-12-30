import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Body, solidsOf, type World } from '../src/entities/body.ts';
import { trace } from '../src/entities/beam.ts';
import * as chapel from '../src/levels/chapel.ts';
import * as cistern from '../src/levels/cistern.ts';
import * as forge from '../src/levels/forge.ts';
import * as gaol from '../src/levels/gaol.ts';
import { sheetOf } from '../src/levels/gear.ts';
import * as keep from '../src/levels/keep.ts';
import * as library from '../src/levels/library.ts';
import * as oubliette from '../src/levels/oubliette.ts';
import { after, ORDER } from '../src/levels/order.ts';
import { DUEL, PASSAGES } from '../src/levels/passages.ts';
import * as throne from '../src/levels/throne.ts';
import { CAPTAIN, FLOOR, WALL } from '../src/levels/wall.ts';
import { apart, bottom, cellX, doorsOf, floorOf, make, other, rng, shift, trail } from '../src/levels/maze.ts';
import { Minder } from '../src/levels/minder.ts';
import * as winding from '../src/levels/winding.ts';
import { apply, matches, type Puzzle, type State } from '../src/puzzles/machine.ts';

const id = (s: State) => JSON.stringify(s);
/** Every state a player can get into, with the ways into each. */
function explore(p: Puzzle, skip: (event: string, s: State) => boolean = () => false) {
  const events = [...new Set(p.rules.map((r) => r.on))].filter((e) => e !== '*');
  const seen = new Map<string, State>([[id(p.initial), p.initial]]), from = new Map<string, Set<string>>(), queue: State[] = [p.initial];
  for (const s of queue) for (const e of events) {
    if (skip(e, s)) continue;
    const r = apply(p, s, e);
    if (!r) continue;
    const k = id(r.state);
    if (!from.has(k)) from.set(k, new Set());
    from.get(k)!.add(id(s));
    if (!seen.has(k)) { seen.set(k, r.state); queue.push(r.state); }
  }
  return { seen, from };
}
const wins = (p: Puzzle, skip?: Parameters<typeof explore>[1]) => [...explore(p, skip).seen.values()].filter((s) => matches(s, p.goal));

for (const [name, { PUZZLE, LEVEL }] of Object.entries({ oubliette, gaol, cistern, forge, library, chapel, keep, throne, winding, ...Object.fromEntries([...PASSAGES, WALL].map((p) => [p.name, { PUZZLE: p.puzzle, LEVEL: p }])) })) {
  const { seen, from } = explore(PUZZLE);
  test(`${name}: the exit can be reached from every one of ${seen.size} states`, () => {
    const ok = new Set([...seen].filter(([, s]) => matches(s, PUZZLE.goal)).map(([k]) => k)), todo = [...ok];
    assert.ok(ok.size > 0);
    for (const k of todo) for (const q of from.get(k) ?? []) if (!ok.has(q)) { ok.add(q); todo.push(q); }
    assert.deepEqual([...seen.keys()].filter((k) => !ok.has(k)), []);
  });
  test(`${name}: every unfinished state has a hint, and every outfit is loaded`, () => {
    for (const s of seen.values()) {
      if (!matches(s, PUZZLE.goal)) assert.ok(PUZZLE.hints.some((h) => matches(s, h.when)), id(s));
      const o = LEVEL.outfit(s);
      for (const g of LEVEL.gear(s)) assert.ok(LEVEL.sheets.includes(sheetOf(o, g)), `${o} with ${g}`);
    }
  });
  test(`${name}: the map is a clean rectangle and the hero starts on the ground`, () => {
    assert.equal(new Set(LEVEL.map.map((r) => r.length)).size, 1);
    const b = new Body(...LEVEL.start), w: World = { solids: solidsOf(LEVEL.map), platforms: [], water: null, heavy: false };
    for (let i = 0; i < 5; i++) b.step({ dir: 0, jump: false, jumpHeld: false, down: false }, w);
    assert.deepEqual([b.x, b.y], LEVEL.start);
  });
}

test('gaol: no way out without the lantern, the right lamps and a burnt bridge', () => {
  for (const s of wins(gaol.PUZZLE)) assert.ok(s.lantern && s.bridge && s.bar && gaol.ROTA.every((on, i) => s[`l${i}`] === on), id(s));
  assert.equal(wins(gaol.PUZZLE, (e) => e === 'snuff:1').length, 0);
});

test('cistern: no way out without the crate, the boots and all three water levels', () => {
  for (const e of ['crate:over', 'take:boots', 'turn:1', 'turn:2', 'stomp']) assert.equal(wins(cistern.PUZZLE, (x) => x === e).length, 0, e);
});

test('forge: no way out without the hammer and the finished key', () => {
  for (const s of wins(forge.PUZZLE)) assert.deepEqual([s.k0, s.k1, s.k2], forge.KEY);
  assert.equal(wins(forge.PUZZLE, (e) => e === 'pull:hammer').length, 0);
});

/** The highest point the feet reach when leaping from the surface. */
const leap = (water: number) => {
  const w: World = { solids: solidsOf(cistern.LAYOUT.map), platforms: [], water, heavy: false }, b = new Body(250, water + 24);
  let top = Infinity;
  for (let i = 0; i < 90; i++) { b.step({ dir: 0, jump: i === 20, jumpHeld: true, down: false }, w); top = Math.min(top, b.y); }
  return top;
};
test('cistern: each water level reaches its own ledge and not the next one', () => {
  const { water, ledge, top, steps } = cistern.LAYOUT;
  assert.ok(leap(water.low) < steps[0].top - 4, 'the first step from low water');
  assert.ok(leap(water.low) > ledge + 10, 'low water must not reach the middle ledge');
  assert.ok(leap(water.mid) < ledge - 10 && leap(water.mid) > top + 40);
  assert.ok(leap(water.high) < top - 10);
});

/** Fails if any of these steps can be left out. */
const needs = (p: Puzzle, ...events: string[]) => { for (const e of events) assert.equal(wins(p, (x) => x === e).length, 0, e); };
test('levels 5 to 8: nothing that matters can be skipped', () => {
  needs(library.PUZZLE, 'burn:web', 'hit:case', 'use:moon', 'use:crown', 'hold:a', 'hold:b', 'hold:c');
  needs(chapel.PUZZLE, 'take:spear', 'zap:orb1', 'zap:orb2', 'ring:0', 'ring:1', 'ring:2', 'ring:3', 'zap:h0', 'zap:h1');
  needs(keep.PUZZLE, 'burn:cloth', 'turn:a', 'turn:b', 'turn:c', 'take:shield', 'light:gate1', 'parry');
  needs(throne.PUZZLE, 'burn:clasp', 'hit:clasp', 'zap:0', 'zap:1', 'stomp', 'pull:ring', 'burn:curtain', 'light:eye', 'burn:sword', 'pull:tip', 'hit:sword', 'zap:sword', 'take:dawn', 'fallen');
});

test('throne: both endings can be reached, whichever seal is broken first', () => {
  assert.deepEqual(new Set(wins(throne.PUZZLE).map((s) => s.end)), new Set(['broke', 'wore']));
  const first = [...explore(throne.PUZZLE).seen.values()].filter((s) => throne.SEALS.filter((k) => s[k]).length === 1);
  for (const k of throne.SEALS) assert.ok(first.some((s) => s[k]), k);
});

/** Where the first sunbeam ends up for a given set of mirrors. */
const sunbeam = (a: number, b: number, c: number) => trace(keep.LAYOUT.sun[0], 33, Math.PI / 2, {
  mirrors: keep.LAYOUT.mirrors.map((m, i) => ({ x: m.x, y: m.y, half: 17, angle: ([a, b, c][i] * Math.PI) / 4 })),
  targets: Object.entries(keep.LAYOUT.eyes).map(([id, p]) => ({ id, ...p, r: 12 })), solids: solidsOf(keep.LAYOUT.map),
}).hit;
test('keep: only one arrangement of the mirrors lights the case, and it is the one the rules expect', () => {
  const right: string[] = [];
  for (let i = 0; i < 64; i++) { const m = [i & 3, (i >> 2) & 3, i >> 4]; if (sunbeam(m[0], m[1], m[2]) === 'case') right.push(m.join()); }
  assert.deepEqual(right, [[keep.LIE.a, keep.LIE.b, keep.LIE.c].join()]);
  const { a, b, c } = keep.PUZZLE.initial as Record<string, number>;
  assert.notEqual(sunbeam(a, b, c), 'case');
});

/** From a shield held at this height, can light reach the crystal? */
const glare = (map: string[], x: number, to: { x: number; y: number }) => { const y = 200; return trace(x, y, Math.atan2(to.y - y, to.x - x), { targets: [{ id: 'eye', ...to, r: 12 }], solids: solidsOf(map) }).hit; };
test('keep and throne: every crystal can be seen from somewhere in the light', () => {
  for (const x of [170, 220, 280]) assert.equal(glare(keep.LAYOUT.map, x, keep.LAYOUT.eyes.gate1), 'eye', `from ${x}`);
  assert.equal(glare(keep.LAYOUT.map, keep.LAYOUT.sun[1], keep.LAYOUT.eyes.gate2), 'eye');
  assert.equal(glare(throne.LAYOUT.map, throne.LAYOUT.sun.x, throne.LAYOUT.eye), 'eye');
});

test('beam: bounces off a shield and stops at a wall', () => {
  const r = trace(50, 0, Math.PI / 2, { shields: [{ x: 50, y: 60, r: 10, out: 0 }], solids: [{ x: 100, y: 0, w: 10, h: 100 }] });
  assert.equal(r.hit, null); assert.deepEqual(r.points.map(([x, y]) => [Math.round(x), Math.round(y)]), [[50, 0], [50, 60], [100, 60]]);
});

const RUN = 112;
test('library and chapel: the gaps really do need an echo or a suit of armour', () => {
  const L = library.LAYOUT, C = chapel.LAYOUT, T = throne.LAYOUT, SPARK = 90, ARC = 125;
  assert.ok((L.door1 - L.plate - 14) / RUN > 1.5, 'the first door shuts before you get there');
  const x = Object.fromEntries(L.levers); assert.ok((x.crown - x.moon - 40) / RUN > 1.2, 'the levers are too far apart');
  assert.ok(C.stand - (C.gate2 - 13) > SPARK, 'the spear must not reach past the gate'); assert.ok(C.stand - C.suit.to < ARC && C.stand - C.suit.start > ARC);
  assert.ok(C.orb2 - C.stand < ARC && C.orb2 - C.suit.to > ARC);
  assert.ok((T.orbs[1] - T.orbs[0] - 2 * SPARK) / RUN > 1.1, 'the two balls lose their charge first');
});

/** Can someone standing at `from` land on `to`? */
const hop = (map: string[], from: { from: number; to: number; top: number }, to: { from: number; to: number; top: number }) => {
  for (let x0 = from.from + 6; x0 <= from.to - 6; x0 += 4) for (const dir of [-1, 0, 1]) for (const late of [0, 8, 16]) {
    const b = new Body(x0, from.top), w: World = { solids: solidsOf(map), platforms: [from, to], water: null, heavy: false };
    for (let i = 0; i < 70; i++) { b.step({ dir: i >= late ? dir : 0, jump: i === 1, jumpHeld: true, down: false }, w); if (i > 5 && b.grounded && Math.abs(b.y - to.top) < 1) return true; }
  }
  return false;
};
test('every ledge in the library and the steeple can be jumped to from the one before', () => {
  const { map, steps, landing, floor, gate3 } = chapel.LAYOUT;
  const up = (y: number) => ({ from: 1508, to: 1836, top: y }), route = [{ from: gate3 + 10, to: 1836, top: floor }, ...steps.slice(0, 4), up(496), ...steps.slice(4, 8), up(320), ...steps.slice(8), landing];
  route.slice(1).forEach((p, i) => assert.ok(hop(map, route[i], p), `steeple: ${route[i].top} to ${p.top}`));
  const L = library.LAYOUT, top = (i: number) => ({ from: L.steps[i].x - 42, to: L.steps[i].x + 42, top: L.steps[i].top });
  const climb = [{ from: 980, to: 1400, top: L.floor }, top(0), top(1), top(2), { from: 1456, to: 1560, top: L.ledge }];
  climb.slice(1).forEach((p, i) => assert.ok(hop(L.map, climb[i], p), `library: step ${i + 1}`));
  assert.ok(!hop(L.map, climb[0], top(1)) && !hop(L.map, top(0), top(2)) && !hop(L.map, top(1), climb[4]), 'no step can be missed out');
});

test('every sprite sheet a level asks for has been drawn', () => {
  for (const l of [...[oubliette, gaol, cistern, forge, library, chapel, keep, throne, winding].map((m) => m.LEVEL), ...PASSAGES, WALL]) for (const s of l.sheets) assert.ok(existsSync(new URL(`../public/assets/hero/${s}.png`, import.meta.url)), s);
});

test('the castle joins up: what you walk out wearing and holding is what you walk in with', () => {
  const all = [...[oubliette, gaol, cistern, forge, library, chapel, keep, throne, winding].map((m) => m.LEVEL), ...PASSAGES, WALL];
  assert.deepEqual([...ORDER].sort((a, b) => a - b), all.map((l) => l.n).sort((a, b) => a - b));
  for (const n of ORDER) {
    const here = all.find((l) => l.n === n)!, next = all.find((l) => l.n === after(n)); if (!next) continue;
    const end = wins(here.puzzle)[0], first = next.puzzle.initial;
    assert.equal(here.outfit(end), next.outfit(first), `clothes from ${here.name} to ${next.name}`); assert.deepEqual(here.gear(end), next.gear(first), `gear from ${here.name} to ${next.name}`); assert.equal(!!here.boots?.(end), !!next.boots?.(first), `boots into ${next.name}`);
  }
});

for (const p of PASSAGES) {
  const base = solidsOf(p.map), floorAt = (x: number, y: number) => base.some((s) => x > s.x && x < s.x + s.w && s.y === y) || p.ledges.some(([lx, top]) => top === y && Math.abs(lx - x) < 32) || (p.parts.some((q) => q.kind === 'slab' && q.y === y && Math.abs(q.x - x) <= 24)) || (!!p.pit && x > p.pit.from && x < p.pit.to);
  const inside = (x: number, y: number) => base.some((s) => x + 6 > s.x && x - 6 < s.x + s.w && y - 1 > s.y && y - 34 < s.y + s.h);
  test(`${p.name}: everything stands on a floor, and nothing can be skipped`, () => {
    for (const q of p.parts) { assert.ok(floorAt(...q.back) && !inside(...q.back), `back from ${q.id}`); if (!['ring', 'eye'].includes(q.kind)) assert.ok(floorAt(q.x, q.y), q.id); if (q.gate) { assert.ok(floorAt(...q.gate), `gate of ${q.id}`); assert.ok(base.some((s) => q.gate![0] > s.x && q.gate![0] < s.x + s.w && s.y < q.gate![1] - 64 && s.y + s.h >= q.gate![1] - 64), `nothing above the gate of ${q.id}`); } }
    for (const [x, y] of [...p.torches.map(([x, y]) => [x, y - 10]), ...p.parts.filter((q) => q.kind === 'ring').map((q) => [q.x, q.y])]) assert.ok(!base.some((s) => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h), `buried at ${x},${y}`);
    for (const [x, y] of [...p.candles, ...p.kneel, p.keepsake!, [p.exit.x, p.exit.y] as [number, number], ...p.ghosts.flatMap((g) => g.cast.map((c): [number, number] => [c.x, c.y]))]) assert.ok(floorAt(x, y), `in the air at ${x},${y}`);
    for (const [f, x, y] of p.decor) if (/^(bed|crate|barrel|kingstat|table|column|armstand|rack|bookcase|suit|chest|skeleton|tree|grave|gargoyle|chair|pew|well|bucket|heap|stonehead)_/.test(f)) assert.ok(floorAt(x, y) || floorAt(x, y - 1), `${f} floats at ${x},${y}`);
    needs(p.puzzle, ...p.parts.map((q) => `do:${q.id}`));
  });
}
test('passages: rings are out of reach by hand and in reach of the chain; plates are too far from their gates to run it; the crystal can be lit', () => {
  for (const p of PASSAGES) for (const q of p.parts) {
    if (q.kind === 'ring') { const tops = [...solidsOf(p.map).filter((s) => q.x > s.x && q.x < s.x + s.w).map((s) => s.y), ...p.ledges.filter(([x]) => Math.abs(x - q.x) < 60).map(([, y]) => y)].filter((y) => y > q.y), up = Math.min(...tops) - 26 - q.y; assert.ok(up > 30 && up < 90, `${p.name} ring is ${up} up`); }
    if (q.kind === 'plate') assert.ok((q.gate![0] - q.x - 24) / RUN > 1.5);
    if (q.kind === 'eye') assert.equal(glare(p.map, p.sun![0], q), 'eye');
  }
  assert.ok(DUEL.right - DUEL.left > 600);
});

test('throne: there is no way past the sword without the sword', () => {
  const T = throne.LAYOUT;
  assert.ok(T.slab > T.doors + 40 && T.inner > T.altar && T.start > T.inner);
  for (let y = 2; y < 8; y++) assert.equal(T.map[y][Math.floor(T.inner / 16)], '#', 'the wall over the inner door');
  for (const s of explore(throne.PUZZLE).seen.values()) if (s.fight || s.king) assert.ok(s.dawn && s.spark && s.weld === 3, id(s));
});

test('the journal: every place has something to write down, and every drawing exists', () => {
  for (const l of [...[oubliette, gaol, cistern, forge, library, chapel, keep, throne, winding].map((m) => m.LEVEL), ...PASSAGES, WALL]) {
    assert.ok(l.journal.length, l.name);
    assert.ok(wins(l.puzzle).some((end) => l.journal.every((j) => j.when(end))), l.name);
    for (const j of l.journal) if (j.entry.sketch) assert.ok(existsSync(new URL(`../public/assets/pages/${j.entry.sketch}.png`, import.meta.url)), j.entry.sketch);
  }
});

test('the Castle Wall: everybody stands on something, nobody is pushed off it, and the way across can be walked', () => {
  const solids = solidsOf(WALL.map), platforms = WALL.ledges.map(([x, y]) => ({ from: x - 32, to: x + 32, top: y })), on = (x: number, y: number) => solids.some((s) => x > s.x && x < s.x + s.w && s.y === y), inside = (x: number, y: number) => solids.some((s) => x + 6 > s.x && x - 6 < s.x + s.w && y - 1 > s.y && y - 34 < s.y + s.h);
  for (const p of WALL.people) for (let x = p.lo - 14; x <= p.hi + 14; x += 4) assert.ok(on(x, p.y) && !inside(x, p.y), `${p.id} at ${x}`);
  for (const x of WALL.fires) assert.ok(on(x + 30, FLOOR) && !inside(x + 30, FLOOR), `fire at ${x}`);
  for (let x = CAPTAIN.left; x < CAPTAIN.edge; x += 8) assert.ok(on(x, FLOOR), `the Captain at ${x}`);
  // Run right, and jump whenever there's a wall or an edge. The bridge is down.
  const w: World = { solids, platforms: [...platforms, { from: CAPTAIN.edge - 6, to: CAPTAIN.far + 6, top: FLOOR }], water: null, heavy: false }, b = new Body(...WALL.start), rock = (x: number, y: number) => solids.some((s) => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h);
  const under = (x: number, y: number) => rock(x, y + 4) || w.platforms.some((p) => x > p.from && x < p.to && Math.abs(p.top - y) < 3);
  for (let i = 0; i < 60 * 60 && b.x < WALL.exit.x; i++) {
    const up = platforms.some((l) => b.x > l.from - 34 && b.x < l.from - 20 && b.y - l.top > 10 && b.y - l.top < 44);
    b.step({ dir: 1, jump: b.grounded && (rock(b.x + 12, b.y - 6) || !under(b.x + 5, b.y) || up), jumpHeld: true, down: false }, w); assert.ok(b.y < FLOOR + 40, `fell at ${b.x.toFixed(0)}`);
  }
  assert.ok(b.x >= WALL.exit.x, `stopped at ${b.x.toFixed(0)}`); assert.ok(CAPTAIN.far - CAPTAIN.edge > 82, 'the last gap must need the bridge');
  needs(WALL.puzzle, 'hang', 'rescue');
});

const MAZES = Array.from({ length: 40 }, (_, i) => i + 1);
test('the Winding: every maze can be finished by the stars while its doors move, and the arrows always lie', () => {
  for (const seed of MAZES) {
    const rnd = rng(seed); let m = make(seed), at = m.start, n = 0; assert.equal(trail(m).at(-1), m.end); assert.deepEqual(make(seed).open, m.open);
    for (const p of m.places) { if (p.find) assert.equal(doorsOf(m, p.id).length, 1); const d = m.arrow[p.id]; if (d) assert.equal(m.far[other(d, p.id)], m.far[p.id] + 1, 'an arrow told the truth'); }
    while (at !== m.end && n++ < 40) {
      at = other(m.star[at]!, at); const s = shift(m, at, rnd); if (!s) continue;
      assert.equal(s.far[at], m.far[at]); assert.equal(s.star[at], m.star[at]); assert.equal(s.arrow[at], m.arrow[at]); assert.deepEqual(doorsOf(s, at), doorsOf(m, at)); assert.ok(s.far.every((k) => k >= 0)); m = s;
    }
    assert.equal(at, m.end, `stuck in ${seed}`);
  }
});
test('the Winding: a door that moves only changes the places it touches, and everything in them stands on something', () => {
  for (const seed of MAZES.slice(0, 12)) {
    const m = make(seed), a = winding.furnish(m), s = shift(m, 0, rng(seed)); const floors = (map: string[], x: number, y: number) => map[Math.floor(y / 16)][Math.floor(x / 16)] === '#' && map[Math.floor(y / 16) - 1][Math.floor(x / 16)] !== '#';
    for (const [i, r] of a.rooms.entries()) { const p = m.places[i], F = floorOf(bottom(p)); for (const x of [...r.gaps, ...r.kings]) assert.ok(floors(a.map, x - 12, F) && floors(a.map, x + 12, F), `${seed}: ${p.kind} at ${x}`); if (p.kind === 'roof') assert.equal(r.star, null); }
    if (s) assert.deepEqual(winding.furnish(s).rooms[0], a.rooms[0]);
  }
});
test('the Winding: the Minder comes to a light, leaves the dark alone, and never gets stuck or lost in the rock', () => {
  let came = 0, asked = 0;
  for (const seed of MAZES.slice(0, 8)) {
    const m = make(seed), f = winding.furnish(m), solids = solidsOf(f.map), g = new Minder(m, f.map, f.rooms.map((r) => r.kings), rng(seed));
    for (const p of m.places.filter((q) => ['corridor', 'library', 'gallery', 'crawl'].includes(q.kind))) {
      const you = { x: cellX(p.c) + 100, y: floorOf(p.r), at: p.id, lit: true, moving: false, hid: false }; assert.ok(g.arrive(you)); assert.ok(apart(m, g.at, p.id) >= 2, 'it turned up too close');
      let caught = false, still = 0, x = g.x; const near = !!g.route(g.at, p.id);
      for (let i = 0; i < 60 * 90 && !caught; i++) { g.step(you); if (g.mood === 'gone') break; still = Math.abs(g.x - x) < 0.01 && g.mood === 'walk' ? still + 1 : 0; x = g.x; assert.ok(still < 120, `${seed}: stuck in ${m.places[g.at].kind}`); assert.ok(!solids.some((s) => g.x > s.x && g.x < s.x + s.w && g.y - 20 > s.y && g.y - 20 < s.y + s.h), `${seed}: in the rock`); caught = g.has(you); }
      if (p.kind === 'crawl') assert.ok(!caught, 'it got into a crawlspace'); else if (near) { asked++; if (caught) came++; }
      if (p.kind === 'library') { g.put(p.id, you.x + 60); g.mood = 'walk'; assert.ok(!g.has({ ...you, x: g.x, hid: true }), 'found between the shelves'); }
    }
  }
  assert.ok(asked > 10 && came === asked, `came ${came} times out of ${asked}`);
});
