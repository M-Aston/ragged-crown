import type { Puzzle, Rule } from '../puzzles/machine.ts';
import type { LevelDef } from './Room.ts';

/** Level 4: The Under-Forge. Make the key, then get out in a hurry. */
const W = 92, FLOOR = 224;
const put = (row: string, from: number, to: number, c: string) => row.slice(0, from) + c.repeat(to - from) + row.slice(to);
const row = (y: number) => {
  let r = '##' + '.'.repeat(W - 4) + '##';
  if (y < 8) r = put(put(r, 27, 29, '#'), 56, W, '#'); // over the first cracked wall, and the low corridor
  if (y < 10) r = put(put(r, 47, 48, '#'), 56, 57, '#'); // over the two gates
  return r;
};

export const LAYOUT = {
  map: [...Array(2).fill('#'.repeat(W)), ...Array.from({ length: 12 }, (_, i) => row(i + 2)), ...Array(3).fill('#'.repeat(W))] as string[],
  floor: FLOOR,
  well: 68, bellows: 160, furnace: 238, slag: 336, wall: 448, orders: 492, plan: { x: 560, y: 160 }, anvil: 620, lock: { x: 716, y: 184 }, gate: 760,
  boiler: 832, steam: 904, walls: [1088, 1264], exit: 1412, checkpoint: 784,
};
/** Heights of the three parts of the finished key. Each blow takes one off, starting from three. */
export const KEY = [1, 3, 2];

const hits: Rule[] = KEY.map((_, i): Rule => ({ on: `hit:k${i}`, when: { hot: true, key: false, [`k${i}`]: { gte: 2 } }, add: { [`k${i}`]: -1 }, emit: [`beat:${i}`] }));
const smash = (name: string, when: Rule['when'], n: number): Rule[] => [
  { on: `hit:${name}`, when: { ...when, [name]: { lt: n - 1 } }, add: { [name]: 1 }, emit: [`crack:${name}`] },
  { on: `hit:${name}`, when: { ...when, [name]: n - 1 }, set: { [name]: n }, emit: [`fall:${name}`, 'save'] },
];

export const PUZZLE: Puzzle = {
  initial: { lit: false, soft: false, hammer: false, w0: 0, orders: false, plan: false, hot: false, k0: 3, k1: 3, k2: 3, key: false, gate: false, boiler: false, w1: 0, w2: 0, out: false },
  goal: { out: true },
  rules: [
    { on: 'burn:coals', when: { lit: false }, set: { lit: true }, emit: ['lit', 'save'] },
    { on: 'pumped', when: { lit: true, soft: false, hammer: false }, set: { soft: true }, emit: ['soft'] },
    { on: 'cooled:slag', when: { soft: true }, set: { soft: false }, emit: ['hard'] },
    { on: 'pull:hammer', when: { soft: true, hammer: false }, set: { hammer: true, soft: false }, emit: ['hammer', 'save'] },
    ...smash('w0', { hammer: true }, 3),
    { on: 'read:orders', when: { w0: 3, orders: false }, set: { orders: true }, emit: ['orders', 'save'] },
    { on: 'see:plan', when: { w0: 3, plan: false }, set: { plan: true }, emit: ['plan', 'save'] },
    { on: 'burn:bar', when: { w0: 3, hot: false, key: false }, set: { hot: true }, emit: ['hot'] },
    { on: 'cooled:bar', when: { hot: true }, set: { hot: false }, emit: ['cold'] },
    ...hits,
    // One blow too many and the bar snaps. There are more, so it starts again by itself.
    ...KEY.map((h, i): Rule => ({ on: '*', when: { key: false, [`k${i}`]: { lt: h } }, set: { k0: 3, k1: 3, k2: 3, hot: false }, emit: ['snapped'] })),
    { on: '*', when: { k0: KEY[0], k1: KEY[1], k2: KEY[2], key: false }, set: { key: true, hot: false }, emit: ['key', 'save'] },
    { on: 'open:lock', when: { key: true, gate: false }, set: { gate: true }, emit: ['gate', 'save'] },
    { on: 'hit:boiler', when: { gate: true, boiler: false }, set: { boiler: true }, emit: ['boom'] },
    { on: 'caught', when: { boiler: true, out: false }, set: { boiler: false }, emit: ['caught'] },
    ...smash('w1', { boiler: true }, 2), ...smash('w2', { boiler: true, w1: 2 }, 2),
    { on: 'escape', when: { boiler: true, w1: 2, w2: 2 }, set: { out: true }, emit: ['level:complete', 'save'] },
  ],
  hints: [
    { when: { lit: false }, focus: [238, 200], lines: ['The furnace is cold.', 'It\'s full of coal.', 'Light the coals with the lantern.'] },
    { when: { hammer: false, soft: false }, focus: [136, 190], lines: ['That hammer is stuck in the slag.', 'The fire needs to be hotter to melt it.', 'Pull the bellows with the chain, three or four times in a row.'] },
    { when: { hammer: false }, focus: [336, 190], lines: ['The slag\'s gone soft!', 'It won\'t stay soft for long.', 'Pull the hammer out with the chain.'] },
    { when: { w0: { lt: 3 } }, focus: [448, 180], lines: ['That wall is full of cracks.', 'You\'ve got a hammer.', 'Hit the cracked wall three times.'] },
    { when: { key: false, plan: false }, focus: [560, 145], lines: ['There\'s a drawing on the wall.', 'It\'s the key for the gate.', 'Look at the drawing next to the anvil.'] },
    { when: { key: false }, focus: [620, 190], lines: ['There\'s an iron bar on the anvil.', 'Heat it with the lantern, then shape it with the hammer. Hit it in the wrong place and it snaps, but there are plenty more bars.', 'Hit the left part twice and the right part once. Leave the middle.'] },
    { when: { gate: false }, focus: [716, 170], lines: ['You\'ve got the key.', 'The lock\'s on the right.', 'Press E at the lock.'] },
    { when: { boiler: false }, focus: [832, 170], lines: ['Steam is holding the next gate shut.', 'No boiler, no steam.', 'Hit the boiler with the hammer, then run right.'] },
    { when: { out: false }, focus: [1264, 180], lines: ['Run!', 'Break the walls in your way.', 'Keep going right and hit each wall twice.'] },
  ],
};

export const LEVEL: LevelDef = {
  n: 4, key: 'Forge', name: 'The Under-Forge', tiles: 'forge', map: LAYOUT.map, ambient: 0x4a3038, start: [104, FLOOR], puzzle: PUZZLE,
  gear: (s) => (s.hammer ? ['chain', 'lantern', 'hammer'] : ['chain', 'lantern']), outfit: () => 'studded',
  sheets: ['studded_none', 'studded_lantern', 'studded_hammer'], boots: () => true,
  carry: (s) => (s.key && !s.gate ? 8 : undefined),
  journal: [
    { when: (s) => !!s.plan, page: 'left', entry: { sketch: 'sk_key', scale: 2, alt: 'A key: a ring, then a thin part, a thick part and a middling one' } },
    { when: (s) => !!s.plan, page: 'left', entry: { text: 'The gate key. Thin, thick, middling.' } },
    { when: (s) => !!s.orders, page: 'right', entry: { text: '"Melt down the king\'s armour. All of it. He must never wear it again."' } },
    { when: (s) => !!s.orders, page: 'right', entry: { text: 'My handwriting again. The smith didn\'t listen.' } },
  ],
};
