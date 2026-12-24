import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '../core/pixelScale.ts';
import { settings } from '../core/settings.ts';

/** Icons only; words live in the overlay. A separate scene, so shake and bloom never touch it. */
export class Hud extends Phaser.Scene {
  private book!: Phaser.GameObjects.Image;
  private slots: Phaser.GameObjects.Container[] = [];
  private aim!: Phaser.GameObjects.Image;
  private white!: Phaser.GameObjects.Rectangle;
  private shown = '';

  constructor() { super('Hud'); }

  create() {
    this.slots = []; this.shown = '';
    this.book = this.add.image(VIEW_W - 20, 20, 'ui', 'journal_0').setVisible(false);
    this.white = this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0xfff2d8).setOrigin(0).setAlpha(0);
    this.aim = this.add.image(0, 0, 'ui', 'reticle_0').setVisible(false);
  }

  /** Icons in the order they were found, with the one in hand picked out. */
  show(o: { gear: number[]; held: number; journal: boolean }) {
    const id = JSON.stringify(o);
    if (id === this.shown || !this.book) return;
    this.shown = id;
    this.book.setVisible(o.journal);
    this.slots.forEach((s) => s.destroy());
    this.slots = o.gear.map((g, i) => {
      const on = i === o.held;
      return this.add.container(VIEW_W - 22 - (o.gear.length - 1 - i) * 36, VIEW_H - 22, [this.add.image(0, 0, 'ui', on ? 'slot_1' : 'slot_0'), this.add.image(0, 0, 'ui', `icon_${g}`).setScale(on ? 1 : 0.75).setAlpha(on ? 1 : 0.6)]).setAlpha(on ? 1 : 0.8);
    });
  }
  get bookAt() { return { x: VIEW_W - 20, y: 46 }; }
  pulse(what: 'gear' | 'book') {
    const t = what === 'book' ? this.book : this.slots[this.slots.length - 1];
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
