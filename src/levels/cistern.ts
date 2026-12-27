import type { Puzzle } from '../puzzles/machine.ts';
import type { LevelDef } from './Room.ts';

/** Level 3: The Drowned Cistern. One room, three water levels. */
const W = 32;
const rows = (from: number, to: number, spans: [number, number][]) => Array.from({ length: to - from }, () => { const r = Array(W).fill('#'); for (const [a, b] of spans) r.fill('.', a, b); return r.join(''); });

export const LAYOUT = {
  map: [
    ...rows(0, 10, [[23, 26]]), // the well shaft
    ...rows(10, 19, [[2, 30]]),
    ...rows(19, 21, [[2, 18]]), // top ledge on the right
    ...rows(21, 26, [[2, 30]]),
    ...rows(26, 28, [[11, 30]]), // middle ledge on the left
    ...rows(28, 29, [[2, 10], [11, 25]]), // roof of the boots' alcove on the right
    ...rows(29, 33, [[2, 30]]),
    ...rows(33, 37, []),
  ],
  ledge: 416, top: 304, floor: 528,
  water: { low: 496, mid: 404, high: 292 } as Record<string, number>,
  door: 58, valve1: { x: 122, y: 396 }, note: { x: 90, y: 384 }, valve2: { x: 62, y: 506 },
  steps: [{ from: 200, to: 236, top: 480 }, { from: 176, to: 212, top: 448 }],
  crate: { from: 196, to: 384, start: 366 }, plate: 280, grille: 408, boots: 450, tunnel: 168, buoy: 196, cap: 392,
};

export const PUZZLE: Puzzle = {
  initial: { roots: false, note: false, water: 'mid', crate: 'away', grille: false, boots: false, cap: false, out: false },
  goal: { out: true },
  rules: [
    { on: 'read:note', when: { note: false }, set: { note: true }, emit: ['note', 'save'] },
    { on: 'burn:roots', when: { roots: false }, set: { roots: true }, emit: ['roots', 'save'] },
    { on: 'turn:1', when: { roots: true, water: 'mid' }, set: { water: 'low' }, emit: ['water', 'save'] },
    { on: 'turn:1', when: { roots: true, water: 'low' }, set: { water: 'mid' }, emit: ['water', 'save'] },
    { on: 'crate:over', when: { water: 'mid', crate: 'away' }, set: { crate: 'over' } },
    { on: 'crate:away', when: { water: 'mid', crate: 'over' }, set: { crate: 'away' } },
    { on: 'crate:land', when: { water: 'low', crate: 'over', grille: false }, set: { grille: true }, emit: ['grille', 'save'] },
    { on: 'take:boots', when: { grille: true, boots: false }, set: { boots: true }, emit: ['boots', 'save'] },
    { on: 'turn:2', when: { boots: true, water: 'mid' }, set: { water: 'high' }, emit: ['water', 'save'] },
    { on: 'stomp', when: { boots: true, water: 'high', cap: false }, set: { cap: true }, emit: ['flood', 'save'] },
    { on: 'escape', when: { cap: true, out: false }, set: { out: true }, emit: ['level:complete', 'save'] },
  ],
  hints: [
    { when: { roots: false }, focus: [122, 380], lines: ['There\'s something under those roots.', 'They\'re dry enough to burn.', 'Burn the roots off the valve with the lantern.'] },
    { when: { grille: false, crate: 'away' }, focus: [280, 500], lines: ['There\'s a plate on the bottom, and a crate floating above it.', 'The crate is heavy enough to press the plate.', 'With the water up, drag the crate left with the chain until it\'s over the plate.'] },
    { when: { grille: false }, focus: [122, 380], lines: ['The crate\'s in the right place.', 'It only needs to come down.', 'Turn the valve to let the water out.'] },
    { when: { boots: false }, focus: [450, 500], lines: ['The grille\'s open.', 'There\'s something in the alcove on the right.', 'Swim to the bottom right with the water low, and take the boots.'] },
    { when: { water: 'low' }, focus: [168, 500], lines: ['There\'s a tunnel under the ledge, but it\'s shut.', 'The float lifts its gate when the water\'s high enough.', 'Climb back to the first valve and turn it.'] },
    { when: { water: 'mid' }, focus: [62, 500], lines: ['There\'s a second valve, under the ledge.', 'You\'re heavy enough to walk along the bottom now.', 'Hold S to sink, walk left through the tunnel, and turn the valve.'] },
    { when: { cap: false }, focus: [392, 296], lines: ['You can reach the top ledge now.', 'The cap on that pipe is cracked.', 'Jump, then press S to stomp on the cap.'] },
    { when: { out: false }, focus: [392, 180], lines: ['The water\'s going up the well.', 'So are you.', 'Swim up the shaft in the ceiling.'] },
  ],
};

export const LEVEL: LevelDef = {
  n: 3, key: 'Cistern', name: 'The Drowned Cistern', tiles: 'cistern', map: LAYOUT.map, ambient: 0x2a4660, start: [LAYOUT.door + 20, LAYOUT.ledge], puzzle: PUZZLE,
  gear: () => ['chain', 'lantern'], outfit: (s) => (s.boots ? 'studded' : 'jerkin'), sheets: ['jerkin_none', 'jerkin_lantern', 'studded_none', 'studded_lantern'], boots: (s) => !!s.boots,
  journal: [
    { when: (s) => !!s.note, page: 'left', entry: { sketch: 'sk_crate', scale: 1.7, alt: 'A crate coming down on a plate as the water drops' } },
    { when: (s) => !!s.note, page: 'left', entry: { text: 'Grille opens with weight on the plate.' } },
    { when: (s) => !!s.note, page: 'right', entry: { text: '"Cap on the well pipe is cracked. Nobody stand on it!"' } },
    { when: (s) => !!s.boots, page: 'right', entry: { text: 'Iron boots. Someone walked along the bottom down here, on purpose.' } },
  ],
};
