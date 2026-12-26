import Phaser from 'phaser';
import type { HeroMeta } from '../core/assets.ts';
import { STEP } from './body.ts';

/** One thing an actor does before moving on to the next. */
export interface Beat {
  /** Walk here. */
  go?: number; speed?: number;
  /** Or hold a pose for a while. */
  for?: number; pose?: string | [string, number];
  wear?: string; face?: 1 | -1; run?: () => void;
}
/** What's solid around them. */
export interface Ground { wall: (x: number, y: number) => boolean; floor: (x: number, y: number) => number }
const KID: Record<string, number> = { idle: 0, up: 6, back: 7 };

/**
 * Someone who follows a script: a figure from the past, or a person in a cutscene.
 * Ghosts of the king are gold. Anything that belongs to the crown is violet.
 */
export class Actor {
  y: number; facing: 1 | -1 = -1; done = false; sheet: string;
  /** How solid it looks, 0 to 1. */
  shown = 0; want = 1;
  private i = -1; private t = 0; private vy = 0; private clock = Math.random() * 9; private wx: number; private pose: string | [string, number] = 'idle';
  readonly sprite: Phaser.GameObjects.Sprite;
  /** Ghosts are drawn twice, solid then glowing, so they read against any wall. The king's light the floor as he goes. */
  private under?: Phaser.GameObjects.Sprite; private lamp?: Phaser.GameObjects.Light;

  constructor(private scene: Phaser.Scene, private meta: HeroMeta, sheet: string, public x: number, floor: number, private beats: Beat[], private o: { ghost?: 'gold' | 'violet'; depth?: number; stay?: boolean } = {}, private ground?: Ground) {
    this.y = floor; this.wx = x; this.sheet = sheet;
    const depth = o.depth ?? 19;
    if (o.ghost) this.under = scene.add.sprite(x, floor, 'props', 'child_0').setDepth(depth).setAlpha(0).setTint(o.ghost === 'gold' ? 0xffe2b0 : 0xb890ff);
    if (o.ghost && sheet !== 'child') this.lamp = scene.lights.addLight(x, floor - 24, 74, o.ghost === 'gold' ? 0xffc070 : 0xa060ff, 0, 22);
    this.sprite = scene.add.sprite(x, floor, sheet === 'child' ? 'props' : `hero-${sheet}`, sheet === 'child' ? 'child_0' : 0).setDepth(depth).setAlpha(0);
    if (o.ghost) this.sprite.setTint(o.ghost === 'gold' ? 0xffc874 : 0xa060ff).setBlendMode(Phaser.BlendModes.ADD); else { this.sprite.setLighting(true); this.shown = 1; }
    this.next();
  }
  /** Swaps in a new script. */
  play(beats: Beat[]) { this.beats = beats; this.i = -1; this.want = 1; this.next(); }
  private next() {
    this.i++; this.t = 0;
    const b = this.beats[this.i];
    if (!b) { if (!this.o.stay) this.want = 0; return; }
    if (b.wear) this.sheet = b.wear;
    if (b.go !== undefined) { this.facing = b.go < this.x ? -1 : 1; this.pose = 'run'; } else this.pose = b.pose ?? 'idle';
    if (b.face) this.facing = b.face;
    b.run?.();
  }
  step() {
    this.clock += STEP; this.wx = this.x;
    this.shown += Math.sign(this.want - this.shown) * Math.min(Math.abs(this.want - this.shown), STEP * 1.6);
    if (!this.want && this.shown <= 0) this.done = true;
    // Nobody walks on air, or through a wall.
    const under = this.ground?.floor(this.x, this.y) ?? this.y;
    if (under < Infinity && under > this.y + 0.5) { this.vy += 700 * STEP; this.y = Math.min(under, this.y + this.vy * STEP); } else this.vy = 0;
    const b = this.beats[this.i];
    if (!b) return;
    this.t += STEP;
    if (b.go !== undefined) {
      const d = b.go - this.x, v = (b.speed ?? 52) * STEP;
      if (Math.abs(d) <= v) { this.x = b.go; this.pose = 'idle'; this.next(); } else if (this.ground?.wall(this.x + Math.sign(d) * 9, this.y - 10)) { this.pose = 'idle'; this.next(); } else this.x += Math.sign(d) * v;
    } else if (this.t >= (b.for ?? 0)) this.next();
  }
  /** Skips to the end of the script, running anything it would have run. */
  finish() { for (let k = 0; k < 40 && this.beats[this.i]; k++) { const b = this.beats[this.i]; if (b.go !== undefined) this.x = this.wx = b.go; this.next(); } }

  draw(a: number) {
    this.pour(a);
    const u = this.under, s = this.sprite; if (!u) return;
    u.setTexture(s.texture.key, s.frame.name).setOrigin(s.originX, s.originY).setPosition(s.x, s.y).setFlipX(s.flipX).setAlpha(this.shown * 0.45);
    if (this.lamp) { this.lamp.x = s.x; this.lamp.y = s.y - 24; this.lamp.intensity = this.shown * (1.1 + 0.15 * Math.sin(this.clock * 5)); }
  }
  private pour(a: number) {
    const s = this.sprite, left = this.facing < 0, x = Math.round(this.wx + (this.x - this.wx) * a), b = this.beats[this.i], pace = b?.go !== undefined ? (b.speed ?? 52) / 95 : 1;
    s.setPosition(x, this.y).setFlipX(left).setAlpha(this.shown * (this.o.ghost ? 0.62 + 0.12 * Math.sin(this.clock * 5) : 1));
    if (this.sheet === 'child') {
      const f = this.pose === 'run' ? 2 + (Math.floor(this.clock * 11 * pace * 1.3) % 4) : this.pose === 'idle' ? Math.floor(this.clock * 2) % 2 : KID[this.pose as string] ?? 0;
      s.setOrigin(0.5, 1).setTexture('props', `child_${f}`); return;
    }
    s.setOrigin(left ? 1 - 46 / 112 : 46 / 112, 72 / 80);
    if (typeof this.pose === 'string') s.play({ key: `${this.sheet}-${this.pose}`, timeScale: this.pose === 'run' ? Math.max(0.55, pace) : 1 }, true);
    else { s.stop(); s.setTexture(`hero-${this.sheet}`, this.meta.anims[this.pose[0]].row * this.meta.columns + this.pose[1]); }
  }
  destroy() { this.sprite.destroy(); this.under?.destroy(); if (this.lamp) this.scene.lights.removeLight(this.lamp); }
}
