import type { Puzzle, Rule } from '../puzzles/machine.ts';
import type { LevelDef } from './Room.ts';

/** Level 7: The Mirror Keep. Light, and then the other you. */
const W = 110, FLOOR = 224;
const put = (row: string, from: number, to: number, c: string) => row.slice(0, from) + c.repeat(to - from) + row.slice(to);
const row = (y: number) => { const r = '##' + '.'.repeat(W - 4) + '##'; return y < 10 ? put(put(r, 32, 33, '#'), 62, 63, '#') : r; };

export const LAYOUT = {
  map: [...Array(2).fill('#'.repeat(W)), ...Array.from({ length: 12 }, (_, i) => row(i + 2)), ...Array(3).fill('#'.repeat(W))] as string[],
  floor: FLOOR,
  /** Where sunlight comes through the ceiling. */
  sun: [120, 600],
  mirrors: [{ id: 'a', x: 120, y: 194, hung: false }, { id: 'b', x: 330, y: 194, hung: false }, { id: 'c', x: 330, y: 92, hung: true }],
  eyes: { case: { x: 478, y: 92 }, gate1: { x: 490, y: 142 }, gate2: { x: 800, y: 56 } },
  shield: 430, gate1: 520, portrait: 900, gate2: 1000, sign: 660, back: 1024, glass: 1400, wake: 1330, exit: 1690,
};
/** Which way each mirror has to lie, in eighths of a turn. */
export const LIE = { a: 1, b: 3, c: 3 };
export const SHADE_HITS = 4;

const turns = (['a', 'b', 'c'] as const).flatMap((m) => [0, 1, 2, 3].map((k): Rule => ({ on: `turn:${m}`, when: { shield: false, [m]: k, ...(m === 'b' ? { cloth: true } : {}) }, set: { [m]: (k + 1) % 4 }, emit: [`turned:${m}`, 'save'] })));

export const PUZZLE: Puzzle = {
  initial: { cloth: false, a: 3, b: 1, c: 0, open: false, shield: false, gate1: false, face: false, in3: false, woke: false, hits: 0, broken: false, out: false },
  goal: { out: true },
  rules: [
    { on: 'burn:cloth', when: { cloth: false }, set: { cloth: true }, emit: ['cloth', 'save'] },
    ...turns,
    { on: 'light:case', when: { ...LIE, cloth: true, open: false }, set: { open: true }, emit: ['open', 'save'] },
    { on: 'take:shield', when: { open: true, shield: false }, set: { shield: true }, emit: ['shield', 'save'] },
    { on: 'light:gate1', when: { shield: true, gate1: false }, set: { gate1: true }, emit: ['gate1', 'save'] },
    { on: 'see:face', when: { gate1: true, face: false }, set: { face: true }, emit: ['face', 'save'] },
    { on: 'pass:2', when: { gate1: true, in3: false }, set: { in3: true }, emit: ['through', 'save'] },
    { on: 'wake', when: { in3: true, woke: false }, set: { woke: true }, emit: ['woke'] },
    { on: 'parry', when: { woke: true, broken: false, hits: { lt: SHADE_HITS - 1 } }, add: { hits: 1 }, emit: ['struck'] },
    { on: 'parry', when: { woke: true, broken: false }, set: { hits: SHADE_HITS, broken: true }, emit: ['struck', 'broken', 'save'] },
    { on: 'downed', when: { woke: true, broken: false }, set: { woke: false, hits: 0 }, emit: ['downed'] },
    { on: 'escape', when: { broken: true }, set: { out: true }, emit: ['level:complete', 'save'] },
  ],
  hints: [
    { when: { open: false, cloth: false }, focus: [330, 190], lines: ['There\'s sunlight coming in, and mirrors to catch it.', 'One of them is covered up.', 'Burn the cloth off with the lantern.'] },
    { when: { open: false }, focus: [478, 92], lines: ['That dark crystal wants light.', 'Turn the mirrors so the light goes right, then up, then right again.', 'Turn the two on the floor with E, and pull the ring on the hanging one with the chain.'] },
    { when: { shield: false }, focus: [430, 190], lines: ['The bars are gone.', 'That\'s a good shield.', 'Take the shield.'] },
    { when: { gate1: false }, focus: [490, 142], lines: ['There\'s another crystal over the gate.', 'The shield turns light, like a mirror does.', 'Stand in the light, aim the shield at the crystal, and hold it there.'] },
    { when: { in3: false }, focus: [800, 56], lines: ['The gate shuts as soon as the crystal goes dark.', 'Someone has to stand here holding the light. It doesn\'t have to be you.', 'Start a recording, switch to the shield and hold the light on the crystal until the six seconds run out. Then walk through.'] },
    { when: { woke: false }, focus: [1400, 160], lines: ['That\'s a big mirror.', 'Your reflection looks a bit off.', 'Walk up to the mirror.'] },
    { when: { broken: false }, focus: [1400, 160], lines: ['It wants you back in that cell.', 'It won\'t throw while the shield\'s up. Lower it, and be quick.', 'When it winds up to throw, face it and hold the shield up. The bolt goes straight back.'] },
    { when: { out: false }, focus: [1690, 180], lines: ['It\'s gone.', 'There was a door behind the mirror.', 'Go right, through the broken mirror.'] },
  ],
};

export const LEVEL: LevelDef = {
  n: 7, key: 'Keep', name: 'The Mirror Keep', tiles: 'keep', map: LAYOUT.map, ambient: 0x4c4a74, start: [64, FLOOR], puzzle: PUZZLE,
  gear: (s) => ['chain', 'lantern', 'hammer', 'gauntlet', 'spear', ...(s.shield ? ['shield' as const] : [])], outfit: (s) => (s.shield ? 'aegis' : 'plate'),
  sheets: ['plate_none', 'plate_lantern', 'plate_hammer', 'plate_spear', 'aegis_none', 'aegis_lantern', 'aegis_hammer', 'aegis_spear', 'aegis_shield', 'shade'], boots: () => true,
  journal: [
    { when: (s) => !!s.face, page: 'left', entry: { text: 'The king in the portrait has my face.' } },
    { when: (s) => !!s.face, page: 'left', entry: { text: '"The crown started talking. Then it started doing the talking. I took off everything it gave me and locked the lot of us away."' } },
    { when: (s) => !!s.face, page: 'left', entry: { text: 'So that\'s who I am.' } },
    { when: (s) => !!s.broken, page: 'right', entry: { sketch: 'sk_twin', scale: 1.45, alt: 'You on one side of a mirror, and something in your armour on the other' } },
    { when: (s) => !!s.broken, page: 'right', entry: { text: 'My reflection stopped copying me. It said I\'d promised to stay down there.' } },
    { when: (s) => !!s.broken, page: 'right', entry: { text: 'I don\'t remember promising.' } },
  ],
};
