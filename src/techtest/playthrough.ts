import type Phaser from 'phaser';
import { LAYOUT as L3 } from '../levels/cistern.ts';
import { LAYOUT as L4 } from '../levels/forge.ts';
import { LAYOUT as L2 } from '../levels/gaol.ts';
import { ANSWER, LAYOUT as L1 } from '../levels/oubliette.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Finishes a level with real key events, stepping the game by hand so it takes seconds and never depends on frame rate.
 * In the browser console on the dev server: `await playthrough(1)`. Give it a step's name to stop there and look around.
 */
class Player {
  log: string[] = [];
  private t = performance.now(); private frames = 0;
  constructor(private game: Phaser.Game, private keyName: string, private stopAt: string) {}
  get scene() { return this.game.scene.getScene(this.keyName) as any; }
  get x() { return this.scene.body.x as number; }
  get y() { return this.scene.body.y as number; }
  get s() { return this.scene.s as Record<string, any>; }
  key(type: 'keydown' | 'keyup', code: string) { window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true })); }
  down(...codes: string[]) { codes.forEach((c) => this.key('keydown', c)); }
  up(...codes: string[]) { codes.forEach((c) => this.key('keyup', c)); }
  tick(n = 1) { for (let i = 0; i < n; i++) { this.t += 1000 / 60; this.frames++; this.game.step(this.t, 1000 / 60); } }
  until(what: string, ok: () => boolean, max = 600) {
    for (let i = 0; i < max; i++) { if (ok()) return; this.tick(); }
    throw new Error(`stuck: ${what} (x ${this.x.toFixed(0)}, y ${this.y.toFixed(0)}, ${JSON.stringify(this.s)})`);
  }
  tap(code: string, hold = 2) { this.down(code); this.tick(hold); this.up(code); this.tick(); }
  get menu() { return !!document.querySelector('.modal'); }
  button() { const b = document.querySelector<HTMLElement>('.modal button.main'); if (!b) throw new Error('no menu is open'); b.click(); this.tick(2); }
  walk(x: number, tol = 3) {
    const right = this.x < x, code = right ? 'KeyD' : 'KeyA';
    if (Math.abs(this.x - x) <= tol) return;
    this.down(code);
    try { this.until(`walk to ${x}`, () => (right ? this.x >= x - tol : this.x <= x + tol)); } finally { this.up(code); }
    this.tick(12);
  }
  /** Hook the named thing with an automatic throw and pull until something is true. */
  haul(id: string, ok: () => boolean, max = 600) {
    this.down('KeyF');
    this.until(`hook ${id}`, () => this.scene.hooked?.id === id, 60);
    try { this.until(`pull ${id}`, ok, max); } finally { this.up('KeyF'); }
    this.tick(10);
  }
  use(what: string, ok: () => boolean) { this.tap('KeyE'); this.until(what, ok, 90); }
  expect(what: string, ok: boolean) { if (!ok) throw new Error(`${what} (x ${this.x.toFixed(0)}, y ${this.y.toFixed(0)}, ${JSON.stringify(this.s)})`); }
  /** Marks progress. Throws a quiet stop when asked to halt here. */
  at(step: string) { this.log.push(`${(this.frames / 60).toFixed(1)}s ${step}`); if (step === this.stopAt) throw STOP; }
}
const STOP = new Error('stopped');

function oubliette(p: Player) {
  p.until('waking', () => p.scene.mode === 'play'); p.at('awake');
  for (let i = 1; i <= 3; i++) { p.walk(100); p.down('KeyD'); p.until(`yank ${i}`, () => p.s.yanks >= i); p.up('KeyD'); p.tick(40); p.at(`yank ${i}`); }
  p.until('claim', () => p.menu); p.at('claim'); p.button(); p.tick(30);
  p.walk(137); p.tap('KeyF'); p.tick(30); p.expect('the shutter can be reached from the floor', !p.scene.hooked); p.at('too far');
  p.down('Space'); p.tick(16); p.down('KeyF'); p.until('hook the shutter', () => p.scene.hooked?.id === 'shutter', 60); p.up('Space');
  p.at('hooked');
  // The complaint that started this: no flipping, no drifting and no moving window while pulling.
  const face: number[] = [], frame = p.scene.shutter.x; let drift = 0;
  p.until('land', () => p.scene.body.grounded); const from = p.x;
  while (!p.s.shutter) { p.tick(); if (p.s.shutter) break; face.push(p.scene.facing); drift = Math.max(drift, Math.abs(p.x - from)); p.expect('the window moved', p.scene.shutter.x === frame); if (face.length === 25) p.at('pulling'); if (face.length > 300) throw new Error('stuck: shutter'); }
  p.up('KeyF'); p.expect(`turned round ${new Set(face).size - 1} times`, new Set(face).size === 1); p.expect(`drifted ${drift.toFixed(1)} px`, drift < 1); p.at('shutter');
  p.tick(150); p.walk(200); p.until('tally', () => p.s.tally); p.at('tally');
  p.tap('Tab'); p.expect('journal did not open', p.menu); p.at('journal'); p.button();
  p.walk(L1.skeleton); p.tap('KeyE'); p.expect('note did not open', p.menu); p.at('note'); p.button();
  const x = Object.fromEntries(L1.stones);
  p.walk(x.crown); p.at('at the stones'); p.tap('KeyE'); p.tick(60); p.expect('a wrong stone counted', p.s.stones === 0); p.at('wrong stone');
  for (const g of ANSWER) { p.walk(x[g]); p.tap('KeyE'); p.until(`stone ${g}`, () => p.s.stones === ANSWER.indexOf(g) + 1, 60); p.tick(20); }
  p.at('stones');
  p.tick(90); p.walk(276); p.haul('grate', () => p.s.grate === 'open'); p.at('grate');
  p.down('KeyA'); p.until('drop', () => p.s.out); p.up('KeyA'); p.at('drop');
}

function gaol(p: Player) {
  const x = L2.cells;
  p.tick(20); p.at('cell'); p.walk(150); p.haul('lever', () => p.s.gate); p.tick(60); p.at('gate');
  p.down('KeyD'); p.until('spotted', () => !p.s.gate); p.up('KeyD'); p.at('spotted'); p.tick(60); p.expect('not put back in the cell', p.x < L2.gate);
  p.walk(150); p.haul('lever', () => p.s.gate); p.tick(60);
  p.walk(250); p.at('bell'); p.haul('bell', () => p.s.supper); p.tick(60); p.at('supper'); p.tick(60);
  p.walk(330); p.haul('lantern', () => p.s.lantern); p.until('claim', () => p.menu, 90); p.at('claim'); p.button(); p.tick(20); p.at('coat');
  p.walk(L2.table + 14); p.tap('KeyE'); p.expect('the orders did not open', p.menu); p.at('orders'); p.button();
  p.walk(376); p.at('web'); p.tap('KeyF'); p.until('web', () => p.s.web, 60); p.tick(16); p.at('burning'); p.tick(60);
  p.walk(L2.rota.x); p.until('rota', () => p.s.rota); p.tick(30); p.at('rota'); p.tap('Tab'); p.at('journal'); p.button();
  p.walk(x[0]); p.tap('KeyF'); p.until('lamp 1', () => p.s.l0, 60);
  p.walk(x[1]); p.tap('Digit1'); p.haul('flame1', () => !p.s.l1); p.tap('Digit2'); p.at('lamps');
  p.walk(x[2]); p.tap('KeyF'); p.until('lamp 3', () => p.s.l2, 60); p.walk(x[3]); p.tap('KeyF'); p.until('lamp 4', () => p.s.portcullis, 60);
  p.tick(110); p.at('portcullis');
  // Dawdling gets you caught, and costs nothing but the walk.
  p.walk(790); p.until('caught', () => p.scene.mode === 'out', 500); p.at('caught'); p.tick(70); p.expect('not put back at the portcullis', p.x < 760);
  p.down('KeyD'); p.until('chase', () => p.x > 860); p.at('chase'); p.until('cross', () => p.x > 968); p.up('KeyD'); p.tick(4); p.down('KeyA'); p.tick(3); p.up('KeyA');
  p.tap('KeyF'); p.until('bridge', () => p.s.bridge, 40); p.tick(14); p.at('bridge'); p.tick(110);
  p.tap('Digit1'); p.walk(985); p.haul('bar', () => p.s.bar); p.tick(30); p.at('bar'); p.walk(L2.exit); p.tap('KeyE');
}

function cistern(p: Player) {
  p.tick(20); p.at('arrive'); p.walk(L3.note.x); p.tap('KeyE'); p.expect('the note did not open', p.menu); p.at('note'); p.button();
  p.walk(L3.valve1.x); p.tap('KeyF'); p.until('roots', () => p.s.roots, 60); p.tick(50); p.at('roots');
  p.tap('Digit1'); p.down('KeyD'); p.until('in the water', () => p.x > 282); p.up('KeyD'); p.tick(40); p.at('swimming');
  p.haul('crate', () => p.scene.crateX < 322); p.down('KeyA'); p.until('swim left', () => p.x < 246); p.up('KeyA'); p.tick(30);
  p.haul('crate', () => p.scene.crateX < L3.plate + 8); p.expect('the crate missed', p.s.crate === 'over'); p.at('crate');
  p.down('KeyA'); p.until('back to the ledge', () => p.x < 188); p.down('Space'); p.until('up on the ledge', () => p.x < 160); p.up('Space'); p.up('KeyA'); p.tick(40);
  p.walk(L3.valve1.x); p.use('drain', () => p.s.water === 'low'); p.until('crate lands', () => p.s.grille); p.tick(60); p.at('grille');
  p.down('KeyD'); p.until('swim to the boots', () => p.x > L3.boots - 12, 900); p.up('KeyD'); p.tick(10); p.at('alcove'); p.tap('KeyE'); p.until('claim', () => p.menu, 60); p.at('claim'); p.button();
  p.down('KeyA'); p.until('out of the alcove', () => p.x < 246, 900); p.up('KeyA'); p.tick(20);
  // Three hops back up: two steps, then the ledge.
  const hop = (y: number, to: number) => { p.down('Space'); const c = to < p.x ? 'KeyA' : 'KeyD'; p.tick(6); p.down(c); p.until(`hop to ${y}`, () => (c === 'KeyA' ? p.x <= to : p.x >= to), 60); p.up(c); p.until(`land at ${y}`, () => p.scene.body.grounded, 80); p.up('Space'); p.expect(`missed the step at ${y}`, p.y === y); };
  hop(480, 218); p.at('step'); hop(448, 194); hop(416, 162);
  p.walk(L3.valve1.x); p.use('fill', () => p.s.water === 'mid'); p.until('filled', () => !p.scene.moving); p.at('filled');
  p.down('KeyD'); p.until('off the ledge', () => p.x > 196); p.up('KeyD'); p.down('KeyS'); p.until('sink', () => p.scene.body.grounded && p.y === L3.floor, 400); p.at('sunk');
  p.down('KeyA'); p.until('tunnel', () => p.x < L3.valve2.x + 6); p.up('KeyA'); p.at('second valve'); p.use('flood', () => p.s.water === 'high'); p.until('high', () => !p.scene.moving);
  p.down('KeyD'); p.until('back out', () => p.x > 214); p.up('KeyD', 'KeyS'); p.until('float up', () => p.y < 330, 600); p.at('high');
  p.down('KeyD'); p.until('to the top ledge', () => p.x > 268); p.down('Space'); p.until('on the top ledge', () => p.x > 320); p.up('Space', 'KeyD'); p.tick(40); p.expect('not on the top ledge', p.y === L3.top);
  p.walk(L3.cap, 4); p.at('cap'); p.down('Space'); p.tick(14); p.tap('KeyS'); p.up('Space'); p.until('stomp', () => p.s.cap, 90); p.tick(20); p.at('flood');
  p.walk(L3.cap, 6); p.until('up the well', () => p.y < 140, 900); p.at('well'); p.until('out', () => p.s.out, 600);
}

function forge(p: Player) {
  p.tick(20); p.at('arrive'); p.walk(196); p.tap('KeyF'); p.until('coals', () => p.s.lit, 60); p.tick(20); p.at('lit');
  p.tap('Digit1'); for (let i = 0; i < 6 && !p.s.soft; i++) { p.down('KeyF'); p.until('pump', () => p.scene.refill > 0, 120); p.up('KeyF'); p.tick(24); } p.expect('the slag never softened', p.s.soft); p.at('soft');
  p.walk(286); p.haul('hammer', () => p.s.hammer); p.until('claim', () => p.menu, 120); p.at('claim'); p.button(); p.tick(20);
  const hit = () => { p.tap('KeyF'); p.tick(34); };
  p.walk(422); p.at('wall'); for (let i = 0; i < 3; i++) hit(); p.expect('the wall stood', p.s.w0 === 3); p.at('through');
  p.walk(L4.orders); p.tap('KeyE'); p.expect('the orders did not open', p.menu); p.at('orders'); p.button(); p.walk(L4.plan.x); p.expect('the drawing went unseen', p.s.plan); p.at('plan');
  const bar = (i: number) => p.scene.segX(i) as number, stand = (i: number) => { p.walk(bar(i) - 60); p.walk(bar(i) - 24, 1.5); };
  stand(1); p.tap('Digit2'); p.tap('KeyF'); p.until('heat', () => p.s.hot, 60); p.tap('Digit3'); p.at('hot');
  stand(1); hit(); p.expect('the middle was not hit', p.s.k1 === 2); p.tap('Digit1'); p.haul('bar', () => p.s.k1 === 3); p.at('straightened'); p.tap('Digit3');
  if (!p.s.hot) throw new Error('went cold');
  stand(0); hit(); hit(); p.at('first part'); stand(2); hit(); p.expect('no key', p.s.key); p.tick(40); p.at('key');
  p.walk(L4.lock.x); p.use('lock', () => p.s.gate); p.tick(70); p.walk(796); p.at('boiler'); hit(); p.expect('the boiler stood', p.s.boiler); p.at('boom');
  // Standing still is fatal, and puts you back by the boiler.
  p.until('caught', () => !p.s.boiler, 600); p.tick(70); p.expect('not put back', p.x < 800); p.at('caught');
  p.walk(796); hit(); p.expect('the boiler stood', p.s.boiler); p.tick(10);
  for (const [i, w] of L4.walls.entries()) { p.down('KeyD'); p.until(`run to wall ${i + 1}`, () => p.x > w - 24); if (i === 1) p.at('running'); p.tick(6); for (let k = 0; k < 2; k++) hit(); p.expect(`wall ${i + 1} stood`, p.s[`w${i + 1}`] === 2); }
  p.log.push(`the blast was ${(p.x - p.scene.blast).toFixed(0)} px behind`); p.until('escape', () => p.s.out); p.up('KeyD');
}

const RUNS = [oubliette, gaol, cistern, forge];

export async function playthrough(game: Phaser.Game, level = 1, stopAt = '') {
  const keys = game.registry.get('levels') as string[], p = new Player(game, keys[level - 1], stopAt);
  const now = game.scene.getScenes(true).find((s) => keys.includes(s.scene.key)) as any;
  game.loop.sleep();
  try {
    p.tick(3); localStorage.removeItem('ragged-crown.save'); now.goto(level); p.tick(2);
    for (let i = 0; i < 300 && !(p.scene.scene.isActive() && p.scene.mode !== 'title'); i++) { p.tick(); await new Promise((r) => setTimeout(r, 10)); }
    RUNS[level - 1](p);
    p.until('ending', () => p.menu); p.at('complete');
  } catch (e) { if (e !== STOP) p.log.push(String(e)); } finally { if (!stopAt) game.loop.wake(); }
  return p.log;
}
