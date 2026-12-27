import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { trace, type Ray } from '../entities/beam.ts';
import { STEP } from '../entities/body.ts';
import { Bolts, Foe } from '../entities/foe.ts';
import { Rays } from '../fx/rays.ts';
import type { Tip } from '../ui/overlay.ts';
import { LAYOUT as L, LEVEL, SHADE_HITS } from './keep.ts';
import { Room, type HeldGate } from './Room.ts';

type Im = Phaser.GameObjects.Image;
type Eye = keyof typeof L.eyes;
const F = L.floor, G = L.glass, LEFT = 1064, RIGHT = 1650;

export class Keep extends Room {
  private mirrors: Im[] = []; private cloth!: Im; private eyes!: Record<Eye, Im>; private lit: Record<Eye, number> = { case: 0, gate1: 0, gate2: 0 }; private case_!: Im; private gate1!: Im; private gate2!: HeldGate; private pane!: Im;
  private rays!: Rays; private beams: Ray[] = []; private twin!: Phaser.GameObjects.Sprite; private tint!: Phaser.GameObjects.Rectangle;
  private shade!: Foe; private bolts!: Bolts; private mind: 'off' | 'still' | 'move' | 'aim' | 'shoot' | 'gone' = 'off'; private t = 0; private shots = 0; private side = 1; private hum = 0;
  /** Where the reflection has got to on its own, once it stops being one. */
  private loner: { x: number; to: number; pose: [string, number] | 'run' | 'idle'; dark: boolean } | null = null; private past: { key: string; frame: string; flip: boolean; x: number; y: number }[] = []; private cracks!: Phaser.GameObjects.Graphics; private met = false; private thrown = false;

  constructor() { super(LEVEL); }

  protected build() {
    Object.assign(this, { mirrors: [], lit: { case: 0, gate1: 0, gate2: 0 }, beams: [], mind: 'off', t: 0, shots: 0, side: 1, hum: 0, loner: null, past: [], met: false, thrown: false });
    const s = () => this.s;
    for (const x of [60, 220, 560, 700, 960, 1100, 1300, 2 * G - 1300, 2 * G - 1100]) this.put('column_0', x, F, 3);
    for (const x of [270, 740, 1200, 2 * G - 1200]) this.add.sprite(x, 126, 'props', 'banner_0').setOrigin(0.5, 1).setDepth(3).setLighting(true).play('p-banner');
    for (const x of [180, 392, 860, 1040, 1250, 2 * G - 1250]) { this.add.sprite(x, F, 'props', 'candle_0').setOrigin(0.5, 1).setDepth(5).play({ key: 'p-candle', startFrame: x % 6 }); this.flicker(this.light(x, F - 44, 140, 0xffc890, 1.6, 26)); }
    for (const x of L.sun) { this.put('slit_0', x, 44, 4, false); this.light(x, 90, 170, 0xffe6ae, 2, 30); }
    L.mirrors.forEach((m) => {
      this.mirrors.push(m.hung ? this.put('mirror_4', m.x, m.y + 22, 7) : this.put('mirror_0', m.x, F, 7));
      if (m.hung) this.add.graphics().setDepth(6).fillStyle(0x474c5c).fillRect(m.x - 1, 32, 2, m.y - 60);
    });
    this.cloth = this.put('cloth_0', L.mirrors[1].x, F + 1, 8);
    this.eyes = Object.fromEntries(Object.entries(L.eyes).map(([k, p]) => [k, this.put('crystal_0', p.x, p.y + 15, 6, false)])) as Record<Eye, Im>;
    this.case_ = this.put('shieldcase_0', L.shield, F, 6); this.gate1 = this.put('gate_0', L.gate1, F, 8); this.gate2 = { im: this.put('gate_0', L.gate2, F, 8), id: 'gate2', x: L.gate2, k: 0, late: 0 };
    this.put('portrait_0', L.portrait, 172, 4); this.light(L.portrait, 130, 90, 0xffe0b0, 1.4, 22); this.put('paper_0', L.sign, 184);
    this.block('gate1', L.gate1 - 7, F - 64, 14, 64); this.block('gate2', L.gate2 - 7, F - 64, 14, 64); this.block('glass', G - 7, 32, 14, 192);
    this.pane = this.put('glass_0', G, F, 24, false); this.cracks = this.add.graphics().setDepth(25); this.tint = this.add.rectangle(G, 32, 1728 - G, 192, 0x2a3c8c, 0.3).setOrigin(0).setDepth(23);
    this.put('arch_1', L.exit, F, 4).setVisible(false).setName('way'); this.light(L.exit, F - 30, 110, 0xffe0a0, 1.2, 20);
    this.twin = this.add.sprite(0, 0, `hero-${this.sheet()}`).setDepth(18).setTint(0x9ab0e8).setLighting(true);
    this.shade = new Foe(this, 'shade', G + 100, F, this.meta.anims); this.shade.hidden = true; this.bolts = new Bolts(this); this.rays = new Rays(this);

    this.things = [
      { id: 'cloth', at: () => [L.mirrors[1].x, F - 26], r: 24, live: () => !s().cloth, burn: () => this.machine.send('burn:cloth'), poke: () => audio.play('paper') },
      { id: 'mirror', at: () => [L.mirrors[2].x, L.mirrors[2].y + 18], r: 14, live: () => !s().shield, pull: { seconds: 0.35, show: () => {}, done: () => this.machine.send('turn:c') } },
      ...(['gate1', 'gate2'] as const).map((k) => ({ id: k, at: (): [number, number] => [L.eyes[k].x, L.eyes[k].y], r: 14, live: () => !!s().shield && (k === 'gate1' ? !s().gate1 : !!s().gate1 && !s().in3), shine: true })),
      { id: 'shade', at: () => [this.shade.x, F - 24], r: 22, live: () => this.fighting && !this.shade.hidden, shine: true },
    ];
    this.uses = [
      ...[0, 1].map((i) => ({ id: L.mirrors[i].id, x: L.mirrors[i].x, y: F - 58, reach: 18, live: () => !s().shield && (i === 0 || !!s().cloth), act: () => { this.playAct('reach'); this.machine.send(`turn:${L.mirrors[i].id}`); } })),
      { id: 'shield', x: L.shield, y: F - 58, live: () => !!s().open && !s().shield, act: () => this.machine.send('take:shield') },
      { id: 'sign', x: L.sign, y: 164, reach: 16, live: () => true, act: () => { this.halt(); this.ui.note(['Gate stays open while', 'someone holds the light.', 'Take turns.'], '', () => this.go()); } },
      { id: 'face', x: L.portrait, y: 96, up: 140, live: () => true, act: () => { this.halt(); this.ui.note(['The crown started talking.', 'Then it started doing the talking.', 'I took off everything it gave me', 'and locked the lot of us away.'], 'If you\'re reading this, go back down.', () => { this.go(); if (this.machine.send('see:face')) { this.say('That\'s my face.'); this.time.delayedCall(2600, () => this.say('I locked myself up.')); } }); } },
    ];
  }
  private get fighting() { return !!this.s.woke && !this.s.broken && !['off', 'still'].includes(this.mind); }
  private setMirrors() { L.mirrors.forEach((m, i) => this.mirrors[i].setFrame(`mirror_${(this.s[m.id] as number) + (m.hung ? 4 : 0)}`)); }

  protected sync() {
    const s = this.s; this.setMirrors(); this.cloth.setVisible(!s.cloth);
    this.case_.setFrame(s.shield ? 'shieldcase_2' : s.open ? 'shieldcase_1' : 'shieldcase_0'); if (s.open) this.eyes.case.setFrame('crystal_1');
    if (s.gate1) { this.setGate(this.gate1, 'gate1', 1); this.eyes.gate1.setFrame('crystal_1'); }
    if (s.woke && !s.broken) this.machine.send('downed');
    if (s.broken) this.shatter(true);
    if (s.broken) this.body.put(1360, F); else if (s.in3) this.body.put(1070, F); else if (s.gate1) this.body.put(548, F); else if (s.shield) this.body.put(400, F); else this.body.put(...LEVEL.start);
    audio.setLayer(s.shield ? 2 : 1);
  }
  private shatter(quiet: boolean) {
    this.cracks.clear(); this.loner = null; this.pane.setFrame('glass_1'); this.tint.setVisible(false); this.unblock('glass'); (this.children.getByName('way') as Im).setVisible(true);
    if (quiet) return;
    audio.play('shatter'); audio.play('slam'); this.hold = 0.1; this.trauma.add(0.8); this.hud.flash(0.45);
    const p = this.add.particles(0, 0, 'props', { frame: ['shard_0', 'shard_1', 'shard_2'], emitting: false, lifespan: 1300, speedX: { min: -260, max: 120 }, speedY: { min: -160, max: 60 }, gravityY: 480, rotate: { min: 0, max: 360 }, alpha: { values: [1, 1, 0] }, ...this.loose } as never).setDepth(31);
    for (let y = 44; y < F; y += 12) p.explode(5, G, y);
    this.time.delayedCall(1500, () => p.destroy());
  }

  protected look() { const b = this.body, up = this.s.in3 && !this.s.woke ? Phaser.Math.Clamp((b.x - 1110) * 1.2, 24, 104) : this.fighting ? Phaser.Math.Clamp(this.shade.x - b.x, -90, 90) * 0.6 : this.facing * 24; return { x: b.x + up, y: F - 60 }; }
  protected lesson(): Tip[] {
    const s = this.s, b = this.body;
    if (s.shield && !s.gate1 && b.x > 134 && b.x < 316) return this.gearNow === 'shield' ? (this.braced === null ? this.overHead(this.keys.autoAim ? 'Hold F' : 'Hold') : []) : this.overHead('6');
    if (this.fighting && !s.hits) { if (this.gearNow !== 'shield') return this.overHead('6'); if (this.mind === 'aim' && this.braced === null) return this.overHead(this.keys.autoAim ? 'Hold F' : 'Hold'); }
    return [];
  }

  protected react(e: string) {
    const [what] = e.split(':');
    if (e === 'cloth') { audio.play('burn'); this.trauma.add(0.2); this.embers.explode(40, L.mirrors[1].x, F - 26); this.flash(L.mirrors[1].x, F - 26, 3.5, 0xff8a30); this.tweens.add({ targets: this.cloth, alpha: 0, duration: 380, onComplete: () => this.cloth.setVisible(false) }); } else if (what === 'turned') { audio.play('mirror'); this.setMirrors(); } else if (e === 'open') {
      audio.play('light'); this.trauma.add(0.35); this.flash(L.eyes.case.x, L.eyes.case.y, 4, 0xffe0a0); this.time.delayedCall(450, () => { this.case_.setFrame('shieldcase_1'); audio.play('gate'); this.dust.explode(14, L.shield, F - 50); });
    } else if (e === 'shield') { this.case_.setFrame('shieldcase_2'); audio.play('clash'); this.puff(this.body.x, this.body.y - 18); audio.setLayer(2); this.don(undefined, true); } else if (e === 'gate1') {
      audio.play('light'); this.eyes.gate1.setFrame('crystal_1'); this.trauma.add(0.35); this.flash(L.eyes.gate1.x, L.eyes.gate1.y, 4, 0xffe0a0); this.time.delayedCall(300, () => this.raise(this.gate1, 'gate1'));
    } else if (e === 'face') this.entry();
    else if (e === 'through') { this.dismiss(true); audio.play('clang'); } else if (e === 'woke') {
      this.mind = 'still'; this.t = 0; this.body.vx = 0; audio.setLayer(0); this.parting();
    } else if (e === 'struck') { audio.play('clash'); this.hold = 0.09; this.trauma.add(0.6); this.flash(this.shade.x, F - 24, 5, 0xffe0a0); this.sparks.explode(40, this.shade.x, F - 24); this.hud.boss(1 - (this.s.hits as number) / SHADE_HITS); this.vanish(); } else if (e === 'broken') {
      this.mind = 'off'; this.shade.hidden = true; this.bolts.clear(); this.hearts = null; this.hud.health(null); this.hud.boss(null); this.hud.flash(0.5); audio.play('shatter'); audio.play('burst'); this.trauma.add(0.7); audio.song(); audio.setLayer(2); (this.children.getByName('way') as Im).setVisible(true);
      this.time.delayedCall(1300, () => this.say('One of us had to go.'));
    } else if (e === 'downed') {
      this.mind = 'off'; this.shade.hidden = true; this.bolts.clear(); this.hearts = null;
      if (this.mode !== 'play') return;
      this.hud.health(null); this.hud.boss(null); audio.song(); audio.setLayer(2);
      this.respawn(1070, F, () => { this.loner = null; this.past = []; this.cracks.clear(); this.pane.setFrame('glass_0'); this.tint.setVisible(true); this.block('glass', G - 7, 32, 14, 192); (this.children.getByName('way') as Im).setVisible(false); });
    } else if (e === 'level:complete') { audio.play('light'); this.finish(800, { walk: 1 }); }
  }
  protected downed() { this.machine.send('downed'); }

  protected tick(awake: boolean) {
    const s = this.s, b = this.body;
    const mirrors = L.mirrors.map((m) => ({ x: m.x, y: m.y, half: 17, angle: ((s[m.id] as number) * Math.PI) / 4 })), bare = s.cloth ? mirrors : [mirrors[0], mirrors[2]], shields = this.shields();
    const solids = s.cloth ? this.world.solids : [...this.world.solids, { x: L.mirrors[1].x - 18, y: F - 52, w: 36, h: 52 }];
    this.beams = L.sun.map((x, i) => trace(x, 45, Math.PI / 2, { mirrors: i ? [] : bare, shields, solids, targets: Object.entries(L.eyes).map(([id, p]) => ({ id, ...p, r: 12 })) }));
    for (const k of ['case', 'gate1', 'gate2'] as const) {
      const on = this.beams.some((r) => r.hit === k), was = this.lit[k]; this.lit[k] = on ? was + STEP : 0;
      if (on && !was) audio.play('charged');
      if (this.lit[k] > 0.25 && k !== 'gate2') this.machine.send(`light:${k}`);
    }
    this.eyes.gate2.setFrame(this.lit.gate2 > 0.1 ? 'crystal_1' : 'crystal_0');
    if (!s.in3) { this.holdGate(this.gate2, this.lit.gate2 > 0.2, F); if (awake && b.x > L.back) { this.machine.send('pass:2'); } } else {
      this.gate2.k = Math.max(0, this.gate2.k - STEP * 3); this.setGate(this.gate2.im, '', this.gate2.k); if (!this.blocks.has('gate2') && b.x > L.back - 4) this.block('gate2', L.gate2 - 7, F - 64, 14, 64);
    }
    if (shields.length && (this.hum -= STEP) <= 0) { this.hum = 0.5; for (const r of this.beams) if (r.points.length > 2) this.embers.emitParticleAt(...r.points[1], 2); }
    if (awake && s.in3 && !s.broken && this.mind === 'off' && b.x > L.wake) this.machine.send('wake');
    const h = this.hero; this.past.unshift({ key: h.texture.key, frame: h.frame.name, flip: h.flipX, x: h.x, y: h.y }); this.past.length = Math.min(this.past.length, 40);
    if (this.loner) { const q = this.loner, d = q.to - q.x; if (Math.abs(d) > 1) q.x += Math.sign(d) * 58 * STEP; else if (q.pose === 'run') q.pose = 'idle'; }
    if (this.mind !== 'off') this.think();
    this.shade.step();
    this.bolts.step((q) => {
      if (q.x < 1010 || q.x > 1726 || q.y < 30 || q.y > F) { if (q.on) this.sparks.explode(4, q.x, q.y); q.on = false; return; }
      this.embers.emitParticleAt(q.x, q.y, Math.random() < 0.3 ? 1 : 0);
      if (q.mine) { if (this.fighting && !this.shade.hidden && Math.abs(q.x - this.shade.x) < 18 && Math.abs(q.y - F + 24) < 30) { q.on = false; this.machine.send('parry'); } return; }
      if (Math.abs(q.x - b.x) > 15 || Math.abs(q.y - b.y + 20) > 24) return;
      if (this.braced !== null && Math.cos(this.braced) * q.vx < 0) { this.bolts.turn(q, this.braced); audio.play('parry'); this.trauma.add(0.35); this.hold = 0.05; this.flash(q.x, q.y, 3, 0xffe0a0); this.sparks.explode(14, q.x, q.y); return; }
      if (this.hurt(q.x)) q.on = false;
    });
    if (awake && s.broken && b.x > L.exit - 6) this.machine.send('escape');
  }

  /** One more crack in the pane, from where its fist lands. */
  private knock(n: number) {
    const y = F - 32, far = [34, 84, 170][n], g = this.cracks; audio.play('ward'); audio.play('slam'); this.trauma.add(0.3 + n * 0.15); this.sparks.explode(8 + n * 8, G + 4, y); this.flash(G, y, 3, 0xb48cf0);
    if (this.loner) this.loner.pose = ['attack', 4]; this.time.delayedCall(190, () => { if (this.loner) this.loner.pose = ['attack', 1]; });
    for (const dir of [-1, 1]) { let x = G, at = y; g.lineStyle(1, 0xf4ecff, 0.95).beginPath().moveTo(x, at); while (Math.abs(at - y) < far && at > 36 && at < F - 2) { at += dir * Phaser.Math.Between(5, 11); x = G + Phaser.Math.Between(-6, 6); g.lineTo(x, at); if (Math.random() < 0.5) g.lineTo(x + Phaser.Math.Between(-13, 13), at + dir * 6).moveTo(x, at); } g.strokePath(); }
  }
  /** It falls behind you, then it stops being you at all. You get to see all of that before it can hurt you. */
  private parting() {
    const again = this.met, from = this.body.x; this.met = true; this.thrown = again; this.posed = 'idle'; this.facing = 1;
    this.loner = { x: 2 * G - from, to: G + 27, pose: 'run', dark: again };
    const out: [number, () => void][] = [
      [0, () => { this.shatter(false); (this.children.getByName('way') as Im).setVisible(false); const q = this.shade; q.put(G + 20); q.hidden = false; q.facing = -1; q.vx = -64; q.pose = 'run'; audio.song('mirror'); }],
      [0.6, () => { this.shade.vx = 0; this.shade.pose = 'idle'; }], [again ? 0.7 : 1.1, () => {}],
    ];
    const first: [number, () => void][] = [
      [1.3, () => { if (!this.skipping) this.say('I stopped. It didn\'t.'); }],
      // You back off. It stays where it is.
      [2.9, () => { this.posed = null; this.stroll = -1; }], [3.25, () => { this.stroll = 0; this.facing = 1; this.posed = 'idle'; }],
      [3.7, () => { if (this.loner) { this.loner.dark = true; this.loner.pose = 'idle'; } audio.play('dark'); audio.play('inhale'); this.flash(G + 30, F - 30, 4, 0xa060ff); this.trauma.add(0.2); }],
      [4.1, () => { if (!this.skipping) this.sayFrom('You said you\'d stay down there.', () => [G + 30, F - 52]); }],
      [6.3, () => { if (this.loner) this.loner.pose = ['attack', 1]; }], [6.6, () => this.knock(0)], [7.2, () => this.knock(1)], [7.8, () => this.knock(2)],
    ];
    const short: [number, () => void][] = [[0.7, () => this.knock(0)], [1, () => this.knock(1)], [1.3, () => this.knock(2)]];
    this.cut([...(again ? short : first), ...out.map(([t, f]): [number, () => void] => [t + (again ? 1.7 : 8.4), f])], {
      eye: () => ({ x: G - 6, y: F - 60 }),
      end: () => { const q = this.shade; q.vx = 0; q.hidden = false; this.heal(); this.hud.boss(1); if (audio.playing !== 'mirror') audio.song('mirror'); this.mind = 'move'; this.t = again ? -0.3 : -0.8; this.side = 1; },
    });
  }

  private vanish() { this.puff(this.shade.x, F - 20); this.shade.hidden = true; this.shade.vx = 0; this.mind = 'gone'; this.t = 0; this.side = -this.side; }
  /** What the other one wants. It never throws while the shield is up: it waits for you to drop it. */
  private think() {
    const q = this.shade, b = this.body, hits = this.s.hits as number, warn = this.thrown ? 0.8 - hits * 0.09 : 1.5; // the first one is slow, so there's time to work out what it is
    this.t += STEP;
    if (this.mind === 'still') return;
    const goal = Phaser.Math.Clamp(b.x + this.side * 170, LEFT, RIGHT), d = goal - q.x;
    if (this.mind === 'gone') { if (this.t > 0.7) { if (Math.abs(goal - b.x) < 90) this.side = -this.side; q.put(Phaser.Math.Clamp(b.x + this.side * 170, LEFT, RIGHT)); q.hidden = false; this.puff(q.x, F - 20); audio.play('dark'); this.mind = 'move'; this.t = 0; } return; }
    q.facing = Math.sign(b.x - q.x) || q.facing;
    if (this.mind === 'move') {
      q.vx = Math.abs(d) > 24 ? Math.sign(d) * 96 : 0; if (q.vx) q.facing = Math.sign(q.vx); q.pose = q.vx ? 'run' : 'idle';
      if (this.t > 0.7 && this.braced === null && Math.abs(q.x - b.x) > 60) { this.mind = 'aim'; this.t = 0; q.vx = 0; this.shots = hits >= 2 ? 2 : 1; audio.play('gather'); }
    } else if (this.mind === 'aim') {
      q.pose = ['attack', 1]; const a = Math.random() * 6.3; this.embers.emitParticleAt(q.x + q.facing * 10 + Math.cos(a) * 14, F - 26 + Math.sin(a) * 14, 1);
      if (this.t > warn) { this.mind = 'shoot'; this.t = 0; this.shoot(); }
    } else if (this.mind === 'shoot') {
      q.pose = ['attack', 4];
      if (this.t > 0.38 && this.shots > 0) { this.t = 0; this.shoot(); } else if (this.t > 0.5) { this.mind = 'move'; this.t = 0; }
    }
  }
  private shoot() {
    const q = this.shade, v = 190 + (this.s.hits as number) * 22, y = F - 24, dx = this.body.x - q.x, dy = this.body.y - 20 - y, d = Math.hypot(dx, dy) || 1;
    this.shots--; this.thrown = true; audio.play('dark'); this.trauma.add(0.15); this.bolts.fire(q.x + q.facing * 16, y, (dx / d) * v, (dy / d) * v);
  }

  protected frame(alpha: number) {
    this.rays.draw(this.beams, this.clock);
    // The reflection: your own sprite, the other way round, on the far side of the glass.
    // The nearer you get, the later it is.
    const t = this.twin, whole = this.pane.frame.name === 'glass_0', q = this.loner, row = (name: string) => this.meta.anims[name].row * this.meta.columns, late = Math.round(Phaser.Math.Clamp((this.body.x - 1235) / 95, 0, 1) * 26), p = this.past[Math.min(late, this.past.length - 1)];
    t.setVisible(whole && this.body.x > 1060 && (!!q || (!!p && 2 * G - p.x < 1728)));
    if (t.visible && q) {
      const f = q.pose === 'run' ? row('run') + (Math.floor(this.clock * 9) % 8) : q.pose === 'idle' ? row('idle') + (Math.floor(this.clock * 6) % 6) : row(q.pose[0]) + q.pose[1];
      t.setTexture(q.dark ? 'hero-shade' : `hero-${super.sheet()}`, f).setFlipX(true).setTint(q.dark ? 0xffffff : 0x9ab0e8).setPosition(Math.round(q.x), F);
    } else if (t.visible) t.setTexture(p.key, p.frame).setFlipX(!p.flip).setTint(0x9ab0e8).setPosition(Math.round(2 * G - p.x), p.y);
    t.setOrigin(t.flipX ? 1 - 46 / 112 : 46 / 112, 72 / 80);
    this.shade.draw(alpha); this.bolts.draw(this.clock);
  }
}
