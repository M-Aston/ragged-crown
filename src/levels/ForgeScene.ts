import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { STEP } from '../entities/body.ts';
import { Firewall } from '../fx/firewall.ts';
import type { Tip } from '../ui/overlay.ts';
import { LAYOUT as L, LEVEL } from './forge.ts';
import { Room, type Flicker } from './Room.ts';

type Im = Phaser.GameObjects.Image;
const F = L.floor, SEG = 20, BLAST = 84, HOT = 14;
/** The ceiling drops where the corridor starts. */
const HIGH = 32, LOW = 128, STEP_DOWN = 896;

export class Forge extends Room {
  private furnace!: Im; private bellows!: Im; private slag!: Im; private walls: Im[] = []; private gate!: Im; private steam!: Im; private boiler!: Im; private orders!: Im;
  private bar!: Phaser.GameObjects.Graphics; private mark!: Phaser.GameObjects.Triangle;
  private hearth!: Flicker; private barLight!: Phaser.GameObjects.Light; private blastLight!: Phaser.GameObjects.Light; private hiss!: Phaser.GameObjects.Particles.ParticleEmitter;
  private wall!: Firewall; private pipes: Im[] = []; private rats: Phaser.GameObjects.Sprite[] = []; private blastFor = 0;
  private heat = 0; private barHeat = 0; private blast = 0; private rumble = 0; private refill = 0; private drawn = '';
  /** How long until the next bar lands on the anvil, and the glow over the lock while the key's in your pocket. */
  private fresh2 = 0; private lockLight!: Phaser.GameObjects.Light; private prize: Phaser.GameObjects.Image[] = []; private ready = false;

  constructor() { super(LEVEL); }

  protected build() {
    Object.assign(this, { walls: [], pipes: [], rats: [], blastFor: 0, heat: 0, barHeat: 0, blast: 0, rumble: 0, refill: 0, drawn: '', fresh2: 0, prize: [], ready: false });
    const s = () => this.s;
    this.put('well_0', L.well, F, 12); this.torchAt(112, 134, 1.8, 150); this.put('tools_0', 320, 130, 4); this.put('barrel_0', 392, F, 6); this.put('crate_0', 414, F, 6);
    this.furnace = this.put('furnace_0', L.furnace, F); this.bellows = this.put('bellows_0', L.bellows, F, 6); this.slag = this.put('slag_0', L.slag, F, 6);
    this.hearth = this.flicker(this.light(L.furnace, F - 30, 200, 0xff7a30, 0, 26));
    this.orders = this.put('paper_0', L.orders, 184); this.put('blueprint_0', L.plan.x, L.plan.y); this.torchAt(526, 140, 2.2); this.torchAt(676, 140, 2.2);
    this.put('anvil_0', L.anvil, F, 6); this.put('tools_0', 640, 120, 4); this.put('blanks_0', L.anvil + 58, F, 5); this.bar = this.add.graphics().setDepth(7); this.barLight = this.light(L.anvil, F - 34, 90, 0xff7a30, 0, 18);
    this.mark = this.add.triangle(0, 0, 0, 0, 8, 0, 4, 5, 0xffe98a).setDepth(29).setVisible(false);
    this.put('lock_0', L.lock.x, L.lock.y); this.lockLight = this.light(L.lock.x, L.lock.y - 16, 80, 0xffd060, 0, 18); this.gate = this.put('gate_0', L.gate, F, 8);
    this.boiler = this.put('boiler_0', L.boiler, F); this.steam = this.put('gate_0', L.steam, F, 8);
    for (let x = L.boiler + 40; x < L.exit - 24; x += 32) this.pipes.push(this.add.image(x, 146, 'props', 'pipe_1').setDepth(4).setLighting(true));
    this.wall = new Firewall(this, F);
    for (const x of [L.wall, ...L.walls]) this.walls.push(this.put('cracked_0', x, F, 9));
    this.torchAt(1000, 176, 1.8, 140); this.torchAt(1180, 176, 1.8, 140); this.torchAt(1350, 176, 1.8, 140);
    this.put('door_0', L.exit, F); this.blastLight = this.light(0, 170, 240, 0xff6a20, 0, 26);
    this.hiss = this.add.particles(0, 0, 'fx', { frame: ['dot_3', 'dot_4'], emitting: false, reserve: 60, maxAliveParticles: 60, lifespan: { min: 300, max: 900 }, speedX: { min: -40, max: 40 }, speedY: { min: -90, max: -30 }, alpha: { start: 0.5, end: 0 }, tint: 0xd8dce8, ...this.loose } as never).setDepth(28);
    this.block('w0', L.wall - 12, F - 96, 24, 96); L.walls.forEach((x, i) => this.block(`w${i + 1}`, x - 12, F - 96, 24, 96));
    this.block('gate', L.gate - 7, F - 64, 14, 64); this.block('steam', L.steam - 7, F - 64, 14, 64);

    const segment = (i: number) => ({
      id: `k${i}`, at: (): [number, number] => [this.segX(i), F - 32], r: 6, live: () => s().w0 === 3 && !s().key && this.fresh2 <= 0 && this.segment() === i,
      smash: () => { if (!s().hot) { audio.play('clink'); this.say('It\'s cold.'); } else if (!this.machine.send(`hit:k${i}`)) audio.play('clink'); },
    });
    this.things = [
      { id: 'coals', at: () => [L.furnace, F - 22], r: 34, live: () => !s().lit, burn: () => this.machine.send('burn:coals') },
      {
        id: 'bellows', at: () => [L.bellows - 24, F - 41 + this.bellowsK() * 12], r: 16, live: () => !s().hammer && this.refill <= 0,
        pull: { seconds: 0.4, show: (k) => this.bellows.setFrame(`bellows_${Math.min(2, Math.floor(k * 3))}`), done: () => this.pump() },
      },
      { id: 'hammer', at: () => [L.slag + 6, F - 41], r: 16, live: () => !s().hammer, pull: { seconds: 0.8, stuck: () => (s().soft ? null : 'It\'s stuck fast.'), show: () => {}, beat: () => this.sparks.explode(4, L.slag, F - 14), done: () => this.machine.send('pull:hammer') } },
      { id: 'w0', at: () => [L.wall, F - 24], r: 16, live: () => !!s().hammer && (s().w0 as number) < 3, smash: () => this.machine.send('hit:w0') },
      { id: 'heatbar', at: () => [L.anvil, F - 32], r: 34, live: () => s().w0 === 3 && !s().key && this.fresh2 <= 0, burn: () => { if (!this.machine.send('burn:bar')) { this.barHeat = HOT; this.drawn = ''; } } },
      segment(0), segment(1), segment(2),
      { id: 'boiler', at: () => [L.boiler, F - 24], r: 30, live: () => !!s().gate && !s().boiler, smash: () => this.machine.send('hit:boiler') },
      ...L.walls.map((x, i) => ({ id: `w${i + 1}`, at: (): [number, number] => [x, F - 24], r: 16, live: () => !!s().boiler && (s()[`w${i + 1}`] as number) < 2, smash: () => { this.machine.send(`hit:w${i + 1}`); } })),
    ];
    this.uses = [
      { id: 'orders', x: L.orders, y: 162, reach: 16, live: () => s().w0 === 3, act: () => { this.halt(); this.ui.note(['Melt down the king\'s armour.', 'All of it.', 'He must never wear it again.'], '', () => { this.go(); if (this.machine.send('read:orders')) this.say('My handwriting again.'); }); } },
      { id: 'lock', x: L.lock.x, y: L.lock.y - 38, live: () => !!s().key && !s().gate, act: () => { this.playAct('reach'); this.machine.send('open:lock'); this.showHud(); } },
    ];
  }
  private bellowsK() { return this.refill > 0 ? 1 : this.strain.bellows ?? 0; }
  private segX(i: number) { return L.anvil - 6 + (i - 1) * SEG; }
  /** The part of the bar under the hammer from here. */
  private segment() { const x = this.body.x + this.facing * 24, i = Math.round((x - L.anvil + 6) / SEG) + 1; return i >= 0 && i <= 2 && Math.abs(x - this.segX(i)) <= SEG / 2 + 1 ? i : -1; }

  private pump() {
    audio.play('pump'); this.refill = 0.35; this.trauma.add(0.1);
    if (!this.s.lit) { this.dust.explode(10, L.furnace - 10, F - 24); return; }
    this.heat = Math.min(3.4, this.heat + 1.1); audio.play('fire'); this.embers.explode(16 + this.heat * 8, L.furnace, F - 30);
    if (this.heat > 2.6) this.machine.send('pumped');
  }

  protected sync() {
    const s = this.s;
    this.furnace.setFrame(s.lit ? 'furnace_1' : 'furnace_0'); this.hearth.base = s.lit ? 1.8 : 0;
    // Heat doesn't survive a save; the bar keeps its shape.
    this.machine.send('cooled:slag'); this.machine.send('cooled:bar'); if (s.boiler) this.machine.send('caught');
    this.ready = !!s.key;
    this.slag.setFrame(s.hammer ? 'slag_2' : 'slag_0');
    [3, 2, 2].forEach((n, i) => { if (s[`w${i}`] === n) { this.walls[i].setVisible(false); this.unblock(`w${i}`); } else this.walls[i].setFrame(`cracked_${s[`w${i}`]}`); });
    if (s.gate) this.setGate(this.gate, 'gate', 1);
    this.body.put(s.gate ? L.checkpoint : s.w0 === 3 ? 500 : s.hammer ? 390 : LEVEL.start[0], F);
    audio.setLayer(s.gate ? 2 : 1);
  }

  protected lesson(): Tip[] {
    const t = this.taught, s = this.s, x = this.body.x;
    if (s.hammer && !t.has('swing') && this.gearNow === 'hammer') return this.overHead(this.useKey());
    if (s.w0 === 3 && !s.key && Math.abs(x - L.anvil) < 60 && !t.has('swap')) return s.hot ? (this.gearNow === 'hammer' ? [] : this.overHead('3')) : this.gearNow === 'lantern' ? [] : this.overHead('2');
    return [];
  }

  protected react(e: string) {
    const [what, arg] = e.split(':');
    if (e === 'lit') { audio.play('fire'); audio.play('burn'); this.furnace.setFrame('furnace_1'); this.hearth.base = 1.8; this.trauma.add(0.2); this.embers.explode(40, L.furnace, F - 26); this.flash(L.furnace, F - 30, 3, 0xff8a30); } else if (e === 'soft') { this.slag.setFrame('slag_1'); audio.play('hiss'); this.embers.explode(24, L.slag, F - 10); this.trauma.add(0.2); } else if (e === 'hard') { this.slag.setFrame('slag_0'); audio.play('snuff'); } else if (e === 'hammer') {
      this.slag.setFrame('slag_2'); audio.play('clash'); this.hold = 0.1; this.trauma.add(0.7); this.hud.flash(0.45); this.flash(L.slag, F - 30, 4.5); this.sparks.explode(50, L.slag, F - 24);
      this.chain.stow();
      this.time.delayedCall(650, () => { this.puff(this.body.x, this.body.y - 18); this.gain(); });
    } else if (what === 'crack') { audio.play('clash'); audio.play('crumble'); const i = Number(arg[1]); this.walls[i].setFrame(`cracked_${this.s[arg]}`); this.trauma.add(0.35); this.chips.explode(10, this.walls[i].x, F - 40); this.dust.explode(16, this.walls[i].x, F - 30); } else if (what === 'fall') {
      const im = this.walls[Number(arg[1])]; audio.play('crumble'); audio.play('slam'); this.hold = 0.07; this.trauma.add(0.7); this.chips.explode(34, im.x, F - 46); this.dust.explode(44, im.x, F - 40); im.setVisible(false); this.unblock(arg);
    } else if (e === 'orders' || e === 'plan') this.entry();
    else if (e === 'hot') { this.barHeat = HOT; audio.play('burn'); this.embers.explode(24, L.anvil, F - 34); } else if (e === 'cold') audio.play('hiss');
    else if (what === 'beat') { audio.play('clash'); const x = this.segX(Number(arg)); this.sparks.explode(34, x, F - 32); this.embers.explode(10, x, F - 32); } else if (e === 'snapped') this.snap(); else if (e === 'key') this.present();
    else if (e === 'gate') this.turnKey(); else if (e === 'boom') {
      audio.song('chase');
      this.hold = 0.12; audio.play('boom'); audio.play('hiss'); audio.play('clang'); this.trauma.add(1); this.hud.flash(0.6); this.flash(L.boiler, F - 60, 5, 0xff8a30); this.boiler.setFrame('boiler_1'); this.hiss.explode(50, L.boiler, F - 40); this.sparks.explode(70, L.boiler, F - 40);
      this.body.vx = 150; this.stun = 0.25; this.blast = L.boiler - 190; this.blastFor = this.rumble = 0; this.raise(this.steam, 'steam', 450); this.flee();
    } else if (e === 'caught') {
      this.blast = 0; this.wall.hide(); audio.roar(0); audio.song();
      if (this.mode !== 'play') return;
      audio.play('boom'); this.trauma.add(0.8); this.hud.flash(0.5);
      this.respawn(L.checkpoint, F, () => { this.boiler.setFrame('boiler_0'); this.rats.forEach((r) => r.destroy()); this.rats = []; this.pipes.forEach((q) => q.setAngle(0).setY(146).setData('burst', false)); this.setGate(this.steam, '', 0); this.block('steam', L.steam - 7, F - 64, 14, 64); });
    } else if (e === 'level:complete') { audio.roar(0); audio.play('boom'); this.trauma.add(1); this.finish(900); }
  }

  /** One blow too many: it comes apart, and another bar goes on. */
  private snap() {
    this.fresh2 = 1.25; this.hold = 0.08; audio.play('shatter'); audio.play('clang'); this.trauma.add(0.45); this.sparks.explode(30, L.anvil, F - 32); this.chips.explode(8, L.anvil, F - 32);
    for (const d of [-1, 1]) {
      const g = this.add.rectangle(L.anvil - 6 + d * 16, F - 33, 26, 7, 0xd85a24).setStrokeStyle(1, 0x0b0812).setDepth(8);
      this.tweens.add({ targets: g, x: L.anvil - 6 + d * 58, angle: d * 200, duration: 560 }); this.tweens.add({ targets: g, y: F - 4, duration: 560, ease: 'Back.easeIn', onComplete: () => { audio.play('clink'); this.tweens.add({ targets: g, alpha: 0, delay: 500, duration: 300, onComplete: () => g.destroy() }); } });
    }
    // The drawing on the wall catches the light.
    this.time.delayedCall(700, () => this.flash(L.plan.x, L.plan.y - 20, 3, 0xffe9a0));
  }
  /** You made a key. Hold it up, look at what it's for, and put it in your pocket. */
  private present() {
    const b = this.body, x = () => b.x + this.facing * 4, top = b.y - 62;
    const key = this.add.image(L.anvil - 6, F - 33, 'props', 'gatekey_0').setDepth(31).setTint(0xffa050).setVisible(false), halo = this.add.sprite(b.x, top, 'fx', 'sunburst_2').setDepth(30).setAlpha(0).setScale(0.8).setBlendMode(Phaser.BlendModes.ADD); this.prize = [key, halo];
    const drop = () => { this.prize.forEach((q) => q.destroy()); this.prize = []; };
    this.cut([
      [0.35, () => { audio.play('hiss'); audio.play('charged'); this.hud.flash(0.3); this.hiss.explode(40, L.anvil, F - 30); this.flash(L.anvil, F - 34, 4, 0xffe9a0); key.setVisible(true); }],
      [0.8, () => { key.clearTint(); this.posed = ['reach', 2]; this.tweens.add({ targets: key, x: x(), y: top, duration: 420, ease: 'Back.easeOut' }); }],
      [1.2, () => { audio.play('gain'); audio.play('light'); halo.setPosition(x(), top); this.tweens.add({ targets: halo, alpha: 0.85, scale: 1.15, angle: 40, duration: 900 }); this.flash(x(), top, 4, 0xffe0a0); this.embers.explode(36, x(), top); this.trauma.add(0.2); }],
      // Where it goes.
      [2.5, () => { this.ready = true; audio.play('note'); this.tweens.add({ targets: halo, alpha: 0, duration: 260 }); }],
      [3.5, () => { this.posed = 'idle'; const to = this.hud.carryAt(this.def.gear(this.s).length); this.tweens.add({ targets: key, x: this.trauma.x + to.x, y: this.trauma.y + to.y, scale: 0.45, duration: 380, ease: 'Quad.easeIn' }); }],
      [3.9, () => {}],
    ], { eye: () => ({ x: this.ready ? (b.x + L.lock.x) / 2 + 24 : b.x, y: F - 60 }), end: () => { drop(); this.ready = true; this.showHud(); this.hud.pulse('carry'); audio.play('clunk'); } });
  }
  private turnKey() {
    const k = this.add.image(L.lock.x - 22, L.lock.y - 16, 'props', 'gatekey_0').setDepth(9).setScale(0.8);
    this.tweens.add({ targets: k, x: L.lock.x - 6, duration: 160, onComplete: () => { audio.play('clunk'); audio.play('bolts'); this.sparks.explode(10, L.lock.x, L.lock.y - 16); this.tweens.add({ targets: k, scaleY: -0.8, duration: 220, yoyo: true, onComplete: () => k.destroy() }); } });
    this.time.delayedCall(420, () => this.raise(this.gate, 'gate')); audio.setLayer(2);
  }

  protected tick(awake: boolean) {
    if (this.fresh2 > 0 && (this.fresh2 -= STEP) <= 0) { audio.play('clang'); this.trauma.add(0.15); this.sparks.explode(8, L.anvil, F - 28); this.drawn = ''; }
    const s = this.s, b = this.body;
    if ((this.refill -= STEP) > 0) this.bellows.setFrame(`bellows_${this.refill > 0.2 ? 2 : 1}`); else if (!this.strain.bellows) this.bellows.setFrame('bellows_0');
    this.heat = Math.max(0, this.heat - STEP * 0.2);
    if (s.soft && this.heat < 0.9) this.machine.send('cooled:slag');
    if (s.lit) { this.hearth.base = 1.6 + this.heat * 0.7; if (Math.random() < 0.05 + this.heat * 0.07) this.embers.emitParticleAt(L.furnace + Phaser.Math.Between(-22, 22), F - 24, 1); }
    if (s.soft && Math.random() < 0.15) this.embers.emitParticleAt(L.slag + Phaser.Math.Between(-16, 16), F - 10, 1);
    if (s.hot && (this.barHeat -= STEP) <= 0) this.machine.send('cooled:bar');
    if (awake && Math.abs(b.x - L.plan.x) < 26) this.machine.send('see:plan');
    if (s.boiler && awake) this.chaseBlast();
    if (awake && b.x > L.exit - 8) this.machine.send('escape');
  }

  /** Rats know which way is out. */
  private flee() {
    audio.play('squeak');
    [-96, -62, -40, 24].forEach((dx, i) => this.rats.push(this.add.sprite(L.boiler + dx, F, 'props', 'rat_0').setOrigin(0.5, 1).setDepth(8).setLighting(true).setData('v', 128 + i * 9).play({ key: 'p-rat', timeScale: 2.4, startFrame: i })));
  }

  /** A wall of fire fills the corridor behind you. */
  private chaseBlast() {
    this.blastFor += STEP;
    // It gathers for a moment, then comes. It hangs back if you're well ahead, but never drops out of sight.
    const gap = this.body.x - this.blast, go = Math.min(1, 0.25 + this.blastFor * 0.75), near = Phaser.Math.Clamp(1 - gap / 240, 0, 1);
    this.blast += (gap > 220 ? BLAST * 1.5 : BLAST) * go * STEP;
    audio.roar(0.35 + near * 0.65);
    this.rats = this.rats.filter((r) => { r.x += (r.getData('v') as number) * STEP; if (r.x < L.exit) return true; r.destroy(); return false; });
    // Pipes give way just before it reaches them.
    this.pipes.forEach((q, i) => {
      if (q.getData('burst') || q.x > this.blast + 74) return;
      q.setData('burst', true).setAngle(i % 2 ? 14 : -11).setY(150); this.hiss.explode(7, q.x, 152); this.sparks.explode(4, q.x, 150); if (i % 3 === 0) audio.play('hiss');
    });
    if ((this.rumble -= STEP) <= 0) { this.rumble = 0.8; audio.play('crumble'); this.trauma.add(0.12 + near * 0.2); this.chips.explode(7, this.blast + 34, (this.blast < STEP_DOWN ? HIGH : LOW) + 6); }
    if (near > 0.55) this.trauma.add(0.5 * STEP);
    const top = this.blast < STEP_DOWN ? HIGH : LOW;
    for (let i = 0; i < 2; i++) this.embers.emitParticleAt(this.blast + Phaser.Math.Between(0, 60), Phaser.Math.Between(top + 6, F - 4), 1);
    if (gap < 12) this.machine.send('caught');
  }

  /** On the run, the camera sits so the fire stays in the picture. */
  protected look() { const e = super.look(); return this.blast && this.s.boiler ? { x: this.body.x - 22, y: e.y } : e; }

  protected frame() {
    const s = this.s;
    this.orders.setVisible(true);
    this.barLight.intensity = s.hot ? 1.6 * Math.min(1, this.barHeat / 4) : 0;
    this.blastLight.setVisible(!!s.boiler).setPosition(this.blast + 20, 176); this.blastLight.intensity = s.boiler ? 3 + Math.sin(this.clock * 21) * 0.5 : 0;
    if (s.boiler && this.blast) this.wall.draw(this.blast, this.clock, HIGH, LOW, STEP_DOWN);
    const seg = s.w0 === 3 && !s.key && this.gearNow === 'hammer' && this.awake ? this.segment() : -1;
    this.lockLight.intensity = this.ready && !s.gate ? 1.8 + Math.sin(this.clock * 4) * 0.7 : 0;
    if (this.ready && !s.gate && Math.random() < 0.05) this.embers.emitParticleAt(L.lock.x + Phaser.Math.Between(-16, 16), L.lock.y - 10, 1);
    this.bar.setY(this.fresh2 > 0 && this.fresh2 < 0.3 ? -Math.round((this.fresh2 / 0.3) ** 2 * 70) : 0).setVisible(this.fresh2 < 0.3);
    this.mark.setVisible(seg >= 0); if (seg >= 0) this.mark.setPosition(this.segX(seg), F - 56 + (Math.floor(this.clock * 3) % 2));
    const glow = s.hot ? Math.min(3, 1 + Math.floor(this.barHeat / 4)) : 0, id = `${s.k0}${s.k1}${s.k2}${glow}${s.key}`;
    if (id === this.drawn) return;
    this.drawn = id; this.drawBar(glow);
  }
  private drawBar(glow: number) {
    const g = this.bar.clear(), y = F - 33, x0 = this.segX(0) - SEG / 2, [body, top] = [[0x59606c, 0x8b94a2], [0xa83a1c, 0xd85a24], [0xe8641e, 0xfca03c], [0xfcb03c, 0xfff0b0]][glow];
    if (this.s.key) return;
    g.fillStyle(0x0b0812).fillRect(x0 - 14, y - 6, 14, 12).fillStyle(body).fillRect(x0 - 13, y - 5, 12, 10).fillStyle(top).fillRect(x0 - 13, y - 5, 12, 1).fillStyle(0x0b0812).fillRect(x0 - 10, y - 2, 6, 4);
    [this.s.k0, this.s.k1, this.s.k2].forEach((k, i) => {
      const h = [0, 4, 8, 14][k as number], x = x0 + i * SEG;
      g.fillStyle(0x0b0812).fillRect(x - 1, y - h / 2 - 1, SEG + 2, h + 2);
      g.fillStyle(body).fillRect(x, y - h / 2, SEG, h).fillStyle(top).fillRect(x, y - h / 2, SEG, 1);
    });
  }
}
