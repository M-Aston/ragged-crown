import type Phaser from 'phaser';
import { LAYOUT as L3 } from '../levels/cistern.ts';
import { BELLS, HYMN, LAYOUT as L6 } from '../levels/chapel.ts';
import { LAYOUT as L4 } from '../levels/forge.ts';
import { LAYOUT as L2 } from '../levels/gaol.ts';
import { LAYOUT as L7 } from '../levels/keep.ts';
import { LAYOUT as L5 } from '../levels/library.ts';
import { ANSWER, LAYOUT as L1 } from '../levels/oubliette.ts';
import { LAYOUT as L8 } from '../levels/throne.ts';
import { after, CELL, ROAD } from '../levels/order.ts';
import { bottom, cellX, floorOf, MID, PX } from '../levels/maze.ts';

import { keepSave } from './saves.ts';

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
  tick(n = 1) { for (let i = 0; i < n; i++) { this.t += 1000 / 60; this.frames++; this.game.step(this.t, 1000 / 60); this.bounds(); } }
  private strays = new Set<string>(); private hung = new WeakMap<object, number>();
  /** Nobody and nothing may be inside solid rock, or standing on air. */
  private bounds() {
    const s = this.scene; if (!s.def || !s.scene.isActive() || s.mode === 'title') return;
    const rock = (x: number, y: number) => s.def.map[Math.floor(y / 16)]?.[Math.floor(x / 16)] === '#', stray = (what: string, x: number, y: number) => { if (!this.strays.has(what)) { this.strays.add(what); this.log.push(`OUT OF BOUNDS: ${what} at ${x.toFixed(0)},${y.toFixed(0)}`); } };
    for (const a of s.actors) { if (a.shown <= 0.05) continue; for (const d of [-6, 6]) if (rock(a.x + d, a.y - 12)) stray(a.sheet, a.x, a.y); const f = s.ground.floor(a.x, a.y); const n = f < Infinity && f > a.y + 2 && !a.vy ? (this.hung.get(a) ?? 0) + 1 : 0; this.hung.set(a, n); if (n > 2) stray(`${a.sheet} in the air`, a.x, a.y); }
    for (const f of s.folk ?? []) if (f.foe) for (const d of [-6, 6]) if (rock(f.foe.x + d, f.foe.y - 12)) stray(f.id, f.foe.x, f.foe.y);
    for (const k of ['knight', 'king', 'shade']) if (s[k] && !s[k].hidden) for (const d of [-8, 8]) if (rock(s[k].x + d, s[k].y - 12)) stray(k, s[k].x, s[k].y);
    for (const k of ['crate', 'buoy']) if (s[k]?.getData?.('loose')) { const b = s[k].getBounds(); for (const x of [b.x + 3, b.right - 3]) for (const y of [b.y + 3, b.bottom - 4]) if (rock(x, y)) stray(k, x, y); }
  }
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
  /** Jump from wherever this is to the ledge `to`. True if it worked. */
  hop(to: { from: number; to: number; top: number }, x0: number, x1: number) {
    const mid = (to.from + to.to) / 2, start = Math.min(x1 - 8, Math.max(x0 + 8, mid)); this.walk(start);
    this.down('Space');
    for (let i = 0; i < 90; i++) { const d = mid - this.x; this.up('KeyA', 'KeyD'); if (Math.abs(d) > 5) this.down(d > 0 ? 'KeyD' : 'KeyA'); this.tick(); if (i > 8 && this.scene.body.grounded) break; }
    this.up('Space', 'KeyA', 'KeyD'); this.tick(8);
    return Math.abs(this.y - to.top) < 1;
  }
  /** Record this much standing still. */
  echo(seconds: number, digit = 'Digit4', during?: () => void) { const n = this.scene.echoes.length; this.tap(digit); this.tap('KeyF'); this.expect('no recording', !!this.scene.tape); during?.(); this.tick(Math.round(seconds * 60)); if (this.scene.tape) { this.tap(digit); this.tick(16); this.tap('KeyF'); } this.expect('no echo', this.scene.echoes.length > n); }
  /** Waits while something is picked up or put on. */
  got() { for (let i = 0; i < 100 && this.scene.mode !== 'cine'; i++) this.tick(); if (this.scene.mode === 'cine') { this.tick(75); this.at('putting it on'); } this.until('hands free', () => this.scene.mode === 'play', 400); this.at('claim'); }
  /** Hops up a list of small ledges, [middle, top], starting from between two points. */
  climb(ledges: [number, number][], x0: number, x1: number) { for (const [x, top] of ledges) { const to = { from: x - 32, to: x + 32, top }; if (!this.hop(to, x0, x1)) { this.until('land', () => this.scene.body.grounded); throw new Error(`missed the ledge at ${x},${top} (x ${this.x.toFixed(0)}, y ${this.y.toFixed(0)})`); } x0 = to.from; x1 = to.to; } }
  use(what: string, ok: () => boolean) { this.tap('KeyE'); this.until(what, ok, 90); }
  expect(what: string, ok: boolean) { if (!ok) throw new Error(`${what} (x ${this.x.toFixed(0)}, y ${this.y.toFixed(0)}, ${JSON.stringify(this.s)})`); }
  /** Marks progress. Throws a quiet stop when asked to halt here. */
  at(step: string) { this.log.push(`${(this.frames / 60).toFixed(1)}s ${step}`); if (step === this.stopAt) throw STOP; }
}
const STOP = new Error('stopped');

function oubliette(p: Player) {
  p.until('waking', () => p.scene.mode === 'play'); p.at('awake');
  for (let i = 1; i <= 3; i++) { p.walk(100); p.down('KeyD'); p.until(`yank ${i}`, () => p.s.yanks >= i); p.up('KeyD'); p.tick(40); p.at(`yank ${i}`); }
  p.got(); p.tick(30);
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
  p.walk(330); p.haul('lantern', () => p.s.lantern); p.got(); p.tick(20); p.at('coat');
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
  p.down('KeyD'); p.until('swim to the boots', () => p.x > L3.boots - 12, 900); p.up('KeyD'); p.tick(10); p.at('alcove'); p.tap('KeyE'); p.got();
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
  // The hammer won't come yet. The chain must let go by itself: held, let go of, or walked away from.
  const cold = (how: string, act: () => void) => { p.down('KeyF'); p.until('hook the cold hammer', () => p.scene.hooked?.id === 'hammer', 60); act(); p.expect(`the chain stayed on the hammer when ${how}`, !p.scene.hooked); p.up('KeyF', 'KeyA'); p.tick(40); };
  p.walk(286); p.tap('Digit1'); cold('held', () => p.tick(70)); cold('let go of', () => { p.up('KeyF'); p.tick(30); }); cold('walked away from', () => { p.up('KeyF'); p.down('KeyA'); p.tick(60); }); p.at('unhooked'); p.walk(196);
  p.tap('Digit1'); for (let i = 0; i < 6 && !p.s.soft; i++) { p.down('KeyF'); p.until('pump', () => p.scene.refill > 0, 120); p.up('KeyF'); p.tick(24); } p.expect('the slag never softened', p.s.soft); p.at('soft');
  p.walk(286); p.haul('hammer', () => p.s.hammer); p.got(); p.tick(20);
  const hit = () => { p.tap('KeyF'); p.tick(34); };
  p.walk(422); p.at('wall'); for (let i = 0; i < 3; i++) hit(); p.expect('the wall stood', p.s.w0 === 3); p.at('through');
  p.walk(L4.orders); p.tap('KeyE'); p.expect('the orders did not open', p.menu); p.at('orders'); p.button(); p.walk(L4.plan.x); p.expect('the drawing went unseen', p.s.plan); p.at('plan');
  const bar = (i: number) => p.scene.segX(i) as number, stand = (i: number) => { p.walk(bar(i) - 60); p.walk(bar(i) - 24, 1.5); };
  stand(1); p.tap('Digit2'); p.tap('KeyF'); p.until('heat', () => p.s.hot, 60); p.tap('Digit3'); p.at('hot');
  stand(1); p.tap('KeyF'); p.until('snap', () => p.scene.fresh2 > 0, 40); p.expect('the bar kept its shape', p.s.k1 === 3 && !p.s.hot); p.tick(14); p.at('snapped'); p.tick(90);
  p.expect('no new bar', p.scene.fresh2 <= 0); p.tap('Digit2'); p.tap('KeyF'); p.until('heat again', () => p.s.hot, 60); p.tap('Digit3');
  stand(0); hit(); hit(); p.at('first part'); stand(2); hit(); p.expect('no key', p.s.key); p.tick(100); p.at('held up'); p.tick(70); p.at('what it is for'); p.until('pocketed', () => p.scene.mode === 'play', 200); p.tick(20); p.at('key');
  p.walk(L4.lock.x); p.use('lock', () => p.s.gate); p.tick(70); p.walk(796); p.at('boiler'); hit(); p.expect('the boiler stood', p.s.boiler); p.at('boom');
  // Standing still is fatal, and puts you back by the boiler.
  const seen = p.scene.blast; p.tick(40); p.expect('the fire is not coming', p.scene.blast > seen + 15); p.expect('the fire is out of sight', p.scene.blast > p.scene.trauma.x + 20);
  p.until('caught', () => !p.s.boiler, 600); p.tick(70); p.expect('not put back', p.x < 800); p.at('caught');
  p.walk(796); hit(); p.expect('the boiler stood', p.s.boiler); p.tick(10);
  for (const [i, w] of L4.walls.entries()) { p.down('KeyD'); p.until(`run to wall ${i + 1}`, () => p.x > w - 24); if (i === 1) p.at('running'); p.tick(6); for (let k = 0; k < 2; k++) hit(); p.expect(`wall ${i + 1} stood`, p.s[`w${i + 1}`] === 2); }
  p.log.push(`the blast was ${(p.x - p.scene.blast).toFixed(0)} px behind`); p.until('escape', () => p.s.out); p.up('KeyD');
}

function library(p: Player) {
  p.tick(20); p.at('arrive'); p.walk(L5.plate); p.down('KeyD'); p.tick(170); p.up('KeyD'); p.expect('got through the first door alone', !p.s.in2); p.at('shut out');
  p.walk(90); p.tap('Digit1'); p.expect('the ladder rolled', Math.abs(p.scene.ladderX - L5.ladder.start) < 1); p.tap('Digit2'); p.tap('KeyF'); p.until('web', () => p.s.web, 60); p.tick(40); p.at('web');
  p.tap('Digit1'); for (const x of [200, 250, 300, 345]) { p.walk(x); p.haul('ladder', () => p.scene.ladderX >= Math.min(L5.ladder.to, x - 26)); } p.at('ladder');
  const lx = p.scene.ladderX; for (const top of L5.rungs) p.expect(`missed the rung at ${top}`, p.hop({ from: lx - 20, to: lx + 20, top }, lx - 20, lx + 20)); p.expect('missed the gallery', p.hop(L5.gallery, lx - 20, lx + 20)); p.at('gallery');
  p.walk(L5.case - 24); p.tap('Digit3'); p.tap('KeyF'); p.until('case', () => p.s.gauntlet, 60); p.tick(8); p.at('smash'); p.got(); p.tick(20);
  p.walk(L5.memo); p.tap('KeyE'); p.expect('the memo did not open', p.menu); p.at('memo'); p.button(); p.expect('memo', p.s.memo);
  p.down('KeyA'); p.until('off the gallery', () => p.x < 270); p.up('KeyA'); p.walk(L5.plate); p.tick(10); p.echo(1); p.at('echo'); p.down('KeyD'); p.until('through', () => p.s.in2, 400); p.up('KeyD'); p.at('through');
  p.walk(L5.book); p.tap('KeyE'); p.expect('the book did not open', p.menu); p.at('book'); p.button();
  const x = Object.fromEntries(L5.levers); p.walk(x.crow); p.tap('KeyE'); p.tick(70); p.expect('a wrong lever counted', !p.s.door2); p.at('wrong');
  p.walk(x.moon); p.echo(0.6, 'Digit4', () => p.tap('KeyE')); p.walk(x.crown); p.at('crown'); p.tap('KeyE'); p.until('both', () => p.s.door2, 120); p.tick(100); p.at('door 2');
  p.walk(L5.plateA); p.tick(60); p.at('first shelf'); p.echo(1);
  let from: number[] = [990, 1124];
  L5.steps.forEach((q, i) => { const to = { from: q.x - 42, to: q.x + 42, top: q.top }; p.expect(`missed shelf ${i + 1}`, p.hop(to, from[0], from[1]) || p.hop(to, from[0], from[1])); p.walk(q.x); if (i < 2) { p.tick(50); p.echo(0.5); } from = [to.from, to.to]; });
  p.at('shelves'); p.expect('missed the ledge', p.hop({ from: 1456, to: 1500, top: L5.ledge }, from[0], from[1])); p.down('KeyD'); p.until('out', () => p.s.out); p.up('KeyD');
}

function chapel(p: Player) {
  p.tick(20); p.at('arrive'); p.walk(L6.note); p.tap('KeyE'); p.expect('the note did not open', p.menu); p.at('note'); p.button();
  p.walk(L6.plate); p.tick(10); p.tap('Digit4'); p.tap('KeyF'); p.tick(170); p.down('KeyD'); p.until('off the plate', () => p.x > 130); p.up('KeyD'); p.until('six seconds', () => !p.scene.tape, 400); p.at('echo');
  p.walk(240); p.until('lift comes down', () => p.scene.pad.top > L6.floor - 1, 700); p.walk(L6.lift.x); p.expect('the lift left early', p.y > 640); p.until('ride up', () => p.y < L6.lift.up + 1, 600); p.at('lift');
  p.expect('missed the balcony', p.hop({ ...L6.balcony, to: 390 }, L6.lift.x - 32, L6.lift.x + 32));
  p.until('the statue charges', () => p.scene.hot, 400); p.walk(L6.statue); p.until('charge', () => p.scene.storm > 3.7, 400); p.tap('KeyE'); p.tick(4); p.at('zapped'); p.expect('took the spear through lightning', !p.s.spear); p.tick(60);
  for (let i = 0; i < 5 && !p.s.spear; i++) { const b = p.scene.body; if (b.y > 560) throw new Error('knocked off the balcony'); p.until('calm', () => p.scene.storm > 0.7 && p.scene.storm < 1.6, 400); p.walk(L6.statue + 10); p.tap('KeyE'); p.tick(20); }
  p.expect('no spear', p.s.spear); p.at('strike'); p.got(); p.tick(30);
  p.walk(480); p.down('KeyD'); p.until('down', () => p.y === L6.floor); p.up('KeyD'); p.tick(10); p.tap('KeyF'); p.tick(6); p.at('zap'); p.until('gate 1', () => p.s.gate1, 30); p.tick(110);
  p.tap('Digit1'); p.walk(725); p.haul('suit', () => p.scene.suitX > 705); p.walk(795); p.haul('suit', () => p.scene.suitX > 779); p.walk(875); p.tap('Digit5'); p.tap('KeyF'); p.tick(30); p.expect('the arc jumped too far', !p.s.gate2);
  p.tap('Digit1'); p.haul('suit', () => p.scene.suitX > 860); p.tap('Digit5'); p.tick(20); p.tap('KeyF'); p.tick(4); p.at('chain lightning'); p.until('gate 2', () => p.s.gate2, 30); p.tick(16); p.at('the gate crackles'); p.tick(110);
  p.walk(L6.board); p.tap('KeyE'); p.until('hymn', () => p.s.hymn, 30); p.tick(50); p.tap('Tab'); p.at('journal'); p.button();
  p.walk(L6.bells[0]); p.tap('KeyF'); p.tick(50); p.expect('a wrong bell counted', p.s.notes === 0);
  for (const [i, k] of HYMN.entries()) { p.walk(L6.bells[BELLS.indexOf(k)]); p.tap('KeyF'); p.tick(36); p.expect(`bell ${i + 1}`, p.s.notes === i + 1); if (i === 1) p.at('bells'); } p.tick(80); p.at('gate 3');
  p.down('KeyD'); p.until('steeple', () => p.x > 1530); p.up('KeyD');
  const up = (top: number) => ({ from: 1512, to: 1836, top }), S = L6.steps, hole = (top: number) => ({ from: 1630, to: 1658, top });
  const route = [up(L6.floor), ...S.slice(0, 4), up(496), ...S.slice(4, 8), up(320), ...S.slice(8), L6.landing]; let falls = 0;
  for (let i = 1; i < route.length;) {
    const to = route[i].from === 1512 ? hole(route[i].top) : route[i];
    if (p.hop(to, route[i - 1].from, route[i - 1].to)) { const y0 = p.y; if (i === 4) p.at('climbing'); if (i === 3 && !p.s.h0) { for (let k = 0; k < 4 && !p.s.h0 && p.y === y0; k++) { p.walk(1754); p.tap('KeyF'); p.tick(40); } if (!p.s.h0) { if (++falls > 40) throw new Error('hatch 1'); i = 1; while (i < route.length && Math.abs(route[i - 1].top - p.y) > 1) i++; continue; } p.at('hatch 1'); } if (i === 6 && !p.s.h1) { for (let k = 0; k < 4 && !p.s.h1 && p.y === y0; k++) { p.walk(1576); p.tap('KeyF'); p.tick(40); } if (!p.s.h1) { if (++falls > 40) throw new Error('hatch 2'); i = 1; while (i < route.length && Math.abs(route[i - 1].top - p.y) > 1) i++; continue; } } i++; } else { p.until('land', () => p.scene.body.grounded); if (++falls > 40) throw new Error(`fell too often, step ${i} y ${p.y}`); i = 1; while (i < route.length && Math.abs(route[i - 1].top - p.y) > 1) i++; }
  }
  p.log.push(`${falls} falls`); p.at('top'); p.walk(L6.exit - 6); p.until('out', () => p.s.out, 60);
}

function keep(p: Player) {
  p.tick(20); p.at('arrive'); const [a, b, c] = L7.mirrors;
  p.walk(a.x + 16); while (p.s.a !== 1) { p.tap('KeyE'); p.tick(30); } p.walk(280); p.tap('Digit2'); p.tap('KeyF'); p.until('cloth', () => p.s.cloth, 60); p.tick(40); p.at('cloth');
  p.walk(b.x + 16); while (p.s.b !== 3) { p.tap('KeyE'); p.tick(30); } p.walk(c.x + 30); p.tap('Digit1'); p.at('two mirrors'); for (let i = 0; i < 3; i++) { const was = p.s.c; p.haul('mirror', () => p.s.c !== was); p.tick(20); }
  p.until('case', () => p.s.open, 60); p.tick(60); p.at('light'); p.walk(L7.shield); p.tap('KeyE'); p.got(); p.tick(30);
  p.walk(230); p.tap('Digit6'); p.down('KeyF'); p.tick(8); p.at('shield'); p.until('gate 1', () => p.s.gate1, 90); p.up('KeyF'); p.tick(60); p.at('gate 1');
  p.walk(L7.sign); p.tap('KeyE'); p.expect('the sign did not open', p.menu); p.button();
  p.walk(L7.portrait); p.tap('KeyE'); p.expect('the portrait did not open', p.menu); p.at('portrait'); p.button(); p.tick(10); p.expect('gate 2 opened by itself', !p.s.in3);
  p.walk(L7.sun[1]); p.tap('Digit4'); p.tap('KeyF'); p.tap('Digit6'); p.down('KeyF'); p.until('six seconds', () => !p.scene.tape, 400); p.up('KeyF'); p.at('echo holds the light');
  p.down('KeyD'); p.until('gate 2', () => p.s.in3, 1500); p.up('KeyD'); p.tick(30); p.at('gate 2');
  p.walk(1290); p.at('reflection'); p.down('KeyD'); p.until('wake', () => p.s.woke); p.up('KeyD'); p.tick(90); p.at('it keeps walking'); p.tick(110); p.at('you back off'); p.tick(70); p.at('it speaks'); p.tick(200); p.at('cracks'); p.until('shatter', () => !p.scene.shade.hidden, 120); p.tick(12); p.at('shatter'); p.expect('it attacked at once', p.scene.bolts.all.every((q: any) => !q.on));
  p.until('beaten', () => !p.s.woke, 3600); p.at('beaten'); p.tick(90); p.expect('not put back', p.x < 1100);
  p.down('KeyD'); p.until('wake again', () => p.s.woke); p.up('KeyD'); p.tick(150);
  p.tap('Digit6'); let up = false, shown = false;
  p.until('the other one', () => { const s = p.scene, want = (s.mind === 'aim' && s.t > 0.35) || s.mind === 'shoot' || s.bolts.all.some((q: any) => q.on && !q.mine); if (want !== up) { up = want; if (up) p.down('KeyF'); else p.up('KeyF'); } if (!shown && p.s.hits === 2 && s.mind === 'shoot') { shown = true; p.at('duel'); } p.expect('lost the duel', p.s.woke); return p.s.broken; }, 6000);
  p.up('KeyF'); p.log.push(`${p.scene.hearts ?? 'no'} hearts left`); p.at('broken'); p.tick(60); p.down('KeyD'); p.until('out', () => p.s.out); p.up('KeyD');
}

function throne(p: Player, wear = false) {
  p.tick(20); p.at('arrive'); p.walk(100); p.tap('Digit3'); p.tap('KeyF'); p.tick(40); p.expect('cold iron gave way', !p.s.blows); p.tap('Digit2'); p.tap('KeyF'); p.until('hot', () => p.s.hot, 60); p.tick(20); p.at('hot'); p.tap('Digit3'); p.walk(112); for (let i = 0; i < 2; i++) { p.tap('KeyF'); p.tick(36); } p.expect('the clasp held', p.s.clasp); p.at('clasp');
  p.walk(L8.orbs[0] - 50); p.tap('Digit4'); p.tap('KeyF'); p.tap('Digit5'); p.tick(10); p.tap('KeyF'); p.tick(40); p.tap('Digit4'); p.tick(10); p.tap('KeyF'); p.expect('no echo', p.scene.echoes.length === 1);
  p.tap('Digit5'); p.walk(L8.orbs[1] - 60); p.until('the echo strikes', () => p.s.q0, 200); p.tap('KeyF'); p.tick(3); p.at('orbs'); p.until('orbs', () => p.s.orbs, 60); p.tick(60);
  p.walk(L8.pedal); p.tap('Digit1'); p.down('Space'); p.tick(14); p.tap('KeyS'); p.up('Space'); p.until('stomp', () => p.s.lifted, 90); p.walk(690); p.haul('ring', () => p.s.ring); p.at('ring');
  p.walk(810); p.tap('Digit2'); p.tap('KeyF'); p.until('curtain', () => p.s.curtain, 60); p.tick(30); p.at('curtain'); p.walk(L8.sun.x); p.tap('Digit6'); p.down('KeyF'); p.until('light', () => p.s.light, 90); p.at('light'); p.up('KeyF'); p.expect('the doors stayed shut', p.s.doors); p.tick(180); p.at('doors');
  // You can't walk past the sword, and nothing works out of order.
  p.walk(960); p.at('broken sword'); p.down('KeyD'); p.tick(160); p.up('KeyD'); p.expect('walked past the sword', p.x < L8.inner && !p.s.fight); p.walk(955); p.tap('KeyE'); p.expect('took it in two pieces', !p.s.dawn); p.tap('Digit3'); p.walk(972); p.tap('KeyF'); p.tick(40); p.expect('cold iron took a weld', p.s.weld === 0 && !p.s.fire);
  p.walk(945); p.tap('Digit2'); p.tap('KeyF'); p.until('fire', () => p.s.fire, 60); p.tick(30); p.at('hot blade'); p.tap('Digit1'); p.haul('tip', () => p.s.joined); p.at('joined'); p.tap('Digit5'); p.tick(10); p.tap('KeyF'); p.tick(40); p.expect('woke before it was whole', !p.s.spark);
  p.tap('Digit3'); p.walk(972); for (let i = 0; i < 3; i++) { p.tap('KeyF'); p.tick(38); } p.expect('it would not weld', p.s.weld === 3); p.at('welded'); p.walk(945); p.tap('Digit5'); p.tick(10); p.tap('KeyF'); p.until('spark', () => p.s.spark, 40); p.tick(5); p.at('woken'); p.tick(60);
  p.walk(978); p.tap('KeyE'); p.tick(95); p.at('laying it down'); p.until('dressed', () => p.scene.mode === 'play', 600); p.tick(60); p.at('dawn');
  // A tap slashes and nothing else. A press held from the start goes straight to the big one.
  const acts: string[] = [], S = p.scene, slash = S.slash, burst = S.burst; S.slash = function () { acts.push('slash'); slash.call(this); }; S.burst = function () { acts.push('burst'); burst.call(this); };
  p.tap('KeyF', 4); p.tick(50); p.expect(`a tap did ${acts.join()}`, acts.join() === 'slash'); p.down('KeyF'); p.tick(44); p.up('KeyF'); p.tick(60); p.expect(`holding did ${acts.join()}`, acts.join() === 'slash,burst'); for (let i = 0; i < 6; i++) p.tap('KeyF', 3); p.tick(50); p.expect(`mashing did ${acts.join()}`, acts.length >= 3 && !acts.slice(2).includes('burst')); delete S.slash; delete S.burst;
  p.down('KeyD'); p.until('fight', () => p.s.fight); p.up('KeyD'); p.tick(110); p.at('dark'); p.tick(170); p.at('kneeling'); p.tick(210); p.at('risen'); p.tick(105); p.at('looming'); p.tick(100); p.at('slam'); p.until('he comes', () => p.scene.fighting, 200);
  const seen = new Set<string>(), order: string[] = [], shots: [string, number][] = [], MOVES = ['rush', 'leap', 'throw', 'thorns', 'step', 'giant']; let held = false, jump = 0, least = 5, prev = '';
  p.until('the king', () => {
    const s = p.scene, k = s.king, d = k.x - p.x, near = Math.abs(d); p.expect('lost to the king', p.s.fight || p.s.king); least = Math.min(least, s.hearts ?? 5);
    if (s.mode === 'cine' && !p.s.king) { p.up('KeyF', 'Space', 'KeyA', 'KeyD'); held = false; jump = 0; if (s.raised && s.tall > 0.6 && !p.log.some((l) => l.endsWith(' enough'))) p.at('enough'); return false; }
    if (s.mind !== prev && MOVES.includes(s.mind)) { order.push(s.mind); if (!seen.has(s.mind)) shots.push([s.mind, { rush: 12, leap: 50, throw: 30, thorns: 58, step: 30, giant: 66 }[s.mind as string]!]); seen.add(s.mind); } prev = s.mind;
    for (const q of shots) if (q[1]-- === 0) p.at(q[0]);
    p.up('KeyA', 'KeyD'); const go = (x: number) => { p.down(x > p.x ? 'KeyD' : 'KeyA'); };
    // Jump what comes along the floor, stand between the spikes, get out from under the big one, and hit him whenever he's open.
    const wave = s.waves.some((w: any) => w.wait <= 0 && Math.abs(w.x - p.x) < 44 && Math.sign(p.x - w.x) === w.dir), rush = s.mind === 'rush' && near < 96 && Math.sign(p.x - k.x) === k.facing;
    if ((wave || rush) && s.body.grounded && !jump) { p.down('Space'); jump = 24; } if (jump && !--jump) p.up('Space');
    const thorn = s.spikes.filter((q: any) => q.t < 0.24 && Math.abs(q.x - p.x) < 20).sort((q: any, r: any) => q.t - r.t).at(-1), big = s.mind === 'giant' && s.t < 1.25 && Math.abs(p.x - s.mark) < 56, eyes = s.mind === 'step' && k.hidden;
    const roomy = (x: number) => Math.min(2020, Math.max(1190, x));
    if (thorn) go(thorn.x + (p.x >= thorn.x ? 29 : -29)); else if (big) go(roomy(s.mark + (p.x >= s.mark ? 90 : -90)) === s.mark ? p.x - 90 : s.mark + ((p.x >= s.mark) !== (Math.abs(s.mark - (p.x >= s.mark ? 2030 : 1180)) < 70) ? 90 : -90)); else if (eyes) go(p.x + (p.x >= s.root ? 80 : -80));
    else if (s.bolts.all.some((q: any) => q.on && !q.mine && Math.hypot(q.x - p.x, q.y - p.y + 22) < 62)) { s.facing = Math.sign(d) || 1; if (held) { p.up('KeyF'); held = false; } else { p.down('KeyF'); held = true; } } else if (s.mind === 'throw') { if (held) { p.up('KeyF'); held = false; } } else if (!held) { p.down('KeyF'); held = true; } else if (s.charge > 0.62) { if (near < 84 && !k.hidden) { s.facing = Math.sign(d) || 1; p.up('KeyF'); held = false; } else go(k.x); }
    return p.s.king;
  }, 9000);
  p.up('KeyF', 'Space', 'KeyA', 'KeyD'); p.log.push(`attacks: ${order.join(', ')}; fewest hearts ${least}`); p.expect('the same attack twice running', !order.some((m, i) => i && m === order[i - 1] && !['step', 'giant', 'rush'].includes(m))); p.expect(`he only used ${seen.size} attacks`, seen.size >= 5); p.tick(20); p.at('fallen'); p.tick(420); p.at('recall'); p.tick(300); p.at('shedding'); p.until('the crown', () => p.scene.mode === 'play', 900); p.tick(30); p.at('crown');
  const x = p.scene.crownX as number;
  if (wear) {
    // A tap does nothing. Neither does changing your mind.
    p.walk(x - 4); p.tap('KeyE'); p.tick(60); p.expect('one tap put it on', !p.s.out); p.down('KeyE'); p.tick(110); p.at('tempted'); p.up('KeyE'); p.tick(90); p.expect('letting go did not stop it', !p.s.out && p.scene.wearing === 0);
    p.down('KeyE'); p.until('wore', () => p.s.out, 260); p.up('KeyE'); p.tick(60); p.at('wore'); p.tick(330); p.at('seated'); p.tick(230); p.at('years');
  } else { p.walk(x - 40); p.tick(400); p.at('shown how'); p.tick(150); p.walk(x - 30); p.down('KeyD'); p.tick(2); p.up('KeyD'); for (let i = 0; i < 3; i++) { p.tap('KeyF'); p.tick(24); if (i === 0) p.at('cracked'); p.tick(16); } p.expect('the crown held', p.s.end === 'broke'); p.tick(200); p.at('broke'); }
}

function drains(p: Player) {
  p.until('splash down', () => p.scene.body.grounded); p.tick(20); p.at('landed'); p.walk(270); p.haul('ring', () => p.s.ring); p.tick(50); p.at('gate');
  p.walk(590); p.down('KeyD'); p.until('see him', () => p.x > 602); p.up('KeyD'); p.tick(150); p.at('ghost'); p.climb([[680, 328]], 600, 700); p.expect('missed the step', p.hop({ from: 706, to: 800, top: 304 }, 660, 708));
  p.walk(970); p.tap('KeyE'); p.tick(30); p.expect('the lock opened without the key', !p.s.lock); p.walk(820); p.at('bin'); p.tap('KeyE'); p.tick(20); p.at('rat'); p.got(); p.expect('no coat', p.scene.worn === 'jerkin');
  p.walk(978); p.use('lock', () => p.s.lock); p.tick(60); p.climb([[1110, 268], [1180, 232], [1092, 198]], 1066, 1300); p.tap('KeyE'); p.tick(20); p.at('keepsake'); p.down('KeyD'); p.until('off', () => p.y > 226 && p.scene.body.grounded); p.up('KeyD'); p.tick(10); if (p.y > 233) p.climb([[1110, 268], [1180, 232]], 1066, 1300); p.climb([[1250, 196], [1284, 162]], 1150, 1210); p.expect('missed the way out', p.hop({ from: 1316, to: 1380, top: 144 }, 1252, 1312)); p.at('top'); p.down('KeyD'); p.until('out', () => p.s.out); p.up('KeyD');
}
function stairs(p: Player) {
  p.tick(30); p.at('arrive'); p.walk(360); p.tap('KeyF'); p.until('web', () => p.s.web, 60); p.tick(40); p.at('web'); p.climb([[700, 316], [612, 282]], 640, 760); p.tap('KeyE'); p.tick(20); p.at('keepsake'); p.walk(630); p.climb([[700, 316]], 590, 640); p.climb([[770, 284], [840, 252]], 670, 732); p.tap('Digit1'); p.haul('ring', () => p.s.ring); p.tick(50); p.at('ring');
  p.expect('missed the landing', p.hop({ from: 898, to: 920, top: 224 }, 810, 870)); p.down('KeyD'); p.until('see him', () => p.x > 970); p.up('KeyD'); p.tick(190); p.at('ghost'); p.tap('Digit2'); p.walk(1320); p.tap('KeyF'); p.until('web 2', () => p.s.web2, 60); p.tick(40); p.at('web 2'); p.down('KeyD'); p.until('out', () => p.s.out); p.up('KeyD');
}
function wellhouse(p: Player) {
  p.until('climb out', () => p.scene.body.grounded); p.tick(20); p.at('arrive'); p.walk(340); p.tick(20); p.expect('fell through', !p.s.slab); p.down('Space'); p.tick(14); p.tap('KeyS'); p.up('Space'); p.until('stomp', () => p.s.slab, 90); p.tick(14); p.at('through'); p.until('land', () => p.y === 384); p.tick(20);
  p.walk(240); p.tap('KeyE'); p.tick(20); p.at('keepsake'); p.down('KeyD'); p.until('see him', () => p.x > 530); p.until('the pool', () => p.x > 690); p.up('KeyD'); p.tick(110); p.at('pool'); p.walk(940); p.tap('KeyF'); p.until('roots', () => p.s.roots, 60); p.tick(40);
  p.climb([[1080, 348], [1150, 314], [1220, 280], [1294, 244]], 1034, 1300); p.expect('missed the top', p.hop({ from: 1346, to: 1400, top: 208 }, 1262, 1324)); p.at('top'); p.walk(1460); p.tap('Digit1'); p.haul('ring', () => p.s.ring); p.tick(50); p.down('KeyD'); p.until('out', () => p.s.out); p.up('KeyD');
}
function armoury(p: Player) {
  const hit = () => { p.tap('KeyF'); p.tick(34); };
  p.tick(30); p.at('arrive'); p.down('KeyD'); p.until('wall', () => p.x > 318); p.up('KeyD'); p.tick(10); hit(); hit(); p.expect('the wall stood', p.s.wall); p.down('KeyD'); p.until('see him', () => p.x > 446); p.up('KeyD'); p.tick(280); p.at('ghost');
  p.walk(770); p.tick(30); p.expect('they knelt too soon', !p.s.salute); p.walk(652); p.at('kneeler'); p.tap('KeyE'); p.got(); p.expect('no mail', p.scene.worn === 'mail'); p.walk(790); p.until('salute', () => p.s.salute, 60); p.tick(70); p.at('salute');
  p.down('KeyD'); p.until('hall', () => p.x > 1070); p.up('KeyD'); p.climb([[1130, 190], [1196, 156]], 1060, 1180); p.tap('KeyE'); p.tick(20); p.at('keepsake'); p.down('KeyD'); p.until('second wall', () => p.x > 1404); p.up('KeyD'); p.tick(10); hit(); hit(); p.expect('the second wall stood', p.s.wall2); p.down('KeyD'); p.until('out', () => p.s.out); p.up('KeyD');
}
function court(p: Player) {
  p.tick(30); p.at('arrive'); p.walk(150); p.down('KeyD'); p.tick(200); p.up('KeyD'); p.expect('got through alone', !p.s.plate); p.climb([[380, 190], [440, 156]], 330, 420); p.tap('KeyE'); p.tick(20); p.at('keepsake'); p.down('KeyA'); p.until('down', () => p.y === 224); p.up('KeyA'); p.walk(150); p.echo(1);
  p.down('KeyD'); p.until('through', () => p.s.plate, 500); p.up('KeyD'); p.tick(20); p.at('court'); p.tap('Digit3'); p.down('KeyD'); p.until('meet', () => p.scene.mode === 'cine', 400); p.up('KeyD'); p.tick(170); p.at('he gives it up'); p.tick(160); p.at('told to stay'); p.until('fight', () => p.scene.mode === 'play', 700); p.at('fight');
  // Doing nothing has to lose, and has to be safe.
  p.until('beaten', () => p.scene.mode === 'out', 6000); p.until('put back', () => p.scene.mode === 'play', 200); p.expect('put back in the wrong place', p.x < 700); p.at('beaten'); p.down('KeyD'); p.until('again', () => p.scene.mode === 'cine', 300); p.up('KeyD'); p.until('second fight', () => p.scene.mode === 'play', 400);
  let jump = 0, least = 5, shown = 0;
  p.until('the knight', () => {
    const s = p.scene, k = s.knight, d = k.x - p.x, near = Math.abs(d); if (s.mode !== 'play') return p.s.duel; p.expect('lost to the knight', s.mind !== 'still'); least = Math.min(least, s.hearts ?? 5);
    p.up('KeyA', 'KeyD'); const go = (x: number) => p.down(x > p.x ? 'KeyD' : 'KeyA');
    const wave = s.waves.some((w: any) => Math.abs(w.x - p.x) < 40 && Math.sign(p.x - w.x) === w.dir), rush = s.mind === 'thrust' && near < 100;
    if ((wave || rush) && s.body.grounded && !jump) { p.down('Space'); jump = 24; } if (jump && !--jump) p.up('Space');
    const mark = s.marks.find((m: any) => m.t < 0.5 && Math.abs(m.x - p.x) < 26);
    if (mark) go(p.x + (p.x >= mark.x ? 40 : -40)); else if (s.mind === 'stuck' && !wave) { if (near > 30) go(k.x); else { s.facing = Math.sign(d) || 1; p.tap('KeyF', 1); } } else if (s.mind === 'leap') go(p.x + (d > 0 ? -60 : 60)); else if (near < 110 && s.mind !== 'thrust') go(p.x - Math.sign(d) * 40);
    if (!shown && s.waves.length) { shown = 1; p.at('leap'); } if (shown === 1 && s.marks.length && s.marks[0].t < 0.5) { shown = 2; p.at('lightning'); }
    return p.s.duel;
  }, 9000);
  p.up('KeyA', 'KeyD', 'Space', 'KeyF'); p.log.push(`fewest hearts ${least}`); p.tick(200); p.at('he kneels'); p.until('dressing', () => p.scene.worn === 'plate', 700); p.at('plate'); p.until('free', () => p.scene.mode === 'play', 200); p.tick(80); p.down('KeyD'); p.until('out', () => p.s.out, 900); p.up('KeyD');
}
function highwalk(p: Player) {
  p.tick(30); p.at('arrive'); p.down('KeyD'); p.until('fall', () => p.scene.mode === 'out', 400); p.up('KeyD'); p.until('put back', () => p.scene.mode === 'play', 200); p.expect('fell on', p.x < 580); p.at('the edge'); p.walk(490); p.tap('KeyF'); p.until('bridge', () => p.s.orb, 40); p.tick(70); p.at('bridge'); p.down('KeyD'); p.until('across', () => p.x > 730); p.until('tower', () => p.x > 970); p.up('KeyD'); p.tick(10);
  p.climb([[1020, 188], [1084, 154]], 966, 1060); p.tap('KeyE'); p.tick(20); p.at('keepsake'); p.tap('Digit3'); p.down('KeyD'); p.until('wall', () => p.x > 1150 && p.scene.body.grounded); p.up('KeyD'); p.tick(10); for (let i = 0; i < 2; i++) { p.tap('KeyF'); p.tick(34); } p.expect('the wall stood', p.s.wall);
  p.walk(1330); p.expect('missed the first step', p.hop({ from: 1350, to: 1410, top: 192 }, 1290, 1344)); p.expect('missed the second step', p.hop({ from: 1430, to: 1500, top: 160 }, 1356, 1424)); p.down('KeyD'); p.until('see him', () => p.x > 1510); p.up('KeyD'); p.tick(260); p.at('ghost'); p.tick(200); p.at('goodbye'); p.down('KeyD'); p.until('out', () => p.s.out, 900); p.up('KeyD');
}
/** Runs right over whatever's in the way: walls, gaps, ledges and arrows. */
function dash(p: Player, to: number, max = 1500) {
  let jump = 0; const rock = (x: number, y: number) => p.scene.world.solids.some((s: any) => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h), flat = p.scene.world.platforms as { from: number; to: number; top: number }[];
  p.down('KeyD');
  p.until(`run to ${to}`, () => {
    const b = p.scene.body, air = !rock(b.x + 5, b.y + 4) && !flat.some((q) => b.x > q.from && b.x < q.to && Math.abs(q.top - b.y) < 3), up = flat.some((l) => b.x > l.from - 34 && b.x < l.from - 20 && b.y - l.top > 10 && b.y - l.top < 44), shot = p.scene.arrows.some((a: any) => !a.stuck && Math.abs(a.x - b.x) < 62 && Math.sign(b.x - a.x) === Math.sign(a.vx) && a.y > b.y - 34 && a.y < b.y);
    if (b.grounded && !jump && (rock(b.x + 12, b.y - 6) || air || up || shot)) { p.down('Space'); jump = 32; } if (jump && !--jump) p.up('Space'); return b.x >= to;
  }, max);
  p.up('KeyD', 'Space'); p.until('land', () => p.scene.body.grounded, 120); p.tick(4);
}
/** Knocks the shield away, then him, stepping back out of the way of the sword. */
function footman(p: Player, id: string) {
  const s = p.scene.folk.find((f: any) => f.id === id); p.tap('Digit3');
  p.until(`beat ${id}`, () => { p.up('KeyA', 'KeyD'); const d = s.foe.x - p.x; if (s.mind === 'down') return true; if (Math.abs(d) > 34 || Math.sign(d) !== p.scene.facing) p.down(d > 0 ? 'KeyD' : 'KeyA'); else p.tap('KeyF', 1); return false; }, 900); p.up('KeyA', 'KeyD');
}
function wall(p: Player) {
  const S = () => p.scene, who = (id: string) => S().folk.find((f: any) => f.id === id), hearts = () => S().hearts as number;
  p.tick(40); p.at('arrive'); p.expect('no hearts', hearts() === 5); dash(p, 130); p.expect('the first fire', p.s.fire0); p.at('first fire');
  // Standing still in front of an archer has to hurt, and behind a block it mustn't.
  dash(p, 650); p.until('drawing', () => who('a1').mind === 'tell', 400); p.tick(45); p.at('archer'); p.until('shot', () => hearts() < 5, 400); p.walk(738); const was = hearts(); p.tick(300); p.expect('shot through a block', hearts() === was); p.at('behind the block');
  p.tap('Digit5'); dash(p, 836); p.tap('KeyF'); p.until('the archer', () => p.s.a1, 90); p.tick(60); p.at('set free'); p.tick(200);
  dash(p, 1070); p.expect('the second fire', p.s.fire1); p.walk(1040); p.tap('KeyE'); p.until('rested', () => S().mode === 'play' && hearts() === 5, 120); p.expect('the suit stayed down', who('a1').mind === 'watch' && who('a1').empty); p.at('rested');
  dash(p, 1300); footman(p, 'f1'); p.at('footman down'); p.expect('freed under the flag', !p.s.f1); p.until('he gets up', () => who('f1').mind === 'up', 400); p.tick(20); p.at('and up again');
  dash(p, 1730, 2400); p.tap('Digit2'); p.expect('not on the platform', p.y === 240); p.walk(1740); p.tap('KeyF'); p.until('the flag', () => p.s.b1, 60); p.tick(40); p.at('flag'); p.tick(90);
  p.down('KeyA'); p.until('down', () => p.x < 1680 && S().body.grounded); p.up('KeyA'); for (const id of ['f2', 'f1']) { footman(p, id); p.until(`${id} goes home`, () => p.s[id], 120); } p.tick(300); p.expect('they got up without a flag', who('f1').mind === 'down' && who('f2').mind === 'down'); p.at('they stay down');
  dash(p, 2030, 2400); p.expect('the third fire', p.s.fire2); p.tap('Digit1'); p.down('KeyD'); p.until('fall', () => S().mode === 'out', 400); p.up('KeyD'); p.until('put back', () => S().mode === 'play', 200); p.expect('fell to the wrong place', Math.abs(p.x - 2030) < 8); p.at('fell');
  dash(p, 2200); p.at('broken stretch'); dash(p, 2446); p.climb([[2404, 246], [2350, 214], [2296, 184]], 2400, 2462); p.tap('KeyE'); p.expect('the head', p.s.head); p.tick(20); p.at('stone head'); p.down('KeyD'); p.until('down', () => p.y >= 288 && S().body.grounded); p.up('KeyD'); p.tick(6);
  dash(p, 2540); footman(p, 'f3'); p.until('the third footman', () => p.s.f3, 120); p.at('landing'); p.tap('Digit5'); dash(p, 2790); p.tap('KeyF'); p.until('the second archer', () => p.s.a2, 200); p.at('perch');
  dash(p, 3022); p.expect('the last fire', p.s.fire3); if (hearts() < 5) { p.walk(2992); p.tap('KeyE'); p.until('rested', () => S().mode === 'play' && hearts() === 5, 120); } p.at('last fire');
  p.tap('Digit3'); p.down('KeyD'); p.until('meet', () => S().mode === 'cine', 400); p.up('KeyD'); p.tick(100); p.at('the captain'); p.until('fight', () => S().mode === 'play', 300);
  // Just walking at him has to lose, and put you by the fire with him back at the start.
  p.until('beaten', () => { p.up('KeyD'); if (p.x < S().cap.x - 50) p.down('KeyD'); return S().mode === 'out'; }, 6000); p.up('KeyD'); p.until('put back', () => S().mode === 'play', 200); p.expect('put back in the wrong place', Math.abs(p.x - 3022) < 8 && S().front === 3290 && hearts() === 5); p.at('beaten'); p.down('KeyD'); p.until('again', () => S().mind === 'pace', 300); p.up('KeyD');
  let jump = 0, least = 5, last = 5; const hurts: string[] = [], seen = new Set<string>(), order: string[] = []; let prev = '';
  p.until('the captain', () => {
    const s = S(), k = s.cap, d = k.x - p.x, near = Math.abs(d); if (s.mode === 'cine') { p.up('KeyA', 'KeyD', 'Space'); return true; } p.expect(`lost to the captain, ${hurts.join(', ')}`, s.mind !== 'away'); if (hearts() < last) hurts.push(s.arrows.some((a: any) => !a.stuck) ? 'an arrow' : `${s.move} ${s.mind} ${s.t.toFixed(2)} at ${d.toFixed(0)}`); last = hearts(); least = Math.min(least, last);
    if (s.mind !== prev && s.mind === 'blow') { order.push(s.move); if (!seen.has(s.move)) { seen.add(s.move); p.tick(5); p.at(s.move); } } if (s.mind === 'flag' && prev !== 'flag') { p.tick(60); p.at('takes the flag'); } prev = s.mind;
    p.up('KeyA', 'KeyD'); const go = (dir: number) => p.down(dir > 0 ? 'KeyD' : 'KeyA'), low = (s.mind === 'blow' && s.move === 'charge' && near < 70 && Math.sign(p.x - k.x) === k.facing) || (s.move === 'sweep' && ((s.mind === 'tell' && s.t > 0.56) || s.mind === 'blow') && near < 110);
    if (low && s.body.grounded && !jump) { p.down('Space'); jump = 26; } if (jump && !--jump) p.up('Space');
    if (['tired', 'open'].includes(s.mind)) { if (near > 30) go(d); else { s.facing = Math.sign(d) || 1; p.tap('KeyF', 1); } } else if (['tell', 'blow'].includes(s.mind) && s.move !== 'sweep' && !(s.move === 'charge' && s.mind === 'blow')) { if (near < (s.move === 'slash' || s.move === 'bash' ? 92 : 125)) go(-d); } else if (s.mind === 'pace' && near > 72) go(d); else if (s.mind === 'pace' && near < 58) go(-d);
    return false;
  }, 12000);
  p.up('KeyA', 'KeyD', 'Space', 'KeyF'); p.log.push(`attacks: ${order.join(', ')}; fewest hearts ${least}`); p.expect(`he only used ${seen.size} attacks`, seen.size === 5); p.expect('the same attack twice running', !order.some((m, i) => i && m === order[i - 1] && m !== 'charge')); p.tick(14); p.at('over the edge'); p.until('hanging', () => S().mode === 'play', 400); p.expect('the chain is not in hand', S().gearNow === 'chain'); p.tick(20); p.at('hanging');
  p.walk(3600); p.down('KeyF'); p.until('caught', () => S().hooked?.id === 'hand', 60); p.tick(70); p.at('pulling'); p.until('pulled up', () => S().mode === 'cine', 400); p.up('KeyF'); p.tick(60); p.at('pulled up'); p.tick(110); p.at('out he gets'); p.tick(180); p.at('salute'); p.tick(140); p.at('bridge'); p.until('the bridge', () => S().mode === 'play', 400); p.expect('not saved', p.s.captain);
  p.tick(30); p.down('KeyD'); p.until('out', () => p.s.out, 900); p.up('KeyD');
}
/** Finds the way out of the Winding by the stars, using only the keys. The doors move while it's going, so it looks again in every place. */
function starwalk(p: Player, enough: () => boolean = () => false) {
  const S = () => p.scene, rock = (x: number, y: number) => S().world.solids.some((q: any) => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h), gap = (x: number) => !rock(x, p.y + 4) && !S().world.platforms.some((q: any) => Math.abs(q.top - p.y) < 2 && x > q.from + 5 && x < q.to - 5), over = () => enough() || p.s.out || S().mode !== 'play'; let caught = 0;
  const keys = (dir: number, jump = false, down = false) => { p.up('KeyA', 'KeyD', 'Space', 'KeyS'); if (dir) p.down(dir > 0 ? 'KeyD' : 'KeyA'); if (down) p.down('KeyS'); if (jump) { p.down('Space'); } };
  const air = () => { for (let k = 0; k < 120 && !S().body.grounded; k++) p.tick(); };
  const run = (x: number, F: number) => { p.until(`run to ${x}`, () => { if (over() || Math.abs(p.x - x) <= 3) return true; const d = Math.sign(x - p.x); if (!S().body.grounded) { p.down(d > 0 ? 'KeyD' : 'KeyA'); return false; } if (p.y < F - 2 && rock(p.x + d * 9, p.y - 32) && !rock(p.x + d * 11, p.y - 6)) keys(0, false, true); else keys(d, rock(p.x + d * 11, p.y - 6) || (gap(p.x + d * 7) && Math.abs(p.y - F) < 2)); return false; }, 1500); keys(0); air(); };
  const climb = (X: number, Y: number) => { p.until(`climb to ${Y}`, () => { if (over() || p.y <= Y + 1) return true; const d = Math.abs(p.x - X) > 3 ? Math.sign(X - p.x) : 0; if (S().body.grounded) { keys(d); p.tick(); keys(d, true); } else { p.up('KeyA', 'KeyD'); if (d) p.down(d > 0 ? 'KeyD' : 'KeyA'); } return false; }, 900); p.up('KeyA', 'KeyD'); air(); keys(0); p.expect(`missed ${Y}`, over() || Math.abs(p.y - Y) < 2); };
  const drop = (X: number, Y: number) => { p.until(`drop to ${Y}`, () => { if (over() || p.y >= Y - 1) return true; keys(Math.abs(p.x - X) > 3 ? Math.sign(X - p.x) : 0, false, S().body.grounded); return false; }, 900); keys(0); air(); };
  for (let n = 0; n < 160; n++) {
    // It doesn't look out for the Minder, so now and then it walks into it and has to start again from the fire.
    if (S().mode === 'cine' && p.s.fire && !p.s.out && ++caught < 9) { p.up('KeyA', 'KeyD', 'Space', 'KeyS'); p.until('put down by the fire', () => S().mode === 'play', 900); p.tick(20); S().times = caught; }
    if (over()) break;
    const m = S().m, q = m.places[S().now], F0 = floorOf(bottom(q)), row = q.h > 1 && p.y < F0 - 60 ? q.r + Math.round((p.y - floorOf(q.r)) / (floorOf(1) - floorOf(0))) : bottom(q), col = Math.min(q.c + q.w - 1, Math.max(q.c, Math.floor((p.x - cellX(0)) / PX)));
    if (q.id === m.end) { p.down('KeyD'); p.until('the way out', () => p.s.out, 400); p.up('KeyD'); break; }
    const d = m.star[q.id], mine = d.a === q.id, c = d.way === 'H' && !mine ? d.c + 1 : d.c, r = d.way === 'V' && !mine ? bottom(q) : d.r, F = floorOf(r), X = cellX(c) + MID, stair = q.kind === 'stair';
    if (!stair && r > row) { run(cellX(col) + MID, p.y); drop(p.x, F0); if (r < bottom(q)) { run(X, p.y); climb(X, F); } } else if (!stair && r < row) { if (row < bottom(q)) { run(cellX(col) + MID, p.y); drop(p.x, F0); } run(X, p.y); climb(X, F); }
    if (d.way === 'H') run(cellX(d.c + 1) + (mine ? 30 : -30), F); else if (mine) { run(X, F); drop(X, floorOf(bottom(m.places[d.b]))); } else { run(X, p.y); climb(X, floorOf(d.r)); run(X + 48, p.y); }
    p.up('KeyA', 'KeyD', 'Space', 'KeyS'); if (!over()) p.expect(`went the wrong way from ${q.kind}`, S().now !== q.id); p.tick(4);
  }
}
function winding(p: Player) {
  const S = () => p.scene;
  p.tick(40); p.at('gate'); p.tap('Digit2'); p.tick(20); p.at('lantern'); const doors = [...S().m.open].join();
  // Two doors in, then stand there with the lantern lit until it comes.
  starwalk(p, () => S().crossed >= 2 && S().body.grounded); p.up('KeyA', 'KeyD', 'Space', 'KeyS'); p.tick(60); p.expect('no doors moved', [...S().m.open].join() !== doors); p.tap('Digit2'); p.until('it turns up', () => S().minder.mood !== 'gone', 600); p.at('it wakes');
  const m = S().m, hall = m.places.find((q: any) => ['corridor', 'gallery', 'works'].includes(q.kind) ); S().body.put(cellX(hall.c + 1) + 20, floorOf(hall.r)); p.tick(30);
  for (let i = 0; i < 3600 && S().minder.at !== S().now; i++) p.tick(); if (S().minder.at !== S().now) { S().minder.put(hall.id, p.x + 90); S().minder.mood = 'walk'; } p.tick(50); p.at('it comes'); p.until('taken', () => S().mode === 'cine', 1500); p.tick(25); p.at('taken'); p.tick(60); p.at('lifted'); p.until('sent back', () => S().mode === 'out', 300);
}
/** After the Minder has carried you off, the room starts again as a new maze. */
function rewound(p: Player, first: number) {
  const S = () => p.scene, put = (f: string) => { const q = S().m.places.find((o: any) => o.find === f); S().body.put(cellX(q.c) + 118, floorOf(q.r)); p.tick(50); return q; };
  p.expect('the same maze again', S().m.seed !== first && p.s.seed === S().m.seed); p.expect('nobody was put down', S().mode === 'cine'); p.tick(60); p.at('put down'); p.until('on your feet', () => S().mode === 'play', 400); p.at('a new maze'); S().minder.leave(); S().wake = 999;
  for (const f of ['den', 'cell', 'head', 'supper']) { const q = put(f); p.walk(cellX(q.c) + (S().m.could.some((d: any, i: number) => S().m.open.has(i) && d.way === 'H' && d.b === q.id) ? 150 : 70)); p.tick(30); p.expect(`${f} not found`, p.s[f]); p.at(f); }
  { put('hand'); const u = S().uses.find((o: any) => o.id.endsWith(':hand')); p.walk(u.x); p.tap('KeyE'); p.expect('the door', p.s.hand); p.tick(20); p.at('hand'); p.tick(80); }
  // Hidden between two shelves with the light out, it goes straight past.
  const lib = S().m.places.find((q: any) => S().f.rooms[q.id].gaps.length); if (lib) {
    const x = S().f.rooms[lib.id].gaps[0], F = floorOf(lib.r), g = S().minder; S().body.put(x, F); p.tick(50); p.tap('KeyE'); p.expect('not hidden', S().hid !== null); const side = x - cellX(lib.c) > lib.w * PX / 2 ? -1 : 1; g.put(lib.id, x - side * 60); g.mood = 'walk'; g.goal = { at: lib.id, x: x + side * 70 }; let near = 999; for (let i = 0; i < 240; i++) { p.tick(); near = Math.min(near, Math.abs(g.x - x)); if (i === 60) p.at('hidden'); } p.expect(`it never came past, ${near.toFixed(0)}`, near < 5); p.expect('found in the gap', S().mode === 'play'); g.leave(); p.tap('KeyD', 14); p.expect('still hidden', S().hid === null);
  }
  // With the fire lit it puts you down beside it, in the same maze.
  const seed = S().m.seed, hearth = put('fire'); const u = S().uses.find((o: any) => o.id.endsWith(':fire')); p.walk(u.x + (u.x > cellX(hearth.c) + 118 ? -18 : 18)); p.tap('KeyE'); p.expect('no fire', p.s.fire); p.tick(30); p.at('fire');
  { const hall = S().m.places.find((q: any) => q.kind === 'corridor'), x = cellX(hall.c + 1) + 20; S().body.put(x, floorOf(hall.r)); p.tick(50); const g = S().minder; g.put(hall.id, x + 60); g.mood = 'walk'; p.tap('Digit2'); } p.until('taken again', () => S().mode === 'cine', 300); p.until('by the fire', () => S().mode === 'play' && S().now === hearth.id, 600); p.expect('the maze changed', S().m.seed === seed); p.at('by the fire'); p.tap('Digit1');
  // And then really walk out.
  S().wake = 4;
  S().body.put(...(S().def.start as [number, number])); p.tick(10); starwalk(p); p.at(`caught ${S().times ?? 0} more times`); p.expect(`never got out, ${S().mode} in ${S().m.places[S().now].kind}, minder ${S().minder.mood} at ${S().minder.at}, you at ${S().now}, crossed ${S().crossed}`, p.s.out);
}
function gallery(p: Player) {
  p.tick(30); p.at('arrive'); p.walk(150); p.tap('Digit6'); p.down('KeyF'); p.until('light', () => p.s.eye, 90); p.at('light'); p.up('KeyF'); p.tick(80); p.down('KeyD'); p.until('first window', () => p.x > 640); p.at('windows'); p.until('third window', () => p.x > 1060); p.at('middle'); p.until('last window', () => p.x > 1668); p.up('KeyD'); p.tick(20); p.at('last'); p.walk(1790); p.tap('KeyE'); p.tick(60); p.at('keepsake'); p.tick(60); p.down('KeyD'); p.until('out', () => p.s.out, 900); p.up('KeyD');
}
function cell(p: Player) { p.tick(340); p.at('chained'); p.tick(200); p.at('tally'); p.tick(240); p.at('dark'); }
function road(p: Player) { p.tick(40); p.at('gate'); p.down('KeyD'); p.until('first piece', () => p.x > 520); p.at('shed'); p.until('walk', () => p.x > 1240); p.at('nearly'); p.until('home', () => p.s.out, 900); p.up('KeyD'); p.tick(120); p.at('running'); p.tick(260); p.at('home'); }

/** By number, as in `order.ts`. Nine is the last room again, with the other ending. */
const RUNS: Record<number, (p: Player) => void> = { 1: oubliette, 2: gaol, 3: cistern, 4: forge, 5: library, 6: chapel, 7: keep, 8: throne, 9: (p) => throne(p, true), 11: drains, 12: stairs, 13: wellhouse, 14: armoury, 15: court, 16: highwalk, 17: gallery, 18: wall, 19: winding, 21: cell, 22: road };
/** Where each should lead. The two endings lead to the title. */
const NEXT = (n: number) => (n === 8 ? ROAD : n === 9 ? CELL : after(n));

export async function playthrough(game: Phaser.Game, level = 1, stopAt = '') {
  const places = game.registry.get('places') as { n: number; key: string }[], n = level === 9 ? 8 : level, keyOf = (k: number) => places.find((q) => q.n === k)!.key, p = new Player(game, keyOf(n), stopAt);
  const now = game.scene.getScenes(true).find((s) => places.some((q) => q.key === s.scene.key)) as any;
  const restore = keepSave(), rest = () => new Promise((r) => setTimeout(r, 10)), started = (k: string) => { const s = game.scene.getScene(k) as any; return s.scene.isActive() && s.mode !== 'title'; };
  game.loop.sleep();
  try {
    p.tick(3); localStorage.removeItem('ragged-crown.save'); now.goto(n); p.tick(2);
    for (let i = 0; i < 300 && !started(keyOf(n)); i++) { p.tick(); await rest(); }
    RUNS[level](p);
    if (level === 19) { const was = p.scene.m.seed; p.tick(60); for (let i = 0; i < 300 && !(started('Winding') && p.scene.m.seed !== was); i++) { p.tick(); await rest(); } rewound(p, was); }
    const to = NEXT(n === level ? n : level);
    if (to) { for (let i = 0; i < 900 && !started(keyOf(to)); i++) { p.tick(); await rest(); } p.expect(`never got to ${keyOf(to)}`, started(keyOf(to))); p.expect('a menu got in the way', !p.menu); p.at(`on to ${keyOf(to)}`); } else { p.until('ending', () => p.menu, 900); p.at('fin'); }
  } catch (e) { if (e !== STOP) p.log.push(String(e), ...(e instanceof TypeError ? [String(e.stack).split('\n').slice(1, 9).join(' < ')] : [])); } finally { restore(); if (!stopAt) game.loop.wake(); }
  return p.log;
}
