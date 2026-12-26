import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { STEP, type Platform } from '../entities/body.ts';
import type { Tip } from '../ui/overlay.ts';
import { LAYOUT as L, LEVEL } from './library.ts';
import { Room, type HeldGate } from './Room.ts';

type Im = Phaser.GameObjects.Image;
const F = L.floor, GLYPHS = ['crow', 'moon', 'key', 'crown'];
interface Step { top: number; high: number; late: number; k: number; im: Im; plate?: Im; spot: Platform }

export class Library extends Room {
  private ladder!: Im; private web!: Im; private case_!: Im; private plate1!: Im; private plateA!: Im; private door1!: HeldGate; private door2!: Im;
  private levers: Im[] = []; private pulled = [0, 0, 0, 0]; private steps: Step[] = []; private rungs: Platform[] = [];
  private ladderX = 0; private creak = 0;

  constructor() { super(LEVEL); }

  protected build() {
    Object.assign(this, { levers: [], pulled: [0, 0, 0, 0], steps: [], rungs: [], ladderX: L.ladder.start, creak: 0 });
    const s = () => this.s;
    [66, 250, 330, 410, 560, 650, 740, 830, 1040, 1120, 1210, 1300, 1390].forEach((x, i) => this.put(`bookcase_${i % 2}`, x, F, 2));
    for (const [x, y] of [[96, F], [470, F], [522, F], [930, F], [1000, F], [1440, F], [1500, L.ledge]]) this.stick(x, y);
    this.put('globe_0', 380, F, 6); this.put('moonpic_0', L.picture, 118, 4); this.put('web_0', 47, 60); this.put('banner_0', 600, 122, 3); this.put('banner_0', 1020, 122, 3);
    for (let x = L.gallery.from + 16; x < L.gallery.to; x += 32) this.add.image(x, L.gallery.top, 'props', 'gallery_0').setOrigin(0.5, 0).setDepth(6).setLighting(true);
    for (const x of [L.gallery.from + 8, L.gallery.to - 8]) this.add.graphics().setDepth(5).fillStyle(0x23151c).fillRect(x - 2, L.gallery.top + 10, 5, F - L.gallery.top - 10).fillStyle(0x5e3a2e).fillRect(x - 1, L.gallery.top + 10, 2, F - L.gallery.top - 10);
    this.ladder = this.put('ladder_0', this.ladderX, F, 7); this.web = this.put('web_0', this.ladderX - 4, F + 2, 8).setScale(1.2);
    this.case_ = this.put('case_0', L.case, L.gallery.top, 7); this.put('paper_0', L.memo, L.gallery.top - 14, 6); this.light(L.case, L.gallery.top - 30, 80, 0xb48cf0, 1.5, 18);
    this.plate1 = this.put('plate_0', L.plate, F, 5, false); this.door1 = { im: this.put('shelfdoor_0', L.door1, F, 8), id: 'door1', x: L.door1, k: 0, late: 0 };
    this.put('lectern_0', L.book, F, 6); L.levers.forEach(([g, x]) => this.levers.push(this.put(`glever_${GLYPHS.indexOf(g) * 2}`, x, F - 12, 6)));
    this.door2 = this.put('shelfdoor_0', L.door2, F, 8);
    this.plateA = this.put('plate_0', L.plateA, F, 5, false);
    L.steps.forEach((p, i) => this.steps.push({ top: F, high: p.top, k: 0, late: 0, im: this.add.image(p.x, F, 'props', 'stack_0').setOrigin(0.5, 0).setDepth(4).setLighting(true), plate: i < 2 ? this.put('plate_0', p.x, F, 5, false) : undefined, spot: { from: p.x - 42, to: p.x + 42, top: F + 400 } }));
    this.put('arch_0', L.exit, L.ledge, 4); this.light(L.exit, L.ledge - 30, 90, 0x9ac8ff, 1.3, 18);
    this.rungs = L.rungs.map((top) => ({ from: 0, to: 0, top }));
    this.world.platforms = [L.gallery, ...this.rungs, ...this.steps.map((p) => p.spot)]; this.roll();
    this.block('door1', L.door1 - 7, F - 64, 14, 64); this.block('door2', L.door2 - 7, F - 64, 14, 64);

    this.things = [
      { id: 'web', at: () => [this.ladderX, F - 8], r: 18, live: () => !s().web, burn: () => this.machine.send('burn:web'), poke: () => audio.play('paper') },
      {
        id: 'ladder', at: () => [this.ladderX, F - 30], r: 18, live: () => true,
        pull: {
          seconds: 1, show: () => {}, done: () => {}, stuck: () => (s().web ? null : 'Wheels are stuck.'),
          drag: (dir) => { const to = Phaser.Math.Clamp(this.ladderX + dir * 64 * STEP, L.ladder.start - 40, L.gallery.to - 24); if (Math.abs(this.body.x - to) > 20) { this.ladderX = to; this.roll(); if ((this.creak -= STEP) <= 0) { this.creak = 0.3; audio.play('creak'); } } },
        },
      },
      { id: 'case', at: () => [L.case, L.gallery.top - 30], r: 20, live: () => !s().gauntlet, smash: () => this.machine.send('hit:case') },
    ];
    this.uses = [
      { id: 'memo', x: L.memo, y: L.gallery.top - 36, live: () => !!s().gauntlet, act: () => { this.halt(); this.ui.note(['It remembers six seconds.', 'Then it does them again.', 'And again.'], 'Q sends the echo away.', () => { this.go(); this.machine.send('read:memo'); }); } },
      { id: 'book', x: L.book, y: F - 38, live: () => true, act: () => { this.halt(); this.ui.note(['One hand on the moon,', 'one hand on the crown.'], 'At the same time. Ask a friend.', () => { this.go(); if (this.machine.send('read:book')) this.say('What friend?'); }); } },
      ...L.levers.map(([g, x], i) => ({ id: g, x, y: F - 62, reach: 16, live: () => !s().door2 && this.pulled[i] <= 0, act: () => { this.playAct('reach'); this.pull(i); }, echo: () => this.pull(i) })),
    ];
  }
  private stick(x: number, y: number) { this.add.sprite(x, y, 'props', 'candle_0').setOrigin(0.5, 1).setDepth(5).play({ key: 'p-candle', startFrame: Math.floor(x) % 6 }); this.flicker(this.light(x, y - 44, 140, 0xffb060, 2, 26)); }
  private roll() { for (const r of this.rungs) { r.from = this.ladderX - 20; r.to = this.ladderX + 20; } this.ladder.setX(Math.round(this.ladderX)); }
  private pull(i: number) {
    if (this.s.door2 || this.pulled[i] > 0) return;
    this.pulled[i] = 1; this.levers[i].setFrame(`glever_${GLYPHS.indexOf(L.levers[i][0]) * 2 + 1}`); this.machine.send(`use:${L.levers[i][0]}`);
  }
  private setStep(p: Step, k: number) {
    p.k = k; const top = Math.round(F + (p.high - F) * k);
    this.lower(p.spot, k > 0.02 ? top : F + 400); p.top = top;
    p.im.setY(top).setCrop(0, 0, 84, Math.max(0, F - top)).setVisible(k > 0); p.plate?.setY(top).setVisible(k > 0.02);
  }

  protected sync() {
    const s = this.s;
    if (s.web) this.web.setVisible(false);
    if (s.gauntlet) { this.case_.setFrame('case_1'); this.ladderX = L.ladder.to; this.roll(); }
    if (s.door2) this.setGate(this.door2, 'door2', 1);
    this.steps.forEach((p) => this.setStep(p, 0));
    if (s.door2) this.body.put(1000, F); else if (s.in2) this.body.put(524, F); else if (s.gauntlet) this.body.put(370, L.gallery.top); else this.body.put(...LEVEL.start);
    audio.setLayer(s.gauntlet ? 2 : 1);
  }

  protected look() { return { x: this.body.x + this.facing * 24, y: F - 60 }; }
  protected lesson(): Tip[] {
    const t = this.taught, s = this.s;
    if (!s.gauntlet || t.has('echoed')) return [];
    if (this.tape) return this.tape.n > 40 ? this.overHead(this.useKey()) : [];
    return this.stoodOn(L.plate, F) ? this.overHead(this.gearNow === 'gauntlet' ? this.useKey() : '4') : [];
  }

  protected react(e: string) {
    const [what, arg] = e.split(':');
    if (e === 'web') { audio.play('burn'); this.trauma.add(0.15); this.embers.explode(30, this.ladderX, F - 8); this.flash(this.ladderX, F - 14, 3, 0xff8a30); this.web.setVisible(false); } else if (e === 'gauntlet') {
      this.case_.setFrame('case_1'); audio.play('shatter'); this.shards(L.case, L.gallery.top - 32, 16); this.flash(L.case, L.gallery.top - 30, 4, 0xc49aff); this.trauma.add(0.4); this.hud.flash(0.25); audio.setLayer(2);
      this.time.delayedCall(500, () => { this.puff(this.body.x, this.body.y - 18); this.don(); });
    } else if (e === 'memo' || e === 'book') this.entry();
    else if (e === 'through') { audio.play('note'); this.dismiss(true); } else if (what === 'pulled') { audio.play('clunk'); this.trauma.add(0.12); if (arg === 'moon' || arg === 'crown') audio.play('charged'); } else if (e === 'dropped') audio.play('wood'); else if (e === 'wrong') {
      // Somebody shelved these badly.
      const x = this.body.x; audio.play('wrong');
      for (let i = 0; i < 4; i++) this.time.delayedCall(140 + i * 90, () => { audio.play('crate'); this.puff(x + Phaser.Math.Between(-50, 50), F - Phaser.Math.Between(6, 40)); this.dust.explode(8, x + Phaser.Math.Between(-60, 60), 80); });
    } else if (e === 'door2') { audio.play('bolts'); this.trauma.add(0.45); this.flash(L.door2, F - 50, 3); this.time.delayedCall(500, () => { this.raise(this.door2, 'door2'); this.dismiss(); }); } else if (e === 'rose') this.trauma.add(0.2);
    else if (e === 'level:complete') { audio.play('light'); this.finish(800, { walk: 1 }); }
  }
  protected shards(x: number, y: number, n: number) {
    const p = this.add.particles(x, y, 'props', { frame: ['shard_0', 'shard_1', 'shard_2'], emitting: false, lifespan: 1100, speed: { min: 40, max: 210 }, gravityY: 520, rotate: { min: 0, max: 360 }, alpha: { start: 1, end: 0 }, ...this.loose } as never).setDepth(31);
    p.explode(n); this.time.delayedCall(1300, () => p.destroy());
  }

  protected tick(awake: boolean) {
    const s = this.s, b = this.body;
    const on = this.stoodOn(L.plate, F); this.press(this.plate1, on); this.holdGate(this.door1, on, F);
    if (awake && b.x > L.door1 + 20) this.machine.send('pass:1');
    this.pulled.forEach((t, i) => { if (t > 0 && (this.pulled[i] = t - STEP) <= 0) { this.levers[i].setFrame(`glever_${GLYPHS.indexOf(L.levers[i][0]) * 2}`); audio.play('clunk'); this.machine.send(`drop:${L.levers[i][0]}`); } });
    // Each plate lifts the next shelf, which carries the next plate.
    const held = [this.stoodOn(L.plateA, F), ...this.steps.slice(0, 2).map((p, i) => p.k > 0.5 && this.stoodOn(L.steps[i].x, p.top))];
    this.press(this.plateA, held[0]);
    this.steps.forEach((p, i) => {
      if (p.plate) this.press(p.plate, held[i + 1]);
      const up = !!s.door2 && held[i];
      p.late = up ? 0.45 : Math.max(0, p.late - STEP);
      const want = p.late > 0 ? 1 : 0;
      if (p.k !== want) { if (p.k === 1 - want) { audio.play(want ? 'stone' : 'thud'); } this.setStep(p, Phaser.Math.Clamp(p.k + (want ? 1.6 : -1.3) * STEP, 0, 1)); if (Math.random() < 0.4) this.dust.emitParticleAt(L.steps[i].x + Phaser.Math.Between(-40, 40), F, 1); }
      if (up) this.machine.send(`hold:${'abc'[i]}`);
    });
    if (awake && b.x > L.exit - 6 && b.y <= L.ledge) this.machine.send('escape');
  }
  private press(im: Im, on: boolean) { const f = on ? 'plate_1' : 'plate_0'; if (im.frame.name !== f) { im.setFrame(f); audio.play(on ? 'clunk' : 'thud'); } }
}
