import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { STEP } from '../entities/body.ts';
import { Bucket, Rat } from '../entities/critters.ts';
import { ART, type Tip } from '../ui/overlay.ts';
import { ANSWER, LAYOUT as L, LEVEL, type Glyph } from './oubliette.ts';
import { Room, type LevelDef } from './Room.ts';

const FRAME: Record<Glyph, number> = { crow: 0, moon: 2, key: 4, crown: 6 };
/** Shutter frames from shut to nearly open, and where the hook has got to in each. */
const SWING: [string, number][] = [['window_0', 0], ['window_2', -2], ['window_3', 1], ['window_4', 5]];
const WALLS: [number, number] = [38, 442];
type Im = Phaser.GameObjects.Image;

export class Oubliette extends Room {
  protected rat!: Rat; private bucket!: Bucket;
  protected shutter!: Im; private ring!: Im; private lid!: Im; private skeleton!: Im; private skull!: Im; private tally!: Im; private web!: Im; private drop!: Im;
  protected beam!: Phaser.GameObjects.Graphics; protected motes!: Phaser.GameObjects.Particles.ParticleEmitter; private straw!: Phaser.GameObjects.Particles.ParticleEmitter;
  protected stones = {} as Record<Glyph, Im>;
  protected lamp!: Record<'moon' | 'pool' | 'shaft', Phaser.GameObjects.Light>;
  protected torch!: { light: Phaser.GameObjects.Light; base: number };
  protected moon = 0; private gutter = 0; private armed = true; private slumped = false; private popping = false; private ajar = 0; private lidDir = 0;
  private dripY = 34; private dripV = 0; private dripWait = 1;

  constructor(def: LevelDef = LEVEL) { super(def); }

  protected build() {
    Object.assign(this, { moon: 0, gutter: 0, armed: true, slumped: false, popping: false, ajar: 0, lidDir: 0, dripY: 34, dripV: 0, dripWait: 1 });
    this.world.platforms = [{ from: L.bed.from, to: L.bed.to, top: L.bed.top }, { from: L.barrel.from, to: L.barrel.to, top: L.barrel.top }];
    this.block('grate', L.grate.from, L.floor, 48, 48);
    this.web = this.put('web_0', 47, 60); this.put('rathole_0', L.rathole, L.floor, 4); this.put('door_0', L.door, L.floor);
    this.ring = this.put('ring_0', L.ring.x, L.ring.y); this.shutter = this.put('window_0', L.window.x, L.window.y);
    this.tally = this.put('tally_0', L.tally.x, L.tally.y, 5, false).setAlpha(0);
    this.put('barrel_0', L.barrel.x, L.floor); this.put('bed_0', L.bed.x, L.floor, 6);
    this.skeleton = this.put('skeleton_1', L.skeleton, L.floor, 7);
    this.skull = this.add.image(0, 0, 'props', 'skull_0').setDepth(8).setLighting(true); this.setSkull();
    for (const [g, x] of L.stones) this.stones[g] = this.put(`stone_${FRAME[g]}`, x, L.stoneY);
    this.torch = this.torchAt(L.torch.x, L.torch.y);
    this.add.image(L.grate.x, L.floor, 'props', 'shaft_0').setOrigin(0.5, 0).setDepth(3).setLighting(true);
    this.lid = this.add.image(L.grate.x, L.floor - 1, 'props', 'lid_0').setOrigin(0.5, 0).setDepth(11).setLighting(true);
    this.drop = this.add.image(L.ring.x, 34, 'fx', 'dot_3').setDepth(9).setTint(0x94dccc);
    this.lamp = { moon: this.light(142, 80, 130, 0x7aa8ff, 0.55, 22), pool: this.light(250, 200, 130, 0x7aa8ff, 0, 26), shaft: this.light(L.grate.x, 236, 70, 0x7ceaf0, 0, 16) };
    this.flicker(this.light(L.door, 192, 60, 0xff8a38, 1.3, 12));

    this.beam = this.add.graphics().setDepth(15).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.beam.fillStyle(0x6a94f2, 0.2).fillPoints([[115, 95], [141, 64], [344, 224], [196, 224]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
    const beamAt = () => { const t = Math.random(), u = Math.random(); return { x: Phaser.Math.Linear(115 + 81 * t, 141 + 203 * t, u), y: Phaser.Math.Linear(95 + 129 * t, 64 + 160 * t, u) }; };
    let spot = beamAt();
    this.motes = this.add.particles(0, 0, 'fx', {
      frame: 'dot_3', emitting: false, x: () => (spot = beamAt()).x, y: () => spot.y, lifespan: 5000, speedX: { min: -4, max: 4 }, speedY: { min: -3, max: 5 },
      alpha: { values: [0, 0.7, 0] }, frequency: 110, tint: 0xa8c8ff, blendMode: 'ADD',
    }).setDepth(16);
    this.straw = this.add.particles(0, 0, 'fx', { frame: 'dot_3', emitting: false, reserve: 30, maxAliveParticles: 30, lifespan: 900, speedX: { min: -30, max: 30 }, speedY: { min: -60, max: -20 }, gravityY: 110, tint: [0xecd078, 0xcca24a] }).setDepth(30);
    this.rat = new Rat(this, 392, L.floor, L.rathole, [310, 400]);
    this.bucket = new Bucket(this, L.bucket, L.floor);

    const s = () => this.s;
    this.things = [
      {
        id: 'shutter', at: () => [L.window.hook[0] + SWING[this.ajar][1], L.window.hook[1]], r: 13, live: () => !s().shutter,
        pull: {
          seconds: 0.95, done: () => this.machine.send('pull:shutter'), beat: () => { audio.play('creak'); this.dust.explode(2, L.window.x, L.window.y - 40); },
          show: (k) => { this.ajar = Math.min(3, Math.floor(k * 4)); this.shutter.setFrame(SWING[this.ajar][0]); },
        },
      },
      {
        id: 'grate', at: () => [this.lid.x, L.floor + 2], r: 24, live: () => s().grate === 'unlocked',
        pull: {
          seconds: 2.2, done: () => this.machine.send('pull:grate'),
          stuck: () => (Math.abs(this.body.x - L.grate.x) < 30 ? 'I\'m standing on it.' : null),
          beat: () => { audio.play('screech'); this.trauma.add(0.12); this.sparks.explode(3, this.lid.x - this.lidDir * 24, L.floor); this.rat.startle(); },
          show: (k) => {
            if (!this.lidDir) this.lidDir = Math.sign(this.body.x - L.grate.x) || 1;
            this.lid.setPosition(L.grate.x + Math.round(this.lidDir * 47 * k * k * (3 - 2 * k)), L.floor - 1 - Math.round(7 * Math.min(1, k * 3)));
          },
        },
      },
      {
        id: 'skeleton', at: () => [L.skeleton + 2, L.floor - 14], r: 17, live: () => !this.slumped,
        poke: () => { this.slumped = true; this.skeleton.setFrame('skeleton_2'); this.setSkull(); audio.play('bones'); this.dust.explode(8, L.skeleton, L.floor - 8); },
      },
      { id: 'skull', at: () => [L.skeleton - 13, L.floor - 24], r: 9, live: () => this.slumped, poke: () => { audio.play('bones'); this.tweens.add({ targets: this.skull, angle: '+=720', duration: 900, ease: 'Cubic.easeOut' }); } },
      { id: 'lid', at: () => [L.grate.x, L.floor + 2], r: 24, live: () => s().grate === 'locked', poke: (x) => { audio.play('clang'); this.sparks.explode(6, x, L.floor); this.trauma.add(0.15); this.say('Locked.'); } },
      { id: 'torch', at: () => [L.torch.x, L.torch.y - 16], r: 14, live: () => true, poke: (x, y) => { this.clank(x, y); this.sparks.explode(18, L.torch.x, L.torch.y - 24); this.gutter = 0.7; } },
      { id: 'door', at: () => [L.door, L.floor - 28], r: 26, live: () => true, poke: () => { audio.play('thud'); audio.play('guard'); this.trauma.add(0.18); this.sayFrom(Phaser.Math.RND.pick(['Oi! Quiet!', 'Shut it!', 'I\'m eating!']), () => [L.door, L.floor - 70]); } },
      { id: 'web', at: () => [47, 46], r: 14, live: () => this.web.visible, poke: () => { this.web.setVisible(false); this.dust.explode(10, 47, 46); audio.play('paper'); } },
      { id: 'barrel', at: () => [L.barrel.x, L.floor - 14], r: 15, live: () => true, poke: () => audio.play('barrel') },
      { id: 'stones', at: () => [340, L.stoneY - 10], r: 11, live: () => true, poke: (x, y) => { this.clank(x, y); this.dust.explode(4, x, y); } },
    ];
    this.uses = [
      ...L.stones.map(([g, x]) => ({
        id: `stone:${g}`, x, y: L.stoneY - 23, reach: 12, live: () => !this.popping && s().grate === 'locked' && ANSWER.indexOf(g) >= (s().stones as number),
        act: () => { this.playAct('reach'); if (Math.abs(x - this.body.x) > 2) this.facing = Math.sign(x - this.body.x); this.time.delayedCall(110, () => this.machine.send(`press:${g}`)); },
      })),
      { id: 'note', x: L.skeleton, y: L.floor - 40, live: () => true, act: () => { this.halt(); this.ui.note(['Crow wakes,', 'moon sets,', 'key turns,', 'crown falls.'], 'Do not let him put it on again.', () => { this.go(); this.machine.send('read:note'); }); } },
      { id: 'door', x: L.door, y: L.floor - 68, live: () => true, act: () => { this.halt(); this.ui.peek(`${ART}level1/peek.png`, 'A guardroom. A guard sits at a table, under a lantern on a high hook.', () => this.go()); } },
    ];
  }

  private clank(x: number, y: number) { audio.play('clink'); this.sparks.explode(4, x, y); }
  private setSkull() { this.skull.setPosition(L.skeleton - 23 + (this.slumped ? 9.5 : 13.5), L.floor - 36 + (this.slumped ? 12.5 : 7.5)); }

  protected sync() {
    const s = this.s;
    this.ring.setFrame(s.freed ? 'ring_3' : `ring_${s.yanks}`);
    this.shutter.setFrame(s.shutter ? 'window_1' : 'window_0').setLighting(!s.shutter);
    this.moon = s.shutter ? 1 : 0; if (s.shutter) this.motes.start();
    ANSWER.forEach((g, i) => this.stones[g].setFrame(`stone_${FRAME[g] + (i < (s.stones as number) ? 1 : 0)}`));
    if (s.grate === 'open') { this.lid.setPosition(L.grate.x + 47, L.floor - 8); this.unblock('grate'); }
    this.lamp.shaft.intensity = s.grate === 'locked' ? 0 : 1.3;
    if (s.freed) this.body.put(160, L.floor); else { this.pose('rise', 0); this.chain.bolt(this.handAt(), ...L.ring.anchor, L.tether); }
    audio.setLayer(s.shutter ? 2 : s.freed ? 1 : 0);
  }

  protected begin() {
    if (this.s.freed) { ['move', 'jump', 'throw'].forEach((t) => this.taught.add(t)); this.play(); return; }
    audio.play('links'); this.mode = 'intro'; this.playAct('rise');
  }
  protected acted(name: string) { if (name === 'rise' && this.mode === 'intro') { this.play(); this.say('Ow. My head.'); } }

  protected lesson(): Tip[] {
    const t = this.taught;
    if (!t.has('move')) return this.overHead('A', 'D');
    if (!this.s.freed || this.s.shutter) return [];
    if (!t.has('throw')) return this.overHead(this.keys.autoAim ? 'F' : 'Click');
    return t.has('far') ? this.overHead('Space', this.keys.autoAim ? 'F' : 'Click') : [];
  }
  protected lures(): [number, number][] { return this.s.freed ? [] : [[L.ring.x, L.ring.y - 10]]; }

  protected chainHit(x: number, y: number) {
    if (Math.abs(this.rat.x - x) < 14 && y > L.floor - 16) { this.rat.startle(); return true; }
    if (Math.hypot(this.bucket.x - x, this.bucket.y - 10 - y) < 15) { this.bucket.knock(this.facing * 150, -130); return true; }
    return false;
  }

  protected react(e: string) {
    const [what, arg] = e.split(':'), a = L.ring.anchor;
    if (e === 'ring:loosen') {
      const n = this.s.yanks as number;
      audio.play('yank', n); this.trauma.add(0.3 + n * 0.12); this.ring.setFrame(`ring_${n}`);
      this.dust.explode(12, a[0], a[1] - 8); this.chips.explode(n * 2, a[0], a[1] - 8); this.stuck = 0;
      this.say(n === 1 ? 'It moved.' : 'One more.');
    } else if (e === 'ring:out') {
      audio.play('tear'); this.hold = 0.12; this.trauma.add(0.85); this.hud.flash(0.45); this.flash(a[0], a[1], 4);
      this.ring.setFrame('ring_3'); this.chips.explode(16, a[0], a[1] - 6); this.dust.explode(40, a[0], a[1] - 4);
      this.chain.tearFree(420, -160); this.body.vx = 170; this.stun = 0.45; audio.setLayer(1); this.rat.startle();
      this.time.delayedCall(1100, () => this.gain());
    } else if (e === 'shutter:open') {
      audio.play('shutter'); this.trauma.add(0.4); this.hud.flash(0.3); this.shutter.setFrame('window_1').setLighting(false);
      this.dust.explode(26, L.window.x, L.window.y - 24); this.motes.start(); audio.setLayer(2);
    } else if (e === 'tally:seen') { this.entry(); this.say('That\'s my handwriting.'); } else if (e === 'note:first') this.entry();
    else if (what === 'stone') {
      const st = this.stones[arg as Glyph];
      st.setFrame(`stone_${FRAME[arg as Glyph] + 1}`); audio.play('stone', ANSWER.indexOf(arg as Glyph)); this.trauma.add(0.22); this.dust.explode(8, st.x, L.stoneY); this.flash(st.x, L.stoneY - 10, 1.6, 0x7ceaf0);
    } else if (what === 'wrong') {
      this.popping = true; audio.play('stone', 0); this.stones[arg as Glyph].setFrame(`stone_${FRAME[arg as Glyph] + 1}`);
      this.time.delayedCall(320, () => {
        this.popping = false; audio.play('wrong'); this.trauma.add(0.35); this.rat.startle();
        for (const g of ANSWER) { this.stones[g].setFrame(`stone_${FRAME[g]}`); this.puff(this.stones[g].x, L.stoneY - 10); }
      });
    } else if (e === 'grate:unlock') {
      this.time.delayedCall(420, () => {
        audio.play('bolts'); this.trauma.add(0.5); this.hear('bolts sliding under the floor', L.grate.x, L.floor - 12); this.dust.explode(24, L.grate.x, L.floor); this.rat.startle();
        this.tweens.add({ targets: this.lid, y: '-=2', duration: 90, yoyo: true, repeat: 3 }); this.tweens.add({ targets: this.lamp.shaft, intensity: 1.3, duration: 900 });
      });
    } else if (e === 'grate:open') {
      audio.play('clang'); this.trauma.add(0.6); this.lid.setPosition(L.grate.x + (this.lidDir || 1) * 47, L.floor - 8); this.dust.explode(26, this.lid.x, L.floor); this.unblock('grate');
    } else if (e === 'level:complete') { audio.play('fall'); this.finish(); }
  }

  protected tick(awake: boolean) {
    const b = this.body, s = this.s;
    if (s.shutter) this.moon = Math.min(1, this.moon + STEP / 1.8);
    if (!s.freed && awake) this.tether();
    this.bucket.step(b, WALLS, s.grate === 'open' ? { from: L.grate.from, to: L.grate.to } : null); this.rat.step(b.x); this.drip();
    if (Math.abs(b.vx) > 80 && b.grounded) {
      if (b.y === L.bed.top && Math.random() < 0.2) this.straw.emitParticleAt(b.x, b.y, 1);
      if (Math.abs(b.x - L.torch.x) < 14) this.gutter = Math.max(this.gutter, 0.35);
    }
    if (awake && s.shutter && !s.tally && this.moon > 0.75 && b.x > 150 && b.x < 262) this.machine.send('see:tally');
    if (this.mode === 'play' && b.y > L.floor + 26) this.machine.send('drop');
  }

  /** The hero is on the end of a chain, and running at the end of it is the first puzzle. */
  private tether() {
    const b = this.body, [ax, ay] = L.ring.anchor, dy = b.y - 20 - ay, limit = Math.sqrt(Math.max(0, L.tether ** 2 - dy * dy)), d = b.x - ax;
    if (Math.abs(d) < limit - 28) this.armed = true;
    if (Math.abs(d) <= limit) return;
    const out = b.vx * Math.sign(d);
    b.x = ax + Math.sign(d) * limit;
    if (out > 85 && this.armed) {
      this.armed = false; b.vx = -Math.sign(d) * 95; b.vy = Math.min(b.vy, -70); this.stun = 0.26; this.act = '';
      this.machine.send('yank');
    } else { if (out > 60 && this.stuck > 0.6 && this.armed) audio.play('taut'); b.vx = Math.min(0, out) * Math.sign(d); }
  }

  private drip() {
    if (this.dripWait > 0) { this.dripWait -= STEP; return; }
    this.dripV += 500 * STEP; this.dripY += this.dripV * STEP;
    const low = !this.bucket.gone && Math.abs(this.bucket.x - L.ring.x) < 8, end = !this.s.freed ? L.ring.y - 22 : low ? L.floor - 18 : L.floor;
    if (this.dripY < end) return;
    audio.play(this.s.freed && low ? 'plink' : 'drip'); this.dust.explode(2, L.ring.x, end);
    this.dripY = 34; this.dripV = 0; this.dripWait = 1.1 + Math.random() * 1.2;
  }

  protected frame(alpha: number, delta: number) {
    this.bucket.draw(alpha); this.rat.draw(alpha);
    this.drop.setVisible(this.dripWait <= 0).setY(Math.round(this.dripY));
    const t = this.clock * 1000;
    this.gutter = Math.max(0, this.gutter - delta / 1000);
    if (this.gutter > 0) this.torch.light.intensity *= 0.45 + 0.25 * Math.sin(t * 0.06);
    this.lamp.moon.intensity = 0.55 + 1.5 * this.moon; this.lamp.pool.intensity = 1.35 * this.moon;
    this.beam.setAlpha(this.moon * (0.94 + 0.06 * Math.sin(t * 0.0011))); this.tally.setAlpha(Phaser.Math.Clamp(this.moon * 1.6 - 0.6, 0, 1));
  }
}
