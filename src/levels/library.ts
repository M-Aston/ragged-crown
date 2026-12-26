import type { Puzzle } from '../puzzles/machine.ts';
import type { LevelDef } from './Room.ts';

/** Level 5: The Sealed Library. Everything here takes two people, and there's only you. */
const W = 100, FLOOR = 224, LEDGE = 96;
const put = (row: string, from: number, to: number, c: string) => row.slice(0, from) + c.repeat(to - from) + row.slice(to);
const row = (y: number) => {
  let r = '##' + '.'.repeat(W - 4) + '##';
  if (y < 10) r = put(put(r, 30, 31, '#'), 60, 61, '#');
  if (y >= LEDGE / 16) r = put(r, 91, W, '#');
  return r;
};

export const LAYOUT = {
  map: [...Array(2).fill('#'.repeat(W)), ...Array.from({ length: 12 }, (_, i) => row(i + 2)), ...Array(3).fill('#'.repeat(W))] as string[],
  floor: FLOOR, ledge: LEDGE,
  plate: 200, door1: 488, ladder: { start: 128, to: 300 }, rungs: [187, 150], gallery: { from: 288, to: 464, top: 113 }, case: 420, memo: 350,
  book: 556, picture: 860, levers: [['moon', 640], ['crow', 720], ['key', 800], ['crown', 880]] as [string, number][], door2: 968,
  /** Shelves that rise while their plate is held. Each carries the plate for the next. */
  steps: [{ x: 1180, top: 187 }, { x: 1280, top: 150 }, { x: 1380, top: 118 }], plateA: 1040, exit: 1540,
};

export const PUZZLE: Puzzle = {
  initial: { web: false, gauntlet: false, memo: false, in2: false, book: false, moon: false, crown: false, door2: false, a: false, b: false, c: false, out: false },
  goal: { out: true },
  rules: [
    { on: 'burn:web', when: { web: false }, set: { web: true }, emit: ['web', 'save'] },
    { on: 'hit:case', when: { web: true, gauntlet: false }, set: { gauntlet: true }, emit: ['gauntlet', 'save'] },
    { on: 'read:memo', when: { gauntlet: true, memo: false }, set: { memo: true }, emit: ['memo', 'save'] },
    { on: 'pass:1', when: { gauntlet: true, in2: false }, set: { in2: true }, emit: ['through', 'save'] },
    { on: 'read:book', when: { in2: true, book: false }, set: { book: true }, emit: ['book', 'save'] },
    { on: 'use:moon', when: { in2: true, door2: false, moon: false }, set: { moon: true }, emit: ['pulled:moon'] },
    { on: 'use:crown', when: { in2: true, door2: false, crown: false }, set: { crown: true }, emit: ['pulled:crown'] },
    { on: 'drop:moon', when: { moon: true }, set: { moon: false }, emit: ['dropped'] },
    { on: 'drop:crown', when: { crown: true }, set: { crown: false }, emit: ['dropped'] },
    { on: 'use:crow', when: { in2: true, door2: false }, emit: ['pulled:crow', 'wrong'] },
    { on: 'use:key', when: { in2: true, door2: false }, emit: ['pulled:key', 'wrong'] },
    { on: '*', when: { moon: true, crown: true, door2: false }, set: { door2: true, moon: false, crown: false }, emit: ['door2', 'save'] },
    { on: 'hold:a', when: { door2: true, a: false }, set: { a: true }, emit: ['rose'] },
    { on: 'hold:b', when: { a: true, b: false }, set: { b: true }, emit: ['rose'] },
    { on: 'hold:c', when: { b: true, c: false }, set: { c: true }, emit: ['rose'] },
    { on: 'escape', when: { c: true }, set: { out: true }, emit: ['level:complete', 'save'] },
  ],
  hints: [
    { when: { web: false }, focus: [128, 200], lines: ['That ladder has wheels.', 'They\'re full of cobweb.', 'Burn the cobweb off the ladder with the lantern.'] },
    { when: { gauntlet: false }, focus: [420, 90], lines: ['There\'s something in a glass case up there.', 'The ladder rolls now.', 'Drag the ladder right with the chain until it\'s under the gallery. Climb up and smash the glass.'] },
    { when: { in2: false }, focus: [200, 210], lines: ['The plate opens the door, but only while someone\'s on it.', 'The gauntlet can be that someone.', 'Stand on the plate, use the gauntlet, wait a moment, and use it again. Then walk through the door.'] },
    { when: { door2: false, book: false }, focus: [556, 190], lines: ['Four levers.', 'There\'s a book open by the door.', 'Read the book, and look at the painting.'] },
    { when: { door2: false }, focus: [760, 190], lines: ['Moon and crown.', 'They\'re too far apart for one person to pull together.', 'Record yourself pulling the moon lever. Then stand at the crown and pull it when your echo pulls the moon.'] },
    { when: { a: false }, focus: [1040, 210], lines: ['Another plate.', 'Something moves when you stand on it.', 'Stand on the plate and see what comes up.'] },
    { when: { b: false }, focus: [1180, 160], lines: ['There\'s a plate on top of that shelf.', 'Someone has to keep the first plate down.', 'Leave an echo on the first plate, then climb on the shelf and stand on the next one.'] },
    { when: { c: false }, focus: [1280, 130], lines: ['One more shelf.', 'You can have three echoes at once.', 'Leave an echo on the second plate too, then climb again.'] },
    { when: { out: false }, focus: [1380, 100], lines: ['The door\'s just up there.', 'Three plates, three echoes.', 'Leave an echo on the third plate and climb the last shelf to the door.'] },
  ],
};

export const LEVEL: LevelDef = {
  n: 5, key: 'Library', name: 'The Sealed Library', tiles: 'library', map: LAYOUT.map, ambient: 0x4a3a4c, start: [70, FLOOR], puzzle: PUZZLE,
  gear: (s) => (s.gauntlet ? ['chain', 'lantern', 'hammer', 'gauntlet'] : ['chain', 'lantern', 'hammer']), outfit: (s) => (s.gauntlet ? 'runed' : 'mail'),
  sheets: ['mail_none', 'mail_lantern', 'mail_hammer', 'runed_none', 'runed_lantern', 'runed_hammer'], boots: () => true,
  journal: [
    { when: (s) => !!s.memo, page: 'left', entry: { text: 'The gauntlet remembers six seconds, then does them again. And again.' } },
    { when: (s) => !!s.book, page: 'right', entry: { sketch: 'sk_pair', scale: 1.8, alt: 'Two levers, one under a moon and one under a crown' } },
    { when: (s) => !!s.book, page: 'right', entry: { text: 'One hand on the moon, one hand on the crown.' } },
  ],
};
