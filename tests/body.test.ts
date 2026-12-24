import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Body, DRAUGHT, HALF, RUN, solidsOf, type World } from '../src/entities/body.ts';
import { LAYOUT } from '../src/levels/oubliette.ts';

const map = LAYOUT.map, closed = map.map((r, y) => (y > 13 ? '#'.repeat(30) : r));
const world: World = { solids: solidsOf(closed), platforms: [{ from: 86, to: 146, top: 212 }], water: null, heavy: false };
const still = { dir: 0, jump: false, jumpHeld: false, down: false };
const RANGE = 100, SHOULDER = 26;

test('full speed arrives in under 100 ms', () => {
  const b = new Body(200, 224);
  for (let i = 0; i < 6; i++) b.step({ ...still, dir: 1 }, world);
  assert.ok(b.vx >= RUN - 0.01, String(b.vx));
});

test('a tapped jump is lower than a held one', () => {
  const apex = (held: boolean) => {
    const b = new Body(200, 224);
    let top = 224;
    for (let i = 0; i < 60; i++) { b.step({ ...still, jump: i === 0, jumpHeld: held || i === 0 }, world); top = Math.min(top, b.y); }
    return 224 - top;
  };
  assert.ok(apex(true) > 40 && apex(true) < 50, String(apex(true)));
  assert.ok(apex(false) < 20, String(apex(false)));
});

test('the shutter hook is out of reach from the floor but within reach of a jump', () => {
  const [hx, hy] = LAYOUT.window.hook;
  assert.ok(Math.hypot(0, hy - (224 - SHOULDER)) > RANGE);
  const b = new Body(hx, 224);
  let near = Infinity;
  for (let i = 0; i < 40; i++) { b.step({ ...still, jump: i === 0, jumpHeld: true }, world); near = Math.min(near, Math.hypot(b.x - hx, hy - (b.y - SHOULDER))); }
  assert.ok(near < RANGE - 15, String(near));
});

test('platforms catch you from above, let you up from below, and drop you on request', () => {
  const b = new Body(116, 224);
  for (let i = 0; i < 90; i++) b.step({ ...still, jump: i === 0, jumpHeld: true }, world);
  assert.equal(b.y, 212);
  for (let i = 0; i < 30; i++) b.step({ ...still, down: i === 0 }, world);
  assert.equal(b.y, 224);
});

test('an open hole drops you and keeps you inside it', () => {
  const b = new Body(180, 224);
  for (let i = 0; i < 90 && b.y < 262; i++) b.step({ ...still, dir: 1 }, { ...world, solids: solidsOf(map) });
  assert.ok(b.y > 260 && b.x <= 240 - HALF, `${b.x},${b.y}`);
});

test('walls stop you flush, and a low ceiling stops a jump', () => {
  const b = new Body(420, 224);
  for (let i = 0; i < 60; i++) b.step({ ...still, dir: 1 }, world);
  assert.equal(b.x, 448 - HALF);
  const low = { ...world, solids: [...world.solids, { x: 192, y: 170, w: 48, h: 16 }] }, c = new Body(216, 224);
  let top = 224;
  for (let i = 0; i < 40; i++) { c.step({ ...still, jump: i === 0, jumpHeld: true }, low); top = Math.min(top, c.y); }
  assert.equal(top, 220);
});

test('you float without the boots and sink with them', () => {
  const wet = { ...world, water: 100 }, a = new Body(200, 224), b = new Body(200, 130);
  for (let i = 0; i < 400; i++) { a.step(still, wet); b.step(still, { ...wet, heavy: true }); }
  assert.ok(Math.abs(a.y - (100 + DRAUGHT)) < 1.5, String(a.y));
  assert.equal(b.y, 224);
});
