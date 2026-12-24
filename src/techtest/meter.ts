import Phaser from 'phaser';

/** Measures whole-frame script time (update plus render submission), frame pacing and draw calls. */
export function startMeter(game: Phaser.Game, show: boolean) {
  const el = document.createElement('div');
  el.id = 'stats';
  if (show) document.body.append(el);
  const cpu: number[] = [], gaps: number[] = [];
  let t0 = 0, last = 0, draws = 0, drawsMax = 0;
  const gl = (game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
  for (const fn of ['drawArrays', 'drawElements'] as const) {
    const raw = gl[fn].bind(gl) as (...a: unknown[]) => void;
    (gl as unknown as Record<string, unknown>)[fn] = (...a: unknown[]) => { draws++; raw(...a); };
  }
  game.events.on(Phaser.Core.Events.PRE_STEP, () => {
    t0 = performance.now();
    if (last) gaps.push(t0 - last);
    last = t0; draws = 0;
  });
  game.events.on(Phaser.Core.Events.POST_RENDER, () => { cpu.push(performance.now() - t0); drawsMax = Math.max(drawsMax, draws); });
  const pct = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0; };
  const read = () => ({ frames: gaps.length, gapP50: pct(gaps, 0.5), gapP99: pct(gaps, 0.99), cpuP50: pct(cpu, 0.5), cpuP99: pct(cpu, 0.99), drawsMax });
  setInterval(() => {
    const r = read();
    if (!r.frames) return;
    el.textContent = `${(1000 / r.gapP50).toFixed(0)} fps   script ${r.cpuP50.toFixed(1)} ms   draw calls ${r.drawsMax}\nA/D move   Space attack   R change room`;
    if (gaps.length > 2000) { gaps.length = 0; cpu.length = 0; drawsMax = 0; }
  }, 500);
  return { read, reset: () => { gaps.length = 0; cpu.length = 0; drawsMax = 0; last = 0; } };
}
