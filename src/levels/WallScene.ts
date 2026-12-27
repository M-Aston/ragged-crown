import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { STEP } from '../entities/body.ts';
import { Foe } from '../entities/foe.ts';
import type { Tip } from '../ui/overlay.ts';
import { Garrison } from './Garrison.ts';
import { CAPTAIN as C, HEAD, WALL } from './wall.ts';

const F = C.floor;
type Move = 'slash' | 'bash' | 'charge' | 'sweep' | 'over';
type Mind = 'away' | 'pace' | 'tell' | 'blow' | 'tired' | 'open' | 'reel' | 'flag' | 'hang' | 'gone';
/** What he does on each stretch of wall. He never does the same thing twice running. */
const MOVES: Move[][] = [['slash', 'bash'], ['charge', 'slash', 'charge', 'bash'], ['sweep', 'over', 'sweep', 'bash', 'over']];
/** Seconds of warning, how long the blow lasts, and how long he's open to the hammer after it. */
const TIME: Record<Move, [tell: number, blow: number, tired: number]> = { slash: [0.5, 0.3, 0.95], bash: [0.45, 0.34, 1], charge: [0.8, 1, 1.6], sweep: [0.65, 0.34, 0.9], over: [0.8, 0.3, 1.6] };
/** Where he hangs, so that his hand is on the edge. */
const HANG = { x: C.edge + 7, y: F + 36 };

/**
 * The Castle Wall. At the far end is a captain who was told to hold it. He has no health to lose, only ground: every blow costs him a few steps, and every one he lands wins some back,
 * but never past a flag that's already down. When there's no wall left behind him, you don't finish him. You pull him up.
 */
export class Wall extends Garrison {
  private cap!: Foe; private sword!: Foe; private pole!: Foe; private mind: Mind = 'away'; private t = 0; private move: Move = 'slash'; private next = 0; private met = false; private landed = false;
  /** The end of the ground he's holding, how many flags are down, and blows taken with the last one in his hands. */
  private front = C.home; private lost = 1; private taken = 0; private poles: Phaser.GameObjects.Image[] = []; private bridge!: Phaser.GameObjects.Container; private glow!: Phaser.GameObjects.Light;
  private mark!: Phaser.GameObjects.Triangle; private g!: Phaser.GameObjects.Graphics; private swept = 0;

  constructor() { super(WALL); }
  private get fighting() { return !['away', 'hang', 'gone'].includes(this.mind); }
  private get phase() { return this.lost - 1; }

  protected build() {
    super.build(); Object.assign(this, { mind: 'away', t: 0, move: 'slash', next: 0, met: false, landed: false, front: C.home, lost: 1, taken: 0, swept: 0 });
    this.sword = new Foe(this, 'captain', C.home, F, this.meta.anims); this.pole = new Foe(this, 'captain_pole', C.home, F, this.meta.anims); this.pole.hidden = true; this.cap = this.sword;
    this.glow = this.light(C.home, F - 36, 100, 0xffd0a0, 1.6, 24); this.g = this.add.graphics().setDepth(27).setBlendMode(Phaser.BlendModes.ADD);
    this.poles = C.lines.map((x) => this.add.image(x, F, 'props', 'standard_0').setOrigin(0.5, 1).setDepth(6).setLighting(true));
    this.mark = this.add.triangle(0, 0, 0, 0, 14, 0, 7, 9, 0xffd34a).setStrokeStyle(1, 0x0b0812).setDepth(31).setVisible(false);
    // The bridge stands up against the far tower until somebody lets it down.
    this.bridge = this.add.container(C.far + 4, F).setDepth(7); for (let x = 30; x < C.far - C.edge + 14; x += 44) this.bridge.add(this.add.image(-x, 0, 'props', 'beamledge_0').setOrigin(0.5, 0)); this.bridge.setAngle(86);
    this.things.push({ id: 'captain', at: () => [this.cap.x, this.cap.y - 20], r: 20, live: () => this.fighting, ends: true, smash: () => this.smashHim(), zap: () => (this.mind === 'open' ? this.driven() : this.glance(0)), poke: () => this.glance(0) });
    this.things.push({ id: 'hand', at: () => [this.cap.x - 5, this.cap.y - 34], r: 20, live: () => this.mind === 'hang', pull: {
      seconds: 1.9, show: (k) => { const q = k * k * (3 - 2 * k); this.cap.floor = HANG.y - (HANG.y - F) * q; this.cap.put(HANG.x - 9 * q); },
      beat: () => { this.dust.explode(3, C.edge - 2, F); if (Math.random() < 0.4) audio.play('creak'); }, done: () => this.rescue(),
    } });
    this.uses.push({ id: 'head', x: HEAD[0], y: HEAD[1] - 50, reach: 22, live: () => !this.done('head') && this.body.y < HEAD[1] + 4, act: () => { this.playAct('reach'); this.machine.send('read:head'); } });
  }
  protected sync() {
    super.sync();
    if (this.done('captain')) { this.mind = 'gone'; this.lost = 3; this.cap.put(C.edge - 26); this.cap.pose = ['rise', 0]; this.cap.facing = -1; this.poles.forEach((_, i) => this.topple(i, true)); this.lowered(); } else if (this.done('hang')) this.dangle(); else this.muster();
  }
  /** Back where he started, with all his flags up. */
  private muster() {
    this.sword.hidden = false; this.pole.hidden = true; this.cap = this.sword; this.sword.floor = F; this.sword.put(C.home); this.sword.facing = this.met ? -1 : 1; this.sword.pose = 'idle';
    this.mind = 'away'; this.t = 0; this.next = 0; this.front = C.home; this.lost = 1; this.taken = 0; this.poles.forEach((p, i) => { this.tweens.killTweensOf(p); p.setVisible(true).setAngle(i ? 0 : -82); });
  }
  protected afresh() { super.afresh(); if (!this.done('hang')) this.muster(); }
  protected tired() { return super.tired() && !this.done('hang'); }
  protected downed() { if (this.fighting) { audio.song(); this.mind = 'away'; this.cap.vx = 0; } super.downed(); }
  /** Going over the edge once he's hanging there doesn't mean fighting him again. */
  protected fallen() { if (this.done('hang')) this.respawn(C.edge - 90, F); else super.fallen(); }
  protected react(e: string) {
    if (e === 'head') { audio.play('memory'); this.embers.explode(16, HEAD[0], HEAD[1] - 14); this.flash(HEAD[0], HEAD[1] - 20, 2.4, 0xc090ff); return; }
    if (e === 'hang' || e === 'captain') return;
    super.react(e);
  }
  protected look() { const b = this.body; if (this.mind === 'hang' && b.x > C.edge - 260) return { x: C.edge + 46, y: F - 60 }; return this.fighting ? { x: b.x + Phaser.Math.Clamp(this.cap.x - b.x, -170, 170) * 0.55, y: F - 60 } : super.look(); }
  protected lesson(): Tip[] {
    if (this.mind === 'hang' && this.body.x > C.edge - 170) return this.gearNow !== 'chain' ? this.overHead('1') : this.body.x > C.edge - 92 ? this.overHead(this.keys.autoAim ? 'Hold F' : 'Hold') : [];
    if (!this.fighting) return super.lesson();
    return this.gearNow !== 'hammer' ? this.overHead('3') : ['tired', 'open'].includes(this.mind) && this.front < C.home + 100 && Math.abs(this.cap.x - this.body.x) < 60 ? this.overHead(this.useKey()) : [];
  }

  // ---------------------------------------------------------------- the fight
  private meet() {
    const k = this.cap, go = () => { this.mind = 'pace'; this.t = 0; audio.song('captain'); }; this.echoes.length && this.dismiss(true);
    if (this.met) { k.facing = -1; audio.play('horn'); go(); return; }
    this.met = true;
    this.cut([[0.5, () => audio.play('links')], [0.9, () => { k.facing = -1; audio.play('unsheathe'); }], [1.5, () => { k.pose = ['attack', 0]; audio.play('horn'); this.trauma.add(0.2); }], [2.5, () => { k.pose = 'idle'; }], [2.8, () => {}]], { eye: () => ({ x: C.home - 40, y: F - 60 }), end: () => { k.facing = -1; go(); } });
  }
  private glance(shove: number) {
    const k = this.cap; audio.play('ward'); this.hold = 0.05; this.trauma.add(0.25); this.sparks.explode(14, k.x + k.facing * 10, k.y - 24); this.flash(k.x, k.y - 24, 3, 0xff9a70); this.pop('Shielded', () => [k.x, k.y - 62], 'no');
    if (shove) { this.body.vx = Math.sign(this.body.x - k.x || -1) * shove; this.stun = 0.14; }
  }
  private smashHim() {
    if (this.mind === 'open') { this.driven(); return; }
    if (this.mind !== 'tired') { if (this.mind !== 'reel') this.glance(190); return; }
    const k = this.cap; this.mind = 'open'; this.t = 0; k.vx = 40; audio.play('clash'); audio.play('parry'); this.chips.explode(6, k.x - 10, F - 26); this.hold = 0.08; this.trauma.add(0.35); this.pop('Vulnerable', () => [k.x, k.y - 66], 'yes');
  }
  /** Another few steps of wall gone. */
  private driven() {
    const k = this.cap; audio.play('clash'); audio.play('slam'); this.hold = 0.1; this.trauma.add(0.6); this.flash(k.x, F - 24, 4, 0xffc080); this.sparks.explode(34, k.x, F - 26); this.pop('Hit', () => [k.x, k.y - 62], 'yes');
    if (this.phase === 2) { if (++this.taken >= C.blows) { this.over(); return; } } else this.front = Math.min(C.last, this.front + C.push);
    this.mind = 'reel'; this.t = 0; k.pose = ['pull', 3]; k.vy = -170; k.vx = Phaser.Math.Clamp((this.front - k.x) / 0.4, -520, 520);
  }
  private struck() { this.front = Math.max(this.front - C.gain, this.phase === 0 ? C.home : C.lines[this.phase] + 10); }

  private fight() {
    const k = this.cap, b = this.body, d = b.x - k.x, p = this.phase; this.t += STEP; const to = (m: Mind) => { this.mind = m; this.t = 0; };
    // Nobody gets behind him.
    if (d > -4 && d < 90 && ['pace', 'tell'].includes(this.mind) && this.stun <= 0) { k.facing = 1; audio.play('ward'); this.trauma.add(0.2); b.vx = -250; b.vy = -170; b.grounded = false; this.stun = 0.3; this.sparks.explode(8, b.x, b.y - 20); }
    if (this.mind === 'pace') {
      const here = b.x > C.left - 50, want = here ? Phaser.Math.Clamp(b.x + 46, this.front - 84, this.front) : this.front, go = want - k.x; k.vx = Math.abs(go) > 4 ? Math.sign(go) * (p ? 88 : 70) : 0; k.pose = k.vx ? 'run' : 'idle'; k.facing = k.vx > 0 && !here ? 1 : -1;
      if (here && k.x < this.front + 6 && this.t > [0.8, 0.65, 0.6][p] && (Math.abs(d) < 74 || (p === 1 && Math.abs(d) > 100 && (this.move !== 'charge' || this.t > 2.4)))) {
        const set = MOVES[p]; let m = Math.abs(d) > 100 && p === 1 ? 'charge' : set[this.next++ % set.length]; if (m === this.move && Math.abs(d) < 100) m = set[this.next++ % set.length];
        this.move = m as Move; k.vx = 0; k.facing = -1; audio.play('warn', ['slash', 'bash', 'charge', 'sweep', 'over'].indexOf(m)); to('tell');
      }
      return;
    }
    const [tell, blow, tired] = TIME[this.move];
    if (this.mind === 'tell') {
      k.vx = this.move === 'bash' ? 14 : 0; k.pose = this.move === 'bash' ? ['pull', 3] : this.move === 'charge' ? ['kneel', 1] : this.move === 'over' ? ['attack', this.t < 0.2 ? 0 : 1] : ['attack', this.t < 0.14 ? 1 : 2];
      if (this.move === 'charge') { if (Math.random() < 0.4) this.dust.emitParticleAt(k.x + 12, F, 1); } else if (this.t > tell - 0.3 && this.t - STEP <= tell - 0.3) this.gleam(k.x + (this.move === 'bash' ? -10 : 22), F - (this.move === 'over' ? 62 : 40));
      if (this.t > tell) { to('blow'); this.landed = false; audio.play(this.move === 'charge' ? 'gather' : 'swing'); if (this.move === 'sweep') this.swept = 0.34; }
    } else if (this.mind === 'blow') {
      const hit = (from: number, reach: number, tall = 30) => { if (!this.landed && this.swipe(k.x, F, k.facing, from, reach, tall)) { this.landed = true; this.struck(); return true; } return false; };
      if (this.move === 'slash') { k.vx = this.t < 0.14 ? k.facing * 130 : 0; k.pose = ['attack', this.t < 0.05 ? 3 : 4]; if (this.t > 0.04) hit(-6, 50); } else if (this.move === 'bash') { k.vx = this.t < 0.22 ? k.facing * 260 : 0; k.pose = ['reach', 2]; if (hit(-8, 26)) b.vx *= 1.6; } else if (this.move === 'charge') {
        k.vx = k.facing * 330; k.pose = 'run'; this.dust.emitParticleAt(k.x, F, 1); hit(-14, 20, 24); if (k.x < C.left + 6) this.t = blow;
      } else if (this.move === 'sweep') { k.pose = ['attack', 4]; if (this.t > 0.04 && b.y > F - 20) { if (hit(-86, 86, 20)) b.vx *= 1.2; } } else {
        k.pose = ['attack', this.t < 0.1 ? 3 : 4]; if (this.t > 0.1 && this.t - STEP <= 0.1) { audio.play('slam'); audio.play('crumble'); this.trauma.add(0.6); this.chips.explode(14, k.x + k.facing * 60, F); this.dust.explode(22, k.x + k.facing * 60, F); } if (this.t > 0.1 && this.t < 0.2) hit(0, 96, 60);
      }
      if (this.t >= blow) { k.vx = 0; to('tired'); }
    } else if (this.mind === 'tired') { k.vx = 0; k.pose = this.move === 'over' || this.move === 'sweep' ? ['attack', 6] : this.move === 'charge' ? ['pull', Math.floor(this.t * 7) % 6] : ['attack', 6]; if (this.t > tired) { audio.play('clunk'); to('pace'); } } else if (this.mind === 'open') { k.vx *= 0.85; k.pose = ['pull', 3]; if (this.t > 1.2) { audio.play('clunk'); to('pace'); } } else if (this.mind === 'reel') {
      if (this.t > 0.1 && k.grounded) k.vx *= 0.8;
      if (this.t > 0.6) { k.vx = 0; k.facing = -1; const now = C.lines.filter((x) => this.front > x).length; if (now > this.lost) { this.lost = now; this.next = 0; if (now === 3) { to('flag'); audio.duck(1.2, 0.3); return; } this.topple(now - 1); } to('pace'); }
    } else if (this.mind === 'flag') {
      // The last one. He'd rather swing it than see it fall.
      k.facing = 1; k.vx = 0; k.pose = ['reach', Math.min(2, Math.floor(this.t * 5))];
      if (this.t > 0.7 && this.cap === this.sword) { audio.play('clang'); audio.play('crumble'); this.trauma.add(0.5); this.chips.explode(16, C.lines[2], F); this.poles[2].setVisible(false); this.sword.hidden = true; this.pole.hidden = false; this.pole.put(k.x); this.cap = this.pole; this.cap.facing = -1; audio.play('horn'); }
      if (this.cap === this.pole) { this.cap.facing = -1; this.cap.pose = 'idle'; } if (this.t > 1.5) to('pace');
    }
  }
  private topple(i: number, quiet = false) { const p = this.poles[i]; if (quiet) { p.setAngle(-82).setVisible(i < 2); return; } audio.play('creak'); this.tweens.add({ targets: p, angle: -82, duration: 700, ease: 'Bounce.easeOut' }); this.time.delayedCall(260, () => { audio.play('clatter'); this.dust.explode(14, p.x - 50, F); }); }

  // ---------------------------------------------------------------- what happens instead of winning
  /** There's no more wall. */
  private over() {
    const k = this.cap; this.mind = 'gone'; audio.song(); this.dismiss(true); this.machine.send('hang'); k.facing = -1; k.pose = ['pull', 3]; k.vx = 0;
    const fall = { x: k.x, y: F }; let t = -1; const step = () => { if (t >= 0 && t < 1) { t = Math.min(1, t + 1 / 24); k.floor = 9999; k.y = fall.y - Math.sin(t * Math.PI) * 26 + t * t * (HANG.y - F); k.x = fall.x + (HANG.x - fall.x) * t; } };
    this.cut([[0, () => { t = 0; this.hold = 0.14; this.hud.flash(0.3); }], ...Array.from({ length: 24 }, (_, i): [number, () => void] => [0.02 + i * 0.018, step]),
      [0.5, () => { this.dangle(); audio.play('hook'); audio.play('crumble'); this.trauma.add(0.5); this.chips.explode(18, C.edge, F); this.dust.explode(16, C.edge - 6, F); }],
      [1.3, () => audio.play('heart')], [2.2, () => { audio.play('heart'); this.chips.explode(3, C.edge, F + 4); audio.play('creak'); }], [2.9, () => {}]], { eye: () => ({ x: C.edge - 50, y: F - 40 }), end: () => { this.dangle(); this.held = 0; this.regear(); } });
  }
  private dangle() {
    this.pole.hidden = true; this.sword.hidden = false; this.cap = this.sword; this.mind = 'hang'; this.lost = 3; this.poles.forEach((_, i) => this.topple(i, true));
    this.cap.floor = HANG.y; this.cap.put(HANG.x); this.cap.facing = -1; this.cap.pose = ['jump', 0]; this.body.x = Math.min(this.body.x, C.edge - 12);
  }
  private rescue() {
    const k = this.cap; this.mind = 'gone'; k.floor = F; k.put(C.edge - 26); k.facing = -1; k.pose = ['rise', 2]; const x = k.x;
    this.cut([
      [0, () => { audio.play('thud'); this.dust.explode(14, x, F); this.posed = 'idle'; this.facing = 1; if (this.body.x > x - 40) this.stroll = -1; }], [0.5, () => { this.stroll = 0; this.facing = 1; }], [0.8, () => { k.pose = ['kneel', 2]; }],
      [1.7, () => { k.pose = ['rise', 0]; audio.play('clatter'); }],
      // Out he gets. One look at the wall, with nobody on it. Then a salute, and he lets the bridge down.
      [2.1, () => { audio.play('freed'); this.flash(x, F - 26, 6, 0xffd890); this.embers.explode(60, x, F - 22); this.hud.flash(0.25); if (this.skipping) return; this.cast('captain', x, F, [{ for: 0.9, face: 1 }, { for: 1.9, face: -1 }, { pose: ['reach', 1], for: 0.2, face: -1 }, { pose: ['reach', 3], for: 1.3, face: -1 }, { for: 0.4, face: 1 }, { pose: ['reach', 2], for: 1.5, face: 1 }, { go: C.far + 26, speed: 58 }], { ghost: 'gold' }); }],
      [3, () => audio.play('memory')], [6.9, () => { audio.play('horn'); audio.play('links'); if (!this.skipping) this.tweens.add({ targets: this.bridge, angle: 0, duration: 800, ease: 'Bounce.easeOut' }); }],
      [7.25, () => { audio.play('slam'); this.trauma.add(0.5); this.lowered(); this.dust.explode(26, C.edge, F); }], [9, () => {}],
    ], { eye: () => ({ x: C.edge - 40, y: F - 60 }), end: () => { this.tweens.killTweensOf(this.bridge); this.lowered(); this.machine.send('rescue'); this.hearts = null; this.hud.health(null); } });
  }
  private lowered() { if (!this.world.platforms.some((p) => p.from === C.edge - 6)) this.world.platforms.push({ from: C.edge - 6, to: C.far + 6, top: F }); if (!this.tweens.isTweening(this.bridge)) this.bridge.setAngle(0); }

  protected begin() { super.begin(); if (this.done('captain')) { this.hearts = null; this.hud.health(null); } }
  protected tick(awake: boolean) {
    super.tick(awake);
    if (awake && this.mode === 'play' && this.mind === 'away' && this.body.x > C.begin && !this.done('hang')) { this.meet(); return; }
    if (this.fighting) { if (awake) this.fight(); else this.cap.vx = 0; }
    if (this.mind !== 'gone' && this.mind !== 'hang') { this.cap.step(); if (this.fighting) this.cap.x = Phaser.Math.Clamp(this.cap.x, C.left, C.last + 8); }
    this.swept = Math.max(0, this.swept - STEP);
  }
  protected frame(alpha: number, delta: number) {
    super.frame(alpha, delta); this.sword.draw(alpha); this.pole.draw(alpha);
    const k = this.cap, open = this.mind === 'tired' || this.mind === 'open', empty = this.mind === 'gone' && this.done('hang') && Array.isArray(k.pose) && k.pose[0] === 'rise' && k.pose[1] === 0;
    this.glow.setPosition(k.x, k.y - 34).setColor(open ? 0xffb040 : 0xffd0a0).setIntensity(empty ? 0.5 : open ? 2.6 : 1.6);
    k.sprite.setTint(empty ? 0x8c88a4 : open ? (Math.floor(this.clock * 9) % 2 ? 0xffc860 : 0xfff0c0) : 0xffffff);
    this.mark.setVisible(this.fighting && open).setPosition(Math.round(k.x), Math.round(k.y - 60 + (Math.floor(this.clock * 5) % 2) * 3));
    this.poles.forEach((p, i) => p.setFrame(`standard_${Math.floor(this.clock * 7 + i * 2) % 6}`));
    const g = this.g.clear(); if (this.swept > 0) { const a = this.swept / 0.34; g.fillStyle(0xffd8a0, a * 0.7).fillEllipse(k.x, F - 5, 176 * (1.05 - a * 0.4), 9).fillStyle(0xffffff, a * 0.6).fillEllipse(k.x, F - 5, 150 * (1.05 - a * 0.4), 3); }
  }
}
