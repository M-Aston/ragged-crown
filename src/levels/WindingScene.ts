import Phaser from 'phaser';
import { loadTiles, loadWinding, TILE } from '../core/assets.ts';
import { audio } from '../core/audio.ts';
import { VIEW_H, VIEW_W } from '../core/pixelScale.ts';
import { loadSave } from '../core/settings.ts';
import { STEP } from '../entities/body.ts';
import { apart, bottom, cellX, cellY, CH, COLS, CW, floorOf, make, MID, OX, OY, placeAt, PX, PY, ROWS, shift, type Maze, type Place } from './maze.ts';
import { Minder, PACE, type You } from './minder.ts';
import { Room } from './Room.ts';
import { ALL_TILES, findAt, layOut, LEVEL, LOOK, tilesOf, type Dressing } from './winding.ts';

type Shown = Phaser.GameObjects.GameObject & { setVisible(on: boolean): unknown };
/** One place, drawn. `key` is everything that went into it, so it's only drawn again if something's different. */
interface Set_ { key: string; made: Shown[]; lights: Phaser.GameObjects.Light[]; on: boolean; star?: Phaser.GameObjects.Graphics }

const BLACK = 0x05040a;
/** A child's star, in chalk. */
const STAR = ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..#####..', '.##...##.', '.#.....#.'];
/** Where each of the Minder's moves starts on its sheet. */
const POSE = { idle: 8, up: 12, bow: 14, grab: 17 };
/** Seconds before it turns up, and before it comes back. */
const FIRST = 1.5, AGAIN = 4, AFTER = 9;

/** A maze that's different every time. You only see the place you're in, and the doors you can't see don't stay where they were. */
export class Winding extends Room {
  private m!: Maze; private f!: ReturnType<typeof layOut>; private sets: Set_[] = []; private dark: Phaser.GameObjects.Rectangle[] = [];
  private now = 0; private since = 0; private crossed = 0; private shifted = true; private tint = new Phaser.Display.Color();
  private minder!: Minder; private giant!: Phaser.GameObjects.Sprite; private eye!: Phaser.GameObjects.Light; private last = { x: 0, y: 0, walked: 0 }; private away = 0; private wake = FIRST;
  /** Holds the Minder in one picture while something's being shown. */
  private frozen: number | null = null; private march = 0; private faint = 1;
  private hid: number | null = null; private carry: { x: number; y: number; k: number } | null = null; private brought = false;
  private noticed = 0; private heard = 0; private hand?: Phaser.GameObjects.Image; private brazier?: Phaser.GameObjects.Sprite; private glow?: { base: number };
  /** Everything at once, for taking pictures of the whole thing. */
  bright = false;

  constructor() { super(LEVEL); }
  preload() { super.preload(); for (const t of ALL_TILES) loadTiles(this, t); loadWinding(this); }

  create() {
    const was = loadSave(LEVEL.n), state = was && !was.state.out ? was.state : null, seed = Number(state?.seed) || this.fresher();
    this.m = make(seed); this.f = layOut(this.m); this.brought = !!this.registry.get('brought'); this.registry.set('brought', false);
    super.create(); this.machine.state = { ...this.machine.state, seed };
  }
  private fresher() { return 1 + Math.floor(Math.random() * 999999); }
  protected tiled() { return null; }

  // ---------------------------------------------------------------- putting it all up
  protected build() {
    this.children.list.forEach((c) => { if (c instanceof Phaser.GameObjects.Image && c.texture.key.startsWith('sky-')) c.setY(44); });
    this.sets = []; this.dark = []; this.now = 0; this.since = 0; this.crossed = 0; this.shifted = true; this.hid = this.carry = this.frozen = null; this.march = 0; this.faint = 1; this.away = 0; this.wake = FIRST; this.noticed = this.heard = -99; this.hand = this.brazier = this.glow = undefined; this.tint.setTo(52, 54, 90);
    for (const k of ['cog_small', 'cog_big']) if (!this.anims.exists(k)) this.anims.create({ key: k, frames: this.anims.generateFrameNumbers(k, { start: 0, end: 23 }), frameRate: k === 'cog_small' ? 10 : 6, repeat: -1 });
    this.world.platforms = this.f.ledges.map(([x, y]) => ({ from: x - 32, to: x + 32, top: y }));
    const used = new Set<string>(), black = (x: number, y: number, w: number, h: number) => this.add.rectangle(x, y, w, h, BLACK).setOrigin(0).setDepth(25);
    for (const p of this.m.places) {
      for (let c = p.c; c < p.c + p.w; c++) for (let r = p.r; r < p.r + p.h; r++) used.add(`${c},${r}`);
      this.sets.push(this.dress(p)); this.dark.push(black(cellX(p.c), cellY(p.r), p.w * PX, p.h * PY));
    }
    // Rock, everywhere there isn't a place, and all the way round the outside.
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (!used.has(`${c},${r}`)) black(cellX(c), cellY(r), PX, PY).setName('rock');
    const W = LEVEL.map[0].length * TILE, H = LEVEL.map.length * TILE, x0 = cellX(0), y0 = cellY(0); for (const [x, y, w, h] of [[-32, -32, x0 + 32, H + 64], [cellX(COLS), -32, x0 + 32, H + 64], [0, -32, W, y0 + 32], [0, cellY(ROWS), W, y0 + 32]]) black(x, y, w, h).setName('rock');
    this.minder = new Minder(this.m, LEVEL.map, this.f.rooms.map((r) => r.kings)); this.last = { x: 0, y: 0, walked: 0 };
    this.giant = this.add.sprite(0, 0, 'minder', POSE.idle).setDepth(19.3).setLighting(true).setVisible(false); this.eye = this.light(0, 0, 84, 0xffd27a, 0, 40);
  }
  private keyOf(p: Place) { const x = OX + p.c * CW, y = OY + p.r * CH; return JSON.stringify(this.f.rooms[p.id]) + LEVEL.map.slice(y - 1, y + p.h * CH + 1).map((r) => r.slice(x - 1, x + p.w * CW + 1)).join(); }

  /** Draws one place: its walls, and everything standing in it. */
  private dress(p: Place): Set_ {
    const q = this.f.rooms[p.id], first = this.children.length, lit = this.lights.lights.length, set: Set_ = { key: this.keyOf(p), made: [], lights: [], on: true };
    this.walls(p);
    for (const [f, x, y, d] of q.decor) this.put(f, x, y, d);
    for (const [x, y] of q.torches) this.torchAt(x, y, 2.2, 170);
    for (const [x, y] of q.candles) { this.add.sprite(x, y, 'props', 'candle_0').setOrigin(0.5, 1).setDepth(5).play({ key: 'p-candle', startFrame: Math.floor(x) % 6 }); this.flicker(this.light(x, y - 44, 130, 0xffc890, 1.6, 26)); }
    for (const [x, y, r, c, k] of q.glows) this.light(x, y, r, c, k, 30);
    for (const [x, y] of q.ledges) this.add.image(x, y, 'props', 'beamledge_0').setOrigin(0.5, 0).setDepth(6).setLighting(true);
    for (const [x, y, big] of q.cogs) this.add.sprite(x, y, big ? 'cog_big' : 'cog_small').setDepth(2).setLighting(true).play({ key: big ? 'cog_big' : 'cog_small', startFrame: Math.floor(x) % 24 }).setFlipX(!big);
    for (const x of q.gaps) this.gap(p, x);
    for (const a of q.arrows) this.scratch(a);
    if (q.star) { const g = set.star = this.add.graphics().setDepth(4).setPosition(q.star[0] - 4, q.star[1] - 4).setAlpha(0.05); STAR.forEach((row, j) => [...row].forEach((c, i) => c === '#' && g.fillStyle(0xf4f0ff, 0.95).fillRect(i, j, 1, 1))); }
    if (p.find === 'fire') this.hearth(p); else if (p.find === 'hand') this.twoHands(p);
    set.made = this.children.list.slice(first) as Shown[]; set.lights = this.lights.lights.slice(lit);
    return set;
  }
  private undress(s: Set_, id: number) {
    const gone = new Set(s.lights); this.flickers = this.flickers.filter((f) => !gone.has(f.light)); this.uses = this.uses.filter((u) => !u.id.startsWith(`${id}:`));
    for (const l of s.lights) this.lights.removeLight(l); for (const o of s.made) o.destroy();
  }
  private show(s: Set_, on: boolean) { if (s.on === on) return; s.on = on; for (const o of s.made) o.setVisible(on); for (const l of s.lights) (l as unknown as { setVisible(v: boolean): void }).setVisible(on); }

  /** A place's own walls. In the garden the ground is earth and everything above it is hedge. */
  private walls(p: Place) {
    const { map } = LEVEL, W = p.w * CW, H = p.h * CH, X = OX + p.c * CW, Y = OY + p.r * CH, at = (x: number, y: number) => map[Math.max(0, Math.min(map.length - 1, y))][Math.max(0, Math.min(map[0].length - 1, x))], wall = (x: number, y: number) => at(x, y) === '#';
    const lay = (tiles: string, want: (y: number) => boolean) => {
      const base = Array.from({ length: H }, (_, j) => Array.from({ length: W }, (_, i) => { const x = X + i, y = Y + j; return !want(y) || at(x, y) === ' ' ? -1 : (y % 4) * 8 + (x % 4) + (wall(x, y) ? 4 : 0); }));
      const edge = base.map((r, j) => r.map((t, i) => { const x = X + i, y = Y + j; return t < 0 || !wall(x, y) ? -1 : !wall(x, y - 1) ? 32 + (x % 4) : !wall(x, y + 1) ? 36 + (x % 2) : !wall(x - 1, y) ? 38 : !wall(x + 1, y) ? 39 : -1; }));
      const add = (data: number[][], depth: number) => { const t = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE }); t.createLayer(0, t.addTilesetImage(tiles)!, X * TILE, Y * TILE)!.setLighting(true).setDepth(depth); };
      // Behind everybody, and then the rock again in front of them.
      const over = (g: number[][]) => g.map((r, j) => r.map((t, i) => (wall(X + i, Y + j) ? t : -1))); add(base, 1.1); add(edge, 1.2); add(over(base), 19.55); add(over(edge), 19.6);
    };
    if (p.kind === 'garden') { lay('hedge', (y) => y < Y + H - 1); lay('meadow', (y) => y === Y + H - 1); } else lay(tilesOf(this.m, p), () => true);
  }
  /** Three rough strokes, the way you'd do it with a nail. */
  private scratch({ x, y, turn, board }: Dressing['arrows'][number]) {
    if (board) { this.add.rectangle(x, y + 42, 5, 40, 0x5e3a2e).setOrigin(0.5, 1).setDepth(3.4); this.add.rectangle(x, y, 54, 32, 0x2a171c).setDepth(3.5); for (const j of [-10, 0, 10]) this.add.rectangle(x, y + j, 52, 9, j ? 0x6e4632 : 0x835438).setDepth(3.6); }
    const g = this.add.graphics().setDepth(4), cos = Math.cos(turn), sin = Math.sin(turn);
    for (const [col, o, k] of [[0x0b0812, 1, 0.6], [0xd8c8b0, 0, 0.95]]) {
      g.fillStyle(col, k); const put = (i: number, j: number) => g.fillRect(x + Math.round(i * cos - j * sin) + o, y + Math.round(i * sin + j * cos) + o, 2, 2);
      for (let i = -20; i <= 18; i += 0.5) { put(i, Math.round(Math.sin(i / 5))); if (i > -14 && i < 12) put(i, Math.round(Math.sin(i / 4)) - 3); } for (let i = 0; i < 11; i += 0.5) { put(20 - i, -i); put(20 - i, i - 1); }
    }
  }
  /** Room for one between the shelves, if the light's out. */
  private gap(p: Place, x: number) {
    const F = floorOf(p.r); this.put('niche_0', x, F, 3);
    this.uses.push({ id: `${p.id}:gap${x}`, x, y: F - 66, reach: 15, live: () => this.now === p.id && this.hid === null, act: () => { this.hid = x; if (this.gearNow === 'lantern') { this.held = 0; this.regear(); audio.play('snuff'); } this.chain.stow(); this.hero.setDepth(4); audio.play('paper'); } });
  }
  private hearth(p: Place) {
    const x = findAt(this.m, p), F = floorOf(p.r); this.brazier = this.add.sprite(x, F, 'props', 'deadfire_0').setOrigin(0.5, 1).setDepth(5).setLighting(true); this.glow = this.flicker(this.light(x, F - 50, 170, 0xffb060, 0, 30));
    this.uses.push({ id: `${p.id}:fire`, x, y: F - 60, reach: 26, live: () => this.now === p.id && !this.s.fire, act: () => { this.playAct('reach'); this.machine.send('find:fire'); } });
  }
  private kindle(quiet = false) {
    const f = this.brazier!; f.play('p-brazier'); this.glow!.base = 2.4; if (quiet) return;
    audio.play('fire'); audio.play('note'); this.flash(f.x, f.y - 40, 3.4, 0xffa040); this.embers.explode(34, f.x, f.y - 34);
  }
  private twoHands(p: Place) {
    const x = Phaser.Math.Clamp(findAt(this.m, p), cellX(p.c) + 70, cellX(p.c) + 170), F = floorOf(p.r); this.hand = this.put('handdoor_0', x, F, 3);
    this.uses.push({ id: `${p.id}:hand`, x: x - 29, y: F - 66, reach: 16, live: () => this.now === p.id, act: () => {
      this.facing = 1; this.playAct('reach'); audio.play('charged'); const im = this.hand!; im.setFrame('handdoor_1').setCrop(0, 0, 54, 84); const under = this.put('handdoor_0', x, F, 2.9), l = this.light(x - 29, F - 34, 60, 0x7ceaf0, 2.4, 18);
      // Only one of them lights. It wants both.
      this.time.delayedCall(1100, () => { audio.play('vanish'); im.setFrame('handdoor_0').setCrop(); under.destroy(); this.lights.removeLight(l); }); this.machine.send('find:hand');
    } });
  }

  protected sync() {
    if (this.s.fire && !this.brought) { const p = this.m.places.find((q) => q.find === 'fire')!; this.body.put(cellX(p.c) + 118, floorOf(p.r)); this.kindle(true); }
    this.now = placeAt(this.m, this.body.x, this.body.y - 12)!.id; this.dark.forEach((d, i) => d.setAlpha(i === this.now ? 0 : 1)); this.sets.forEach((s, i) => this.show(s, i === this.now)); this.enter();
  }
  protected begin() {
    this.play(); this.save();
    if (this.brought) this.putDown(); else if (this.fresh) this.walkIn();
  }

  // ---------------------------------------------------------------- the maze moving
  /** What it's like in here. */
  private enter() { const k = this.m.places[this.now].kind; audio.setLayer(k === 'roof' || k === 'garden' ? 2 : 1); audio.roar(k === 'works' ? 0.2 : 0); if (k === 'roof' && this.gearNow === 'lantern') audio.play('gust'); }
  private move() {
    const m = shift(this.m, this.now, Math.random, this.minder.mood === 'gone' ? this.now : this.minder.at); if (!m) return;
    this.m = m; this.f = layOut(m); this.remap(); this.world.platforms = this.f.ledges.map(([x, y]) => ({ from: x - 32, to: x + 32, top: y })); this.minder.rebuild(m, LEVEL.map, this.f.rooms.map((r) => r.kings));
    for (const p of m.places) if (p.id !== this.now && this.sets[p.id].key !== this.keyOf(p)) { this.undress(this.sets[p.id], p.id); const s = this.sets[p.id] = this.dress(p); this.show(s, false); if (p.find === 'fire' && this.s.fire) this.kindle(true); }
    audio.play('elsewhere'); this.hear('stone moving somewhere', this.body.x, this.body.y - 56);
  }

  protected look() {
    // Keeps to the shape of the place: along a corridor, up a shaft, and still in a small room.
    const b = this.body, p = this.m.places[this.now], x0 = cellX(p.c), x1 = x0 + p.w * PX, x = b.x + this.facing * 24, top = cellY(p.r) + PY / 2, low = cellY(bottom(p)) + PY / 2;
    return { x: p.w < 2 ? (x0 + x1) / 2 : Phaser.Math.Clamp(x, x0 + PX, x1 - PX), y: Phaser.Math.Clamp(b.y - 60, top, low) };
  }

  protected tick(awake: boolean) {
    const b = this.body, k = this.keys, g = this.minder;
    this.last = { x: g.x, y: g.y, walked: g.walked };
    if (this.carry) { const l = this.carry; if (l.k < 1) l.k = Math.min(1, l.k + STEP * 2.2); const e = l.k * l.k * (3 - 2 * l.k); b.put(Phaser.Math.Linear(l.x, g.x + g.facing * 27, e), Phaser.Math.Linear(l.y, g.y - 17, e)); }
    if (this.march) { g.x += this.march * PACE * STEP; g.walked += PACE * STEP; if (Math.floor(g.walked / 28) !== Math.floor(this.last.walked / 28)) audio.play('tread', 0); this.faint = Phaser.Math.Clamp((g.x - cellX(0) - 18) / 34, 0, 1); }
    if (!awake) return;

    const at = placeAt(this.m, b.x, b.y - 12); this.since += STEP;
    if (at && at.id !== this.now) { this.now = at.id; this.since = 0; this.crossed++; this.shifted = false; this.enter(); }
    // It waits until the place you've left has gone dark.
    if (!this.shifted && this.since > 0.6) { this.shifted = true; this.move(); }
    if (this.hid !== null) { if (k.down('left') || k.down('right') || k.hit('jump') || this.gearNow === 'lantern') { this.hid = null; this.hero.setDepth(20); this.regear(); } else b.put(this.hid, b.y); }
    const p = this.m.places[this.now];
    if (p.kind === 'out' && b.x > this.f.exit.x - 14) { this.machine.send('escape'); return; }
    if (p.find && p.find !== 'fire' && p.find !== 'hand' && !this.s[p.find] && Math.abs(b.x - findAt(this.m, p)) < 26) this.machine.send(`find:${p.find}`);
    this.hunt();
  }

  // ---------------------------------------------------------------- the Minder
  private get you(): You { const b = this.body; return { x: b.x, y: b.y, at: this.now, lit: this.gearNow === 'lantern', moving: Math.abs(b.vx) > 25, hid: this.hid !== null }; }
  private hunt() {
    const g = this.minder, you = this.you;
    if (g.mood === 'gone') { this.away += STEP; if (this.crossed >= 2 && this.away > this.wake) { this.away = 0; if (g.arrive(you)) { this.wake = AGAIN; this.last = { x: g.x, y: g.y, walked: g.walked }; } } return; }
    this.away = 0; g.step(you); const k = apart(this.m, g.at, this.now), kind = this.m.places[this.now].kind, deaf = kind === 'works' || kind === 'roof' || this.m.places[g.at].kind === 'works';
    for (const e of g.events) {
      if (deaf && k > 0) continue;
      if (e === 'tread' || e === 'land') {
        audio.play('tread', Math.min(4, k)); if (k < 3 && this.clock - this.heard > 7) { this.heard = this.clock; this.hear('heavy footsteps', this.body.x, this.body.y - 56); }
        if (k === 0) { this.trauma.add(e === 'land' ? 0.4 : 0.09); this.dust.explode(e === 'land' ? 24 : 3, g.x, g.y); if (e === 'land') audio.play('slam'); }
        // Next door. Grit comes down from the ceiling.
        if (k === 1) { this.trauma.add(0.04); const x = this.body.x + Phaser.Math.Between(-90, 90); let y = this.body.y - 20; while (this.inside.contains(x, y - 12) && y > this.body.y - 110) y -= 8; if (placeAt(this.m, x, y)?.id === this.now) this.dust.explode(2, x, y); }
      } else if (e === 'notice') { if (k < 4 && this.clock - this.noticed > 9) { this.noticed = this.clock; audio.play('notice', k > 1 ? 1 : 0); this.hear('someone humming', this.body.x, this.body.y - 56); } } else if (k === 0) audio.play(e === 'leave' ? 'gate' : 'stoop');
    }
    if (g.has(you)) this.taken();
  }
  /** Picked up, quite gently. */
  private taken() {
    const g = this.minder, b = this.body; g.facing = Math.sign(b.x - g.x) || 1; this.facing = -g.facing; if (this.gearNow === 'lantern') { this.held = 0; this.regear(); audio.play('snuff'); }
    this.cut([
      [0, () => { this.frozen = POSE.grab; this.posed = ['pull', 3]; audio.play('armful'); this.trauma.add(0.2); }], [0.35, () => { this.frozen = POSE.grab + 1; }],
      [0.6, () => { this.frozen = POSE.grab + 2; this.carry = { x: b.x, y: b.y, k: 0 }; this.posed = ['jump', 2]; audio.play('hum'); }], [1.2, () => { this.posed = ['rise', 0]; }], [2.5, () => {}],
    ], { end: () => { if (this.s.fire) this.carry = null; this.machine.send('caught'); } });
  }
  /** Back where you started, and none of it is where it was. */
  private putDown() {
    const g = this.minder, [x, y] = LEVEL.start; this.body.put(x + 62, y); this.was = { x: x + 62, y }; this.facing = -1; g.put(0, x + 32); g.facing = 1; g.mood = 'look'; this.last = { x: g.x, y: g.y, walked: g.walked }; this.wake = FIRST;
    this.cut([
      [0, () => { this.frozen = POSE.grab + 1; this.posed = ['rise', 0]; audio.play('armful'); }], [0.7, () => { this.frozen = POSE.bow; audio.play('stoop'); }], [1.2, () => { this.frozen = POSE.idle; }],
      [1.5, () => { g.facing = -1; this.frozen = null; this.march = -1; }], [2.3, () => { this.posed = ['rise', 2]; }], [2.6, () => { this.posed = ['rise', 4]; }], [2.9, () => { this.posed = 'idle'; }], [3.1, () => {}],
    ], { end: () => { this.march = 0; this.frozen = null; this.faint = 1; g.leave(); } });
  }

  protected react(e: string) {
    if (e === 'level:complete') { audio.play('clunk'); audio.roar(0); this.finish(560, { walk: 1 }); return; }
    if (e === 'again') {
      this.mode = 'out'; this.posed = ['rise', 0]; this.machine.state = { ...this.machine.state, seed: this.fresher() }; this.registry.set('brought', true);
      this.cameras.main.fadeOut(700, 7, 6, 13); this.time.delayedCall(820, () => this.goto(LEVEL.n)); return;
    }
    if (e === 'carried') {
      const p = this.m.places.find((q) => q.find === 'fire')!; this.carry = { x: this.body.x, y: this.body.y, k: 1 };
      this.respawn(cellX(p.c) + 118, floorOf(p.r), () => { this.carry = null; this.frozen = null; this.minder.leave(); this.away = 0; this.wake = AFTER; this.now = p.id; this.enter(); const at = this.look(); this.camX = at.x - VIEW_W / 2; this.camY = at.y - VIEW_H / 2; }); return;
    }
    const f = e.split(':')[1], p = this.m.places.find((q) => q.find === f)!, x = findAt(this.m, p), F = floorOf(p.r), mid = cellX(p.c) + MID, away = x < mid ? 1 : -1; this.entry();
    if (f === 'fire') this.kindle();
    else if (f === 'den') { audio.play('giggle'); this.cast('child', x + 2, F, [{ pose: 'up', for: 0.9, face: away }, { go: x + away * 64, speed: 95 }], { ghost: 'gold' }); }
    else if (f === 'cell') { audio.play('scratch'); this.time.delayedCall(500, () => audio.play('scratch')); this.cast('prisoner', x + away * 14, F, [{ pose: ['rise', 0], for: 1.6, face: away }, { pose: ['rise', 1], for: 1.2, face: away }], { ghost: 'gold' }); }
    else if (f === 'head') audio.play('stone', 0); else if (f === 'supper') audio.play('memory');
  }

  // ---------------------------------------------------------------- drawing
  protected frame(alpha: number, delta: number) {
    const b = this.body, lamp = this.gearNow === 'lantern', p = this.m.places[this.now], k = 1 - Math.exp(-delta * 0.014);
    // You only ever see the place you're standing in.
    this.dark.forEach((d, i) => { d.setAlpha(this.bright ? 0 : Phaser.Math.Linear(d.alpha, i === this.now ? 0 : 1, k)); this.show(this.sets[i], d.alpha < 0.98); });
    const to = Phaser.Display.Color.IntegerToColor(this.bright ? 0x8c8cb0 : LOOK[p.kind].ambient); this.tint.setTo(...(['red', 'green', 'blue'] as const).map((c) => Math.round(Phaser.Math.Linear(this.tint[c], to[c], k))) as [number, number, number]); this.lights.setAmbientColor(this.tint.color);
    // The wind on the roof puts the lantern out. In the garden the moon's enough to read by.
    if (p.kind === 'roof' && lamp) { this.heroLight.radius = 60; this.heroLight.intensity = 0.8; }
    this.sets.forEach((s, i) => { if (!s.star || !s.on) return; const [x, y] = this.f.rooms[i].star!, near = i === this.now && (p.kind === 'garden' || (lamp && Math.hypot(x - b.x, y + 20 - b.y) < 96)); s.star.setAlpha(this.bright ? 1 : Phaser.Math.Linear(s.star.alpha, near ? 1 : 0.05, 0.14)); });
    if (this.hid !== null) { this.heroLight.intensity = 0.15; this.hero.setTint(0x5a5470); } else if (this.hero.isTinted) this.hero.clearTint();
    this.drawMinder(alpha);
  }
  private drawMinder(alpha: number) {
    const g = this.minder, s = this.giant, seen = g.mood !== 'gone' && (this.bright || this.dark[g.at].alpha < 0.98); s.setVisible(seen); this.eye.intensity = 0; if (!seen) return;
    const left = g.facing < 0, x = Math.round(Phaser.Math.Linear(this.last.x, g.x, alpha)), y = Math.round(Phaser.Math.Linear(this.last.y, g.y, alpha)), going = g.walked !== this.last.walked, stoop = (t: number, all: number) => POSE.bow + Math.max(0, Math.min(2, Math.floor(t / 0.22), Math.floor((all - t) / 0.22)));
    const frame = this.frozen ?? (this.march || (g.mood === 'walk' && going) ? g.foot : g.mood === 'bow' ? stoop(g.t, 2.6) : g.mood === 'under' ? POSE.up + (Math.floor(this.clock * 1.6) % 2) : POSE.idle + (Math.floor(this.clock * 3) % 4));
    const fade = this.faint * (g.mood === 'leave' ? Math.max(0, 1 - g.t) : 1);
    s.setFrame(frame).setFlipX(left).setOrigin(left ? 1 - 44 / 96 : 44 / 96, 76 / 80).setPosition(x, y).setAlpha(fade); this.eye.setPosition(x + g.facing * 40, y - 40); this.eye.intensity = 0.5 * fade;
  }
}
