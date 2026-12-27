import type { Puzzle, Rule } from '../puzzles/machine.ts';
import type { LevelDef } from './Room.ts';

/** Level 2: Gaol Row. Light the cells the way the guards' board says. */
const W = 68, FLOOR = 224;
const gap = (row: string, from: number, to: number, c: string) => row.slice(0, from) + c.repeat(to - from) + row.slice(to);
const open = '##' + '.'.repeat(W - 4) + '##';
/** Walls that hang down to the top of a doorway: the cell's gate, the web, the portcullis. */
const wall = (y: number) => { let r = open; if (y < 10) r = gap(gap(r, 11, 12, '#'), 47, 48, '#'); if (y < 6) r = gap(r, 25, 27, '#'); return r; };

export const LAYOUT = {
  map: [...Array(2).fill('#'.repeat(W)), ...Array.from({ length: 12 }, (_, i) => wall(i + 2)), ...Array(3).fill(gap('#'.repeat(W), 50, 59, '.'))] as string[],
  floor: FLOOR,
  gate: 184, lever: 214, pegs: 222, bell: 262, sign: 290, seen: 300, table: 330, seat: 348, lantern: { x: 330, y: 128 }, door: 382,
  web: { x: 417, top: 96 }, stairs: 468, rota: { x: 522, y: 176 }, cells: [576, 624, 672, 720], lampY: 154, portcullis: 760,
  bridge: { from: 800, to: 944 }, post: 954, exit: 1016,
};
/** Which cells should be lit. The second prisoner is asleep. */
export const ROTA = [true, false, true, true];

const lamps: Rule[] = ROTA.flatMap((_, i): Rule[] => [
  { on: `light:${i}`, when: { web: true, [`l${i}`]: false, portcullis: false }, set: { [`l${i}`]: true }, emit: [`lit:${i}`, 'save'] },
  { on: `snuff:${i}`, when: { web: true, [`l${i}`]: true, portcullis: false }, set: { [`l${i}`]: false }, emit: [`out:${i}`, 'save'] },
]);

export const PUZZLE: Puzzle = {
  initial: { gate: false, supper: false, orders: false, lantern: false, web: false, rota: false, l0: false, l1: true, l2: false, l3: false, portcullis: false, bridge: false, bar: false, out: false },
  goal: { out: true },
  rules: [
    { on: 'pull:lever', when: { gate: false }, set: { gate: true }, emit: ['gate:open', 'save'] },
    { on: 'spotted', when: { gate: true, supper: false }, set: { gate: false }, emit: ['spotted'] },
    { on: 'pull:bell', when: { gate: true, supper: false }, set: { supper: true }, emit: ['supper', 'save'] },
    { on: 'read:orders', when: { supper: true, orders: false }, set: { orders: true }, emit: ['orders', 'save'] },
    { on: 'pull:lantern', when: { supper: true, lantern: false }, set: { lantern: true }, emit: ['lantern', 'save'] },
    { on: 'burn:web', when: { lantern: true, web: false }, set: { web: true }, emit: ['web', 'save'] },
    { on: 'see:rota', when: { web: true, rota: false }, set: { rota: true }, emit: ['rota', 'save'] },
    ...lamps,
    { on: '*', when: { l0: true, l1: false, l2: true, l3: true, portcullis: false }, set: { portcullis: true }, emit: ['portcullis', 'save'] },
    { on: 'burn:bridge', when: { portcullis: true, bridge: false }, set: { bridge: true }, emit: ['bridge', 'save'] },
    { on: 'pull:bar', when: { bridge: true, bar: false }, set: { bar: true }, emit: ['bar', 'save'] },
    { on: 'leave', when: { bar: true, out: false }, set: { out: true }, emit: ['level:complete', 'save'] },
  ],
  hints: [
    { when: { gate: false }, focus: [214, 205], lines: ['There\'s a lever outside the bars.', 'The chain fits between them.', 'Throw the chain at the lever and pull.'] },
    { when: { supper: false }, focus: [262, 130], lines: ['The guard won\'t let you past.', 'He keeps talking about supper.', 'Stay left of the table and pull the bell with the chain.'] },
    { when: { lantern: false }, focus: [330, 110], lines: ['He left his lantern.', 'It\'s hanging on a hook over the table.', 'Pull the lantern down with the chain.'] },
    { when: { web: false }, focus: [417, 170], lines: ['The way on is full of web.', 'Web burns.', 'Hold the lantern, stand near the web, and use it.'] },
    { when: { portcullis: false, rota: false }, focus: [522, 150], lines: ['Look at the board on the wall.', 'Some of it only shows up in lantern light.', 'Stand next to the board with the lantern in your hand.'] },
    { when: { portcullis: false }, focus: [648, 140], lines: ['Four cells, four lamps.', 'The board says which lamps should be lit.', 'Light I, III and IIII with the lantern. Pull lamp II with the chain to put it out.'] },
    { when: { bridge: false }, focus: [954, 200], lines: ['He\'s coming back.', 'The bridge is only rope.', 'Cross the bridge, turn round, and burn the post with the lantern.'] },
    { when: { bar: false }, focus: [1022, 190], lines: ['There\'s a bar across the door.', 'It has a hook on it.', 'Pull the bar off with the chain.'] },
    { when: { out: false }, focus: [1016, 190], lines: ['The door\'s clear.', 'Go through it.', 'Press E at the door.'] },
  ],
};

export const LEVEL: LevelDef = {
  n: 2, key: 'Gaol', name: 'Gaol Row', tiles: 'dungeon', map: LAYOUT.map, ambient: 0x2c3052, start: [96, FLOOR], puzzle: PUZZLE,
  gear: (s) => (s.lantern ? ['chain', 'lantern'] : ['chain']), outfit: () => 'jerkin', sheets: ['jerkin_none', 'jerkin_lantern', 'guard'],
  journal: [
    { when: (s) => !!s.rota, page: 'left', entry: { sketch: 'sk_rota', scale: 1.5, alt: 'Cell one lit, cell two crossed out, cell three lit, cell four lit' } },
    { when: (s) => !!s.rota, page: 'left', entry: { text: 'On the guards\' board. Only shows in lantern light.' } },
    { when: (s) => !!s.orders, page: 'right', entry: { text: '"Bottom cell: one prisoner. No name, no visitors. By order of the king."' } },
    { when: (s) => !!s.orders, page: 'right', entry: { text: 'I was in the bottom cell.' } },
  ],
};
