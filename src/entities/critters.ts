import Phaser from 'phaser';
import { audio } from '../core/audio.ts';
import { STEP } from './body.ts';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Potters about until something frightens it, then hides for a while. */
export class Rat {
  x: number;
  private was: number;
  private state: 'potter' | 'flee' | 'hidden' = 'potter';
  private wait = 1; private goal: number; private hide = 0;
  readonly sprite: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, x: number, floor: number, private home: number, private range: [number, number]) {
    this.x = this.was = this.goal = x;
    this.sprite = scene.add.sprite(x, floor, 'props', 'rat_0').setOrigin(0.5, 1).setDepth(13).setLighting(true);
  }

  startle() { if (this.state === 'potter') { this.state = 'flee'; audio.play('squeak'); } }

  step(heroX: number) {
    this.was = this.x;
    if (this.state === 'hidden') {
      this.hide -= STEP;
      if (this.hide <= 0 && Math.abs(heroX - this.home) > 90) { this.state = 'potter'; this.goal = lerp(...this.range, 0.6); this.wait = 0; }
      return;
    }
    if (this.state === 'potter' && Math.abs(heroX - this.x) < 44) this.startle();
    const goal = this.state === 'flee' ? this.home : this.goal, speed = this.state === 'flee' ? 150 : 22, d = goal - this.x;
    const moving = Math.abs(d) > 1.5;
    if (moving) { this.x += Math.sign(d) * speed * STEP; this.sprite.setFlipX(d < 0); } else if (this.state === 'flee') { this.state = 'hidden'; this.hide = 5 + Math.random() * 4; } else if ((this.wait -= STEP) <= 0) { this.goal = Phaser.Math.Between(...this.range); this.wait = 1 + Math.random() * 3; }
    if (moving) this.sprite.play({ key: 'p-rat', timeScale: this.state === 'flee' ? 2.4 : 1 }, true); else this.sprite.stop();
  }

  draw(a: number) { this.sprite.setVisible(this.state !== 'hidden').setX(Math.round(lerp(this.was, this.x, a))); }
}

/** Made to be kicked. */
export class Bucket {
  x: number; y: number; vx = 0; vy = 0;
  private wx: number; private wy: number; private quiet = 0; private spin = 0;
  gone = false;
  readonly sprite: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, private floor: number) {
    this.x = this.wx = x; this.y = this.wy = floor;
    this.sprite = scene.add.image(x, floor, 'props', 'bucket_0').setDepth(14).setLighting(true);
  }

  knock(vx: number, vy: number) {
    this.vx = vx; this.vy = vy; this.spin = Math.sign(vx);
    // One knock per kick, however long the kick lasts.
    if (this.quiet <= 0) audio.play('bucket');
    this.quiet = 0.7;
  }

  step(hero: { x: number; y: number; vx: number }, walls: [number, number], hole: { from: number; to: number } | null) {
    this.wx = this.x; this.wy = this.y; this.quiet -= STEP;
    if (this.gone) return;
    const d = this.x - hero.x, low = hero.y > this.floor - 14 && hero.y < this.floor + 4;
    if (low && Math.abs(d) < 12 && Math.abs(hero.vx) > 50 && Math.sign(hero.vx) === Math.sign(d || hero.vx) && Math.abs(this.vx) < Math.abs(hero.vx)) this.knock(hero.vx * 1.45, -80);
    const over = hole && this.x > hole.from + 3 && this.x < hole.to - 3;
    this.vy += 900 * STEP; this.x += this.vx * STEP; this.y += this.vy * STEP;
    if (hole && this.y > this.floor + 2) this.x = Phaser.Math.Clamp(this.x, hole.from + 8, hole.to - 8);
    else if (this.y >= this.floor && !over) {
      this.y = this.floor; this.vy = this.vy > 90 ? -this.vy * 0.25 : 0; this.vx *= 0.94;
      if (Math.abs(this.vx) < 6) { this.vx = 0; this.spin = 0; }
    }
    if (this.x < walls[0] || this.x > walls[1]) { this.x = Phaser.Math.Clamp(this.x, walls[0], walls[1]); this.vx *= -0.5; }
    if (this.y > this.floor + 80) { this.gone = true; this.sprite.setVisible(false); audio.play('splash'); }
  }

  draw(a: number) {
    this.sprite.setPosition(Math.round(lerp(this.wx, this.x, a)), Math.round(lerp(this.wy, this.y, a)) - 11);
    this.sprite.setAngle(this.spin ? Math.round((this.x * 6) / 30) * 30 : 0);
  }
}

/** Walks, sits, shouts. He is a place to put a voice as much as an obstacle. */
export class Guard {
  x: number; facing = -1; vx = 0; y: number;
  private wx: number; private wy: number;
  pose: 'sit' | 'walk' | 'fall' = 'sit';
  readonly sprite: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, x: number, public floor: number) {
    this.x = this.wx = x; this.y = this.wy = floor;
    this.sprite = scene.add.sprite(x, floor, 'hero-guard').setDepth(19).setLighting(true);
  }

  step() {
    this.wx = this.x; this.wy = this.y;
    if (this.pose === 'fall') { this.y += 260 * STEP; return; }
    this.x += this.vx * STEP;
    if (this.vx) this.facing = Math.sign(this.vx);
  }

  draw(a: number) {
    const s = this.sprite.setFlipX(this.facing < 0).setOrigin(this.facing < 0 ? 1 - 46 / 112 : 46 / 112, 72 / 80).setPosition(Math.round(lerp(this.wx, this.x, a)), Math.round(lerp(this.wy, this.y, a)));
    if (this.pose === 'sit') s.stop().setFrame(48); else if (this.pose === 'fall') s.stop().setFrame(19); else s.play(this.vx ? 'guard-run' : 'guard-idle', true);
  }
}
