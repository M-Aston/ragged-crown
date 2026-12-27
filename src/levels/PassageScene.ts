import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import type { Actor } from '../entities/actor.ts';
import { trace, type Ray } from '../entities/beam.ts';
import { STEP } from '../entities/body.ts';
import { Rays } from '../fx/rays.ts';
import type { Tip } from '../ui/overlay.ts';
import { PASSAGES, type Part, type Passage } from './passages.ts';
import { Room, type HeldGate } from './Room.ts';

type Im = Phaser.GameObjects.Image;
/** Deep enough to hold a whole reflection. The rock around it hides anything over the edge. */
const DEEP = 48;

/** Runs any of the connecting places from its description in `passages.ts`. */
export class PassageRoom extends Room {
  protected im = new Map<string, Im>(); protected gates = new Map<string, Im>(); private held2: HeldGate | null = null;
  private blows = 0; private seen = new Set<number>(); private suits: { a: Actor; x: number; down: boolean }[] = [];
  private panes: { im: Im; light: Phaser.GameObjects.Light; on: boolean }[] = []; private rays?: Rays; private beams: Ray[] = []; private lit = 0;
  private mirror?: Phaser.GameObjects.Sprite; private mirror2?: Phaser.GameObjects.Sprite; private water?: Phaser.GameObjects.Graphics;

  constructor(protected readonly p: Passage) { super(p); }
  private part(id: string) { return this.p.parts.find((q) => q.id === id)!; }
  protected done(id: string) { return !!this.s[id]; }

  protected build() {
    const p = this.p;
    this.im = new Map(); this.gates = new Map(); this.held2 = null; this.blows = 0; this.seen = new Set(); this.suits = []; this.panes = []; this.rays = undefined; this.beams = []; this.lit = 0; this.mirror = this.mirror2 = undefined; this.water = undefined;
    for (const [f, x, y, d] of p.decor) this.put(f, x, y, d ?? 5);
    for (const [x, y] of p.torches) this.torchAt(x, y, 2.2, 170);
    for (const [x, y] of p.candles) { this.add.sprite(x, y, 'props', 'candle_0').setOrigin(0.5, 1).setDepth(5).play({ key: 'p-candle', startFrame: x % 6 }); this.flicker(this.light(x, y - 44, 130, 0xffc890, 1.6, 26)); }
    for (const [x, y, r, c, k] of p.glows) this.light(x, y, r, c, k, 30);
    for (const [x, y] of p.ledges) { this.add.image(x, y, 'props', 'beamledge_0').setOrigin(0.5, 0).setDepth(6).setLighting(true); this.world.platforms.push({ from: x - 32, to: x + 32, top: y }); }
    this.put('arch_1', p.exit.x, p.exit.y, 4);
    for (const q of p.parts) this.fit(q);
    if (p.keepsake) this.keepsakeAt(p.which!, ...p.keepsake);
    if (p.sun) { this.put('slit_0', p.sun[0], p.sun[1] + 10, 4, false); this.rays = new Rays(this); }
    p.windows?.forEach((w, i) => { const im = this.put(`saga_${i + 6}`, w.x, w.y, 3, false); this.panes.push({ im, light: this.light(w.x, w.y - 50, 170, [0xb48cf0, 0xffe08a, 0xf06050, 0xc090f0, 0xffe0a0, 0x8ab0ff][i], 0, 34), on: false }); });
    if (p.pool) {
      const { y, from, to } = p.pool; this.bare.push({ x: from, y, w: to - from, h: DEEP }); this.water = this.add.graphics().setDepth(14);
      const twin = () => this.add.sprite(0, y, 'hero-hollow').setDepth(15).setFlipY(true).setAlpha(0.7).setVisible(false);
      this.mirror = twin(); this.mirror2 = twin();
    }
    if (p.rain) this.add.particles(0, 0, 'fx', { frame: 'dot_1', x: { min: p.rain[0], max: p.rain[1] + 40 }, y: -8, speedX: { min: -50, max: -30 }, speedY: { min: 380, max: 480 }, lifespan: 560, quantity: 6, frequency: 16, scaleX: 0.7, scaleY: 6, alpha: 0.28, tint: 0x9ab8e8, maxAliveParticles: 260, ...this.loose } as never).setDepth(26);
    if (p.ash) this.add.particles(0, 0, 'fx', { frame: ['dot_1', 'dot_2'], x: { min: p.ash[0], max: p.ash[1] }, y: -4, speedX: { min: -26, max: -8 }, speedY: { min: 14, max: 34 }, lifespan: 9000, quantity: 1, frequency: 70, alpha: { start: 0.6, end: 0.1 }, tint: [0x9a8cb8, 0xc87850], maxAliveParticles: 140, ...this.loose } as never).setDepth(26);
  }

  private fit(q: Part) {
    const live = () => !this.done(q.id), send = () => { this.machine.send(`do:${q.id}`); };
    if (q.gate) { const [gx, gy] = q.gate, g = this.put('gate_0', gx, gy, 8); this.gates.set(q.id, g); this.block(`gate:${q.id}`, gx - 7, gy - 64, 14, 64); }
    const keep = (im: Im) => { this.im.set(q.id, im); return im; };
    switch (q.kind) {
      case 'burn': {
        const tall = q.frame === 'webwall' ? 128 : 64, im = keep(this.put(`${q.frame}_0`, q.x, q.y, 23)); if (tall === 64) im.setScale(1.1, 1.18);
        this.block(q.id, q.x - 10, q.y - tall, 20, tall); this.things.push({ id: q.id, at: () => [q.x, q.y - 26], r: 30, live, burn: send, poke: () => audio.play('paper') }); break;
      }
      case 'wall': keep(this.put('cracked_0', q.x, q.y, 9)); this.block(q.id, q.x - 12, q.y - 96, 24, 96); this.things.push({ id: q.id, at: () => [q.x, q.y - 22], r: 22, live, smash: () => this.smash(q) }); break;
      case 'slab': keep(this.add.image(q.x, q.y, 'props', 'slab_0').setOrigin(0.5, 0).setDepth(7).setLighting(true)); this.block(q.id, q.x - 24, q.y, 48, 14); break;
      case 'ring': keep(this.put('ringpull_0', q.x, q.y + 19, 5)); this.things.push({ id: q.id, at: () => [q.x, q.y + 2], r: 16, live, pull: { seconds: 0.5, show: () => {}, done: send } }); break;
      case 'lock': this.uses.push({ id: q.id, x: q.x, y: q.y - 60, reach: 22, live, act: () => { this.playAct('reach'); if (!this.machine.send(`do:${q.id}`)) { audio.play('clink'); this.trauma.add(0.08); } } }); break;
      case 'plate': keep(this.put('plate_0', q.x, q.y, 5, false)); this.held2 = { im: this.gates.get(q.id)!, id: `gate:${q.id}`, x: q.gate![0], k: 0, late: 0 }; break;
      case 'orb': {
        const pit = this.p.pit!; keep(this.put('orb_0', q.x, q.y, 6)); const deck = this.add.container(pit.from, q.y).setDepth(7);
        for (let x = 30; x < pit.to - pit.from + 10; x += 44) deck.add(this.add.image(x, 0, 'props', 'beamledge_0').setOrigin(0.5, 0));
        deck.setAngle(-86).setName('deck'); this.things.push({ id: q.id, at: () => [q.x, q.y - 32], r: 15, live, ends: true, zap: send }); break;
      }
      case 'eye': keep(this.put('crystal_0', q.x, q.y + 15, 6, false)); this.things.push({ id: q.id, at: () => [q.x, q.y], r: 15, live, shine: true }); break;
      case 'wear': keep(this.put(`${q.frame}_0`, q.x, q.y, 6)); this.uses.push({ id: q.id, x: q.x, y: q.y - 58, reach: 24, live, act: send }); break;
      default: break;
    }
  }
  private smash(q: Part) {
    audio.play('clash'); audio.play('crumble'); this.chips.explode(12, q.x, q.y - 40); this.dust.explode(16, q.x, q.y - 30);
    if (++this.blows < 2) { this.im.get(q.id)!.setFrame(`cracked_${this.blows}`); return; }
    this.blows = 0; this.machine.send(`do:${q.id}`);
  }

  protected sync() {
    let at = this.p.start as [number, number];
    for (const q of this.p.parts) if (this.done(q.id)) { this.settle(q); at = q.back; }
    this.body.put(...at);
    this.p.ghosts.forEach((g, i) => { if (at !== this.p.start && at[0] > g.at) this.seen.add(i); });
    this.suits = this.p.kneel.map(([x, y]) => { const down = x < at[0] - 20 && this.p.parts.some((q) => this.done(q.id)); return { x, down, a: this.cast('empty', x, y, [{ for: 9e9, pose: down ? ['kneel', 3] : 'idle', face: x > at[0] ? -1 : 1 }], { stay: true, depth: 11 }) }; });
    this.panes.forEach((_, i) => { if (this.p.windows![i].x < at[0]) this.lightPane(i, true); });
    audio.setLayer(this.p.n >= 14 ? 2 : 1);
  }
  /** The way a finished part looks. */
  private settle(q: Part) {
    const im = this.im.get(q.id), g = this.gates.get(q.id);
    if (g && q.kind !== 'plate') this.setGate(g, `gate:${q.id}`, 1);
    if (['burn', 'wall', 'slab'].includes(q.kind)) { im!.setVisible(false); this.unblock(q.id); } else if (q.kind === 'ring') im!.setFrame('ringpull_1'); else if (q.kind === 'eye') im!.setFrame('crystal_1'); else if (q.kind === 'wear') im!.setFrame(`${q.frame}_1`); else if (q.kind === 'orb') { im!.setFrame('orb_1'); (this.children.getByName('deck') as Phaser.GameObjects.Container).setAngle(0); this.deck(); }
  }
  private deck() { const pit = this.p.pit!; this.block('deck', pit.from, 224, pit.to - pit.from, 12); }

  protected begin() {
    this.play();
    if (!this.fresh) return;
    if (this.p.enter === 'walk') this.walkIn(); else if (this.p.enter === 'drop') { this.body.put(this.p.start[0], 96); this.was = { x: this.body.x, y: this.body.y }; this.body.grounded = false; } else { audio.play('splash'); this.drops.explode(30, 62, this.p.start[1] - 20); this.body.put(this.p.start[0] - 24, this.p.start[1]); this.was = { x: this.body.x, y: this.body.y }; this.body.vy = -190; this.body.vx = 60; this.body.grounded = false; }
  }
  /** Leans towards a ghost while there's one to watch. */
  protected look() { const b = this.body, g = this.actors.find((a) => a.sprite.visible && a.sheet !== 'empty' && a.want && Math.abs(a.x - b.x) < 420), lean = g ? Phaser.Math.Clamp((g.x - b.x) * 0.45, -120, 120) : 0; return { x: b.x + (lean || this.facing * 24), y: b.y - (this.p.map.length > 18 ? 74 : 60) }; }
  protected lesson(): Tip[] {
    const q = this.p.parts.find((r) => !this.done(r.id));
    if (q?.kind === 'eye' && this.p.sun && Math.abs(this.body.x - this.p.sun[0]) < 20) return this.gearNow === 'shield' ? (this.braced === null ? this.overHead(this.keys.autoAim ? 'Hold F' : 'Hold') : []) : this.overHead('6');
    return [];
  }

  protected react(e: string) {
    if (e === 'level:complete') { audio.play('clunk'); this.finish(560, { walk: 1 }); return; }
    const q = this.part(e), im = this.im.get(e)!, raise = (ms = 700) => this.raise(this.gates.get(e)!, `gate:${e}`, ms);
    if (q.kind === 'burn') {
      audio.play('burn'); this.trauma.add(0.2); this.flash(q.x, q.y - 40, 3.6, 0xff8a30); const tall = q.frame === 'webwall' ? 120 : 60;
      for (let i = 0; i < 7; i++) this.time.delayedCall(i * 60, () => this.embers.explode(9, q.x + Phaser.Math.Between(-12, 12), q.y - (i / 7) * tall));
      this.tweens.add({ targets: im, alpha: 0, duration: 460, onComplete: () => im.setVisible(false) }); this.unblock(e);
    } else if (q.kind === 'wall') { audio.play('slam'); this.hold = 0.07; this.trauma.add(0.6); this.chips.explode(34, q.x, q.y - 46); this.dust.explode(44, q.x, q.y - 40); im.setVisible(false); this.unblock(e); } else if (q.kind === 'slab') {
      audio.play('crumble'); audio.play('boom'); this.hold = 0.06; this.trauma.add(0.6); this.chips.explode(30, q.x, q.y); this.dust.explode(40, q.x, q.y + 6); im.setVisible(false); this.unblock(e);
    } else if (q.kind === 'ring') { im.setFrame('ringpull_1'); audio.play('clunk'); raise(); } else if (q.kind === 'lock') { audio.play('bolts'); raise(); } else if (q.kind === 'plate') { audio.play('clang'); this.dismiss(true); } else if (q.kind === 'orb') {
      im.setFrame('orb_1'); audio.play('charged'); const d = this.children.getByName('deck') as Phaser.GameObjects.Container;
      audio.play('links'); audio.play('live'); for (let i = 0; i < 4; i++) this.arc([q.x, q.y - 32], [this.p.pit!.from + i * 5, q.y - i * 26], 0.35 + i * 0.12); this.tweens.add({ targets: d, angle: 0, duration: 760, ease: 'Bounce.easeOut' }); this.time.delayedCall(300, () => { audio.play('slam'); this.trauma.add(0.4); this.deck(); this.dust.explode(26, this.p.pit!.to, q.y); });
    } else if (q.kind === 'eye') { audio.play('light'); im.setFrame('crystal_1'); this.trauma.add(0.35); this.flash(q.x, q.y, 4, 0xffe0a0); this.time.delayedCall(300, () => raise()); } else if (q.kind === 'wear') {
      if (q.frame === 'bin') { audio.play('rummage'); this.playAct('reach'); this.dust.explode(10, q.x, q.y - 40); im.setFrame('bin_1'); this.trauma.add(0.1); this.scurry(q); this.time.delayedCall(420, () => this.don()); } else { audio.play('links'); im.setFrame(`${q.frame}_1`); this.don(); }
    } else if (q.kind === 'salute') raise(900);
    this.after(e);
  }
  /** Extra things a particular place does. */
  protected after(_e: string) {}
  /** Something was asleep in there. */
  private scurry(q: Part) {
    audio.play('rat'); const r = this.add.sprite(q.x, q.y - 34, 'props', 'rat_0').setOrigin(0.5, 1).setDepth(21).setLighting(true).play('p-rat');
    this.tweens.add({ targets: r, x: q.x - 34, duration: 260 }); this.tweens.add({ targets: r, y: q.y, duration: 260, ease: 'Quad.easeIn', onComplete: () => { const to = this.runTo(q.x - 34, q.y, -1, 156); this.tweens.add({ targets: r, x: to, duration: 7 * (q.x - 34 - to), onComplete: () => r.destroy() }); } });
  }
  private lightPane(i: number, quiet = false) {
    const w = this.panes[i]; if (w.on) return;
    w.on = true; w.im.setFrame(`saga_${i}`);
    if (quiet) { w.light.intensity = 2.6; return; }
    audio.play('theme', i); this.tweens.add({ targets: w.light, intensity: { from: 5, to: 2.6 }, duration: 900 });
    this.embers.explode(12, w.im.x, w.im.y - 50);
  }

  protected tick(awake: boolean) {
    const b = this.body, p = this.p;
    for (const q of p.parts) {
      if (q.kind === 'plate') {
        const on = this.stoodOn(q.x, q.y, 24); this.im.get(q.id)!.setFrame(on ? 'plate_1' : 'plate_0');
        if (!this.done(q.id)) { this.holdGate(this.held2!, on, q.gate![1]); if (awake && b.x > q.gate![0] + 16) this.machine.send(`do:${q.id}`); } else if (this.held2!.k > 0 || !this.blocks.has(`gate:${q.id}`)) { this.held2!.k = Math.max(0, this.held2!.k - STEP * 3); this.setGate(this.held2!.im, '', this.held2!.k); if (b.x > q.gate![0] + 14 && !this.blocks.has(`gate:${q.id}`)) this.block(`gate:${q.id}`, q.gate![0] - 7, q.gate![1] - 64, 14, 64); }
      } else if (q.kind === 'slab') { if (awake && b.slammed && Math.abs(b.x - q.x) < 26 && Math.abs(b.y - q.y) < 2) this.machine.send(`do:${q.id}`); } else if (q.kind === 'salute' && awake && b.x > q.x - 56 && this.worn === 'mail') this.machine.send(`do:${q.id}`);
    }
    if (Math.random() < STEP * 7) for (const g of this.actors) if (g.sheet !== 'empty' && g.shown > 0.5) this.embers.explode(1, g.x + Phaser.Math.Between(-9, 9), g.y - Phaser.Math.Between(4, 38));
    if (awake) {
      p.ghosts.forEach((g, i) => { if (b.x > g.at && !this.seen.has(i)) { this.seen.add(i); this.haunt(i); } });
      this.panes.forEach((_, i) => { if (b.x > p.windows![i].x - 24) this.lightPane(i); });
      if (p.pit && b.y > 262) { audio.play('fall'); this.respawn(...p.pit.back); }
      if (b.x > p.exit.x && Math.abs(b.y - p.exit.y) < 40) this.machine.send('escape');
    }
    for (const q of this.suits) if (!q.down && Math.abs(b.x - q.x) < 74 && (p.n !== 14 || this.worn === 'mail')) { q.down = true; q.a.play([{ pose: 'idle', for: 0.1, face: b.x < q.x ? -1 : 1 }, { pose: 'kneel', for: 0.5, run: () => audio.play('kneel') }, { pose: ['kneel', 3], for: 9e9 }]); }
    if (p.sun) {
      this.beams = [trace(p.sun[0], p.sun[1] + 2, Math.PI / 2, { shields: this.shields(), solids: this.world.solids, targets: p.parts.filter((q) => q.kind === 'eye').map((q) => ({ id: q.id, x: q.x, y: q.y, r: 12 })) })];
      const hit = this.beams[0].hit; if (hit && !this.lit) audio.play('charged'); this.lit = hit ? this.lit + STEP : 0; if (this.lit > 0.25) this.machine.send(`do:${hit}`);
    }
  }
  /** Somebody from before, on their way down. */
  private haunt(i: number) { audio.play('memory'); for (const c of this.p.ghosts[i].cast) this.cast(c.sheet, c.x, c.y, c.beats, { ghost: c.ghost ?? 'gold' }); }

  protected frame(_alpha: number, _delta: number) {
    this.rays?.draw(this.beams, this.clock);
    const pool = this.p.pool; if (!pool) return;
    const g = this.water!.clear(), { from, to, y } = pool;
    g.fillStyle(0x07060f, 0.94).fillRect(from, y, to - from, DEEP).fillStyle(0x8a60d0, 0.5).fillRect(from, y, to - from, 1);
    for (let i = 0; i < 5; i++) { const x = from + ((i * 37 + this.clock * 9) % (to - from - 24)); g.fillStyle(0xb48cf0, 0.22).fillRect(Math.round(x), y + 4 + i * 9, 18, 1); }
    // It shows whoever looks in with the crown on.
    const show = (m: Phaser.GameObjects.Sprite, src?: Phaser.GameObjects.Sprite) => {
      m.setVisible(!!src && src.x > from - 4 && src.x < to + 4 && Math.abs(src.y - y) < 60); if (!m.visible) return;
      const left = src!.flipX, f = Math.min(Number(src!.frame.name) || 0, 63), x0 = src!.x;
      m.setTexture('hero-hollow', f).setFlipX(left).setOrigin(left ? 1 - 46 / 112 : 46 / 112, 1 - 72 / 80).setPosition(x0 + Math.round(Math.sin(this.clock * 3)), y + (y - src!.y) + 1);
    };
    show(this.mirror!, this.hero); show(this.mirror2!, this.actors.find((a) => a.sheet.startsWith('studded'))?.sprite);
  }
}

const scene = (p: Passage) => class extends PassageRoom { constructor() { super(p); } };
export const [Drains, Stairs, WellHouse, Armoury, , HighWalk, Gallery] = PASSAGES.map(scene);
