/** Light as straight lines, with no graphics. Angles are in radians and y points down, as on screen. */
import type { Rect } from './body.ts';

/** A flat mirror: its centre, the angle its glass lies at, and half its length. */
export interface Mirror { x: number; y: number; angle: number; half: number }
/** A shield: whatever hits it leaves in the direction `out`. */
export interface Shield { x: number; y: number; r: number; out: number }
export interface Target { id: string; x: number; y: number; r: number }
export interface Ray { points: [number, number][]; hit: string | null }

const EPS = 0.01;

export function trace(x: number, y: number, dir: number, o: { mirrors?: Mirror[]; shields?: Shield[]; targets?: Target[]; solids: Rect[] }, bounces = 10): Ray {
  const points: [number, number][] = [[x, y]];
  let last: unknown = null;
  for (let n = 0; n <= bounces; n++) {
    const dx = Math.cos(dir), dy = Math.sin(dir);
    let best = 2000, what: unknown = null, out = 0, hit: string | null = null;
    const closer = (t: number) => t > EPS && t < best;
    for (const s of o.solids) {
      const tx = [(s.x - x) / dx, (s.x + s.w - x) / dx].sort((a, b) => a - b), ty = [(s.y - y) / dy, (s.y + s.h - y) / dy].sort((a, b) => a - b);
      if (Math.abs(dx) < 1e-9 && (x <= s.x || x >= s.x + s.w)) continue;
      if (Math.abs(dy) < 1e-9 && (y <= s.y || y >= s.y + s.h)) continue;
      const near = Math.max(Math.abs(dx) < 1e-9 ? -Infinity : tx[0], Math.abs(dy) < 1e-9 ? -Infinity : ty[0]), far = Math.min(Math.abs(dx) < 1e-9 ? Infinity : tx[1], Math.abs(dy) < 1e-9 ? Infinity : ty[1]);
      if (near <= far && closer(near)) { best = near; what = s; hit = null; }
    }
    for (const m of o.mirrors ?? []) {
      if (m === last) continue;
      const mx = Math.cos(m.angle), my = Math.sin(m.angle), det = dx * my - dy * mx;
      if (Math.abs(det) < 0.02) continue; // edge on
      const px = m.x - x, py = m.y - y, t = (px * my - py * mx) / det, u = (px * dy - py * dx) / det;
      if (closer(t) && Math.abs(u) <= m.half) { best = t; what = m; out = 2 * m.angle - dir; hit = null; }
    }
    const circle = (cx: number, cy: number, r: number) => {
      const px = cx - x, py = cy - y, along = px * dx + py * dy, off = px * px + py * py - along * along;
      return off > r * r ? -1 : along - Math.sqrt(r * r - off);
    };
    for (const s of o.shields ?? []) { if (s === last) continue; const t = circle(s.x, s.y, s.r); if (closer(t)) { best = t; what = s; out = s.out; hit = null; } }
    for (const g of o.targets ?? []) { const t = circle(g.x, g.y, g.r); if (closer(t)) { best = t; what = g; hit = g.id; } }
    const shield = (o.shields ?? []).includes(what as Shield), mirror = (o.mirrors ?? []).includes(what as Mirror);
    x += dx * best; y += dy * best;
    if (shield) { x = (what as Shield).x; y = (what as Shield).y; }
    points.push([x, y]);
    if (!shield && !mirror) return { points, hit };
    last = what; dir = out;
  }
  return { points, hit: null };
}
