import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { STEP } from '../entities/body.ts';
import { Foe } from '../entities/foe.ts';
import { DUEL as D, PASSAGES } from './passages.ts';
import { PassageRoom } from './PassageScene.ts';

const F = D.floor;
type Mind = 'still' | 'pace' | 'tell' | 'thrust' | 'leap' | 'stuck' | 'call' | 'recoil' | 'gone';

/**
 * The Rain Court, and the knight who was told to look after a suit of armour and never told to stop.
 * Nothing hurts him except the hammer, and only while his spear is stuck in the ground. Blue and ringing means no; gold and crackling means now.
 */
export class Court extends PassageRoom {
  private knight!: Foe; private mind: Mind = 'still'; private t = 0; private hits = 0; private next = 0; private move: 'thrust' | 'leap' | 'call' = 'leap'; private met = false;
  private waves: { x: number; dir: number; t: number }[] = []; private marks: { x: number; t: number }[] = []; private g!: Phaser.GameObjects.Graphics; private glow!: Phaser.GameObjects.Light; private rumble = 3;
  /** The shell round him, while a blow is glancing off it. */
  private ward = 0; private pip!: Phaser.GameObjects.Triangle;

  constructor() { super(PASSAGES[4]); }

  protected build() {
    super.build();
    Object.assign(this, { mind: 'still', t: 0, hits: 0, next: 0, move: 'leap', met: false, waves: [], marks: [], rumble: 3, ward: 0 });
    this.knight = new Foe(this, 'storm', D.home, F, this.meta.anims); this.knight.pose = ['kneel', 3];
    this.g = this.add.graphics().setDepth(27).setBlendMode(Phaser.BlendModes.ADD); this.glow = this.light(D.home, F - 40, 110, 0x7ceaf0, 0.8, 24);
    this.things.push({ id: 'knight', at: () => [this.knight.x, this.knight.y - 18], r: 20, live: () => this.fighting, smash: () => this.strikeHim(), poke: () => { if (this.mind === 'stuck') { audio.play('clink'); this.sparks.explode(4, this.knight.x, F - 24); } else this.glance(0); } });
    this.pip = this.add.triangle(0, 0, 0, 0, 14, 0, 7, 9, 0xffd34a).setStrokeStyle(1, 0x0b0812).setDepth(31).setVisible(false);
  }
  private get open() { return this.mind === 'stuck'; }
  /** It rang off him. Loud, blue, and it throws you back. */
  private glance(shove: number) {
    const k = this.knight; this.ward = 0.45; audio.play('ward'); this.hold = 0.05; this.trauma.add(0.3); this.sparks.explode(16, k.x, k.y - 26); this.flash(k.x, k.y - 24, 3.5, 0x7ab8ff); this.pop('Shielded', () => [k.x, k.y - 62], 'no');
    if (shove) { this.body.vx = Math.sign(this.body.x - k.x || 1) * shove; this.stun = 0.14; }
  }
  /** The wrong thing in your hand, or the right one and not sure when. */
  protected lesson() { return !this.fighting ? super.lesson() : this.gearNow !== 'hammer' ? this.overHead('3') : this.open && this.hits < 2 && Math.abs(this.knight.x - this.body.x) < 70 ? this.overHead(this.useKey()) : []; }
  private get fighting() { return !['still', 'gone'].includes(this.mind); }
  protected sync() { super.sync(); if (this.done('duel')) { this.mind = 'gone'; this.knight.hidden = true; } audio.rain(1); }
  protected look() { const b = this.body; return this.fighting ? { x: b.x + Phaser.Math.Clamp(this.knight.x - b.x, -130, 130) * 0.6, y: F - 60 } : super.look(); }

  /** What happened here, and then what is still here. */
  private meet() {
    const k = this.knight, eye = () => ({ x: D.home - 60, y: F - 60 }), again = this.met; this.met = true;
    this.block('left', 540, 0, 14, 224); k.facing = -1;
    const bolt = (x: number, to: number, shake: number) => { this.trauma.add(shake); this.arc([x + Phaser.Math.Between(-24, 24), -10], [x, to], 0.4); this.flash(x, to, 5, 0x9adfff); this.sparks.explode(26, x, to); };
    // The first time takes two bars of his music. After that he only needs the second.
    const bar = 2.4, late = again ? 0 : bar;
    const up: [number, () => void][] = [
      [0, () => { audio.rain(1); audio.song('arise', again ? 1 : 0); audio.play('arrive'); audio.play('thunder'); this.hud.flash(0.8); bolt(D.home - 9, F - 53, 0.9); this.dust.explode(18, D.home, F); }],
      ...(again ? [] : [[0.9, () => { k.pose = ['kneel', 2]; audio.play('kneel'); this.trauma.add(0.15); }]] as [number, () => void][]),
      [late + 0.3, () => { k.pose = ['kneel', 1]; audio.play('kneel'); }], [late + 0.6, () => { k.pose = ['kneel', 0]; if (!again) { audio.play('zap'); bolt(D.home - 74, F, 0.4); bolt(D.home + 78, F, 0); } }], [late + 0.9, () => { k.pose = 'idle'; }],
      [late + 1.5, () => { k.pose = ['attack', 0]; audio.play('gather'); }], [late + 1.8, () => { k.pose = ['attack', 4]; audio.play('zap'); audio.play('thunder', 1); this.hud.flash(0.35); bolt(k.x + k.facing * 16, F - 44, 0.6); }], [late + bar, () => {}],
    ];
    const wait = again ? 0.2 : 7.6, before: [number, () => void][] = again ? [] : [[0.2, () => {
      if (this.skipping) return;
      audio.play('memory');
      this.cast('plate_none', D.home - 66, F, [{ for: 1.4, face: 1 }, { pose: ['reach', 2], for: 1, face: 1 }, { wear: 'runed_none', pose: ['reach', 3], for: 0.9, face: 1 }, { for: 1.1, face: 1 }, { go: D.home - 240, speed: 46 }], { ghost: 'gold' });
      this.cast('storm', D.home + 2, F, [{ for: 2.6, face: -1 }, { pose: 'kneel', for: 0.5, face: -1 }, { pose: ['kneel', 3], for: 2.6 }], { ghost: 'gold' });
    }], [6.2, () => audio.rain(0.12)]]; // even the rain holds its breath
    this.cut([...before, ...up.map(([t, f]): [number, () => void] => [t + wait, f])], { eye, end: () => {
      this.actors.filter((a) => a.sheet === 'storm' || a.sheet.startsWith('runed') || a.sheet.startsWith('plate')).forEach((a) => a.play([])); audio.song('knight'); this.mind = 'pace'; this.t = 0; this.hits = 0; this.next = 0; this.heal(); this.hud.boss(1, { open: false });
    } });
  }
  private strikeHim() {
    const k = this.knight;
    if (!this.open) { if (this.mind !== 'recoil') this.glance(210); return; }
    this.hits++; audio.play('clash'); this.hold = 0.1; this.trauma.add(0.6); this.flash(k.x, F - 24, 5, 0x9adfff); this.sparks.explode(40, k.x, F - 26); this.hud.boss(1 - this.hits / D.hits, { open: false }); this.pop('Hit', () => [k.x, k.y - 62], 'yes');
    k.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL); this.time.delayedCall(80, () => k.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
    if (this.hits >= D.hits) { this.beaten(); return; }
    this.mind = 'recoil'; this.t = 0; k.vx = Math.sign(k.x - this.body.x || 1) * 210; k.vy = -200; k.pose = ['pull', 3];
  }
  private beaten() {
    const k = this.knight; this.mind = 'gone'; this.waves = []; this.marks = []; k.vx = 0; this.hearts = null; this.hud.health(null); this.hud.boss(null); audio.song(); this.dismiss(true); this.machine.send('do:duel');
    k.facing = Math.sign(this.body.x - k.x) || 1;
    const x = () => k.x;
    this.cut([
      [0, () => { audio.play('thunder'); this.hud.flash(0.6); this.trauma.add(0.7); k.pose = ['pull', 3]; }], [0.9, () => { k.pose = 'idle'; this.facing = Math.sign(k.x - this.body.x) || 1; }],
      // He sees who it is.
      [1.7, () => audio.play('theme', 0)], [2.1, () => audio.play('theme', 1)], [2.5, () => { audio.play('theme', 2); k.pose = ['kneel', 0]; }], [2.8, () => { k.pose = ['kneel', 1]; audio.play('kneel'); }], [3.1, () => { k.pose = ['kneel', 3]; }], [3.4, () => audio.play('theme', 3)], [3.9, () => audio.play('theme', 4)],
      ...Array.from({ length: 10 }, (_, i): [number, () => void] => [4.2 + i * 0.12, () => { k.sprite.setAlpha(1 - i / 10); this.embers.explode(10, x() + Phaser.Math.Between(-10, 10), F - Phaser.Math.Between(4, 44)); }]),
      [5.5, () => { k.hidden = true; audio.play('theme', 5); }], [5.9, () => {}],
    ], { eye: () => ({ x: (k.x + this.body.x) / 2, y: F - 60 }), end: () => { k.hidden = true; audio.rain(0.35); this.don(() => { this.unblock('left'); this.raise(this.gates.get('duel')!, 'gate:duel', 1100); }, true); } });
  }
  protected downed() {
    this.mind = 'still'; this.waves = []; this.marks = []; this.hearts = null; audio.song(); this.hud.boss(null); this.dismiss(true);
    this.respawn(620, F, () => { this.unblock('left'); this.hud.health(null); this.knight.put(D.home); this.knight.pose = ['kneel', 3]; this.knight.facing = -1; });
  }

  protected tick(awake: boolean) {
    super.tick(awake);
    if (awake && this.mind === 'still' && this.body.x > D.begin && !this.done('duel')) { this.meet(); return; }
    if (this.fighting && awake) this.think();
    this.knight.step(); if (this.fighting) this.knight.x = Phaser.Math.Clamp(this.knight.x, D.left, D.right);
    for (const w of this.waves) { w.x += w.dir * 185 * STEP; w.t -= STEP; if (Math.random() < 0.4) this.sparks.emitParticleAt(w.x, F - 3, 1); if (Math.abs(w.x - this.body.x) < 8 && this.body.y > F - 11) this.hurt(w.x - w.dir * 20); }
    this.waves = this.waves.filter((w) => w.t > 0);
    for (const m of this.marks) if ((m.t -= STEP) <= 0) { this.arc([m.x + Phaser.Math.Between(-30, 30), -10], [m.x, F], 0.3); audio.play('zap'); this.trauma.add(0.3); this.flash(m.x, F - 20, 4, 0x9adfff); this.sparks.explode(14, m.x, F - 4); if (Math.abs(m.x - this.body.x) < 17) this.hurt(m.x); }
    this.marks = this.marks.filter((m) => m.t > 0);
    if (this.mind === 'still' && (this.rumble -= STEP) < 0) { this.rumble = 7 + Math.random() * 6; if (awake) { audio.play('thunder', 0); this.hud.flash(0.12); } }
  }
  private think() {
    this.ward = Math.max(0, this.ward - STEP);
    const k = this.knight, b = this.body, angry = this.hits >= 2, slow = angry ? 0.8 : 1, d = b.x - k.x;
    this.t += STEP; const to = (m: Mind) => { if (this.fighting) { this.mind = m; this.t = 0; } }; // a blow that ends it ends it
    if (this.mind === 'pace') {
      k.facing = Math.sign(d) || 1; k.vx = Math.abs(d) > 130 ? Math.sign(d) * 78 : Math.abs(d) < 70 ? -Math.sign(d) * 46 : 0; k.pose = k.vx ? 'run' : 'idle';
      if (this.t > 0.75 * slow) { this.move = (['leap', 'thrust', 'leap', 'call'] as const)[this.next++ % 4]; k.vx = 0; audio.play('gather'); to('tell'); }
    } else if (this.mind === 'tell') {
      k.pose = this.move === 'leap' ? ['kneel', 1] : this.move === 'thrust' ? ['attack', 1] : ['attack', 0]; if (Math.random() < 0.5) this.sparks.emitParticleAt(k.x + k.facing * 14, F - 50, 1);
      if (this.t > (this.move === 'call' ? 0.45 : 0.62) * slow) {
        if (this.move === 'leap') {
          // He goes for whichever of you is nearest.
          const who = [b.x, ...this.echoes.map((e) => e.x)].sort((p, q) => Math.abs(p - k.x) - Math.abs(q - k.x))[0]; k.facing = Math.sign(who - k.x) || 1; k.vy = -430; k.vx = Phaser.Math.Clamp((who - k.x) / 0.95, -320, 320); audio.play('jump'); this.dust.explode(12, k.x, F);
        } else if (this.move === 'thrust') { k.vx = k.facing * 350; audio.play('swing'); } else { audio.play('thunder', 0); const n = angry ? 5 : 3; for (let i = 0; i < n; i++) this.marks.push({ x: Phaser.Math.Clamp(b.x + (i - (n - 1) / 2) * 74, D.left - 10, D.right + 10), t: 0.95 + i * 0.09 }); }
        to(this.move);
      }
    } else if (this.mind === 'thrust') {
      k.pose = ['attack', 4]; this.dust.emitParticleAt(k.x, F, 1); if (Math.abs(b.x - k.x - k.facing * 14) < 28 && b.y > F - 26) this.hurt(k.x);
      if (this.t > 0.6) { k.vx = 0; to('pace'); }
    } else if (this.mind === 'leap') {
      k.pose = ['attack', k.vy < 0 ? 1 : 4];
      if (this.t > 0.1 && k.grounded) {
        k.vx = 0; audio.play('slam'); audio.play('zap'); this.trauma.add(0.7); this.hold = 0.05; this.chips.explode(12, k.x, F); this.flash(k.x, F - 20, 4, 0x9adfff);
        this.waves.push({ x: k.x, dir: 1, t: 1.5 }, { x: k.x, dir: -1, t: 1.5 }); if (Math.abs(b.x - k.x) < 24 && b.y > F - 24) this.hurt(k.x); to('stuck');
        audio.play('charged'); this.hud.boss(1 - this.hits / D.hits, { open: true }); this.pop('Vulnerable', () => [k.x, k.y - 74], 'yes');
      }
    } else if (this.mind === 'stuck') { k.vx = 0; k.pose = ['pull', Math.floor(this.t * 7) % 6]; if (Math.random() < 0.3) this.sparks.emitParticleAt(k.x + k.facing * 12, F - 6, 1); if (this.t > 2.8 * slow) { audio.play('ward'); this.ward = 0.45; this.hud.boss(1 - this.hits / D.hits, { open: false }); to('pace'); } } else if (this.mind === 'call') { k.vx = 0; k.pose = ['attack', 0]; if (this.t > 1.3) to('pace'); } else if (this.mind === 'recoil') { k.vx *= 0.97; if (this.t > 0.7) { k.vx = 0; to('pace'); } }
  }

  protected frame(alpha: number, delta: number) {
    super.frame(alpha, delta);
    this.knight.draw(alpha); this.glow.setPosition(this.knight.x, this.knight.y - 40).setIntensity(this.mind === 'gone' ? 0 : this.fighting ? 2 : 0.9);
    const g = this.g.clear(), k = this.knight, open = this.open, live = this.fighting && k.sprite.visible;
    // Gold and coming apart while he's stuck. Cold steel, with a shell that lights up when it's struck, the rest of the time.
    this.glow.setColor(open ? 0xffb040 : 0x7ceaf0); if (open) this.glow.intensity = 3.2 + Math.sin(this.clock * 18) * 0.8;
    if (live && k.sprite.tintMode !== Phaser.TintModes.FILL) k.sprite.setTint(open ? (Math.floor(this.clock * 9) % 2 ? 0xffc860 : 0xfff0c0) : 0xb8d4ff);
    this.pip.setVisible(live && open).setPosition(Math.round(k.x), Math.round(k.y - 60 + Math.floor(this.clock * 5) % 2 * 3));
    if (live && open) {
      const x = k.x + k.facing * 13, bolt = (x0: number, y0: number, reach: number) => { g.lineStyle(1, 0xffe9a0, 0.9).beginPath().moveTo(x0, y0); let q = x0, r = y0; for (let i = 0; i < 4; i++) { q += Phaser.Math.Between(-reach, reach); r -= Phaser.Math.Between(4, 9); g.lineTo(q, r); } g.strokePath(); };
      g.fillStyle(0xffc040, 0.25 + 0.15 * Math.sin(this.clock * 14)).fillEllipse(k.x, F - 1, 64, 9); for (let i = 0; i < 3; i++) bolt(x, F - 2, 8);
    } else if (live) {
      const a = this.ward > 0 ? this.ward / 0.45 : 0.1 + 0.05 * Math.sin(this.clock * 3), y = k.y - 25, grow = this.ward > 0 ? (1 - this.ward / 0.45) * 5 : 0;
      for (const [r, w] of [[27 + grow, 2], [23 + grow, 1]] as const) { g.lineStyle(w, w === 2 ? 0x7ab8ff : 0xe4f4ff, a).beginPath(); for (let i = 0; i <= 6; i++) { const t = (i / 6) * Math.PI * 2 + Math.PI / 6; if (i) g.lineTo(k.x + Math.cos(t) * r * 0.82, y + Math.sin(t) * r * 1.15); else g.moveTo(k.x + Math.cos(t) * r * 0.82, y + Math.sin(t) * r * 1.15); } g.strokePath(); }
      if (this.ward > 0) g.fillStyle(0x7ab8ff, a * 0.22).fillEllipse(k.x, y, 46 + grow * 2, 60 + grow * 2);
    }
    for (const w of this.waves) { const h = 11 + Math.sin(this.clock * 40) * 3; g.fillStyle(0x2c8cd4, 0.6).fillTriangle(w.x - 9, F, w.x + 9, F, w.x + w.dir * 4, F - h - 5).fillStyle(0xe4ffff, 0.9).fillTriangle(w.x - 4, F, w.x + 4, F, w.x + w.dir * 2, F - h); }
    for (const m of this.marks) { const a = 0.25 + 0.3 * (Math.floor(this.clock * 16) % 2); g.fillStyle(0x7ceaf0, a).fillEllipse(m.x, F - 1, 34, 6).fillStyle(0x7ceaf0, a * 0.3).fillRect(m.x - 2, 0, 4, F); }
  }
}
