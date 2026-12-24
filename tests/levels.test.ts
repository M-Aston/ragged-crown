import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Body, solidsOf, type World } from '../src/entities/body.ts';
import * as cistern from '../src/levels/cistern.ts';
import * as forge from '../src/levels/forge.ts';
import * as gaol from '../src/levels/gaol.ts';
import * as oubliette from '../src/levels/oubliette.ts';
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

for (const [name, { PUZZLE, LEVEL }] of Object.entries({ oubliette, gaol, cistern, forge })) {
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
      for (const g of LEVEL.gear(s)) assert.ok(LEVEL.sheets.includes(o === 'prisoner' ? o : `${o}_${g === 'chain' ? 'none' : g}`), `${o} with ${g}`);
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
