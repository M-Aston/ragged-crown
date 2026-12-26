import Phaser from 'phaser';
import type { Ray } from '../entities/beam.ts';

/** Sunbeams, with a glint wherever one turns. Redrawn every frame because shields move. */
export class Rays {
  private g: Phaser.GameObjects.Graphics;
  constructor(scene: Phaser.Scene) { this.g = scene.add.graphics().setDepth(16).setBlendMode(Phaser.BlendModes.ADD); }

  draw(rays: Ray[], clock: number) {
    const g = this.g.clear(), wide = 9 + Math.sin(clock * 3) * 1.2;
    for (const r of rays) {
      const line = r.points.map(([x, y]) => new Phaser.Math.Vector2(Math.round(x), Math.round(y)));
      g.lineStyle(wide, 0xfcc23c, 0.14).strokePoints(line).lineStyle(5, 0xffe08a, 0.28).strokePoints(line).lineStyle(2, 0xfffbe0, 0.85).strokePoints(line);
      line.slice(1).forEach((p, i) => { const s = (i === line.length - 2 ? 4 : 6) + Math.sin(clock * 17 + i) * 1.4; g.fillStyle(0xffe08a, 0.35).fillCircle(p.x, p.y, s + 3).fillStyle(0xffffff, 0.8).fillCircle(p.x, p.y, s * 0.5); });
    }
  }
}
