import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '../core/pixelScale.ts';
import { settings } from '../core/settings.ts';
import type { Overlay } from './overlay.ts';

/** Icons only; words live in the overlay. A separate scene, so shake and bloom never touch it. */
export class Hud extends Phaser.Scene {
  private book!: Phaser.GameObjects.Image;
  private slots: Phaser.GameObjects.Container[] = [];
  /** Something in the book you haven't looked at. */
  private dot!: Phaser.GameObjects.Graphics;
  private aim!: Phaser.GameObjects.Image;
  private white!: Phaser.GameObjects.Rectangle;
  private shown = '';
  private hearts: Phaser.GameObjects.Image[] = [];
  private bar!: Phaser.GameObjects.Graphics;
  private strips: Phaser.GameObjects.Rectangle[] = [];
  private life = -1; private foe = ''; private pocket: Phaser.GameObjects.Container | null = null; private crest!: Phaser.GameObjects.Image;

  constructor() { super('Hud'); }
  private get ui() { return this.registry.get('ui') as Overlay | undefined; }

  create() {
    this.slots = []; this.shown = ''; this.quiet = false; this.life = -1; this.foe = ''; this.pocket = null;
    this.hearts = Array.from({ length: 5 }, (_, i) => this.add.image((document.fullscreenEnabled ? 34 : 18) + i * 18, 18, 'ui', 'heart_0').setVisible(false)); this.bar = this.add.graphics(); this.crest = this.add.image(VIEW_W / 2, 13, 'props', 'crown_0').setVisible(false);
    this.book = this.add.image(VIEW_W - 20, 20, 'ui', 'journal_0').setVisible(false); this.dot = this.add.graphics().fillStyle(0x0b0812).fillRect(VIEW_W - 14, 6, 7, 7).fillStyle(0xffd34a).fillRect(VIEW_W - 13, 7, 5, 5).fillStyle(0xfff6c8).fillRect(VIEW_W - 13, 7, 2, 2).setVisible(false);
    this.white = this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0xfff2d8).setOrigin(0).setAlpha(0);
    this.strips = [0, 1].map((i) => this.add.rectangle(0, i ? VIEW_H : 0, VIEW_W, 24, 0x07060d).setOrigin(0, i).setScale(1, 0).setDepth(-1));
    this.aim = this.add.image(0, 0, 'ui', 'reticle_0').setVisible(false);
  }

  /** Black strips above and below while a scene plays. Everything else gets out of the way. */
  bars(on: boolean) {
    if (!this.strips.length) return;
    this.tweens.killTweensOf(this.strips); this.tweens.add({ targets: this.strips, scaleY: on ? 1 : 0, duration: 320, ease: 'Sine.easeOut' });
    this.quiet = on; this.slots.forEach((s) => s.setVisible(!on)); this.pocket?.setVisible(!on); this.book.setAlpha(on ? 0 : 1); this.dot.setAlpha(on ? 0 : 1); this.ui?.quiet(on);
  }
  private quiet = false;
  /** Icons in the order they were found, with the one in hand picked out. */
  show(o: { gear: number[]; held: number; journal: boolean; fresh?: boolean; carry?: number }) {
    const id = JSON.stringify(o);
    if (id === this.shown || !this.book) return;
    this.shown = id;
    this.book.setVisible(o.journal); this.dot.setVisible(o.journal && !!o.fresh);
    this.slots.forEach((s) => s.destroy()); this.pocket?.destroy(); this.pocket = null;
    this.slots = o.gear.map((g, i) => {
      const on = i === o.held;
      return this.add.container(VIEW_W - 22 - (o.gear.length - 1 - i) * 36, VIEW_H - 22, [this.add.image(0, 0, 'ui', on ? 'slot_1' : 'slot_0'), this.add.image(0, 0, 'ui', `icon_${g}`).setScale(on ? 1 : 0.75).setAlpha(on ? 1 : 0.6)]).setAlpha(on ? 1 : 0.8).setVisible(!this.quiet);
    });
    if (o.carry !== undefined) {
      const p = this.carryAt(o.gear.length);
      this.pocket = this.add.container(p.x, p.y, [this.add.image(0, 0, 'ui', 'slot_1'), this.add.image(0, 0, 'ui', `icon_${o.carry}`)]).setVisible(!this.quiet);
    }
  }
  /** Where something you're carrying sits, to the left of the gear. */
  carryAt(gear: number) { return { x: VIEW_W - 30 - gear * 36, y: VIEW_H - 22 }; }
  /** Hearts, once there is something to lose them to. */
  health(n: number | null) {
    if (n === this.life || !this.hearts[0]) return;
    const hurt = n !== null && n < this.life;
    this.life = n as number;
    this.hearts.forEach((h, i) => h.setVisible(n !== null).setFrame(i < (n ?? 0) ? 'heart_0' : 'heart_2'));
    if (hurt && n !== null) this.tweens.add({ targets: this.hearts[n], scale: { from: 1.8, to: 1 }, duration: 360, ease: 'Back.easeOut' });
  }
  /** How much fight an enemy has left, 0 to 1. `open` turns it gold while blows count and grey while they don't. `king` gives it a crown. */
  boss(k: number | null, o: { open?: boolean; king?: boolean } = {}) {
    const id = `${k}${o.open}${o.king}`;
    if (id === this.foe || !this.bar) return;
    this.foe = id; this.bar.clear(); this.crest.setVisible(!!o.king && k !== null && k > 0);
    if (k === null || k <= 0) return;
    if (o.king) {
      const w = 236, x = (VIEW_W - w) / 2, f = Math.round(w * k);
      this.bar.fillStyle(0x0b0812, 0.85).fillRect(x - 2, 23, w + 4, 8).fillStyle(0xc08a28).fillRect(x - 5, 25, 3, 4).fillRect(x + w + 2, 25, 3, 4).fillStyle(0x2a1430).fillRect(x, 25, w, 4).fillStyle(0xa03ad0).fillRect(x, 25, f, 4).fillStyle(0xf0b8ff).fillRect(x, 25, f, 1).fillStyle(0xffffff).fillRect(x + f - 1, 25, 1, 4);
      return;
    }
    if (o.open !== undefined) {
      const w = 150, x = (VIEW_W - w) / 2, f = Math.round(w * k), [low, mid, top] = o.open ? [0x5a3a10, 0xffc83c, 0xfff4c0] : [0x20242e, 0x5c6a80, 0x8d9db4];
      this.bar.fillStyle(0x0b0812, 0.85).fillRect(x - 1, 14, w + 2, 7).fillStyle(low).fillRect(x, 15, w, 5).fillStyle(mid).fillRect(x, 15, f, 5).fillStyle(top).fillRect(x, 15, f, 1);
      return;
    }
    const w = 150, x = (VIEW_W - w) / 2;
    this.bar.fillStyle(0x0b0812, 0.8).fillRect(x - 1, 15, w + 2, 5).fillStyle(0x3c2860).fillRect(x, 16, w, 3).fillStyle(0xb48cf0).fillRect(x, 16, Math.round(w * k), 3).fillStyle(0xe8d0ff).fillRect(x, 16, Math.round(w * k), 1);
  }
  get bookAt() { return { x: VIEW_W - 20, y: 46 }; }
  pulse(what: 'gear' | 'book' | 'carry') {
    const t = what === 'book' ? this.book : what === 'carry' ? this.pocket : this.slots[this.slots.length - 1];
    if (t) this.tweens.add({ targets: t, scale: { from: 1.6, to: 1 }, duration: 420, ease: 'Back.easeOut' });
  }
  flash(strength: number) {
    this.tweens.killTweensOf(this.white);
    this.white.setAlpha(strength * settings.flash);
    this.tweens.add({ targets: this.white, alpha: 0, duration: 380, ease: 'Quad.easeOut' });
  }
  reticle(at: { x: number; y: number; kind: 0 | 1 | 2 } | null) {
    this.aim?.setVisible(!!at);
    if (at) this.aim.setPosition(Math.round(at.x), Math.round(at.y)).setFrame(`reticle_${at.kind}`);
  }
}
