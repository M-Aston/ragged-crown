import type { Puzzle, Rule } from '../puzzles/machine.ts';
import type { LevelDef } from './Room.ts';

/** Level 1: The Oubliette. Everything here is data: where things are, and what follows from what. */

export const ANSWER = ['crow', 'moon', 'key', 'crown'] as const;
export type Glyph = (typeof ANSWER)[number];

export const LAYOUT = {
  /** The gap in the floor is where the grate sits. */
  map: [...Array(2).fill('#'.repeat(30)), ...Array(12).fill('##' + '.'.repeat(26) + '##'), ...Array(3).fill('#'.repeat(12) + '...' + '#'.repeat(15))] as string[],
  floor: 224,
  walls: [38, 442] as [number, number],
  start: 104,
  ring: { x: 72, y: 150, anchor: [72, 141] as [number, number] },
  tether: 100,
  bucket: 74,
  bed: { x: 116, top: 212, from: 86, to: 146 },
  barrel: { x: 45, top: 195, from: 34, to: 56 },
  window: { x: 128, y: 104, hook: [137, 81] as [number, number] },
  tally: { x: 199, y: 178 },
  grate: { x: 216, from: 192, to: 240 },
  skeleton: 266,
  /** Left to right on the wall. Never the answer. */
  stones: [['moon', 304], ['crown', 328], ['crow', 352], ['key', 376]] as [Glyph, number][],
  stoneY: 204,
  torch: { x: 340, y: 132 },
  door: 412,
  rathole: 441,
};

const press: Rule[] = ANSWER.flatMap((name, i): Rule[] => [
  // Already pressed in: nothing happens.
  { on: `press:${name}`, when: { stones: { gte: i + 1 } }, emit: [] },
  i < ANSWER.length - 1
    ? { on: `press:${name}`, when: { freed: true, stones: i }, set: { stones: i + 1 }, emit: [`stone:${name}`, 'save'] }
    : { on: `press:${name}`, when: { freed: true, stones: i }, set: { stones: i + 1, grate: 'unlocked' }, emit: [`stone:${name}`, 'grate:unlock', 'save'] },
  { on: `press:${name}`, when: { freed: true }, set: { stones: 0 }, emit: [`wrong:${name}`, 'save'] },
]);

export const PUZZLE: Puzzle = {
  initial: { yanks: 0, freed: false, shutter: false, tally: false, note: false, stones: 0, grate: 'locked', out: false },
  goal: { out: true },
  rules: [
    { on: 'yank', when: { freed: false, yanks: { lt: 2 } }, add: { yanks: 1 }, emit: ['ring:loosen'] },
    { on: 'yank', when: { freed: false }, set: { yanks: 3, freed: true }, emit: ['ring:out', 'save'] },
    { on: 'pull:shutter', when: { freed: true, shutter: false }, set: { shutter: true }, emit: ['shutter:open', 'save'] },
    { on: 'see:tally', when: { shutter: true, tally: false }, set: { tally: true }, emit: ['tally:seen', 'save'] },
    { on: 'read:note', when: { freed: true, note: false }, set: { note: true }, emit: ['note:first', 'save'] },
    ...press,
    { on: 'pull:grate', when: { freed: true, grate: 'unlocked' }, set: { grate: 'open' }, emit: ['grate:open', 'save'] },
    { on: 'drop', when: { grate: 'open', out: false }, set: { out: true }, emit: ['level:complete', 'save'] },
  ],
  hints: [
    {
      when: { freed: false }, focus: [72, 138],
      lines: ['Look at the ring in the wall.', 'It\'s nearly rusted through.', 'Run away from the wall until the chain stops you. Do it three times.'],
    },
    {
      when: { shutter: false }, focus: [137, 81],
      lines: ['There\'s a window up there.', 'The shutter has a hook on it.', 'Stand under the window, jump, and throw the chain at the hook. Keep holding to pull.'],
    },
    {
      when: { stones: { lt: 4 }, tally: false }, focus: [199, 156],
      lines: ['Look where the moonlight lands.', 'There are marks on that wall.', 'Stand in the moonlight.'],
    },
    {
      when: { stones: { lt: 4 }, note: false }, focus: [266, 206],
      lines: ['Try the skeleton.', 'It\'s holding a note.', 'Read the note, then press the four stones in that order.'],
    },
    {
      when: { stones: { lt: 4 } }, focus: [340, 194],
      lines: ['Look at the four stones.', 'The scratches next to each picture are a number.', 'Crow, moon, key, crown.'],
    },
    {
      when: { grate: 'unlocked' }, focus: [216, 226],
      lines: ['Check the floor.', 'The grate is unbolted, but it\'s heavy.', 'Stand to one side of the grate, hook it with the chain, and pull.'],
    },
    { when: { grate: 'open' }, focus: [216, 240], lines: ['The grate is open.', 'It\'s the only way out.', 'Drop down the hole.'] },
  ],
};

export const LEVEL: LevelDef = {
  n: 1, key: 'Oubliette', name: 'The Oubliette', tiles: 'dungeon', map: LAYOUT.map, ambient: 0x343a60, start: [LAYOUT.start, LAYOUT.floor], puzzle: PUZZLE,
  gear: (s) => (s.freed ? ['chain'] : []), outfit: () => 'prisoner', sheets: ['prisoner'],
  journal: [
    { when: (s) => !!s.tally, page: 'left', entry: { sketch: 'sk_tally', scale: 1.7, alt: 'A crow with one mark, a moon with two, a key with three and a crown with four' } },
    { when: (s) => !!s.tally, page: 'left', entry: { text: 'Scratched on the wall. It\'s my handwriting.' } },
    { when: (s) => !!s.note, page: 'right', entry: { text: '"Crow wakes, moon sets, key turns, crown falls."' } },
    { when: (s) => !!s.note, page: 'right', entry: { text: 'And on the back: "Do not let him put it on again."' } },
    { when: (s) => !!s.note, page: 'right', entry: { text: 'Who\'s him?' } },
  ],
};
