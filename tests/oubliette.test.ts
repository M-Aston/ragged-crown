import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANSWER, LAYOUT, PUZZLE } from '../src/levels/oubliette.ts';
import { apply, Machine, matches, type State } from '../src/puzzles/machine.ts';

const events = [...new Set(PUZZLE.rules.map((r) => r.on))];
const id = (s: State) => JSON.stringify(s);

/** Every state a player can get into, with the ways out of each. */
function explore() {
  const seen = new Map<string, State>([[id(PUZZLE.initial), PUZZLE.initial]]);
  const from = new Map<string, Set<string>>();
  const depth = new Map([[id(PUZZLE.initial), 0]]);
  const queue = [PUZZLE.initial];
  for (const s of queue) {
    for (const e of events) {
      const r = apply(PUZZLE, s, e);
      if (!r) continue;
      const k = id(r.state);
      if (!from.has(k)) from.set(k, new Set());
      from.get(k)!.add(id(s));
      if (!seen.has(k)) { seen.set(k, r.state); depth.set(k, depth.get(id(s))! + 1); queue.push(r.state); }
    }
  }
  return { seen, from, depth };
}

test('no dead ends: the exit can be reached from every reachable state', () => {
  const { seen, from } = explore();
  const ok = new Set([...seen].filter(([, s]) => matches(s, PUZZLE.goal)).map(([k]) => k));
  assert.ok(ok.size > 0, 'the goal is never reached');
  for (const k of ok) for (const p of from.get(k) ?? []) ok.add(p);
  assert.deepEqual([...seen.keys()].filter((k) => !ok.has(k)), []);
});

test('the exit always needs the chain, all four stones and the grate', () => {
  for (const s of explore().seen.values()) {
    if (matches(s, PUZZLE.goal)) assert.ok(s.freed && s.stones === 4 && s.grate === 'open', id(s));
  }
});

test('the shortest escape is nine actions', () => {
  const { seen, depth } = explore();
  const best = Math.min(...[...seen].filter(([, s]) => matches(s, PUZZLE.goal)).map(([k]) => depth.get(k)!));
  assert.equal(best, 9); // three yanks, four stones, the grate, the drop
});

test('a wrong stone resets the sequence, and pressing one that is already in does nothing', () => {
  const m = new Machine(PUZZLE, { ...PUZZLE.initial, freed: true });
  const heard: string[] = [];
  m.onEmit((e) => heard.push(e));
  m.send('press:crow'); m.send('press:crow');
  assert.equal(m.state.stones, 1);
  m.send('press:crown');
  assert.equal(m.state.stones, 0);
  assert.ok(heard.includes('wrong:crown'));
});

test('there is a hint for every unfinished state', () => {
  for (const s of explore().seen.values()) {
    if (!matches(s, PUZZLE.goal)) assert.ok(PUZZLE.hints.some((h) => matches(s, h.when)), id(s));
  }
});

test('the wall order is not the answer, and later puzzles are out of reach while chained', () => {
  assert.notDeepEqual(LAYOUT.stones.map(([g]) => g), [...ANSWER]);
  const reach = LAYOUT.ring.anchor[0] + LAYOUT.tether;
  assert.ok(LAYOUT.stones.every(([, x]) => x > reach) && LAYOUT.skeleton > reach && LAYOUT.grate.from > reach);
});
