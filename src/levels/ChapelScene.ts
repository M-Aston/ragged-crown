import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { STEP, type Platform } from '../entities/body.ts';
import type { Tip } from '../ui/overlay.ts';
import { BELLS, HYMN, LAYOUT as L, LEVEL } from './chapel.ts';
import { Room, type Thing } from './Room.ts';

type Im = Phaser.GameObjects.Image;
const F = L.floor, TOWER = 1504, CYCLE = 4.6, WARN = 1.2;

export class Chapel extends Room {
  private plate!: Im; private car!: Im; private pad!: Platform; private statue!: Im; private balls: { im: Im; name: string; t: number }[] = []; private suit!: Im; private gates: Im[] = []; private bells: Im[] = []; private hatches: Im[] = []; private windows: Im[] = [];
  private sky!: Phaser.GameObjects.Light; private warn!: Phaser.GameObjects.Graphics;
  private suitX = 0; private storm = 0; private lit = 0; private creak = 0; private bolt = { x: 0, t: 1.5, on: false }; private ouch = 0;

  constructor() { super(LEVEL); }

  protected build() {
    Object.assign(this, { balls: [], gates: [], bells: [], hatches: [], windows: [], suitX: L.suit.start, storm: 0, lit: 0, creak: 0, bolt: { x: 0, t: 1.5, on: false }, ouch: 0 });
    const s = () => this.s;
    for (const x of [130, 230, 440, 680, 790, 1230, 1390]) this.windows.push(this.put('lancet_0', x, 548, 2));
    for (const y of [640, 440, 262]) this.windows.push(this.put('lancet_0', 1640, y, 2));
    for (const x of [60, 350, 548, 620, 910, 1120]) { this.put('column_0', x, F, 3); }
    for (const x of [380, 450, 1200, 1290]) this.put('pew_0', x, F, 5); this.put('organ_0', 1440, F, 3);
    for (const [x, y] of [[200, F], [600, F], [1000, F], [1470, F], [1780, F]]) { this.add.sprite(x, y, 'props', 'candle_0').setOrigin(0.5, 1).setDepth(5).play({ key: 'p-candle', startFrame: Math.floor(x) % 6 }); this.flicker(this.light(x, y - 44, 130, 0xffa860, 1.8, 26)); }
    this.sky = this.light(0, 500, 420, 0xb4d4ff, 0, 60); this.warn = this.add.graphics().setDepth(28).setBlendMode(Phaser.BlendModes.ADD);
    this.plate = this.put('plate_0', L.plate, F, 5, false);
    this.pad = { from: L.lift.x - 32, to: L.lift.x + 32, top: L.lift.up }; this.car = this.add.image(L.lift.x, L.lift.up, 'props', 'liftp_0').setOrigin(0.5, 0).setDepth(7).setLighting(true);
    this.add.graphics().setDepth(2).fillStyle(0x16161f).fillRect(L.lift.x - 29, 416, 2, 256).fillRect(L.lift.x + 27, 416, 2, 256);
    const ledge = (x: number, y: number) => this.add.image(x, y, 'props', 'beamledge_0').setOrigin(0.5, 0).setDepth(6).setLighting(true);
    for (let x = L.balcony.from + 30; x < L.balcony.to; x += 47) ledge(Math.min(x, L.balcony.to - 30), L.balcony.top);
    for (const p of L.steps) ledge((p.from + p.to) / 2, p.top); ledge(1786, L.landing.top); ledge(1822, L.landing.top);
    this.statue = this.put('statue_0', L.statue, L.balcony.top, 7); this.put('paper_0', L.note, 634);
    const ball = (name: string, x: number, y: number) => { this.balls.push({ im: this.put('orb_0', x, y, 6), name, t: 0 }); };
    ball('orb', L.orb1, F); ball('orb', L.orb2, F); L.orbs.forEach((p) => { ledge(p.x, p.y); ball('orb', p.x, p.y); }); this.balls.push({ im: this.put('ironstand_0', L.stand, F, 6), name: 'ironstand', t: 0 });
    this.suit = this.put('suit_0', this.suitX, F, 9); this.balls.push({ im: this.suit, name: 'suit', t: 0 });
    this.gates = [L.gate1, L.gate2, L.gate3].map((x, i) => { this.block(`gate${i}`, x - 7, F - 64, 14, 64); return this.put('gate_0', x, F, 8); });
    this.put('hymnboard_0', L.board, 600, 4);
    const rope = this.add.graphics().setDepth(3);
    BELLS.forEach((k, i) => { rope.fillStyle(0x474c5c).fillRect(L.bells[i], 416, 1, L.bellY - 24 - 416); this.bells.push(this.add.image(L.bells[i], L.bellY - 26, 'props', `cbell_${k}`).setOrigin(0.5, 0).setDepth(6).setLighting(true)); });
    L.hatches.forEach((h, i) => { this.hatches.push(this.add.image(h.x, h.y, 'props', 'hatch_0').setOrigin(0.5, 0).setDepth(8).setLighting(true)); this.block(`hatch${i}`, h.x - 32, h.y, 64, 14); });
    this.put('arch_1', L.exit, L.landing.top, 4); this.light(L.exit, L.landing.top - 26, 100, 0xffe0a0, 1.6, 20);
    this.world.platforms = [this.pad, L.balcony, ...L.steps, L.landing];

    const wire = (i: number, id: string, live: () => boolean, ev?: string, ends = true): Thing => ({ id, at: () => { const im = this.balls[i].im; return [im.x, im.y - 32]; }, r: 14, live, ends, zap: () => { this.charge_(i); if (ev) this.machine.send(ev); } });
    this.things = [
      wire(0, 'orb1', () => !!s().spear && !s().gate1, 'zap:orb1'), wire(1, 'orb2', () => !!s().gate1 && !s().gate2, 'zap:orb2'),
      wire(2, 'h0', () => !!s().gate3 && !s().h0, 'zap:h0'), wire(3, 'h1', () => !!s().h0 && !s().h1, 'zap:h1'),
      wire(4, 'stand', () => !s().gate2, undefined, false),
      {
        ...wire(5, 'suit', () => !s().gate2, undefined, false),
        pull: { seconds: 1, show: () => {}, done: () => {}, stuck: () => null, drag: (dir) => { const to = Phaser.Math.Clamp(this.suitX + dir * 62 * STEP, L.suit.from, L.suit.to); if (Math.abs(this.body.x - to) >= 14) { this.suitX = to; if ((this.creak -= STEP) <= 0) { this.creak = 0.34; audio.play('creak'); } } } },
      },
      ...BELLS.map((k, i): Thing => ({ id: `bell${i}`, at: () => [L.bells[i], L.bellY - 12], r: 16, live: () => !!s().gate2, ends: true, zap: () => this.ring(i, k) })),
    ];
    this.uses = [
      { id: 'note', x: L.note, y: 616, reach: 14, live: () => true, act: () => { this.halt(); this.ui.note(['Lift goes DOWN when you', 'stand on the plate.', 'Don\'t ask me why.'], 'And leave the saint alone in a storm.', () => this.go()); } },
      { id: 'statue', x: L.statue + 14, y: L.balcony.top - 60, reach: 16, live: () => !s().spear, act: () => { if (this.hot) this.shocked(-1); else { this.playAct('reach'); this.machine.send('take:spear'); } } },
      { id: 'hymn', x: L.board, y: 556, up: 130, live: () => !!s().gate2, act: () => { this.machine.send('read:hymn'); HYMN.forEach((k, i) => this.time.delayedCall(200 + i * 420, () => audio.play('chime', k))); this.playAct('reach'); } },
    ];
  }
  private charge_(i: number) { const q = this.balls[i]; q.t = 0.5; q.im.setFrame(`${q.name}_1`); }
  /** The statue is about to be struck, or just was. */
  private get hot() { return !this.s.spear && (this.storm > CYCLE - WARN || this.storm < 0.6); }
  private ring(i: number, k: number) {
    audio.play('chime', k); this.bells[i].setFrame(`cbell_${k + 4}`).setAngle(9); this.tweens.add({ targets: this.bells[i], angle: 0, duration: 900, ease: 'Elastic.easeOut' });
    if (!this.s.gate3) this.machine.send(`ring:${k}`); else this.unlight(500);
  }
  private unlight(ms: number) { this.time.delayedCall(ms, () => this.bells.forEach((b, i) => { if (!this.s.notes || this.s.gate3) b.setFrame(`cbell_${BELLS[i]}`); })); }
  private shocked(push: number) {
    const b = this.body;
    audio.play('zap'); this.arc([b.x + 12, b.y - 50], [b.x, b.y - 18], 0.3); this.arc([b.x - 10, b.y - 8], [b.x, b.y - 26], 0.3); this.flash(b.x, b.y - 20, 4, 0x9adfff); this.trauma.add(0.6); this.hold = 0.07; this.sparks.explode(20, b.x, b.y - 20);
    this.stun = 0.5; b.vx = push * 170;
    if (b.x > TOWER && [...L.steps, L.landing].some((p) => Math.abs(p.top - b.y) < 2)) { b.vy = Math.max(b.vy, 60); b.y += 2; b.grounded = false; } // in the steeple it knocks you off the ledge
    if (this.clock > this.ouch) { this.ouch = this.clock + 6; this.say(Phaser.Math.RND.pick(['Ow.', 'I can taste metal.', 'Fair enough.'])); }
  }

  protected sync() {
    const s = this.s;
    if (s.spear) this.statue.setFrame('statue_1');
    [s.gate1, s.gate2, s.gate3].forEach((o, i) => { if (o) this.setGate(this.gates[i], `gate${i}`, 1); });
    if (s.gate2) this.suitX = L.suit.to;
    if (!s.gate3) HYMN.slice(0, s.notes as number).forEach((k) => this.bells[BELLS.indexOf(k)].setFrame(`cbell_${k + 4}`));
    [s.h0, s.h1].forEach((o, i) => { if (o) { this.hatches[i].setVisible(false); this.unblock(`hatch${i}`); } });
    if (s.h1) this.body.put(1560, 320); else if (s.h0) this.body.put(1640, 496); else if (s.gate3) this.body.put(1540, F); else if (s.gate2) this.body.put(1030, F); else if (s.gate1) this.body.put(596, F); else if (s.spear) this.body.put(490, L.balcony.top); else this.body.put(...LEVEL.start);
    audio.setLayer(s.spear ? 2 : 1); if (s.gate3) audio.song('climb');
  }

  protected look() { const b = this.body, up = b.x > TOWER; return { x: b.x + (up ? 0 : this.facing * 24), y: b.y - (up ? 30 : 60) }; }
  protected lesson(): Tip[] {
    const s = this.s;
    if (s.spear && !this.taught.has('spark') && Math.abs(this.body.x - L.orb1) < 90) return this.overHead(this.gearNow === 'spear' ? this.useKey() : '5');
    return [];
  }

  protected react(e: string) {
    const [what, arg] = e.split(':');
    if (e === 'spear') {
      this.statue.setFrame('statue_1'); audio.play('clash'); this.strikeSky(L.statue); this.trauma.add(0.8); this.hud.flash(0.5); audio.setLayer(2);
      this.time.delayedCall(600, () => { this.puff(this.body.x, this.body.y - 18); this.gain(() => this.dismiss()); });
    } else if (what === 'gate1' || what === 'gate2' || what === 'gate3') {
      // You see it go: out of the ball, into the bars, and only then does the gate move.
      const i = Number(what[4]) - 1, ball = this.balls[i]?.im, from: [number, number] = i < 2 ? [ball.x, ball.y - 32] : [L.bells[3], L.bellY];
      if (i === 2) for (let k = 0; k < 3; k++) this.arc([L.bells[k], L.bellY], [L.bells[k + 1], L.bellY], 0.4);
      this.time.delayedCall(110, () => this.electrify(this.gates[i], from, 1.7)); this.time.delayedCall(620, () => { audio.play('bolts'); this.raise(this.gates[i], `gate${i}`, 850); });
      if (i === 2) { audio.song('climb'); this.hud.flash(0.3); this.strikeSky(1410); this.unlight(1600); this.time.delayedCall(900, () => this.say('Up, then.')); }
    } else if (e === 'hymn') this.entry(); else if (e === 'wrong') { this.time.delayedCall(260, () => { audio.play('wrong'); this.trauma.add(0.25); }); this.unlight(480); } else if (e === 'note') this.sparks.explode(10, this.body.x, this.body.y - 60);
    else if (what === 'hatch') { const h = this.hatches[Number(arg)], q = this.balls[2 + Number(arg)].im; this.electrify(h, [q.x, q.y - 32], 0.6); audio.play('clang'); this.trauma.add(0.45); this.dust.explode(20, h.x, h.y + 8); this.unblock(`hatch${arg}`); this.tweens.add({ targets: h, x: h.x + 66, duration: 420, ease: 'Quad.easeIn', onComplete: () => h.setVisible(false) }); } else if (e === 'level:complete') { this.strikeSky(L.exit); this.trauma.add(1); this.hud.flash(0.7); this.finish(1100); }
  }
  /** Thunder, and every window lit at once. */
  private strikeSky(x: number, far = false) { audio.play('thunder', far ? 1 : 0); this.lit = 0.34; this.trauma.add(0.25); this.sky.setPosition(x, this.body.y - 90); this.windows.forEach((w) => w.setFrame('lancet_1').setLighting(false)); }

  protected tick(awake: boolean) {
    const s = this.s, b = this.body;
    const on = this.stoodOn(L.plate, F), f = on ? 'plate_1' : 'plate_0'; if (this.plate.frame.name !== f) { this.plate.setFrame(f); audio.play(on ? 'clunk' : 'thud'); }
    const goal = on ? F : L.lift.up, d = goal - this.pad.top;
    if (Math.abs(d) > 0.01) { this.lower(this.pad, this.pad.top + Math.sign(d) * Math.min(Math.abs(d), 92 * STEP)); if (Math.random() < 0.06) audio.play('links'); }
    for (const q of this.balls) if (q.t > 0 && (q.t -= STEP) <= 0) q.im.setFrame(`${q.name}_0`);
    // The storm keeps its own time. The saint gets it until somebody takes the spear.
    const was = this.storm; this.storm += STEP;
    if (!s.spear && was <= CYCLE - WARN && this.storm > CYCLE - WARN) { this.statue.setFrame('statue_2'); audio.play('crackle'); }
    if (this.storm >= CYCLE) { this.storm = 0; if (b.x < TOWER) { this.strikeSky(s.spear ? b.x + Phaser.Math.Between(-150, 150) : L.statue, true); if (!s.spear) { this.arc([L.statue + 60, 420], [L.statue + 15, L.balcony.top - 82], 0.35); this.sparks.explode(26, L.statue + 15, L.balcony.top - 80); if (awake && Math.abs(b.x - L.statue) < 30 && b.y <= L.balcony.top) this.shocked(b.x < L.statue ? -1 : 1); } } }
    if (!s.spear && was < 0.6 && this.storm >= 0.6 && this.storm < 1) this.statue.setFrame('statue_0');
    if (this.lit > 0 && (this.lit -= STEP) <= 0) this.windows.forEach((w) => w.setFrame('lancet_0').setLighting(true));
    if (awake && b.x > TOWER + 8 && b.y > L.landing.top) this.climb();
    if (awake && b.x > L.exit - 12 && b.y <= L.landing.top) this.machine.send('escape');
  }
  /** Lightning picks where you're standing, waits long enough to be fair, then comes down. */
  private climb() {
    const q = this.bolt, b = this.body;
    if ((q.t -= STEP) > 0) return;
    if (!q.on) { q.on = true; q.x = b.x; q.t = 0.85; audio.play('crackle'); return; }
    q.on = false; q.t = 1.5 + Math.random() * 0.8;
    this.strikeSky(q.x, true); this.trauma.add(0.35); this.hud.flash(0.12);
    for (let i = 0; i < 3; i++) this.arc([q.x + Phaser.Math.Between(-20, 20), b.y - 230], [q.x, b.y + 90], 0.3);
    this.sparks.explode(18, q.x, b.y);
    if (Math.abs(b.x - q.x) < 13) this.shocked(b.x > 1672 ? -0.5 : 0.5);
  }

  protected frame() {
    this.suit.setX(Math.round(this.suitX)); this.car.setY(Math.round(this.pad.top)); this.sky.intensity = this.lit > 0 ? 4.5 * (this.lit / 0.34) : 0;
    const g = this.warn.clear(), q = this.bolt;
    if (q.on) { const k = 1 - q.t / 0.85; g.fillStyle(0x7ceaf0, 0.08 + 0.2 * k).fillRect(Math.round(q.x) - 12, this.body.y - 260, 24, 420); if (Math.floor(this.clock * 24) % 2) g.fillStyle(0xe4ffff, 0.5 * k + 0.15).fillRect(Math.round(q.x), this.body.y - 260, 1, 420); }
    if (this.hot && this.storm > CYCLE - WARN && Math.random() < 0.3) this.arc([L.statue + Phaser.Math.Between(-16, 18), L.balcony.top - Phaser.Math.Between(10, 80)], [L.statue + Phaser.Math.Between(-16, 18), L.balcony.top - Phaser.Math.Between(10, 80)], 0.08);
  }
}
