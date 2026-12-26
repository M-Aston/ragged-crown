import Phaser from 'phaser';

const ROW = 4, SMOKE = 11, STREAMS = 7;
/** Back to front: how far behind the edge each colour starts, how ragged it is, and the colour. */
const LAYERS: [number, number, number][] = [[0, 1, 0x7a1f16], [7, 0.9, 0xc23a1e], [16, 0.75, 0xf47a20], [27, 0.55, 0xfcc23c], [38, 0.4, 0xf47a20], [50, 0.5, 0xc23a1e], [66, 0.7, 0x5a1812], [88, 0.8, 0x1c0c10]];

/** A burning front that fills a passage from floor to ceiling and rolls to the right. Everything behind it is gone. */
export class Firewall {
  private g: Phaser.GameObjects.Graphics;
  private smoke: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene, private floor: number) {
    this.g = scene.add.graphics().setDepth(28);
    for (let i = 0; i < SMOKE; i++) this.smoke.push(scene.add.image(0, 0, 'fx', 'puff_1').setDepth(i % 3 ? 29 : 27).setVisible(false));
  }

  hide() { this.g.clear(); this.smoke.forEach((s) => s.setVisible(false)); }

  /** `top` is the ceiling where the front is; `step` is where a lower ceiling begins, so fire never covers solid stone. */
  draw(front: number, clock: number, high: number, low: number, step: number) {
    const g = this.g.clear(), top = front < step ? high : low, tall = this.floor - top;
    for (let y = high; y < this.floor; y += ROW) {
      const most = y < low ? step : Infinity;
      // The middle bulges forward and tongues lick ahead, always climbing.
      const u = Phaser.Math.Clamp((y - top) / tall, 0, 1), bulge = Math.sin(u * Math.PI) * 14 - 14;
      const lick = Math.sin(y * 0.16 + clock * 11) * 6 + Math.sin(y * 0.41 + clock * 19) * 4 + Math.sin(y * 0.07 - clock * 5) * 5;
      for (const [back, rough, color] of LAYERS) {
        const x = Math.min(most, Math.round((front + bulge + lick * rough - back) / 2) * 2), from = front - 420;
        g.fillStyle(color).fillRect(from, y, x - from, ROW);
      }
    }
    this.smoke.forEach((s, i) => {
      if (i < STREAMS) {
        // Smoke outruns the fire along the ceiling.
        const k = (clock * 0.9 + i / STREAMS) % 1;
        s.setPosition(Math.round(front - 26 + k * 74), Math.round(top + 10 + Math.sin(clock * 3 + i * 2) * 3 + (1 - k) * 12)).setFrame(`puff_${1 + Math.floor(k * 4.9)}`).setTint(0x6a5458);
      } else {
        const k = (clock * 1.3 + i * 0.27) % 1;
        s.setPosition(Math.round(front - 14 + Math.sin(i * 3 + clock * 4) * 8), Math.round(this.floor - 10 - k * (tall - 24))).setFrame(`puff_${1 + Math.floor(k * 4.9)}`).setTint(0x8a5040);
      }
      s.setVisible(true);
    });
  }
}
