import Phaser from 'phaser';

/** Camera shake. Events add trauma (0 to 1); the shake is trauma squared, so big hits land much harder. */
export class Trauma {
  /** Player setting, 0 to 1. */
  scale = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
  /** Where the camera would be if nothing were shaking. */
  x = 0; y = 0;
  private value = 0;
  private time = 0;

  constructor(private cam: Phaser.Cameras.Scene2D.Camera, private maxOffset = 14) {}

  add(amount: number) {
    this.value = Math.min(1, this.value + amount);
  }

  update(dt: number) {
    this.time += dt;
    this.value = Math.max(0, this.value - dt * 0.0019);
    const s = this.value * this.value * this.maxOffset * this.scale;
    const t = this.time * 0.05;
    this.cam.setScroll(
      this.x + Math.round(s * Math.sin(t * 1.7 + 0.4) * Math.cos(t * 0.63)),
      this.y + Math.round(s * Math.sin(t * 1.31) * Math.cos(t * 0.87 + 1.1)),
    );
  }
}
