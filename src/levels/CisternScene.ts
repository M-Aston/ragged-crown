import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { STEP } from '../entities/body.ts';
import type { Tip } from '../ui/overlay.ts';
import { LAYOUT as L, LEVEL } from './cistern.ts';
import { Room } from './Room.ts';

type Im = Phaser.GameObjects.Image;
/** Stretches of open space in each row of tiles, so the water is never drawn over rock. */
const OPEN = L.map.map((row) => { const runs: [number, number][] = []; for (let i = 0; i < row.length; i++) if (row[i] === '.') { const from = i; while (row[i] === '.') i++; runs.push([from * 16, i * 16]); } return runs; });
/** The underside of whatever is over this stretch of the bottom floor. */
const roof = (x: number, half: number) => {
  let j = Math.floor(L.floor / 16) - 1; const a = Math.floor((x - half) / 16), b = Math.floor((x + half) / 16);
  while (j >= 0) { let open = true; for (let i = a; i <= b; i++) open &&= L.map[j][i] === '.'; if (!open) break; j--; }
  return (j + 1) * 16;
};

export class Cistern extends Room {
  private sea!: Phaser.GameObjects.Graphics; private line!: Phaser.GameObjects.Graphics;
  private crate!: Im; private plate!: Im; private grille!: Im; private tunnel!: Im; private wheel1!: Im; private wheel2!: Im; private roots!: Im; private boots!: Im; private cap!: Im; private buoy!: Im;
  private glow!: Phaser.GameObjects.Light; private spray!: Phaser.GameObjects.Particles.ParticleEmitter; private bubbles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private level = 0; private crateX = 0; private crateY = 0; private landed = false; private tunnelK = 0; private spin1 = 0; private spin2 = 0; private flooding = false; private swam = 0;

  constructor() { super(LEVEL); }

  protected build() {
    Object.assign(this, { landed: false, tunnelK: 0, spin1: 0, spin2: 0, flooding: false, swam: 0 });
    const s = () => this.s;
    this.put('door_0', L.door, L.ledge); this.torchAt(250, 250, 2.4); this.torchAt(60, 340, 1.8, 150); this.torchAt(440, 240, 2.2);
    this.put('paper_0', L.note.x, L.note.y);
    for (let y = 336; y < L.floor; y += 32) this.add.image(L.cap, y, 'props', 'pipe_0').setOrigin(0.5, 0).setDepth(3).setLighting(true);
    for (let x = 190; x < 380; x += 32) this.add.image(x, 508, 'props', 'pipe_1').setOrigin(0, 0).setDepth(3).setLighting(true);
    this.put('vine_0', 300, 392, 4); this.put('vine_1', 470, 392, 4); this.put('vine_0', 180, 212, 4); this.put('vine_1', 380, 100, 4); this.put('vine_0', 406, 160, 4);
    this.wheel1 = this.put('valve_0', L.valve1.x, L.valve1.y); this.roots = this.put('roots_0', L.valve1.x, L.valve1.y + 10, 6); this.wheel2 = this.put('valve_0', L.valve2.x, L.valve2.y);
    for (const p of L.steps) this.add.image((p.from + p.to) / 2, p.top, 'props', 'cover_0').setOrigin(0.5, 0).setDepth(6).setLighting(true).setCrop(7, 0, 36, 10);
    this.world.platforms = L.steps;
    this.plate = this.put('plate_0', L.plate, L.floor, 5, false); this.grille = this.put('gate_0', L.grille, L.floor, 8); this.tunnel = this.put('gate_0', L.tunnel, L.floor, 8);
    this.put('plinth_0', L.boots, L.floor); this.boots = this.put('boots_0', L.boots, L.floor - 15, 6);
    this.crate = this.put('hcrate_0', L.crate.start, 0, 15).setData('loose', true); this.buoy = this.put('buoy_0', L.buoy, 0, 7).setData('loose', true);
    this.cap = this.add.image(L.cap, L.top, 'props', 'cap_0').setOrigin(0.5, 0).setDepth(11).setLighting(true);
    this.glow = this.light(L.cap, L.top - 8, 90, 0x7ceaf0, 0.8, 18); this.light(L.boots, L.floor - 34, 70, 0x9ac8ff, 1.2, 18); this.light(L.valve2.x, 480, 70, 0x6ad0c8, 0.9, 18);
    this.sea = this.add.graphics().setDepth(26); this.line = this.add.graphics().setDepth(27);
    this.spray = this.add.particles(0, 0, 'fx', { frame: ['dot_2', 'dot_3', 'dot_4'], emitting: false, reserve: 140, maxAliveParticles: 140, lifespan: { min: 500, max: 1200 }, speedX: { min: -60, max: 60 }, speedY: { min: -420, max: -200 }, gravityY: 420, tint: [0xe4ffff, 0x94dccc, 0x4aa0a4], blendMode: 'ADD', ...this.loose } as never).setDepth(28);
    this.bubbles = this.add.particles(0, 0, 'fx', { frame: ['dot_1', 'dot_3'], emitting: false, reserve: 40, maxAliveParticles: 40, lifespan: { min: 500, max: 1400 }, speedX: { min: -8, max: 8 }, speedY: { min: -50, max: -20 }, alpha: { start: 0.8, end: 0 }, tint: 0xbff4f0, ...this.loose } as never).setDepth(25);
    this.block('grille', L.grille - 7, L.floor - 64, 14, 64);

    this.things = [
      { id: 'roots', at: () => [L.valve1.x, L.valve1.y - 16], r: 28, live: () => !s().roots, burn: () => this.machine.send('burn:roots'), poke: () => audio.play('paper') },
      {
        id: 'crate', at: () => [this.crateX, this.crateY - 29], r: 18, live: () => !s().grille,
        pull: {
          seconds: 1, show: () => {}, done: () => {}, beat: () => { this.drops.explode(3, this.crateX, this.level); },
          stuck: () => (this.landed ? '' : null),
          drag: (dir) => { if (Math.abs(this.body.x - this.crateX) > 26) this.crateX = Phaser.Math.Clamp(this.crateX + dir * 46 * STEP, L.crate.from, L.crate.to); },
        },
      },
    ];
    this.uses = [
      { id: 'note', x: L.note.x, y: L.note.y - 20, reach: 13, live: () => true, act: () => { this.halt(); this.ui.note(['Grille opens with weight', 'on the plate.'], 'Cap on the well pipe is cracked. Nobody stand on it!', () => { this.go(); this.machine.send('read:note'); }); } },
      { id: 'valve1', x: L.valve1.x, y: L.valve1.y - 38, live: () => !!s().roots && s().water !== 'high' && !this.moving, act: () => this.turn(1) },
      { id: 'valve2', x: L.valve2.x, y: L.valve2.y - 38, live: () => !!s().boots && s().water === 'mid' && !this.moving, act: () => this.turn(2) },
      { id: 'boots', x: L.boots, y: L.floor - 42, live: () => !!s().grille && !s().boots, act: () => this.machine.send('take:boots') },
    ];
  }

  private get moving() { return Math.abs(this.level - L.water[this.s.water as string]) > 6; }
  private turn(n: 1 | 2) { this.playAct('reach'); audio.play('clunk'); audio.play('screech'); if (n === 1) this.spin1 = 1.4; else this.spin2 = 1.4; this.machine.send(`turn:${n}`); }

  protected sync() {
    const s = this.s, low = s.water === 'low';
    this.level = L.water[s.water as string];
    this.roots.setVisible(!s.roots);
    this.crateX = s.crate === 'over' ? L.plate : L.crate.start; this.floatCrate();
    this.landed = low; if (s.grille) { this.setGate(this.grille, 'grille', 1); }
    this.boots.setVisible(!s.boots);
    this.tunnelK = low ? 0 : 1; this.setGate(this.tunnel, '', this.tunnelK); if (low) this.block('tunnel', L.tunnel - 7, L.floor - 64, 14, 64);
    if (s.cap) { this.cap.setVisible(false); this.flooding = true; }
    this.world.water = this.level;
    if (s.water === 'high') this.body.put(320, L.top); else if (s.boots) this.body.put(150, L.ledge); else this.body.put(...LEVEL.start);
    audio.setLayer(s.boots ? 2 : 1);
  }
  private floatCrate() { const base = L.floor - (Math.abs(this.crateX - L.plate) < 26 ? 3 : 0); this.crateY = Math.min(base, Math.max(this.level + 30, roof(this.crateX, 15) + 35)); // heavy, so it only just floats, and it stops at the ceiling
    return this.crateY >= base; }

  protected look() { return { x: this.body.x, y: this.flooding ? this.body.y - 60 : this.body.y - 30 }; }
  protected lesson(): Tip[] {
    const t = this.taught, s = this.s, b = this.body;
    if (s.boots && !t.has('sink') && b.wet) return this.overHead('Hold S');
    if (s.water === 'high' && !s.cap && b.y < L.top + 4 && Math.abs(b.x - L.cap) < 60) return this.overHead('Space', 'S');
    return [];
  }

  protected react(e: string) {
    if (e === 'note') this.entry();
    else if (e === 'roots') {
      audio.play('burn'); this.trauma.add(0.25); this.flash(L.valve1.x, L.valve1.y - 16, 3.5, 0xff8a30);
      for (let i = 0; i < 6; i++) this.time.delayedCall(i * 60, () => this.embers.explode(12, L.valve1.x + Phaser.Math.Between(-20, 20), L.valve1.y - Phaser.Math.Between(0, 34)));
      this.tweens.add({ targets: this.roots, alpha: 0, duration: 420, onComplete: () => this.roots.setVisible(false) });
    } else if (e === 'water') { audio.play('flood'); this.trauma.add(0.3); this.hear('rushing water', this.body.x, this.body.y - 60); } else if (e === 'grille') {
      this.plate.setFrame('plate_1'); audio.play('crate'); this.trauma.add(0.35); this.bubbles.explode(20, L.plate, L.floor - 6);
      this.time.delayedCall(350, () => this.raise(this.grille, 'grille')); if (this.hooked?.id === 'crate') this.release();
    } else if (e === 'boots') {
      this.boots.setVisible(false); audio.play('clang'); this.puff(this.body.x, this.body.y - 18); audio.setLayer(2);
      this.don();
    } else if (e === 'flood') {
      this.hold = 0.1; audio.play('boom'); audio.play('flood'); this.trauma.add(0.9); this.hud.flash(0.35); this.flash(L.cap, L.top - 20, 4, 0x7ceaf0);
      this.cap.setVisible(false); this.chips.explode(26, L.cap, L.top); this.spray.explode(50, L.cap, L.top); this.flooding = true; this.body.vy = -330; this.body.grounded = false; this.body.y -= 2;
    } else if (e === 'level:complete') { audio.play('splash'); this.hud.flash(0.5); this.finish(700); }
  }

  protected tick(awake: boolean) {
    const s = this.s, b = this.body;
    const goal = this.flooding ? -60 : L.water[s.water as string], d = goal - this.level;
    if (Math.abs(d) > 0.5) this.level += Math.sign(d) * Math.min(Math.abs(d), (this.flooding ? 66 : 42) * STEP);
    this.world.water = this.level;
    // The crate rides the water, and settles when there isn't enough of it.
    const down = this.floatCrate();
    if (down && !this.landed) { audio.play('barrel'); this.bubbles.explode(10, this.crateX, L.floor - 4); }
    this.landed = down;
    if (s.water === 'mid') this.machine.send(Math.abs(this.crateX - L.plate) < 22 ? 'crate:over' : 'crate:away');
    if (down && s.water === 'low' && !s.grille) this.machine.send('crate:land');
    if (!s.grille) this.plate.setFrame(down && Math.abs(this.crateX - L.plate) < 22 ? 'plate_1' : 'plate_0');
    // The float lifts the tunnel gate.
    const want = this.level < 440 ? 1 : 0;
    if (want !== this.tunnelK) {
      if (this.tunnelK === (want ? 0 : 1)) audio.play('gate');
      this.tunnelK = Phaser.Math.Clamp(this.tunnelK + (want ? 1 : -1) * STEP * 1.6, 0, 1); this.setGate(this.tunnel, '', this.tunnelK);
      if (want && this.tunnelK > 0.8) this.unblock('tunnel'); else if (!want && !this.blocks.has('tunnel') && Math.abs(b.x - L.tunnel) > 16) this.block('tunnel', L.tunnel - 7, L.floor - 64, 14, 64);
    }
    if (this.world.heavy && b.y > this.level + 60) this.taught.add('sink');
    if (b.wet && (this.swam += STEP) > 0.5) { this.swam = 0; if (Math.abs(b.vx) > 30) audio.play('bubble'); if (b.y - 30 > this.level) this.bubbles.explode(2, b.x, b.y - 30); }
    if (b.landed > 200 && b.wet) this.drops.explode(10, b.x, this.level);
    if (awake && b.slammed && Math.abs(b.x - L.cap) < 30 && b.y < L.top + 4) { this.cap.setFrame('cap_1'); this.machine.send('stomp'); }
    if (this.flooding) {
      this.spray.emitParticleAt(L.cap + Phaser.Math.Between(-10, 10), Math.min(L.top, this.level + 40), 1); if (Math.random() < 0.08) this.trauma.add(0.12);
      if (awake && b.y < 40) this.machine.send('escape');
    }
    this.spin1 = Math.max(0, this.spin1 - STEP); this.spin2 = Math.max(0, this.spin2 - STEP);
  }

  protected frame() {
    const t = this.clock, y = this.level, wave = (x: number) => Math.round(y + Math.sin(x * 0.05 + t * 1.6) * 1.2 + Math.sin(x * 0.13 - t * 2.3) * 0.8);
    this.crate.setPosition(Math.round(this.crateX), Math.round(this.crateY + (this.landed ? 0 : Math.sin(t * 1.7) * 1.4)));
    this.buoy.setPosition(L.buoy, Math.round(Math.min(L.floor, Math.max(roof(L.buoy, 9) + 21, y + 10 + Math.sin(t * 1.5) * 1.3))));
    const turn = (im: Im, left: number) => im.setFrame(`valve_${left > 0 ? Math.floor(left * 14) % 4 : 0}`); turn(this.wheel1, this.spin1); turn(this.wheel2, this.spin2);
    this.glow.intensity = this.flooding ? 2.6 : 0.8 + 0.2 * Math.sin(t * 2);
    const sea = this.sea.clear(), g = this.line.clear(), first = Math.max(0, Math.floor(y / 16));
    for (let j = first; j < OPEN.length; j++) {
      const top = j === first ? Math.max(0, Math.round(y) + 2) : j * 16, deep = Math.min(0.24, Math.max(0, (j - first) * 0.03));
      for (const [a, b] of OPEN[j]) { sea.fillStyle(0x1c6a80, 0.34).fillRect(a, top, b - a, (j + 1) * 16 - top); if (deep) sea.fillStyle(0x0c2a48, deep).fillRect(a, top, b - a, (j + 1) * 16 - top); }
    }
    for (const [a, b] of y > 0 ? OPEN[first] ?? [] : []) for (let x = a; x < b; x += 8) {
      const w = wave(x);
      g.fillStyle(0xbff4f0, 0.75).fillRect(x, w, 8, 1).fillStyle(0x5cc0c0, 0.4).fillRect(x, w + 1, 8, 2);
    }
  }
}
