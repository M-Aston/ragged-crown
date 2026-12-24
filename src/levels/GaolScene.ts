import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { STEP } from '../entities/body.ts';
import { Guard, Rat } from '../entities/critters.ts';
import type { Tip } from '../ui/overlay.ts';
import { LAYOUT as L, LEVEL, ROTA } from './gaol.ts';
import { Room, type Flicker } from './Room.ts';

type Im = Phaser.GameObjects.Image;
const F = L.floor, CHASE = 100;

export class Gaol extends Room {
  private guard!: Guard; private rat!: Rat;
  private gate!: Im; private lever!: Im; private pegs!: Im; private lantern!: Im; private web!: Im; private ink!: Im; private portcullis!: Im; private bar!: Im; private bell!: Im; private orders!: Im;
  private lamps: { im: Im; light: Phaser.GameObjects.Light; glow: Phaser.GameObjects.PointLight }[] = [];
  private table!: Flicker; private planks: Im[] = []; private ropes!: Phaser.GameObjects.Graphics;
  private mutter = 3;

  constructor() { super(LEVEL); }

  protected build() {
    Object.assign(this, { mutter: 3, lamps: [], planks: [] });
    const s = () => this.s;
    this.put('web_0', 47, 60); this.put('bed_0', 72, F, 6); this.put('bucket_0', 140, F); this.torchAt(120, 134, 2);
    this.gate = this.put('gate_0', L.gate, F, 8); this.lever = this.put('lever_0', L.lever, F); this.pegs = this.put('pegs_0', L.pegs, 164);
    this.bell = this.add.image(L.bell, 84, 'props', 'bell_0').setOrigin(0.5, 0).setDepth(5).setLighting(true);
    this.add.graphics().setDepth(4).fillStyle(0x3a4052).fillRect(L.bell, 32, 1, 52).fillRect(L.bell, 108, 1, 22);
    this.put('pullcord_0', L.bell, 142); this.put('supper_0', L.sign, 128);
    this.put('chair_0', L.seat + 2, F, 7).setFlipX(false); this.put('table_0', L.table, F, 21); this.orders = this.put('paper_0', L.table + 16, F - 21, 22).setAngle(80);
    this.put('door_0', L.door, F); this.put('door_0', L.stairs, F);
    this.add.graphics().setDepth(4).fillStyle(0x3a4052).fillRect(L.lantern.x, 32, 1, L.lantern.y - 60);
    this.lantern = this.put('lantern_0', L.lantern.x, L.lantern.y, 9, false);
    this.table = this.flicker(this.light(L.lantern.x, L.lantern.y - 8, 170, 0xffb45a, 2.4, 26));
    this.web = this.add.image(L.web.x, L.web.top, 'props', 'webwall_0').setOrigin(0.5, 0).setDepth(23).setLighting(true);
    this.put('rota_0', L.rota.x, L.rota.y); this.ink = this.put('rota_1', L.rota.x, L.rota.y, 6, false).setAlpha(0);
    L.cells.forEach((x, i) => {
      this.put(`celldoor_${i}`, x, F, 4);
      this.lamps.push({ im: this.put('lamp_0', x, L.lampY, 6), light: this.flicker(this.light(x, L.lampY - 12, 74, 0xff9a48, 1.9, 20)).light, glow: this.add.pointlight(x, L.lampY - 12, 0xff8a30, 26, 0.12, 0.05).setDepth(7) });
    });
    this.portcullis = this.put('gate_0', L.portcullis, F, 8);
    this.torchAt(784, 134, 2.2); this.torchAt(980, 134, 2.4);
    const dark = this.add.graphics().setDepth(2);
    for (let i = 0; i < 12; i++) dark.fillStyle(0x05040a, Math.min(1, 0.35 + i * 0.07)).fillRect(L.bridge.from, F + i * 4, L.bridge.to - L.bridge.from, 4);
    dark.fillStyle(0x05040a, 1).fillRect(L.bridge.from, F + 48, L.bridge.to - L.bridge.from, 30);
    this.ropes = this.add.graphics().setDepth(9);
    for (let x = L.bridge.from + 6; x < L.bridge.to; x += 12) this.planks.push(this.add.image(x, F + 3, 'props', 'plank_0').setDepth(18).setLighting(true));
    this.put('post_0', L.bridge.from - 8, F + 1, 9); this.put('post_0', L.post, F + 1, 9);
    this.put('door_0', L.exit, F); this.bar = this.put('bar_0', L.exit, F - 28, 9); this.put('barrel_0', 1042, F, 6);
    this.guard = new Guard(this, L.seat, F); this.guard.y = F - 12;
    this.rat = new Rat(this, 540, F, 446, [500, 700]);

    this.block('gate', L.gate - 7, F - 64, 14, 64); this.block('web', L.web.x - 14, L.web.top, 28, 128); this.block('portcullis', L.portcullis - 7, F - 64, 14, 64);
    this.world.platforms = [{ from: L.bridge.from - 5, to: L.bridge.to + 5, top: F }];

    this.things = [
      { id: 'lever', at: () => [L.lever + (s().gate ? 9 : -9), F - 24], r: 13, live: () => !s().gate, pull: { seconds: 0.45, show: () => {}, done: () => this.machine.send('pull:lever') } },
      { id: 'bell', at: () => [L.bell, 136], r: 13, live: () => !!s().gate && !s().supper, pull: { seconds: 0.35, show: () => {}, done: () => this.machine.send('pull:bell') } },
      { id: 'lantern', at: () => [this.lantern.x, this.lantern.y - 24], r: 14, live: () => !!s().supper && !s().lantern, pull: { seconds: 0.6, show: (k) => this.lantern.setY(L.lantern.y + Math.round(k * 4)), beat: () => audio.play('creak'), done: () => this.machine.send('pull:lantern') } },
      { id: 'web', at: () => [L.web.x, F - 46], r: 40, live: () => !!s().lantern && !s().web, burn: () => this.machine.send('burn:web'), poke: () => audio.play('paper') },
      ...ROTA.flatMap((_, i) => [
        { id: `lamp${i}`, at: (): [number, number] => [L.cells[i], L.lampY - 11], r: 14, live: () => !!s().web && !s()[`l${i}`] && !s().portcullis, burn: () => { this.machine.send(`light:${i}`); } },
        { id: `flame${i}`, at: (): [number, number] => [L.cells[i], L.lampY - 11], r: 14, live: () => !!s().web && !!s()[`l${i}`] && !s().portcullis, pull: { seconds: 0.2, show: () => {}, done: () => { this.machine.send(`snuff:${i}`); } } },
      ]),
      { id: 'post', at: () => [L.post, F - 22], r: 22, live: () => !!s().portcullis && !s().bridge && this.body.x > L.bridge.to - 2 && this.guard.x < L.bridge.to, burn: () => this.machine.send('burn:bridge') },
      { id: 'bar', at: () => [this.bar.x + 4, this.bar.y - 6], r: 18, live: () => !!s().portcullis && !s().bar, pull: { seconds: 1.3, stuck: () => (s().bridge ? null : 'He\'ll catch me!'), show: (k) => this.bar.setAngle(-k * 14), beat: () => { audio.play('creak'); this.dust.explode(2, L.exit, F - 34); }, done: () => this.machine.send('pull:bar') } },
      { id: 'exit', at: () => [L.exit, F - 30], r: 26, live: () => true, poke: () => audio.play('thud') },
    ];
    this.uses = [
      { id: 'orders', x: L.table + 14, y: F - 38, live: () => !!s().supper, act: () => { this.halt(); this.ui.note(['Bottom cell: one prisoner.', 'No name, no visitors.', 'By order of the king.'], '', () => { this.go(); this.machine.send('read:orders'); }); } },
      { id: 'exit', x: L.exit, y: F - 68, live: () => !!s().bar, act: () => this.machine.send('leave') },
    ];
  }

  protected sync() {
    const s = this.s;
    if (s.gate) this.setGate(this.gate, 'gate', 1); this.lever.setFrame(s.gate ? 'lever_1' : 'lever_0');
    if (s.supper) this.guard.sprite.setVisible(false);
    if (s.lantern) { this.lantern.setVisible(false); this.table.base = 0; this.pegs.setFrame('pegs_1'); }
    if (s.web) { this.web.setVisible(false); this.unblock('web'); }
    this.ink.setAlpha(0); this.showLamps();
    if (s.portcullis) { this.setGate(this.portcullis, 'portcullis', 1); this.guard.sprite.setVisible(false); this.guard.x = 0; }
    if (s.bridge) { this.planks.forEach((p) => p.setVisible(false)); this.world.platforms = []; }
    this.drawRopes(!s.bridge);
    if (s.bar) this.bar.setVisible(false);
    this.body.put(s.bridge ? 976 : s.portcullis ? 736 : s.web ? 500 : s.lantern ? 300 : s.supper ? 250 : s.gate ? 160 : 96, F);
    audio.setLayer(s.lantern ? 1 : 0);
  }
  private showLamps() { this.lamps.forEach((l, i) => { const on = !!this.s[`l${i}`]; l.im.setFrame(on ? 'lamp_1' : 'lamp_0').setLighting(!on); l.light.setVisible(on); l.glow.setVisible(on); }); }
  private drawRopes(whole: boolean) {
    const g = this.ropes.clear().lineStyle(1, 0x8a6a42), [a, b] = [L.bridge.from - 6, L.post - 1];
    if (whole) for (let i = 0; i < 12; i++) { const x0 = a + ((b - a) * i) / 12, x1 = a + ((b - a) * (i + 1)) / 12, y = (x: number) => { const u = (x - a) / (b - a); return F - 27 + 40 * u * (1 - u); }; g.lineBetween(x0, Math.round(y(x0)), x1, Math.round(y(x1))); g.lineBetween(x1, Math.round(y(x1)), x1, F + 1); }
    else g.lineBetween(a, F - 27, a + 4, F + 40);
  }

  protected look() { return { x: this.s.gate ? this.body.x + this.facing * 24 : 240, y: 0 }; }

  protected lesson(): Tip[] {
    const t = this.taught, s = this.s, x = this.body.x;
    if (!t.has('throw') && !s.gate) return this.overHead(this.useKey());
    if (s.lantern && !s.web && !t.has('fire') && this.gearNow === 'lantern') return Math.abs(x - L.web.x) < 80 ? this.overHead(this.useKey()) : [];
    if (s.rota && s.l1 && !s.portcullis && !t.has('swap') && this.gearNow === 'lantern' && Math.abs(x - L.cells[1]) < 40) return this.overHead('1');
    return [];
  }

  protected react(e: string) {
    const [what, arg] = e.split(':'), g = this.guard;
    if (e === 'gate:open') { this.lever.setFrame('lever_1'); audio.play('clunk'); this.raise(this.gate, 'gate'); } else if (e === 'spotted') {
      audio.play('guard'); this.sayFrom('Oi! Back in there!', () => [g.x, F - 58]);
      this.respawn(96, F, () => { this.lever.setFrame('lever_0'); this.setGate(this.gate, '', 0); this.block('gate', L.gate - 7, F - 64, 14, 64); audio.play('gate'); });
    } else if (e === 'supper') {
      audio.play('bell'); this.tweens.add({ targets: this.bell, angle: { from: -16, to: 16 }, duration: 170, yoyo: true, repeat: 5, onComplete: () => this.bell.setAngle(0) });
      this.hear('a bell', L.bell, 80);
      this.time.delayedCall(700, () => { audio.play('guard'); this.sayFrom('Supper!', () => [g.x, F - 52]); g.pose = 'walk'; g.y = F; g.vx = 60; });
    } else if (e === 'orders') this.entry();
    else if (e === 'lantern') {
      audio.play('clink'); const l = this.lantern;
      this.tweens.add({ targets: l, y: this.body.y - 20, x: this.body.x, duration: 260, ease: 'Quad.easeIn' });
      this.time.delayedCall(280, () => {
        l.setVisible(false); this.table.base = 0; this.pegs.setFrame('pegs_1'); audio.play('fire'); this.trauma.add(0.35); this.hud.flash(0.35); this.embers.explode(50, this.body.x, this.body.y - 24); this.puff(this.body.x, this.body.y - 18);
        this.chain.stow(); audio.setLayer(1);
        this.claim(1, 'Warden\'s Lantern', 'Lights lamps. Burns webs and rope. You took his coat, too.');
      });
    } else if (e === 'web') {
      audio.play('burn'); this.trauma.add(0.3); this.flash(L.web.x, 170, 4, 0xff8a30);
      for (let i = 0; i < 9; i++) this.time.delayedCall(i * 55, () => this.embers.explode(14, L.web.x + Phaser.Math.Between(-12, 12), F - 20 - i * 13));
      this.tweens.add({ targets: this.web, alpha: 0, duration: 480 }); this.time.delayedCall(480, () => { this.web.setVisible(false); this.unblock('web'); });
    } else if (e === 'rota') this.entry();
    else if (what === 'lit') { this.showLamps(); const x = L.cells[Number(arg)]; audio.play('fire'); this.embers.explode(12, x, L.lampY - 12); this.flash(x, L.lampY, 1.6, 0xff9a48); } else if (what === 'out') { this.showLamps(); audio.play('snuff'); this.dust.explode(6, L.cells[Number(arg)], L.lampY - 14); } else if (e === 'portcullis') {
      this.time.delayedCall(500, () => { audio.play('bolts'); this.trauma.add(0.4); this.raise(this.portcullis, 'portcullis', 900); this.guard.x = 0; });
    } else if (e === 'bridge') {
      audio.play('burn'); audio.play('boom'); this.trauma.add(0.6); this.flash(L.post, F - 10, 4.5, 0xff8a30); this.hud.flash(0.2); this.embers.explode(40, L.post, F - 18);
      this.world.platforms = []; this.drawRopes(false);
      [...this.planks].reverse().forEach((p, i) => this.time.delayedCall(i * 45, () => { if (i % 2) this.embers.explode(6, p.x, p.y); this.tweens.add({ targets: p, y: F + 90, angle: Phaser.Math.Between(-140, 140), duration: 620, ease: 'Quad.easeIn', onComplete: () => p.setVisible(false) }); }));
      if (g.x > L.bridge.from) { g.pose = 'fall'; g.vx = 0; this.sayFrom('Aaah!', () => [g.x, Math.min(g.y, 262) - 48]); this.time.delayedCall(700, () => { audio.play('splash'); g.sprite.setVisible(false); }); } else { audio.play('guard'); this.time.delayedCall(700, () => this.sayFrom('Get back here!', () => [g.x, F - 48])); }
    } else if (e === 'bar') {
      audio.play('crate'); this.trauma.add(0.3); this.tweens.add({ targets: this.bar, y: F, angle: -8, duration: 240, ease: 'Quad.easeIn', onComplete: () => audio.play('barrel') });
    } else if (e === 'level:complete') { audio.play('clunk'); this.finish(800); }
  }

  protected tick(awake: boolean) {
    const s = this.s, g = this.guard, b = this.body;
    this.rat.step(b.x);
    if (s.supper && !s.portcullis && g.vx > 0 && g.x > L.door) { g.vx = 0; g.sprite.setVisible(false); audio.play('thud'); }
    if (awake && !s.supper) {
      if (s.gate && b.x > L.seen) this.machine.send('spotted');
      if ((this.mutter -= STEP) <= 0) { this.mutter = 9; audio.play('guard'); this.sayFrom(Phaser.Math.RND.pick(['When\'s supper?', 'Ring the bell already.', 'I\'m starving.']), () => [g.x, F - 58]); }
    }
    // Carrying the light up to the board is what makes the ink show.
    const lit = this.gearNow === 'lantern' && Math.abs(b.x - L.rota.x) < 52;
    this.ink.alpha += ((lit ? 1 : 0) - this.ink.alpha) * 0.06;
    if (awake && this.ink.alpha > 0.85) this.machine.send('see:rota');
    if (awake && s.portcullis && !s.bridge) this.pursue();
    if (s.bridge && g.pose !== 'fall' && g.x > L.bridge.from - 14 && g.vx) { g.vx = 0; }
    if (awake && b.y > F + 60) this.respawn(s.bridge ? 976 : 736, F, () => this.recall());
    g.step();
  }

  private recall() { this.guard.x = 0; this.guard.vx = 0; this.guard.sprite.setVisible(false); }
  private pursue() {
    const g = this.guard, b = this.body;
    if (!g.x) {
      if (b.x < L.portcullis + 14) return;
      g.x = L.stairs; g.y = F; g.pose = 'walk'; g.vx = CHASE; g.step(); g.sprite.setVisible(true);
      audio.play('guard'); audio.setLayer(1); this.trauma.add(0.2); this.sayFrom('Hey! Stop!', () => [Math.max(g.x, this.trauma.x + 40), F - 48]); return;
    }
    g.vx = Math.sign(b.x - g.x) * CHASE;
    if (Math.abs(b.x - g.x) < 15 && Math.abs(b.y - g.y) < 30) { audio.play('guard'); this.sayFrom('Got you!', () => [g.x, F - 48]); g.vx = 0; this.respawn(736, F, () => this.recall()); }
  }

  protected frame(alpha: number) {
    this.guard.draw(alpha); this.rat.draw(alpha);
    this.orders.setVisible(!this.s.orders);
    const f = 1 + (Math.floor(this.clock * 9) % 4);
    this.lamps.forEach((l, i) => { if (this.s[`l${i}`]) l.im.setFrame(`lamp_${1 + ((f + i) % 4)}`); });
  }
}
