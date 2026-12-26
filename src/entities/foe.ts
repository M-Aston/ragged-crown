import Phaser from 'phaser';
import { STEP } from './body.ts';

/** Something in the hero's shape. It only moves and poses; each level decides what it wants. */
export class Foe {
  x: number; y: number; vx = 0; vy = 0; facing = -1;
  /** An animation name, or a name and a frame to hold. */
  pose: string | [string, number] = 'idle';
  hidden = false;
  private wx: number; private wy: number; private last = '';
  readonly sprite: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, private sheet: string, x: number, public floor: number, private rows: Record<string, { row: number }>) {
    this.x = this.wx = x; this.y = this.wy = floor;
    this.sprite = scene.add.sprite(x, floor, `hero-${sheet}`).setDepth(18).setLighting(true);
  }

  get grounded() { return this.y >= this.floor; }

  step() {
    this.wx = this.x; this.wy = this.y;
    this.x += this.vx * STEP;
    if (this.vy || !this.grounded) { this.vy += 900 * STEP; this.y += this.vy * STEP; if (this.y >= this.floor) { this.y = this.floor; this.vy = 0; } }
  }
  put(x: number) { this.x = this.wx = x; this.y = this.wy = this.floor; this.vx = this.vy = 0; }

  draw(a: number) {
    const left = this.facing < 0, s = this.sprite.setVisible(!this.hidden).setFlipX(left).setOrigin(left ? 1 - 46 / 112 : 46 / 112, 72 / 80);
    s.setPosition(Math.round(this.wx + (this.x - this.wx) * a), Math.round(this.wy + (this.y - this.wy) * a));
    if (typeof this.pose === 'string') { s.play(`${this.sheet}-${this.pose}`, true); this.last = ''; } else if (this.last !== this.pose.join()) { this.last = this.pose.join(); s.stop().setFrame(this.rows[this.pose[0]].row * 8 + this.pose[1]); }
  }
}

export interface Bolt { x: number; y: number; vx: number; vy: number; mine: boolean; on: boolean }

/** Dark bolts, from a small fixed pool. */
export class Bolts {
  readonly all: Bolt[] = [];
  private sprites: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene, most = 8) {
    for (let i = 0; i < most; i++) { this.all.push({ x: 0, y: 0, vx: 0, vy: 0, mine: false, on: false }); this.sprites.push(scene.add.image(0, 0, 'props', 'shadebolt_0').setDepth(27).setVisible(false).setBlendMode(Phaser.BlendModes.ADD)); }
  }

  fire(x: number, y: number, vx: number, vy: number) { const b = this.all.find((q) => !q.on); if (b) Object.assign(b, { x, y, vx, vy, mine: false, on: true }); }
  /** Sends a bolt back where `angle` points. */
  turn(b: Bolt, angle: number) { const v = Math.hypot(b.vx, b.vy) * 1.5; b.vx = Math.cos(angle) * v; b.vy = Math.sin(angle) * v; b.mine = true; }
  clear() { this.all.forEach((b) => { b.on = false; }); }
  step(each: (b: Bolt) => void) { for (const b of this.all) if (b.on) { b.x += b.vx * STEP; b.y += b.vy * STEP; each(b); } }
  draw(clock: number) { this.all.forEach((b, i) => this.sprites[i].setVisible(b.on).setPosition(Math.round(b.x), Math.round(b.y)).setRotation(Math.atan2(b.vy, b.vx)).setFrame(`shadebolt_${Math.floor(clock * 14 + i) % 4}`).setTint(b.mine ? 0xffd27a : 0xffffff)); }
}
