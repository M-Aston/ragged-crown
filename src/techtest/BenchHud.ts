import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '../core/pixelScale.ts';

/** A separate scene, so camera shake and bloom never touch the HUD. */
export class Hud extends Phaser.Scene {
  constructor() { super('Hud'); }

  create() {
    const draw = () => {
      this.children.removeAll(true);
      const throne = this.registry.get('room') === 'throne';
      for (let i = 0; i < 5; i++) this.add.image(12 + i * 18, 10, 'ui', 'heart_0').setOrigin(0);
      this.add.image(VIEW_W - 34, 10, 'ui', 'journal_0').setOrigin(0);
      const n = throne ? 8 : 1;
      for (let i = 0; i < n; i++) {
        const x = VIEW_W - 12 - (n - i) * 32;
        this.add.image(x, VIEW_H - 40, 'ui', i === n - 1 ? 'slot_1' : 'slot_0').setOrigin(0);
        this.add.image(x + 3, VIEW_H - 37, 'ui', `icon_${i}`).setOrigin(0);
      }
    };
    draw();
  }
}
