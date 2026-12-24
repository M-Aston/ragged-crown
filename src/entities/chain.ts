import Phaser from 'phaser';
import { STEP } from './body.ts';

/** `wall`: bolted to the ring. `idle`: hanging from the wrist. The rest are the throw. */
export type ChainMode = 'wall' | 'idle' | 'fly' | 'hooked' | 'back' | 'away';
type Point = { x: number; y: number };
interface Node extends Point { px: number; py: number }

const GAP = 3;
const HANGING = 12;
const MOST = 56;
export const RANGE = 100;
/** How far the chain pays out once it is hooked on. */
export const STRETCH = 140;

/**
 * Loose chain is a rope simulation. A hooked chain is not: it is drawn straight from the hook to the hand with a
 * little sag, so it can't jitter while someone is leaning on it.
 */
export class Chain {
  mode: ChainMode = 'wall';
  end: Point = { x: 0, y: 0 };
  /** 0 slack, 1 straight as a rod. */
  tension = 0;
  private tight = 0;
  private nodes: Node[] = [];
  private links: Phaser.GameObjects.Image[] = [];
  private tip: Phaser.GameObjects.Image;
  private hand: Point = { x: 0, y: 0 };
  private flight = { x: 0, y: 0, t: 0, total: 1, done: () => {} };

  constructor(scene: Phaser.Scene, depth: number, private floorAt: (x: number, y: number) => number) {
    for (let i = 0; i < MOST; i++) this.links.push(scene.add.image(0, 0, 'props', `link_${i % 2}`).setDepth(depth).setLighting(true).setVisible(false));
    this.tip = scene.add.image(0, 0, 'props', 'link_2').setDepth(depth).setLighting(true).setVisible(false);
  }

  bolt(hand: Point, x: number, y: number, length: number) { this.mode = 'wall'; this.end = { x, y }; this.hand = { ...hand }; this.lay(Math.round(length / GAP) + 2); }
  hang(hand: Point) { this.mode = 'idle'; this.end = { x: hand.x - 16, y: hand.y + 14 }; this.hand = { ...hand }; this.lay(HANGING); }
  /** Coiled up while something else is in hand. */
  stow() { this.mode = 'away'; }

  /** The far end comes loose and flies off with a kick. */
  tearFree(kickX: number, kickY: number) {
    this.mode = 'back';
    const last = this.nodes[this.nodes.length - 1];
    last.px = last.x - kickX * STEP; last.py = last.y - kickY * STEP;
  }

  throwTo(x: number, y: number, done: () => void) {
    this.mode = 'fly';
    this.flight = { x, y, t: 0, total: Math.max(0.05, Math.hypot(x - this.hand.x, y - this.hand.y) / 640), done };
  }

  hook(x: number, y: number) { this.mode = 'hooked'; this.end = { x, y }; this.tight = this.tension = 0; }

  letGo() {
    if (this.mode === 'hooked') this.lay(Math.max(HANGING, Math.ceil(Math.hypot(this.end.x - this.hand.x, this.end.y - this.hand.y) / GAP)));
    if (this.mode === 'hooked' || this.mode === 'fly') this.mode = 'back';
  }

  step(hand: Point) {
    this.hand = { ...hand };
    if (this.mode === 'away') return;
    if (this.mode === 'hooked') { this.tight += (this.tension - this.tight) * 0.22; return; }
    const n = this.nodes;
    if (this.mode === 'fly') {
      const f = this.flight;
      f.t += STEP;
      const k = Math.min(1, f.t / f.total);
      const dx = (f.x - hand.x) * k, dy = (f.y - hand.y) * k, d = Math.hypot(dx, dy) || 1;
      this.resize(Math.max(HANGING, Math.ceil(d / GAP)));
      n.forEach((p, i) => {
        const u = i / (n.length - 1), w = Math.sin(i * 0.8 + f.t * 40) * 4 * Math.sin(u * Math.PI) * (1.15 - k);
        p.px = p.x; p.py = p.y;
        p.x = hand.x + dx * u - (dy / d) * w; p.y = hand.y + dy * u + (dx / d) * w;
      });
      if (k >= 1) { this.end = { x: f.x, y: f.y }; f.done(); if (this.mode === 'fly') this.mode = 'back'; }
      return;
    }
    if (this.mode === 'back') { if (n.length > HANGING) this.resize(Math.max(HANGING, n.length - 2)); else this.mode = 'idle'; }
    for (const p of n) {
      const vx = (p.x - p.px) * 0.96, vy = (p.y - p.py) * 0.96;
      p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + 900 * STEP * STEP;
    }
    const pinned = this.mode === 'wall', last = n.length - 1;
    const floor = this.floorAt(hand.x, hand.y) - 2;
    for (let k = 0; k < 14; k++) {
      n[0].x = hand.x; n[0].y = hand.y;
      if (pinned) { n[last].x = this.end.x; n[last].y = this.end.y; }
      for (let i = 0; i < last; i++) {
        const a = n[i], b = n[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
        const wa = i === 0 ? 0 : 1, wb = i + 1 === last ? (pinned ? 0 : 0.35) : 1, s = (d - GAP) / d / (wa + wb || 1);
        a.x += dx * s * wa; a.y += dy * s * wa; b.x -= dx * s * wb; b.y -= dy * s * wb;
      }
      for (const p of n) if (p.y > floor) { p.y = floor; p.px += (p.x - p.px) * 0.3; }
    }
    if (!pinned) this.end = { x: n[last].x, y: n[last].y };
  }

  /** `hand` is where the hand is being drawn this frame, which is between two steps. */
  draw(alpha: number, hand: Point) {
    const show = (im: Phaser.GameObjects.Image, x: number, y: number) => im.setVisible(true).setPosition(Math.round(x), Math.round(y));
    if (this.mode === 'away') { this.links.forEach((l) => l.setVisible(false)); this.tip.setVisible(false); return; }
    if (this.mode === 'hooked') {
      const e = this.end, dx = hand.x - e.x, dy = hand.y - e.y, d = Math.hypot(dx, dy) || 1;
      const count = Math.min(MOST, Math.ceil(d / GAP)), sag = (1 - this.tight) * Math.min(16, 4 + d * 0.1);
      // Counted from the hook, so links stay put and only the hand end gains or loses one.
      this.links.forEach((im, i) => {
        if (i >= count) { im.setVisible(false); return; }
        const u = Math.min(1, (i * GAP) / d);
        show(im, e.x + dx * u, e.y + dy * u + sag * 4 * u * (1 - u));
      });
      show(this.tip, e.x, e.y);
      return;
    }
    const n = this.nodes, at = (p: Node) => [p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha] as const;
    this.links.forEach((im, i) => { if (n[i]) show(im, ...at(n[i])); else im.setVisible(false); });
    if (this.mode === 'wall') this.tip.setVisible(false); else show(this.tip, ...at(n[n.length - 1]));
  }

  private lay(count: number) {
    count = Math.min(MOST, count);
    this.nodes = Array.from({ length: count }, (_, i) => {
      // Never perfectly straight: a dead vertical chain has no way to fold, and would stand on end.
      const u = i / (count - 1), x = this.hand.x + (this.end.x - this.hand.x) * u + (i % 2 ? 0.7 : -0.7), y = this.hand.y + (this.end.y - this.hand.y) * u;
      return { x, y, px: x, py: y };
    });
  }

  /** Links are paid out and taken in at the hand. */
  private resize(count: number) {
    const n = this.nodes;
    count = Math.min(MOST, count);
    while (n.length > count) n.splice(1, 1);
    while (n.length < count) n.splice(1, 0, { ...n[0], px: n[0].x, py: n[0].y });
  }
}
