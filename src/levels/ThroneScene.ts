import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { trace, type Ray } from '../entities/beam.ts';
import type { Actor, Beat } from '../entities/actor.ts';
import { STEP } from '../entities/body.ts';
import { Bolts, Foe } from '../entities/foe.ts';
import { Rays } from '../fx/rays.ts';
import type { Tip } from '../ui/overlay.ts';
import { CELL, ROAD } from './order.ts';
import { Room, type Flicker, type HeldGate, type Thing } from './Room.ts';
import { LAYOUT as L, LEVEL, SEALS } from './throne.ts';

type Im = Phaser.GameObjects.Image;
const F = L.floor, HP = 30, HOT = 9, HELD = 1, OPEN = 3.4, LEFT = L.back + 24, RIGHT = 2030;
/** What each seal wants, as frames of the gear icons. */
const WANTS = [[1, 3], [4, 5], [2, 0], [1, 6]];

export class Throne extends Room {
  private clasp!: Im; private balls: Im[] = []; private ballT = [0, 0]; private pedal!: Im; private ring!: Im; private shutter!: HeldGate; private curtain!: Im; private eye!: Im; private lamps: Im[] = []; private doors!: Im; private altar!: Im; private crown!: Im;
  private claspLight!: Phaser.GameObjects.Light; private crownLight!: Phaser.GameObjects.Light; private rays!: Rays; private beams: Ray[] = []; private lit = 0; private heat = 0; private openFor = 0;
  private king!: Foe; private bolts!: Bolts; private hp = HP; private mind: 'sit' | 'rise' | 'pace' | 'tell' | 'charge' | 'leap' | 'throw' | 'rest' | 'dead' = 'sit'; private move: 'charge' | 'leap' | 'throw' = 'throw'; private t = 0; private left = 0; private poise = 0; private turned = false; 
  private waves: { x: number; dir: number; t: number }[] = []; private waveG!: Phaser.GameObjects.Graphics; private dawn = 0; private dusk = 0; private crownX: number = L.crown;
  private wearing = 0; private beat = 0; private idle = 0; private guise = ''; private court: Actor[] = []; private loom!: Phaser.GameObjects.Sprite; private child: Actor | null = null;
  /** The braziers: gold to begin with, out while he wakes, and his colour once he has. */
  private fires: { x: number; im: Phaser.GameObjects.Sprite; f: Flicker }[] = []; private met = false; private rage = 0; private panes: Im[] = []; private raised = 0; private swell: { x: number; dir: number }[] = []; private tall = 0; private kingLight!: Phaser.GameObjects.Light;

  constructor() { super(LEVEL); }

  protected build() {
    Object.assign(this, { balls: [], ballT: [0, 0], lamps: [], beams: [], lit: 0, heat: 0, openFor: 0, hp: HP, mind: 'sit', move: 'throw', t: 0, left: 0, poise: 0, turned: false, waves: [], dawn: 0, dusk: 0, crownX: L.crown, wearing: 0, beat: 0, idle: 0, guise: '', court: [], child: null, fires: [], met: false, rage: 0, panes: [], raised: 0, swell: [], tall: 0, drop: 'king' });
    const s = () => this.s;
    for (const x of [60, 200, 460, 600, 1150, 1330, 1510, 1690, 1840, 2040]) this.put('column_0', x, F, 3);
    for (const x of [320, 500, 1240, 1420, 1780]) this.add.sprite(x, 130, 'props', 'banner_0').setOrigin(0.5, 1).setDepth(3).setLighting(true).play('p-banner');
    this.panes = [this.put('rose_0', 1600, 140, 2, false), this.put('rose_0', L.throne, 124, 2, false)]; this.light(1600, 94, 220, 0x9a86ff, 1.8, 34); this.light(L.throne, 80, 190, 0xc08cff, 1.8, 34);
    this.fires = [180, 420, 610, 960, 1090, 1280, 1470, 1740, 1850].map((x) => ({ x, im: this.add.sprite(x, F, 'props', 'brazier_0').setOrigin(0.5, 1).setDepth(5).play({ key: 'p-brazier', startFrame: x % 6 }), f: this.flicker(this.light(x, F - 44, 140, 0xffa648, 2, 26)) }));
    L.tablets.forEach((p, i) => { this.put('tablet_0', p.x, p.y, 4); WANTS[i].forEach((k, j) => this.add.image(p.x - 17 + j * 34, p.y - 17, 'ui', `icon_${k}`).setDepth(5).setAlpha(0.85)); });
    this.clasp = this.put('ironseal_0', L.clasp.x, L.clasp.y + 23, 5); this.claspLight = this.light(L.clasp.x, L.clasp.y, 90, 0xff7a30, 0, 18);
    L.orbs.forEach((x) => this.balls.push(this.put('orb_0', x, F, 6)));
    this.pedal = this.put('pedal_0', L.pedal, F, 6); this.ring = this.put('ringpull_0', L.ring.x, L.ring.y + 19, 5); this.shutter = { im: this.put('ringdoor_0', L.ring.x, L.ring.y + 14, 6), id: 'none', x: L.ring.x, k: 0, late: 0 };
    this.curtain = this.put('curtain_0', L.curtain, 150, 5); this.eye = this.put('crystal_0', L.eye.x, L.eye.y + 15, 6, false);
    for (let i = 0; i < 4; i++) this.lamps.push(this.put('seal_0', 882, 60 + i * 22, 9, false)); this.doors = this.put('greatdoor_0', L.doors, F, 8); this.block('doors', L.doors - 11, F - 96, 22, 96);
    this.altar = this.put('altar_0', L.altar, F, 6); this.light(L.altar, F - 50, 110, 0xffe6ae, 1.1, 24);
    this.put('throne_0', L.throne, F, 5); this.crown = this.put('crown_0', L.crown, F, 21).setVisible(false); this.crownLight = this.light(L.crown, F - 14, 80, 0xb48cf0, 0, 18);
    this.waveG = this.add.graphics().setDepth(27).setBlendMode(Phaser.BlendModes.ADD); this.rays = new Rays(this); this.bolts = new Bolts(this, 10);
    this.kingLight = this.light(L.throne, F - 46, 96, 0xb060ff, 0, 20);
    this.king = new Foe(this, 'hollow', L.throne, F, this.meta.anims);
    // The thing in the crown, once you start to listen to it.
    this.loom = this.add.sprite(0, F + 8, 'hero-hollow', 0).setOrigin(46 / 112, 72 / 80).setScale(3).setDepth(16).setTint(0x7038c0).setAlpha(0);

    this.things = [
      { id: 'heat', at: () => [L.clasp.x, L.clasp.y], r: 26, live: () => !s().clasp, burn: () => { if (!this.machine.send('burn:clasp')) this.heat = HOT; } },
      { id: 'clasp', at: () => [L.clasp.x, L.clasp.y + 18], r: 34, live: () => !s().clasp, smash: () => { if (!this.machine.send('hit:clasp')) { audio.play('clink'); this.say('It\'s cold.'); } } },
      ...L.orbs.map((x, i): Thing => ({ id: `ball${i}`, at: () => [x, F - 32], r: 15, live: () => !s().orbs, ends: true, zap: () => { this.ballT[i] = HELD; this.balls[i].setFrame('orb_1'); this.machine.send(`zap:${i}`); } })),
      { id: 'ring', at: () => [L.ring.x, L.ring.y + 2], r: 16, live: () => !s().ring && this.shutter.k > 0.5, pull: { seconds: 0.45, show: () => {}, done: () => this.machine.send('pull:ring') } },
      { id: 'curtain', at: () => [L.curtain, 134], r: 36, live: () => !s().curtain, burn: () => this.machine.send('burn:curtain') },
      { id: 'eye', at: () => [L.eye.x, L.eye.y], r: 15, live: () => !!s().curtain && !s().light, shine: true },
      { id: 'king', at: () => [this.king.x, this.king.y - 22], r: 16, live: () => this.fighting, cut: (n) => this.wound(n) },
      { id: 'crown', at: () => [this.crownX, F - 8], r: 14, live: () => !!s().king && !s().out && this.crown.visible, cut: () => this.machine.send('hit:crown') },
    ];
    this.uses = [
      { id: 'altar', x: L.altar, y: F - 88, live: () => !!s().doors && !s().dawn, act: () => this.machine.send('take:dawn') },
    ];
  }
  private get fighting() { return !!this.s.fight && !['sit', 'rise', 'dead'].includes(this.mind); }
  protected sheet() { return this.guise || super.sheet(); }

  protected sync() {
    this.machine.send('cooled'); this.machine.send('fade:0'); this.machine.send('fade:1'); this.machine.send('shut'); this.machine.send('downed');
    const s = this.s;
    this.clasp.setFrame(s.clasp ? 'ironseal_3' : s.blows ? 'ironseal_2' : 'ironseal_0'); if (s.ring) this.ring.setFrame('ringpull_1'); if (s.curtain) this.curtain.setFrame('curtain_1').setLighting(false); if (s.light) this.eye.setFrame('crystal_1');
    SEALS.forEach((k, i) => this.lamps[i].setFrame(s[k] ? 'seal_1' : 'seal_0'));
    if (s.doors) this.setGate(this.doors, 'doors', 1);
    if (s.dawn) this.altar.setFrame('altar_1');
    if (s.king) { this.king.hidden = true; this.mind = 'dead'; this.dropCrown(L.crown, true); }
    this.king.pose = ['rise', 0];
    this.court = [1230, 1420, 1780, 1870].map((x) => this.cast('empty', x, F, [{ for: 9e9, pose: s.king ? ['kneel', 3] : 'idle', face: 1 }], { stay: true, depth: 6 }));
    if (s.king) this.body.put(1540, F); else if (s.dawn) this.body.put(1150, F); else if (s.doors) this.body.put(940, F); else this.body.put(...LEVEL.start);
    audio.setLayer(s.dawn ? 2 : 1);
  }

  protected look() {
    const b = this.body, x = this.fighting ? b.x + Phaser.Math.Clamp(this.king.x - b.x, -120, 120) * 0.6 : b.x + this.facing * 24;
    return { x, y: F - 60 };
  }
  protected lesson(): Tip[] {
    const t = this.taught, s = this.s, b = this.body;
    if (this.nearCrown) return [{ ...this.view(this.crownX, F - 30), keys: ['Hold E'] }];
    if (s.dawn && !s.king && !t.has('slash')) return this.overHead(this.useKey());
    if (s.dawn && !s.king && !t.has('burst') && !this.fighting) return this.charge < 0.7 ? this.overHead(this.keys.autoAim ? 'Hold F' : 'Hold') : [];
    if (!s.ring && Math.abs(b.x - L.pedal) < 24 && this.openFor <= 0) return this.overHead('Space', 'S');
    return [];
  }

  private seal(i: number, x: number, y: number) {
    audio.play('light'); audio.play('bolts'); this.trauma.add(0.4); this.flash(x, y, 4, 0xffe0a0); this.embers.explode(24, x, y);
    this.time.delayedCall(420, () => { this.lamps[i].setFrame('seal_1'); audio.play('charged'); });
  }
  protected react(e: string) {
    const [what, arg] = e.split(':');
    if (e === 'hot') { this.heat = HOT; audio.play('burn'); this.embers.explode(20, L.clasp.x, L.clasp.y); this.clasp.setFrame(this.s.blows ? 'ironseal_2' : 'ironseal_1'); } else if (e === 'cold') { if (this.mode === 'play') audio.play('hiss'); this.clasp.setFrame(this.s.blows ? 'ironseal_2' : 'ironseal_0'); } else if (e === 'bent') { audio.play('clash'); this.clasp.setFrame('ironseal_2'); this.sparks.explode(30, L.clasp.x, L.clasp.y); } else if (what === 'charged') audio.play('charged');
    else if (what === 'faded') this.balls[Number(arg)].setFrame('orb_0');
    else if (what === 'seal') {
      const i = Number(arg);
      if (i === 0) { audio.play('clash'); this.clasp.setFrame('ironseal_3'); this.chips.explode(16, L.clasp.x, L.clasp.y); this.seal(0, L.clasp.x, L.clasp.y); } else if (i === 1) { this.seal(1, this.body.x, 150); this.arc([L.orbs[0], F - 32], [L.orbs[1], F - 32], 0.5); this.arc([L.orbs[0], F - 32], [L.orbs[1], F - 32], 0.4); this.dismiss(); } else if (i === 2) { this.ring.setFrame('ringpull_1'); this.seal(2, L.ring.x, L.ring.y); } else { this.eye.setFrame('crystal_1'); this.seal(3, L.eye.x, L.eye.y); }
    } else if (e === 'lifted') { this.openFor = OPEN; this.pedal.setFrame('pedal_1'); audio.play('clunk'); } else if (e === 'shut') this.pedal.setFrame('pedal_0');
    else if (e === 'curtain') { audio.play('burn'); this.flash(L.curtain, 110, 5, 0xffe0a0); this.hud.flash(0.25); this.trauma.add(0.25); for (let i = 0; i < 6; i++) this.embers.explode(9, L.curtain + Phaser.Math.Between(-22, 22), 60 + i * 15); this.curtain.setFrame('curtain_1').setLighting(false); } else if (e === 'doors') {
      this.time.delayedCall(1000, () => { this.trauma.add(0.6); audio.play('bolts'); this.raise(this.doors, 'doors', 1300); this.dismiss(true); audio.setLayer(2); });
    } else if (e === 'dawn') {
      this.altar.setFrame('altar_1'); audio.play('burst'); this.hud.flash(0.8); this.trauma.add(0.8); this.flash(L.altar, F - 40, 6, 0xffe9a0); this.embers.explode(80, L.altar, F - 40); this.halo(L.altar, F - 40);
      this.time.delayedCall(300, () => this.don(undefined, true));
    } else if (e === 'fight') { this.block('back', L.back, 32, 14, 192); this.wake(); } else if (e === 'downed') {
      this.light2(0xffa648, true); this.rage = this.raised = 0; this.swell = []; this.dusk = 0;
      this.mind = 'sit'; this.turned = false; this.hp = HP; this.waves = []; this.bolts.clear(); this.hearts = null; this.king.put(L.throne); this.king.pose = ['rise', 0]; this.king.facing = -1; this.unblock('back');
      if (this.mode !== 'play') return;
      this.hud.health(null); this.hud.boss(null); audio.song(); audio.setLayer(2); this.respawn(L.back + 40, F);
    } else if (e === 'fallen') {
      const x = Phaser.Math.Clamp(this.king.x, LEFT + 40, RIGHT - 40);
      this.mind = 'dead'; this.waves = []; this.bolts.clear(); this.hearts = null; this.hud.health(null); this.hud.boss(null); audio.song(); audio.setLayer(0); audio.play('burst'); audio.play('shatter'); this.hold = 0.3; this.trauma.add(1); this.hud.flash(0.9); this.halo(x, F - 24);
      this.king.vx = 0; this.king.pose = ['rise', 1]; this.unblock('back'); this.rage = this.raised = 0; this.light2(0xffa648, true); this.court.forEach((q) => q.play([{ pose: ['kneel', 3], for: 9e9 }]));
      this.recall(x);
    } else if (e === 'cracked') {
      const n = this.s.crack as number; audio.play('clash'); audio.play('dark'); audio.play('theme', n + 1); this.crown.setFrame(`crown_${n}`); this.trauma.add(0.6); this.hud.flash(0.4); this.sparks.explode(26, this.crownX, F - 8);
      // Each blow lets something out: what it made of him, and what it took.
      this.vision(n === 1 ? 2 : 1); this.sayFrom(n === 1 ? 'Don\'t.' : 'We can talk about this.', () => [this.crownX, F - 58]);
    } else if (e === 'ending:broke') this.broke(); else if (e === 'ending:wore') this.wore();
  }
  /** One of the windows from the gallery, there and gone. */
  private vision(i: number) {
    const im = this.add.image(240, 128, 'props', `saga_${i}`).setScrollFactor(0).setScale(2).setDepth(40).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: im, alpha: 0.8, scale: 2.15, duration: 260, yoyo: true, hold: 520, onComplete: () => im.destroy() });
  }

  /** What the armour was, who it belonged to, and which way he went. No words: he takes the crown off, sheds the lot, and stops where you're standing. */
  private recall(x: number) {
    const spot = L.crown - 60; let him: Actor | null = null;
    const note = (i: number) => () => { if (this.skipping) return; audio.play('theme', i); if (him) { this.embers.explode(16, him.x, F - 24); this.puff(him.x, F - 18); } };
    const down: Beat[] = [
      { for: 1.1, face: -1 }, { pose: ['reach', 2], for: 1.1, run: note(0) }, { wear: 'aegis_none', for: 0.7, run: note(1) }, { go: 1850 }, { wear: 'plate_none', for: 0.35, run: note(2) }, { go: 1760 }, { wear: 'mail_none', for: 0.35, run: note(3) }, { go: 1670 }, { wear: 'prisoner', for: 0.6, run: note(4) }, { go: spot, speed: 40 }, { for: 0.4, face: 1 },
    ];
    this.cut([
      ...Array.from({ length: 8 }, (_, i): [number, () => void] => [0.5 + i * 0.12, () => { this.puff(x + Phaser.Math.Between(-14, 14), F - Phaser.Math.Between(4, 40)); this.embers.explode(8, x, F - 20); }]),
      [1.5, () => { this.king.hidden = true; this.dropCrown(x); }], [2.9, () => { if (!this.skipping) this.cameras.main.fadeOut(260, 7, 6, 13); }],
      [3.3, () => { this.body.put(spot, F); this.was = { x: spot, y: F }; this.facing = 1; this.posed = 'idle'; this.dropCrown(L.crown, true); this.cameras.main.fadeIn(400, 7, 6, 13); if (!this.skipping) him = this.cast('dawn', L.throne - 6, F, down, { ghost: 'gold' }); }],
      // He stops exactly where you are, and there is only one of you.
      [18.4, () => { if (!this.skipping) { audio.play('theme', 5); this.flash(spot, F - 24, 5, 0xffe0a0); this.embers.explode(50, spot, F - 22); } this.posed = ['kneel', 3]; }], [19.6, () => { this.posed = ['kneel', 0]; }], [20, () => { this.posed = 'idle'; }], [20.4, () => {}],
    ], { eye: () => ({ x: him && !him.done ? him.x - 20 : this.body.x < x ? x - 40 : x, y: F - 60 }), end: () => {
      this.king.hidden = true; if (Math.abs(this.crownX - L.crown) > 1) this.dropCrown(L.crown, true); this.body.put(spot, F); this.facing = 1; if (him) him.destroy(); this.actors = this.actors.filter((a) => a !== him);
      this.sayFrom('Go on. Put me on.', () => [this.crownX, F - 58]);
    } });
  }

  private broke() {
    this.crown.setFrame('crown_3'); audio.play('shatter'); audio.play('burst'); this.hold = 0.25; this.trauma.add(1); this.hud.flash(1); this.halo(this.crownX, F - 10); this.flash(this.crownX, F - 20, 7, 0xffe9a0); this.dawn = 0.01; this.wearing = 0;
    this.cut([
      ...[0, 1, 2, 3].map((i): [number, () => void] => [1.4 + i * 0.5, () => audio.play('dawnnote', i)]),
      // Whoever was in those suits can get up now.
      [2, () => { this.court.forEach((a, i) => { this.embers.explode(14, a.x, F - 20); a.play([{ wear: 'guard', pose: ['kneel', 3], for: 0.5 + i * 0.2 }, { pose: ['kneel', 1], for: 0.3 }, { pose: ['kneel', 0], for: 0.3 }, { for: 9e9 }]); }); }],
      [5.8, () => {}],
    ], { end: () => this.finish(1300, { to: ROAD, walk: -1 }) });
  }

  private wore() {
    const at = this.body.x; this.crown.setVisible(false); audio.play('claim'); audio.play('dark'); audio.play('thunder'); this.trauma.add(0.9); this.hud.flash(0.5); this.flash(at, F - 30, 6, 0xb48cf0); this.dusk = Math.max(this.dusk, 0.3); this.guise = 'hollow'; this.act = '';
    if (this.child) this.child.play([{ pose: 'back', for: 0.8 }, { go: at - 220, speed: 120 }]);
    const walk = Math.max(0.1, (L.throne - at) / 110), sit = 2.2 + walk;
    this.cut([
      [0, () => { this.posed = ['rise', 3]; }], [0.5, () => { this.posed = 'idle'; audio.play('darkend'); }], [1.1, () => { if (!this.skipping) this.sayFrom('There we are.', () => [this.body.x, F - 50]); }], [2.2, () => { this.posed = null; this.stroll = 1; }],
      [sit, () => { this.stroll = 0; this.body.put(L.throne, F); this.facing = -1; this.posed = ['rise', 4]; }], [sit + 2, () => { if (!this.skipping) this.cameras.main.fadeOut(900, 7, 6, 13); }],
      // Years of it.
      [sit + 3.4, () => {
        for (const [f, x, y, d] of [['webwall_0', 1860, F, 17], ['webwall_0', 2010, F, 17], ['web_0', 1920, 90, 17], ['web_0', 1964, 84, 17], ['heap_0', 1800, F + 1, 7], ['skeleton_0', 1740, F, 7]] as const) this.put(f, x, y, d);
        this.dusk = 1; this.cameras.main.fadeIn(900, 7, 6, 13); audio.play('drip');
      }],
      // One clear night.
      [sit + 6, () => { this.posed = ['reach', 2]; audio.play('theme', 0); this.light(L.throne, F - 50, 110, 0xaecbff, 1.8, 26); }], [sit + 7.1, () => { this.guise = 'dawn'; this.dropCrown(L.throne + 24); this.trauma.add(0.3); audio.play('theme', 1); this.flash(L.throne, F - 30, 3, 0xffe0a0); }],
      [sit + 8.2, () => { this.posed = null; this.stroll = -1; audio.play('theme', 2); }], ...['aegis_none', 'plate_none', 'mail_none'].map((g, i): [number, () => void] => [sit + 8.9 + i * 0.6, () => { this.guise = g; this.embers.explode(14, this.body.x, F - 22); audio.play('theme', 3 + i); }]),
      [sit + 10.6, () => {}],
    ], { eye: () => ({ x: this.body.x, y: F - 60 }), end: () => { this.guise = 'mail_none'; this.finish(1300, { to: CELL, walk: -1 }); } });
  }
  private get nearCrown() { return !!this.s.king && !this.s.out && this.crown.visible && Math.abs(this.body.x - this.crownX) < 20 && this.body.grounded; }
  /** Nobody puts it on by accident. It takes three seconds of holding on, and everything in the room tells you to let go. */
  private tempt(awake: boolean) {
    const s = this.s, near = this.nearCrown, on = awake && near && this.keys.down('interact') && !this.act, was = this.wearing;
    if (!s.king || s.out) return;
    this.wearing = Math.max(0, Math.min(1, this.wearing + (on ? STEP / 3.2 : -STEP / 0.9))); const k = this.wearing;
    this.posed = k > 0.02 && on ? ['kneel', Math.min(3, Math.floor(k * 9))] : null; if (on) this.body.vx = 0;
    if (on && (this.beat -= STEP) <= 0) { this.beat = 0.95 - k * 0.5; audio.play('heart'); this.trauma.add(0.1 + k * 0.25); }
    if (on && Math.random() < k) this.drops.emitParticleAt(this.crownX + Phaser.Math.Between(-20, 20), F - 6, 1);
    if (k > 0.22 && was <= 0.22 && on && (!this.child || this.child.done)) { audio.play('giggle'); this.child = this.cast('child', this.crownX + 150, F, [{ go: this.crownX + 26, speed: 130 }, { pose: 'up', for: 9e9, face: -1 }], { ghost: 'gold', stay: true }); }
    if (this.child && !this.child.done && k <= 0 && was > 0) { audio.play('theme', 2); this.child.play([{ for: 0.6, face: -1 }, { go: this.crownX + 90, speed: 60 }]); }
    this.dusk = k * 0.8; if (k >= 1) this.machine.send('wear:crown');
    // Leave it a while and someone shows you the other way.
    this.idle = near || Math.abs(this.body.x - this.crownX) < 90 ? this.idle + STEP : 0;
    if (awake && !on && this.idle > 6 && !s.crack) { this.idle = -8; audio.play('theme', 3); this.cast('dawn', this.crownX + 34, F, [{ for: 0.5, face: -1 }, { pose: 'attack', for: 0.5 }, { for: 0.4 }, { pose: 'attack', for: 0.5 }, { for: 0.5 }], { ghost: 'gold' }); }
  }
  private halo(x: number, y: number, tint = 0xffffff) { const s = this.add.sprite(x, y, 'fx', 'sunburst_0').setTint(tint).setDepth(17).setScale(2).setAlpha(0.92).play('sunburst'); s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy()); }
  private dropCrown(x: number, quiet = false) {
    this.crownX = x; this.crown.setX(x).setVisible(true).setFrame(`crown_${Math.min(2, this.s.crack as number)}`);
    if (!quiet) { audio.play('clink'); this.crown.setY(F - 40); this.tweens.add({ targets: this.crown, y: F, duration: 700, ease: 'Bounce.easeOut' }); }
  }
  protected downed() { this.machine.send('downed'); }

  // ---------------------------------------------------------------- the king
  /** Every fire in the room, from the throne outwards. */
  private light2(color: number, now = false) {
    const cold = color !== 0xffa648;
    for (const q of this.fires) this.time.delayedCall(now ? 0 : Math.abs(q.x - this.king.x) * 0.7, () => { q.f.light.setColor(color); q.f.base = cold ? 2.5 : 2; q.im.setAlpha(1).clearTint().play(cold ? 'p-coldfire' : 'p-brazier', true); if (!now) { audio.play('fire'); this.drops.explode(6, q.x, F - 44); } });
  }
  private douse(q: Throne['fires'][number]) { q.f.base = 0; q.im.setTint(0x2a2438).setAlpha(0.55); if (this.skipping) return; audio.play('snuff'); this.puff(q.x, F - 48); }
  /** He puts the sword into the floor, and the room goes with it. */
  private slam(big: number) {
    const k = this.king; k.pose = ['attack', 4]; this.dusk = 0; audio.song(this.drop); this.swell = [{ x: k.x, dir: -1 }, { x: k.x, dir: 1 }];
    for (const n of ['boom', 'burst', 'clash', 'shatter', 'thunder']) audio.play(n);
    this.hold = 0.14; this.trauma.add(1); this.hud.flash(0.9); this.halo(k.x, F - 24, big > 1 ? 0xff80d8 : 0xb070ff); this.flash(k.x, F - 30, 7, 0xd090ff); this.sparks.explode(90, k.x - 14, F - 6); this.dust.explode(60, k.x, F); this.chips.explode(40, k.x, F - 6); this.light2(big > 1 ? 0xff50c0 : 0xb060ff);
    for (const w of this.panes) {
      w.setTint(big > 1 ? 0x54447a : 0x9484b4); // what's left of the glass
      const p = this.add.particles(0, 0, 'props', { frame: ['shard_0', 'shard_1', 'shard_2'], emitting: false, lifespan: 1700, speedX: { min: -190, max: 190 }, speedY: { min: -140, max: 60 }, gravityY: 420, rotate: { min: 0, max: 360 }, tint: [0xffffff, 0xc89aff, 0xff9ae0], alpha: { values: [1, 1, 0] }, ...this.loose } as never).setDepth(31);
      p.explode(26 * big, w.x, w.y - 46); this.time.delayedCall(1900, () => p.destroy());
    }
  }
  /** The fires go out one by one, the suits go down on one knee, and he gets up. The music and the picture are counted together: 2.857 seconds to the bar. */
  private wake() {
    const k = this.king, b = this.body, again = this.met, B = 20 / 7, x0 = b.x, glide = (t: number) => { const u = Phaser.Math.Clamp(t, 0, 1); return u * u * (3 - 2 * u); };
    this.met = true; this.mind = 'rise'; b.vx = 0; this.facing = 1; audio.setLayer(0); audio.song('wake', again ? 3 : 0); let clock = 0; const from = this.clock;
    const near = this.fires.filter((q) => q.x > L.back).sort((p, q) => p.x - q.x), out = (n: number) => () => this.douse(near[n]);
    const last: [number, () => void][] = [
      // Whatever is wearing him stands up as well.
      [0, () => { k.pose = ['attack', 0]; this.raised = 1; audio.play('loom'); this.trauma.add(0.6); }], [B * 0.45, () => { k.pose = ['attack', 1]; audio.play('inhale'); }], [B * 0.62, () => { k.pose = ['attack', 2]; }], [B, () => this.slam(1)], [B + 0.9, () => {}],
    ], T = B * 3;
    const first: [number, () => void][] = [
      [0.05, () => { audio.play('clang'); this.trauma.add(0.35); this.dusk = 0.15; }], ...near.map((_, n): [number, () => void] => [0.5 + n * 0.5, () => { out(n)(); this.dusk = 0.15 + ((n + 1) / near.length) * 0.65; }]),
      // One flash, and you can see who's in the chair.
      [B, () => { audio.play('thunder'); this.hud.flash(0.55); this.trauma.add(0.4); this.flash(L.throne, F - 60, 6, 0xc8b0ff); }],
      ...this.court.map((q, n): [number, () => void] => [B + 0.5 + n * 0.42, () => { audio.play('kneel'); this.flash(q.x, F - 34, 3.2, 0xa070ff); q.play([{ pose: ['kneel', 1], for: 0.2, face: q.x < L.throne ? 1 : -1 }, { pose: ['kneel', 3], for: 9e9 }]); this.trauma.add(0.12); }]),
      [B * 1.85, () => { k.pose = ['rise', 1]; audio.play('dark'); this.flash(L.throne, F - 40, 3, 0xb060ff); }], [B * 2, () => { if (!this.skipping) this.sayFrom('You\'re in my chair.', () => [k.x, F - 52]); }],
      ...[2, 3, 4, 5].map((f, n): [number, () => void] => [B * 2.3 + n * 0.42, () => { k.pose = ['rise', f]; audio.play('kneel'); this.trauma.add(0.16 + n * 0.06); this.dust.explode(10, k.x, F); }]),
    ];
    const short: [number, () => void][] = [[0, () => { near.forEach((q) => this.douse(q)); this.dusk = 0.8; this.court.forEach((q) => q.play([{ pose: ['kneel', 3], for: 9e9 }])); k.pose = ['rise', 5]; }]];
    this.cut([...(again ? short : first), ...last.map(([t, f]): [number, () => void] => [t + (again ? 0.05 : T), f])], {
      eye: () => { clock = this.clock - from; return { x: again ? L.throne - 110 : Phaser.Math.Linear(x0 + 24, L.throne - 96, glide((clock - 0.9) / 2.6)) - 14 * glide((clock - T) / B), y: F - 60 }; },
      end: () => { this.dusk = 0; if (audio.playing !== 'king') audio.song('king'); this.raised = 0; k.pose = 'idle'; this.heal(); this.fill(); this.lastBlow = 'none'; this.mind = 'pace'; this.t = -0.3; },
    });
    this.drop = 'king';
  }
  /** Which piece comes in when the sword hits the floor. */
  private drop: 'king' | 'king2' = 'king';
  private fill() { this.tweens.addCounter({ from: 0.02, to: this.hp / HP, duration: 700, ease: 'Cubic.easeOut', onUpdate: (q) => { if (this.fighting) this.hud.boss(q.getValue(), { king: true }); } }); }
  /** Halfway down he loses his temper, once. Everything stops, and then it doesn't. */
  private snap() {
    const k = this.king; this.turned = true; this.drop = 'king2'; k.vx = 0; this.waves = []; this.bolts.clear(); audio.song(); this.mind = 'rise';
    this.cut([
      [0, () => { k.pose = ['pull', 3]; this.dusk = 0.6; audio.play('heart'); this.fires.forEach((q) => { q.f.base = 0.5; }); }], [0.7, () => audio.play('heart')], [1, () => { if (!this.skipping) this.sayFrom('Enough.', () => [k.x, F - 52]); }], [1.3, () => { audio.play('heart'); k.pose = 'idle'; }],
      [1.6, () => { this.raised = 1; this.rage = 1; audio.play('loom'); audio.play('inhale'); this.trauma.add(0.6); k.pose = ['attack', 0]; }], [2.3, () => { k.pose = ['attack', 2]; this.trauma.add(0.4); }],
      [2.9, () => { this.slam(2); const d = Math.sign(this.body.x - k.x) || -1; this.body.vx = d * 260; this.stun = 0.4; this.facing = -d; }], [3.7, () => {}],
    ], { eye: () => ({ x: k.x + Phaser.Math.Clamp(this.body.x - k.x, -120, 120) * 0.4, y: F - 60 }), end: () => {
      this.dusk = 0; if (audio.playing !== 'king2') audio.song('king2'); this.hud.boss(this.hp / HP, { king: true }); this.lastBlow = 'none'; this.move = 'throw'; this.left = 7; k.vx = 0; audio.play('gather'); this.mind = 'tell'; this.t = 0;
    } });
  }
  private wound(n: number) {
    this.hp = Math.max(0, this.hp - n); this.hud.boss(this.hp / HP, { king: true }); audio.play('clash'); this.flash(this.king.x, this.king.y - 24, 3, 0xd0a0ff); this.king.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL); this.time.delayedCall(70, () => this.king.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
    // A big hit knocks him off his stride, but not twice in a row.
    if (n > 1 && this.poise <= 0 && this.mind !== 'leap' && this.mind !== 'charge') { this.poise = 6; this.mind = 'rest'; this.t = 0.4; this.king.vx = Math.sign(this.king.x - this.body.x) * 60; this.king.pose = ['pull', 3]; }
    if (this.hp <= 0) this.machine.send('fallen');
  }
  protected swung(x: number, y: number, r: number) {
    let any = false;
    for (const q of this.bolts.all) if (q.on && !q.mine && Math.hypot(q.x - x, q.y - y) < r + 14) { this.bolts.turn(q, Math.atan2(this.king.y - 24 - q.y, this.king.x - q.x)); audio.play('parry'); any = true; }
    return any;
  }
  private think() {
    const k = this.king, b = this.body, angry = this.hp <= HP / 2, d = b.x - k.x, slow = angry ? 0.75 : 1;
    this.t += STEP; this.poise -= STEP;
    const to = (m: Throne['mind']) => { this.mind = m; this.t = 0; };
    if (this.mind !== 'charge' && this.mind !== 'leap') k.facing = Math.sign(d) || 1;
    if (this.mind === 'pace') {
      k.vx = Math.abs(d) > 110 ? Math.sign(d) * 74 : Math.abs(d) < 60 ? -Math.sign(d) * 50 : 0; k.pose = k.vx ? 'run' : 'idle';
      if (this.t > 0.8 * slow) {
        // He answers with whatever you did last.
        // Halfway down he loses his temper, once.
        if (angry && !this.turned) { this.snap(); return; }
        this.move = this.lastBlow === 'slash' ? 'charge' : this.lastBlow === 'burst' ? 'leap' : 'throw'; this.lastBlow = 'none'; k.vx = 0; this.left = angry ? 4 : 3; audio.play('gather'); to('tell');
      }
    } else if (this.mind === 'tell') {
      k.pose = this.move === 'leap' ? ['pull', 3] : ['attack', 2]; const a = Math.random() * 6.3; this.drops.emitParticleAt(k.x + Math.cos(a) * 20, F - 26 + Math.sin(a) * 20, Math.random() < 0.4 ? 1 : 0);
      if (this.t > (this.move === 'throw' ? 0.6 : 0.7) * slow) { if (this.move === 'charge') { k.vx = k.facing * 330; audio.play('swing'); } else if (this.move === 'leap') { k.vy = -340; k.vx = Phaser.Math.Clamp(d * 1.3, -190, 190); audio.play('jump'); } to(this.move); }
    } else if (this.mind === 'charge') {
      k.pose = ['attack', 4]; this.dust.emitParticleAt(k.x, F, 1);
      if (Math.abs(b.x - k.x) < 26 && b.y > F - 24) this.hurt(k.x);
      if (this.t > 0.62) { k.vx = 0; to('rest'); }
    } else if (this.mind === 'leap') {
      k.pose = ['attack', k.vy < 0 ? 1 : 4];
      if (this.t > 0.1 && k.grounded) {
        k.vx = 0; audio.play('slam'); audio.play('boom'); this.trauma.add(0.7); this.hold = 0.05; this.dust.explode(30, k.x, F);
        this.waves.push({ x: k.x, dir: 1, t: 1.3 }, { x: k.x, dir: -1, t: 1.3 }); if (Math.abs(b.x - k.x) < 24 && b.y > F - 24) this.hurt(k.x); to('rest');
      }
    } else if (this.mind === 'throw') {
      k.pose = ['attack', this.t < 0.12 ? 4 : 2];
      if (this.left > 0 && this.t > 0.34 * slow) { this.t = 0; this.left--; const y = F - 26, dy = b.y - 20 - y, n = Math.hypot(d, dy) || 1; audio.play('dark'); this.bolts.fire(k.x + k.facing * 18, y, (d / n) * 215, (dy / n) * 215); } else if (!this.left && this.t > 0.3) to('rest');
    } else if (this.mind === 'rest') { if (this.t < 0.1) k.pose = ['pull', 0]; if (this.t > 0.6) k.vx = 0; if (this.t > 1.15 * slow) to('pace'); }
    k.x = Phaser.Math.Clamp(k.x, LEFT, RIGHT);
  }

  protected tick(awake: boolean) {
    const s = this.s, b = this.body;
    if (s.hot && (this.heat -= STEP) <= 0) this.machine.send('cooled');
    this.ballT.forEach((t, i) => { if (t > 0 && (this.ballT[i] = t - STEP) <= 0) { this.balls[i].setFrame('orb_0'); this.machine.send(`fade:${i}`); } });
    if (awake && b.slammed && Math.abs(b.x - L.pedal) < 22) { if (!this.machine.send('stomp')) this.openFor = OPEN; }
    if (s.lifted && !s.ring && (this.openFor -= STEP) <= 0) this.machine.send('shut');
    this.shutter.k = Phaser.Math.Clamp(this.shutter.k + ((s.lifted && !s.ring && this.openFor > 0) || s.ring ? 4 : -3) * STEP, 0, 1); this.setGate(this.shutter.im, '', this.shutter.k);
    this.beams = s.curtain ? [trace(L.sun.x, L.sun.y, Math.PI / 2, { shields: this.shields(), targets: [{ id: 'eye', ...L.eye, r: 12 }], solids: this.world.solids })] : [];
    const on = this.beams.some((r) => r.hit === 'eye'); if (on && !this.lit) audio.play('charged'); this.lit = on ? this.lit + STEP : 0; if (this.lit > 0.25) this.machine.send('light:eye');
    if (awake && s.dawn && !s.king && !s.fight && b.x > L.start) this.machine.send('begin');
    this.tempt(awake);
    if (this.mind !== 'sit' && this.mind !== 'dead' && this.mind !== 'rise' && awake) this.think();
    this.king.step();
    for (const w of this.waves) { w.x += w.dir * 205 * STEP; w.t -= STEP; if (Math.random() < 0.5) this.dust.emitParticleAt(w.x, F, 1); if (Math.abs(w.x - b.x) < 9 && b.y > F - 12) this.hurt(w.x - w.dir * 20); }
    this.waves = this.waves.filter((w) => w.t > 0 && w.x > L.back && w.x < L.edge);
    for (const w of this.swell) { w.x += w.dir * 420 * STEP; this.dust.emitParticleAt(w.x, F, 1); }
    this.swell = this.swell.filter((w) => w.x > L.back && w.x < L.edge);
    if (this.raised) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.3, r = 60; this.embers.emitParticleAt(this.king.x + Math.cos(a) * r, F - 30 + Math.sin(a) * r * 0.7, 1); }
    this.bolts.step((q) => {
      if (q.x < L.back || q.x > L.edge || q.y < 30 || q.y > F) { this.sparks.explode(4, q.x, q.y); q.on = false; return; }
      if (q.mine) { if (this.fighting && Math.abs(q.x - this.king.x) < 18 && Math.abs(q.y - this.king.y + 24) < 30) { q.on = false; this.sparks.explode(18, q.x, q.y); this.trauma.add(0.35); this.wound(2); } return; }
      if (Math.abs(q.x - b.x) < 13 && Math.abs(q.y - b.y + 20) < 22 && this.hurt(q.x)) q.on = false;
    });
    if (this.dawn) this.dawn = Math.min(1, this.dawn + STEP / 3); if (this.dusk && s.out) this.dusk = Math.min(1, this.dusk + STEP / 3);
    if (this.dawn && Math.random() < 0.4) this.embers.emitParticleAt(this.trauma.x + Math.random() * 480, 200, 1);
    if (s.king && !s.out && this.crown.visible && Math.random() < 0.08) this.drops.emitParticleAt(this.crownX, F - 14, 1);
  }

  protected frame(alpha: number) {
    const s = this.s, g = this.waveG.clear();
    this.rays.draw(this.beams, this.clock);
    this.claspLight.intensity = s.hot ? 2.2 * Math.min(1, this.heat / 3) : 0;
    this.crownLight.setPosition(this.crownX, F - 14); this.crownLight.intensity = s.king && !s.out ? 1.6 + 0.4 * Math.sin(this.clock * 3) : 0;
    for (const w of this.waves) { const h = 12 + Math.sin(this.clock * 30) * 2; g.fillStyle(0x7038a0, 0.6).fillTriangle(w.x - 11, F, w.x + 11, F, w.x + w.dir * 5, F - h - 6).fillStyle(0xdca4f8, 0.8).fillTriangle(w.x - 6, F, w.x + 6, F, w.x + w.dir * 3, F - h); }
    this.king.draw(alpha); this.bolts.draw(this.clock);
    // The thing in the crown stands behind whoever has it: him, and then you.
    this.tall += ((this.raised || (this.rage && this.fighting ? 0.45 : 0)) - this.tall) * 0.045;
    if (this.tall > 0.02 && !s.king) { const k = this.king, left = k.facing < 0; this.loom.setFlipX(left).setOrigin(left ? 1 - 46 / 112 : 46 / 112, 72 / 80).setPosition(Math.round(k.x - k.facing * 14), F + 8 + (1 - Math.min(1, this.tall * 1.2)) * 70).setAlpha(this.tall * 0.8).setFrame(Number(k.sprite.frame.name) || 0); } else this.loom.setFlipX(false).setOrigin(46 / 112, 72 / 80).setPosition(this.body.x - 10, F + 8 + (1 - this.wearing) * 60).setAlpha(this.wearing * 0.75).setFrame(Math.floor(this.clock * 5) % 6);
    this.kingLight.setPosition(this.king.x, this.king.y - 44); this.kingLight.intensity = s.king || this.mind === 'sit' ? (s.dawn && !s.king ? 0.8 : 0) : 1.5 + this.tall * 2 + 0.3 * Math.sin(this.clock * 6);
    for (const w of this.swell) { const h = 26 + Math.sin(this.clock * 34) * 5; g.fillStyle(0x9040d0, 0.55).fillTriangle(w.x - 20, F, w.x + 20, F, w.x + w.dir * 8, F - h - 10).fillStyle(0xf0c8ff, 0.85).fillTriangle(w.x - 9, F, w.x + 9, F, w.x + w.dir * 5, F - h); }
    const mix = (to: number, k: number) => { const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(LEVEL.ambient), Phaser.Display.Color.ValueToColor(to), 100, k * 100); return Phaser.Display.Color.GetColor(c.r, c.g, c.b); };
    if (this.dusk) for (const f of this.flickers) f.light.intensity *= 1 - this.dusk * 0.75; // the braziers gutter
    this.lights.setAmbientColor(this.dawn ? mix(0xffe2b0, this.dawn) : mix(0x1a1030, this.dusk));
  }
}
