import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { STEP } from '../entities/body.ts';
import type { Echo } from '../entities/echo.ts';
import { Foe } from '../entities/foe.ts';
import type { Tip } from '../ui/overlay.ts';
import { PassageRoom } from './PassageScene.ts';
import type { Person, Stretch } from './wall.ts';

type Mind = 'watch' | 'walk' | 'tell' | 'blow' | 'rest' | 'open' | 'down' | 'up' | 'gone';
interface Soldier extends Person { foe: Foe; mind: Mind; t: number; hit: boolean; /** Nobody's inside any more. */ empty: boolean; light: Phaser.GameObjects.Light }
interface Arrow { x: number; y: number; vx: number; vy: number; left: number; stuck: boolean; im: Phaser.GameObjects.Image }
interface Mark { x: number; y: number; echo?: Echo }

/** Seconds: how long each warning lasts, and what comes after it. */
const TIME = { footman: { tell: 0.5, blow: 0.28, rest: 0.75 }, archer: { tell: 0.9, blow: 0.25, rest: 1.2 } };
const SEES = { footman: 170, archer: 400 }, OPEN = 1.4, DOWN = 4, UP = 0.8, ARROW = 240;

/**
 * Places with people to fight in them. A footman hides behind his shield until it's knocked away, an archer has to stop and reload, and nobody stays down while their flag flies.
 * Everyone here is a person stuck in a suit of armour. Beat them once and they get out. After that it's only the suit.
 */
export abstract class Garrison extends PassageRoom {
  protected folk: Soldier[] = []; private arrows: Arrow[] = []; private fires: { im: Phaser.GameObjects.Sprite; light: { base: number } }[] = []; private flags = new Map<string, { im: Phaser.GameObjects.Image; burn: number; lift: number }>();
  /** Counts down to when somebody else may start an attack, so two never land together. */
  private quiet = 0; private stood = false; private pips: Phaser.GameObjects.Triangle[] = [];

  constructor(protected readonly q: Stretch) { super(q); }
  protected get floor() { return this.q.exit.y; }

  protected build() {
    super.build(); this.folk = []; this.arrows = []; this.flags = new Map(); this.quiet = 0; this.stood = false; this.pips = [];
    this.fires = this.q.fires.map((x, i) => {
      const im = this.add.sprite(x, this.floor, 'props', 'deadfire_0').setOrigin(0.5, 1).setDepth(5).setLighting(true), light = this.flicker(this.light(x, this.floor - 50, 170, 0xffb060, 0, 30));
      this.uses.push({ id: `rest${i}`, x, y: this.floor - 60, reach: 26, live: () => this.done(`fire${i}`) && this.tired(), act: () => this.sit(i) });
      return { im, light };
    });
    for (const p of this.q.people) {
      const s: Soldier = { ...p, foe: new Foe(this, p.who, p.x, p.y, this.meta.anims), mind: 'watch', t: 0, hit: false, empty: false, light: this.light(p.x, p.y - 30, 60, 0xffe0c0, 0.9, 24) }; this.folk.push(s);
      if (p.who === 'bearer') {
        this.flags.set(p.id, { im: this.add.image(p.x, p.y, 'props', 'standard_0').setOrigin(0.5, 1).setDepth(17).setLighting(true), burn: 0, lift: 0 });
        this.things.push({ id: p.id, at: () => [p.x - 10, p.y - 62], r: 34, live: () => this.flies(p.id), burn: () => { this.machine.send(`free:${p.id}`); } }); continue;
      }
      const live = () => !['down', 'up', 'gone'].includes(s.mind);
      this.things.push({ id: p.id, at: () => [s.foe.x, s.foe.y - 20], r: 18, live, ends: true, smash: () => this.smashed(s), zap: () => this.zapped(s), poke: () => { audio.play('clink'); this.sparks.explode(4, s.foe.x, s.foe.y - 22); } });
    }
  }
  private flies(id?: string) { return !!id && !this.done(id); }

  protected sync() {
    super.sync(); const at = this.lastFire; if (at !== null) this.body.put(at + 30, this.floor);
    this.q.fires.forEach((_, i) => { if (this.done(`fire${i}`)) this.kindle(i, true); });
    this.flags.forEach((f, id) => { if (!this.flies(id)) f.burn = 9; }); this.stand();
  }
  protected begin() { super.begin(); this.heal(); }
  /** Leans towards an archer, so you can see who's shooting at you. */
  protected look() {
    const at = super.look(), b = this.body, a = this.folk.find((s) => s.who === 'archer' && !['down', 'gone'].includes(s.mind) && Math.abs(s.x - b.x) < (s.sees ?? SEES.archer) + 60);
    return a ? { x: b.x + Phaser.Math.Clamp((a.x - b.x) * 0.45, -160, 160), y: at.y } : at;
  }
  /** The last fire you got to. */
  protected get lastFire() { return this.q.fires.filter((_, i) => this.done(`fire${i}`)).at(-1) ?? null; }
  private kindle(i: number, quiet = false) {
    const { im, light } = this.fires[i]; im.play({ key: 'p-brazier', startFrame: i }); light.base = 2.2; if (quiet) return;
    audio.play('fire'); audio.play('note'); this.flash(im.x, im.y - 40, 3.4, 0xffa040); this.embers.explode(34, im.x, im.y - 34);
  }
  /** Is there any reason to sit down? */
  protected tired() { return this.mode === 'play' && ((this.hearts ?? 5) < 5 || this.folk.some((s) => s.who !== 'bearer' && ['down', 'gone'].includes(s.mind))); }
  /** Hearts back, and so is everybody else. */
  private sit(i: number) { this.playAct('kneel'); audio.play('don'); this.echoes.length && this.dismiss(true); this.respawn(this.q.fires[i] + 30, this.floor, () => this.afresh()); }
  protected afresh() { this.stand(); this.heal(); }
  /** Puts everyone back where they were told to be. */
  private stand() {
    for (const a of this.arrows) a.im.destroy(); this.arrows = []; this.quiet = 0.6;
    for (const s of this.folk) {
      s.empty = this.done(s.id); s.foe.put(s.x); s.foe.facing = this.body.x < s.x ? -1 : 1; s.t = 0; s.hit = false;
      s.mind = s.who === 'bearer' && s.empty ? 'gone' : 'watch'; s.foe.pose = s.mind === 'gone' ? ['rise', 0] : 'idle';
    }
  }
  /** Back to the last fire. */
  protected downed() { this.dismiss(true); this.respawn((this.lastFire ?? this.q.start[0]) + 30, this.floor, () => this.afresh()); }

  protected react(e: string) {
    const [kind, id] = e.split(':');
    if (kind === 'fire') { this.kindle(Number(id)); return; }
    if (kind !== 'free') { super.react(e); return; }
    const s = this.folk.find((q) => q.id === id)!, f = this.flags.get(id), { x, y } = s.foe;
    if (f) { f.burn = 0.01; audio.play('burn'); this.flash(x - 10, y - 70, 4, 0xff8a30); this.trauma.add(0.25); s.mind = 'gone'; s.t = 0; this.time.delayedCall(500, () => { s.foe.pose = ['rise', 0]; audio.play('clatter'); this.dust.explode(8, x, y); }); }
    this.time.delayedCall(f ? 1100 : 0, () => this.leaves(x, y)); s.empty = true;
  }
  /** Whoever was in there looks at their own hands, and goes home. */
  protected leaves(x: number, y: number, sheet = 'jerkin_none') {
    audio.play('freed'); this.flash(x, y - 24, 4, 0xffd890); this.embers.explode(36, x, y - 20);
    this.cast(sheet, x, y, [{ for: 0.7, face: 1 }, { pose: ['reach', 1], for: 0.8, face: 1 }, { for: 0.4, face: -1 }, { go: x - 170, speed: 62 }], { ghost: 'gold' });
  }

  // ---------------------------------------------------------------- hitting them
  private smashed(s: Soldier) {
    const { foe } = s, away = Math.sign(foe.x - this.body.x) || 1;
    if (s.who === 'archer' || s.mind === 'tell' || s.mind === 'open') { this.taught.add(s.who); this.fell(s, away); return; }
    audio.play('clash'); this.chips.explode(4, foe.x - away * 10, foe.y - 24); s.mind = 'open'; s.t = 0; foe.vx = away * 90;
  }
  private zapped(s: Soldier) {
    const { foe } = s; if (s.who === 'archer' || s.mind === 'tell' || s.mind === 'open') { this.taught.add(s.who); this.fell(s, Math.sign(foe.x - this.body.x) || 1); return; }
    audio.play('ward'); this.sparks.explode(10, foe.x, foe.y - 24); this.pop('Shielded', () => [foe.x, foe.y - 56], 'no');
  }
  private fell(s: Soldier, away: number) {
    const { foe } = s; s.mind = 'down'; s.t = 0; foe.vx = away * 110; foe.pose = ['pull', 3]; audio.play('clash'); audio.play('clatter'); this.trauma.add(0.35); this.sparks.explode(20, foe.x, foe.y - 24); this.flash(foe.x, foe.y - 24, 3);
    this.time.delayedCall(180, () => { if (s.mind === 'down') { foe.pose = ['rise', 0]; this.dust.explode(10, foe.x, foe.y); } });
  }

  // ---------------------------------------------------------------- what they do
  /** Whichever of you is nearest: you, or an echo. */
  protected prey(x: number): Mark { return [{ x: this.body.x, y: this.body.y } as Mark, ...this.echoes.map((e) => ({ x: e.x, y: e.y, echo: e }))].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; }
  /** Hits everyone inside this reach. True if it was you. */
  protected swipe(x: number, y: number, dir: number, from: number, to: number, tall = 30) {
    const inside = (q: Mark) => { const d = (q.x - x) * dir; return d > from && d < to && Math.abs(q.y - y) < tall; };
    for (const e of this.echoes) if (inside(e)) this.lose(e);
    return inside(this.body) && this.hurt(x);
  }
  /** Nobody shoots at a fire, or past one. */
  private past(s: Soldier, m: Mark) { const d = m.x - s.x; return this.q.fires.some((f) => (f - s.x) * d > 0 && Math.abs(f - s.x) < Math.abs(d) + 96); }
  private tellOf(s: Soldier) { s.mind = 'tell'; s.t = 0; s.hit = false; s.foe.vx = 0; this.quiet = TIME[s.who as 'archer'].tell + 0.3; audio.play(s.who === 'archer' ? 'string' : 'unsheathe'); }
  private think(s: Soldier) {
    const { foe } = s, m = this.prey(foe.x), d = m.x - foe.x, level = Math.abs(m.y - s.y) < 40; s.t += STEP;
    const to = (mind: Mind) => { s.mind = mind; s.t = 0; };
    if (s.mind === 'down') {
      foe.vx *= 0.9;
      if (!this.flies(s.under)) { if (!s.empty && s.t > 0.55) this.machine.send(`free:${s.id}`); return; }
      const f = this.flags.get(s.under!)!; if (s.t > DOWN - 0.7) { if (!f.lift) audio.play('lift'); f.lift = Math.max(f.lift, 0.01); } if (s.t > DOWN) { to('up'); audio.play('links'); this.stood = true; }
      return;
    }
    if (s.mind === 'up') { foe.vx = 0; foe.pose = ['rise', Math.min(5, 1 + Math.floor((s.t / UP) * 5))]; if (s.t > UP) to('walk'); return; }
    if (s.mind === 'open') { foe.vx *= 0.88; foe.pose = ['pull', 3]; if (s.t > OPEN) to('walk'); return; }
    if (s.who === 'bearer') { foe.pose = 'idle'; if (Math.abs(d) < 200) foe.facing = Math.sign(d) || 1; return; }
    const time = TIME[s.who];
    if (s.mind === 'rest') { foe.vx = 0; foe.pose = s.who === 'footman' && s.t < 0.3 ? ['attack', 6] : 'idle'; if (s.t > time.rest) to(s.who === 'footman' ? 'walk' : 'watch'); return; }
    if (s.who === 'archer') {
      if (s.mind === 'watch') { foe.pose = 'idle'; if (Math.abs(d) < SEES.archer + 60) foe.facing = Math.sign(d) || 1; if (Math.abs(d) < (s.sees ?? SEES.archer) && s.t > 0.3 && this.quiet <= 0 && !this.past(s, m)) this.tellOf(s); } else if (s.mind === 'tell') {
        foe.facing = Math.sign(d) || foe.facing; foe.pose = ['attack', Math.min(2, Math.floor((s.t / time.tell) * 3.4))];
        if (!s.hit && s.t > time.tell - 0.35) { s.hit = true; this.gleam(foe.x + foe.facing * 24, foe.y - 27); }
        if (s.t > time.tell) { this.shoot(s, m); to('blow'); }
      } else { foe.pose = ['attack', 3]; if (s.t > time.blow) to('rest'); }
      return;
    }
    if (s.mind === 'watch') { foe.vx = 0; foe.pose = 'idle'; if (Math.abs(d) < 230 && level) foe.facing = Math.sign(d) || 1; if (Math.abs(d) < SEES.footman && level) to('walk'); } else if (s.mind === 'walk') {
      const gone = Math.abs(d) > 260 || !level, want = Phaser.Math.Clamp(gone ? s.x : m.x - Math.sign(d) * 34, s.lo, s.hi), go = want - foe.x; foe.vx = Math.abs(go) > 3 ? Math.sign(go) * 52 : 0; foe.pose = foe.vx ? 'run' : 'idle'; foe.facing = gone ? Math.sign(go) || foe.facing : Math.sign(d) || 1;
      if (gone && !foe.vx) to('watch'); else if (!gone && Math.abs(d) < 48 && Math.abs(m.y - s.y) < 34 && s.t > 0.35 && this.quiet <= 0) this.tellOf(s);
    } else if (s.mind === 'tell') { foe.pose = ['attack', s.t < 0.14 ? 1 : 2]; if (!s.hit && s.t > 0.2) { s.hit = true; this.gleam(foe.x - foe.facing * 22, foe.y - 40); } if (s.t > time.tell) { to('blow'); s.hit = false; audio.play('swing'); } } else if (s.mind === 'blow') {
      foe.vx = s.t < 0.12 ? foe.facing * 130 : 0; foe.pose = ['attack', s.t < 0.05 ? 3 : 4]; if (foe.x < s.lo - 14 || foe.x > s.hi + 14) foe.vx = 0;
      if (!s.hit && s.t > 0.04) s.hit = this.swipe(foe.x, foe.y, foe.facing, -6, 42); if (s.t > time.blow) to('rest');
    }
  }
  /** A glint, just before it comes. */
  protected gleam(x: number, y: number) { const g = this.add.image(x, y, 'fx', 'dot_4').setDepth(31).setBlendMode(Phaser.BlendModes.ADD).setScale(0); this.tweens.add({ targets: g, scale: 1.6, angle: 90, duration: 110, yoyo: true, hold: 60, onComplete: () => g.destroy() }); }
  private shoot(s: Soldier, m: Mark) {
    const x = s.foe.x + s.foe.facing * 16, y = s.foe.y - 27, a = Math.abs(m.y - s.y) < 14 ? (s.foe.facing > 0 ? 0 : Math.PI) : Math.atan2(m.y - 18 - y, m.x - x);
    audio.play('loose'); this.arrows.push({ x, y, vx: Math.cos(a) * ARROW, vy: Math.sin(a) * ARROW, left: 3, stuck: false, im: this.add.image(x, y, 'props', 'arrow_0').setOrigin(0.8, 0.5).setDepth(21).setRotation(a) });
  }
  private flyArrows() {
    const b = this.body;
    for (const a of this.arrows) {
      a.left -= STEP; if (a.stuck) { a.im.setAlpha(Math.min(1, a.left)); continue; }
      a.x += a.vx * STEP; a.y += a.vy * STEP; a.im.setPosition(a.x, a.y);
      const on = (x: number, y: number) => Math.abs(a.x - x) < 8 && a.y > y - 34 && a.y < y - 1, e = this.echoes.find((q) => on(q.x, q.y));
      if (e) { this.lose(e); a.left = 0; } else if (on(b.x, b.y) && this.hurt(a.x - Math.sign(a.vx) * 20)) a.left = 0; else if (this.world.solids.some((s) => a.x > s.x && a.x < s.x + s.w && a.y > s.y && a.y < s.y + s.h)) { a.stuck = true; a.left = 2.5; audio.play('thunk'); this.sparks.explode(4, a.x, a.y); }
    }
    this.arrows = this.arrows.filter((a) => { if (a.left <= 0) a.im.destroy(); return a.left > 0; });
  }

  protected tick(awake: boolean) {
    super.tick(awake);
    if (awake) {
      this.quiet = Math.max(0, this.quiet - STEP);
      this.q.fires.forEach((x, i) => { if (!this.done(`fire${i}`) && this.body.x > x - 12) this.machine.send(`fire:${i}`); });
      if (this.body.y > this.floor + 44) { audio.play('fall'); this.fallen(); return; }
      for (const s of this.folk) if (Math.abs(s.foe.x - this.body.x) < 520) this.think(s);
      this.flyArrows();
    }
    for (const s of this.folk) { if (!awake) s.foe.vx = 0; s.foe.step(); }
    this.flags.forEach((f) => { if (f.lift) { f.lift += STEP; if (f.lift > 1.2) f.lift = 0; } if (f.burn && f.burn < 9) { f.burn += STEP; if (Math.random() < 0.5) this.embers.explode(2, f.im.x - 12 + Phaser.Math.Between(-10, 10), f.im.y - 100 + Math.max(0, 1 - f.burn) * 60); if (f.burn > 1.2) f.burn = 9; } });
  }
  /** Off the edge. */
  protected fallen() { this.downed(); }

  /** The key for whatever's in front of you, until you've used it once. */
  protected lesson(): Tip[] {
    const near = this.folk.filter((s) => s.who !== 'bearer' && !this.taught.has(s.who) && !['down', 'up', 'gone'].includes(s.mind)).map((s) => ({ s, d: Math.abs(s.foe.x - this.body.x) })).sort((a, b) => a.d - b.d)[0];
    const flag = this.stood && this.folk.find((s) => s.who === 'bearer' && this.flies(s.id) && Math.abs(s.x - this.body.x) < 80 && Math.abs(s.y - this.body.y) < 50);
    if (flag) return this.overHead(this.gearNow === 'lantern' ? this.useKey() : '2');
    if (!near || near.d > 100) return super.lesson();
    const [gear, key, reach] = near.s.who === 'footman' ? ['hammer', '3', 50] as const : ['spear', '5', 90] as const;
    return this.gearNow !== gear ? this.overHead(key) : near.d < reach ? this.overHead(this.useKey()) : [];
  }

  protected frame(alpha: number, delta: number) {
    super.frame(alpha, delta); let n = 0;
    for (const s of this.folk) {
      s.foe.draw(alpha); s.light.x = s.foe.x; const out = s.mind === 'gone' || (s.mind === 'down' && s.empty), open = s.mind === 'open'; s.light.intensity = out ? 0.3 : 0.9;
      s.foe.sprite.setTint(open ? (Math.floor(this.clock * 9) % 2 ? 0xffc860 : 0xfff0c0) : s.empty ? 0x8c88a4 : 0xffffff);
      if (open) this.pip(n++).setPosition(Math.round(s.foe.x), Math.round(s.foe.y - 56 + (Math.floor(this.clock * 5) % 2) * 3)).setVisible(true);
    }
    for (; n < this.pips.length; n++) this.pips[n].setVisible(false);
    this.flags.forEach((f, id) => {
      const up = f.lift ? Math.sin(Math.min(1, f.lift / 1.2) * Math.PI) * 12 : 0;
      f.im.setFrame(`standard_${f.burn >= 9 ? 8 : f.burn ? 6 + Math.min(2, Math.floor(f.burn * 2.4)) : Math.floor(this.clock * (up ? 16 : 7)) % 6}`).setY(this.folk.find((s) => s.id === id)!.y - Math.round(up));
    });
  }
  private pip(i: number) { return (this.pips[i] ??= this.add.triangle(0, 0, 0, 0, 14, 0, 7, 9, 0xffd34a).setStrokeStyle(1, 0x0b0812).setDepth(31)); }
}
