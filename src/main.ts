import Phaser from 'phaser';
import './ui/style.css';
import { audio } from './core/audio.ts';
import { Input } from './core/input.ts';
import { fillZoom, keepFilled, VIEW_H, VIEW_W } from './core/pixelScale.ts';
import { reached, tryOut } from './core/settings.ts';
import { LEVELS } from './levels/index.ts';
import { Hud } from './ui/Hud.ts';
import { Overlay } from './ui/overlay.ts';

const stage = document.getElementById('stage')!;
const bench = new URLSearchParams(location.search).has('techtest');

async function start() {
  // Loading the fonts first avoids a flash of the wrong lettering on the title.
  await Promise.all([document.fonts.load("20px 'Jersey 15'"), document.fonts.load("20px 'Jacquard 24'"), document.fonts.load("600 20px 'Caveat'")]).catch(() => {});
  const levels = LEVELS.map((L) => new L());
  // The first scene in the list is the one that opens, behind the title.
  const query = new URLSearchParams(location.search), king = import.meta.env.DEV && query.has('king'), asked = !import.meta.env.DEV ? 0 : king ? 8 : query.has('captain') ? 18 : query.has('maze') ? 19 : Number(query.get('level'));
  // Straight to the last fight, dressed for it. Your own save is left alone.
  if (king) tryOut(8, { ...levels.find((l) => l.def.n === 8)!.def.puzzle.initial, blows: 2, clasp: true, orbs: true, lifted: true, ring: true, curtain: true, light: true, doors: true, fire: true, joined: true, weld: 3, spark: true, dawn: true });
  // Or to the last fire on the Castle Wall, just before the Captain.
  if (import.meta.env.DEV && query.has('captain')) tryOut(18, { ...levels.find((l) => l.def.n === 18)!.def.puzzle.initial, fire0: true, fire1: true, fire2: true, fire3: true });
  // Or into the maze: `?maze=317`, or any other number for a different one.
  if (import.meta.env.DEV && query.has('maze')) tryOut(19, { ...levels.find((l) => l.def.n === 19)!.def.puzzle.initial, seed: Number(query.get('maze')) || 1 });
  const first = levels.find((l) => l.def.n === (asked || reached().current)) ?? levels[0];
  const scenes = bench ? await import('./techtest/scenes.ts').then((m) => m.scenes) : [first, ...levels.filter((l) => l !== first), new Hud()];
  const input = new Input(stage, { w: VIEW_W, h: VIEW_H });
  const game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent: stage,
    backgroundColor: '#07060d',
    pixelArt: true,
    banner: false,
    audio: { noAudio: true }, // sound is synthesised in core/audio.ts
    input: { keyboard: bench, mouse: bench, touch: false, gamepad: false },
    render: { maxLights: 10, powerPreference: 'high-performance' },
    scale: { mode: Phaser.Scale.NONE, width: VIEW_W, height: VIEW_H, zoom: fillZoom() },
    scene: scenes,
    callbacks: { preBoot: (g) => { if (!bench) { g.registry.set('input', input); g.registry.set('ui', new Overlay(stage, input)); g.registry.set('places', levels.map((l) => ({ n: l.def.n, key: l.def.key, name: l.def.name, journal: l.def.journal }))); g.registry.set('levels', levels.map((l) => l.def.key)); g.registry.set('play', asked > 0); } } },
  });
  keepFilled(game, stage);
  for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => audio.unlock());
  if (bench || import.meta.env.DEV) {
    const { startMeter } = await import('./techtest/meter.ts');
    const { playthrough } = await import('./techtest/playthrough.ts');
    const { checkMenus } = await import('./techtest/menus.ts');
    const { checkSaves } = await import('./techtest/saves.ts');
    const begin = () => { const meter = startMeter(game, bench); Object.assign(window, { game, meter, audio, input, playthrough: (level?: number, stopAt?: string) => playthrough(game, level, stopAt), checkSaves: (most?: number, only?: number[]) => checkSaves(game, most, only), checkMenus: () => checkMenus(game.registry.get('ui')) }); };
    if (game.isBooted) begin(); else game.events.once(Phaser.Core.Events.READY, begin);
  }
}
void start();
