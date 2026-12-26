import type Phaser from 'phaser';
import { LEVELS } from '../levels/index.ts';
import { apply, type State } from '../puzzles/machine.ts';

const SAVE = 'ragged-crown.save';
/** Remembers the real save, and gives back a way to restore it. Tests must never cost anyone their progress. */
export function keepSave() { const was = localStorage.getItem(SAVE); return () => { if (was === null) localStorage.removeItem(SAVE); else localStorage.setItem(SAVE, was); }; }

/** Loads a save from many points in every level and checks the hero lands somewhere they can stand or swim. In the dev console: `await checkSaves()`. */
export async function checkSaves(game: Phaser.Game, most = 30, only: number[] = []) {
  const bad: string[] = [], keys = game.registry.get('levels') as string[];
  const restore = keepSave();
  let t = performance.now(), tried = 0;
  const tick = (n: number) => { for (let i = 0; i < n; i++) { t += 1000 / 60; game.step(t, 1000 / 60); } };
  game.loop.sleep();
  try {
    for (const L of LEVELS) {
      const { def } = new L(); if (only.length ? !only.includes(def.n) : def.n > 20) continue; // the endings are never saved
      const p = def.puzzle, seen = new Map([[JSON.stringify(p.initial), p.initial]]), queue: State[] = [p.initial];
      for (const s of queue) for (const e of new Set(p.rules.map((r) => r.on))) { const r = e === '*' ? null : apply(p, s, e), k = r && JSON.stringify(r.state); if (r && k && !seen.has(k)) { seen.set(k, r.state); queue.push(r.state); } }
      const all = queue.filter((s) => !s.out), every = Math.max(1, Math.ceil(all.length / most));
      for (let i = 0; i < all.length; i += every) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const now = game.scene.getScenes(true).find((s) => keys.includes(s.scene.key)) as any;
        now.registry.set('play', true); localStorage.setItem('ragged-crown.save', JSON.stringify({ current: def.n, reached: 8, levels: { [def.n]: { state: all[i], seconds: 1, hints: 0 } } }));
        now.leave(def.key); tick(2);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const s = game.scene.getScene(def.key) as any;
        for (let k = 0; k < 200 && !(s.scene.isActive() && s.mode !== 'title'); k++) { tick(1); await new Promise((r) => setTimeout(r, 5)); }
        const x = s.body.x; tick(90); tried++;
        const b = s.body, stuck = s.world.solids.some((q: { x: number; y: number; w: number; h: number }) => b.x + 5 > q.x && b.x - 5 < q.x + q.w && b.y - 1 > q.y && b.y - 33 < q.y + q.h);
        if (stuck || Math.abs(b.x - x) > 60 || !(b.grounded || b.wet) || !['play', 'intro'].includes(s.mode)) bad.push(`${def.key} ${s.mode} x${b.x.toFixed(0)} y${b.y.toFixed(0)} ${JSON.stringify(all[i])}`);
      }
    }
  } catch (e) { bad.push(String(e)); } finally { restore(); game.loop.wake(); }
  return { tried, bad };
}
