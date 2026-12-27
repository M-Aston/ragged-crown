import type { Puzzle, Rule } from '../puzzles/machine.ts';
import type { LevelDef } from './Room.ts';

/** Level 6: The Storm Chapel. A long nave, then a tall steeple with the storm coming down it. */
const W = 118, H = 45, FLOOR = 672;
const grid = Array.from({ length: H }, () => Array(W).fill('#') as string[]);
const open = (x0: number, x1: number, y0: number, y1: number) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) grid[y][x] = '.'; };
const wall = (x0: number, x1: number, y0: number, y1: number) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) grid[y][x] = '#'; };
open(2, 94, 26, 42); open(94, 115, 6, 42);
for (const x of [35, 55, 93]) wall(x, x + 1, 26, 38); // over the three gates
for (const y of [31, 20]) { wall(94, 115, y, y + 1); open(104, 108, y, y + 1); } // two floors in the steeple, each with a hole

/** Sizes of the bells from left to right, 0 the smallest, and the order the hymn wants them. */
export const BELLS = [2, 0, 3, 1], HYMN = [0, 3, 1, 2];

export const LAYOUT = {
  map: grid.map((r) => r.join('')), floor: FLOOR,
  plate: 90, lift: { x: 280, up: 580 }, balcony: { from: 336, to: 536, top: 556 }, statue: 440, note: 170,
  orb1: 520, gate1: 568, suit: { from: 610, to: 861, start: 640 }, gate2: 888, stand: 973, orb2: 1060,
  board: 1104, bells: [1170, 1250, 1330, 1410], bellY: 584, gate3: 1496,
  steps: [[1540, 1600, 634], [1620, 1680, 596], [1700, 1764, 558], [1666, 1726, 528], [1552, 1612, 458], [1622, 1682, 420], [1700, 1760, 382], [1666, 1726, 351], [1550, 1610, 282], [1630, 1692, 244], [1712, 1770, 206]].map(([from, to, top]) => ({ from, to, top })),
  landing: { from: 1756, to: 1840, top: 170 }, hatches: [{ x: 1696, y: 496 }, { x: 1696, y: 320 }], orbs: [{ x: 1812, y: 590 }, { x: 1532, y: 440 }], exit: 1806,
};

const hymn: Rule[] = HYMN.map((k, j): Rule => ({ on: `ring:${k}`, when: { gate2: true, notes: j }, set: j === 3 ? { notes: 4, gate3: true } : { notes: j + 1 }, emit: j === 3 ? ['note', 'gate3', 'save'] : ['note'] }));

export const PUZZLE: Puzzle = {
  initial: { spear: false, gate1: false, gate2: false, hymn: false, notes: 0, gate3: false, h0: false, h1: false, out: false },
  goal: { out: true },
  rules: [
    { on: 'take:spear', when: { spear: false }, set: { spear: true }, emit: ['spear', 'save'] },
    { on: 'zap:orb1', when: { spear: true, gate1: false }, set: { gate1: true }, emit: ['gate1', 'save'] },
    { on: 'zap:orb2', when: { gate1: true, gate2: false }, set: { gate2: true }, emit: ['gate2', 'save'] },
    { on: 'read:hymn', when: { gate2: true, hymn: false }, set: { hymn: true }, emit: ['hymn', 'save'] },
    ...hymn,
    ...[0, 1, 2, 3].map((k): Rule => ({ on: `ring:${k}`, when: { gate2: true, gate3: false }, set: { notes: 0 }, emit: ['wrong'] })),
    { on: 'zap:h0', when: { gate3: true, h0: false }, set: { h0: true }, emit: ['hatch:0', 'save'] },
    { on: 'zap:h1', when: { h0: true, h1: false }, set: { h1: true }, emit: ['hatch:1', 'save'] },
    { on: 'escape', when: { h1: true }, set: { out: true }, emit: ['level:complete', 'save'] },
  ],
  hints: [
    { when: { spear: false }, focus: [440, 500], lines: ['The statue up there is holding a spear.', 'The lift goes down when the plate is held, and up when it isn\'t.', 'Record yourself stepping on the plate and then off it. Ride the lift when your echo steps off. Don\'t touch the statue while it\'s glowing.'] },
    { when: { gate1: false }, focus: [520, 640], lines: ['That brass ball is wired to the gate.', 'The spear throws lightning.', 'Use the spear on the brass ball.'] },
    { when: { gate2: false }, focus: [861, 640], lines: ['There\'s another ball, but it\'s too far off.', 'Lightning jumps between pieces of metal.', 'Drag the suit of armour right up to the gate with the chain, then hit the armour with the spear.'] },
    { when: { gate3: false, hymn: false }, focus: [1104, 580], lines: ['Four bells, all different sizes.', 'There\'s a hymn board on the wall.', 'Look at the hymn board. It shows which bell comes first.'] },
    { when: { gate3: false }, focus: [1290, 580], lines: ['The hymn starts high.', 'Smallest first, then the biggest.', 'From left to right, hit the second bell, then the third, the fourth and the first.'] },
    { when: { h0: false }, focus: [1812, 560], lines: ['The way up is shut.', 'There\'s a brass ball on the right-hand wall.', 'Climb to the third ledge and hit the ball with the spear.'] },
    { when: { h1: false }, focus: [1532, 410], lines: ['One more hatch.', 'This ball\'s on the left.', 'Climb up and hit the ball on the left with the spear.'] },
    { when: { out: false }, focus: [1800, 140], lines: ['Nearly at the top.', 'Keep moving when the air starts to crackle.', 'Climb to the door at the top right.'] },
  ],
};

export const LEVEL: LevelDef = {
  n: 6, key: 'Chapel', name: 'The Storm Chapel', tiles: 'chapel', map: LAYOUT.map, ambient: 0x36426a, start: [170, FLOOR], puzzle: PUZZLE,
  gear: (s) => ['chain', 'lantern', 'hammer', 'gauntlet', ...(s.spear ? ['spear' as const] : [])], outfit: () => 'plate',
  sheets: ['plate_none', 'plate_lantern', 'plate_hammer', 'plate_spear'], boots: () => true,
  journal: [
    { when: (s) => !!s.hymn, page: 'left', entry: { sketch: 'sk_hymn', scale: 1.8, alt: 'Four bells in a row: smallest, biggest, second smallest, second biggest' } },
    { when: (s) => !!s.hymn, page: 'left', entry: { text: 'The hymn for storms.' } },
    { when: (s) => !!s.spear, page: 'right', entry: { text: 'The saint had a spear. I\'ve got it now. I don\'t think the saint minded.' } },
  ],
};
