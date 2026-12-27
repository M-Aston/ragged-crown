import type { Puzzle, Rule } from '../puzzles/machine.ts';
import { carve, type Cut } from './map.ts';
import type { Passage } from './passages.ts';

/** Somebody in armour who was told to stay where they are. */
export interface Person {
  id: string; who: 'footman' | 'archer' | 'bearer'; x: number; y: number;
  /** How far they'll go either way. */
  lo: number; hi: number;
  /** Gets back up for as long as this one's flag is flying. */
  under?: string;
  /** How far off they'll notice you, if it isn't the usual. */
  sees?: number;
}
/** A long place with people to fight, and fires to stop at in between. */
export interface Stretch extends Passage { fires: number[]; people: Person[] }

export const FLOOR = 304;
const W = 246, H = 22, T = 19;
const CUTS: Cut[] = [
  // The sky first, then what stands up in front of it.
  [0, W, 0, T, ' '],
  // The gate tower, and a tower between each stretch and the next. Open inside, solid roof, a doorway each side.
  ...[[0, 14], [60, 70], [120, 130], [182, 192], [234, 246]].flatMap(([a, b]): Cut[] => [[a, b, 6, T, '#'], [a === 0 ? 2 : a, b === W ? W - 2 : b, 11, T, '.']]),
  // One: three blocks to hide behind, and an archer up on a perch, so there's only cover close in.
  [27, 29, T - 2, T, '#'], [37, 39, T - 2, T, '#'], [47, 49, T - 2, T, '#'], [53, 55, T - 1, T, '#'], [55, 59, T - 3, T, '#'],
  // Two: the flag's platform, too high to jump straight on to.
  [106, 114, T - 4, T, '#'],
  // Three: the broken part. Four gaps, a block on the last bit of wall, and the archer's perch, with a step up to it.
  [136, 140, T, H, ' '], [146, 150, T, H, ' '], [150, 154, T - 1, T, '#'], [154, 158, T, H, ' '], [163, 165, T - 2, T, '#'], [170, 174, T, H, ' '], [175, 176, T - 1, T, '#'], [176, 182, T - 3, T, '#'],
  // Four: a long clear run, and then nothing.
  [228, 234, T, H, ' '],
];

const FIRES = [120, 1040, 2000, 2992];
const PEOPLE: Person[] = [
  { id: 'a1', who: 'archer', x: 912, y: 256, lo: 912, hi: 912 },
  { id: 'f1', who: 'footman', x: 1430, y: 304, lo: 1200, hi: 1540, under: 'b1' }, { id: 'f2', who: 'footman', x: 1590, y: 304, lo: 1330, hi: 1664, under: 'b1' }, { id: 'b1', who: 'bearer', x: 1764, y: 240, lo: 1764, hi: 1764 },
  { id: 'f3', who: 'footman', x: 2584, y: 304, lo: 2562, hi: 2586 }, { id: 'a2', who: 'archer', x: 2850, y: 256, lo: 2850, hi: 2850, sees: 300 },
];
/** The Captain. Every blow costs him some wall, and these are the flags he falls back past. There's none after the last. */
export const CAPTAIN = { floor: FLOOR, begin: 3150, left: 3112, home: 3290, lines: [3200, 3400, 3600], last: 3628, edge: 3648, far: 3744, push: 48, gain: 22, blows: 3 };
export const HEAD: [number, number] = [2296, 184];

const upTo = (x: number) => { const i = FIRES.filter((f) => f < x).length - 1; return { [`fire${i}`]: true }; };
const rules: Rule[] = [
  ...FIRES.map((_, i): Rule => ({ on: `fire:${i}`, when: { [`fire${i}`]: false, ...(i ? { [`fire${i - 1}`]: true } : {}) }, set: { [`fire${i}`]: true }, emit: [`fire:${i}`, 'save'] })),
  ...PEOPLE.map((p): Rule => ({ on: `free:${p.id}`, when: { [p.id]: false, ...upTo(p.x) }, set: { [p.id]: true }, emit: [`free:${p.id}`, 'save'] })),
  { on: 'read:head', when: { head: false, fire2: true }, set: { head: true }, emit: ['head', 'save'] },
  { on: 'hang', when: { hang: false, fire3: true }, set: { hang: true }, emit: ['hang', 'save'] },
  { on: 'rescue', when: { hang: true, captain: false }, set: { captain: true }, emit: ['captain', 'save'] },
  { on: 'escape', when: { captain: true, out: false }, set: { out: true }, emit: ['level:complete', 'save'] },
];
const puzzle: Puzzle = {
  initial: { ...Object.fromEntries(FIRES.map((_, i) => [`fire${i}`, false])), ...Object.fromEntries(PEOPLE.map((p) => [p.id, false])), head: false, hang: false, captain: false, out: false }, goal: { out: true }, rules,
  hints: [
    { when: { fire0: false }, focus: [120, 280], lines: ['There\'s something by the door.', 'You\'d want to remember where this is.', 'Walk up to the brazier.'] },
    { when: { fire1: false }, focus: [912, 280], lines: ['Someone\'s still on watch.', 'They have to stop and reload.', 'Wait behind a block, run after the arrow, and use the spear up close.'] },
    { when: { fire2: false, b1: false }, focus: [1764, 200], lines: ['They keep getting up.', 'Look what happens to the flag when they do.', 'Climb up to the flag and burn it with the lantern.'] },
    { when: { fire2: false }, focus: [2000, 280], lines: ['They\'ll stay down now.', 'Keep going.', 'There\'s another fire in the next tower.'] },
    { when: { fire3: false }, focus: [2850, 240], lines: ['It\'s a long way down.', 'They always aim where you are.', 'Jump right after an arrow, and stand behind the block to catch your breath.'] },
    { when: { hang: false }, focus: [3400, 270], lines: ['He won\'t leave the wall.', 'He\'s only open just after he\'s swung.', 'Get out of the way, hit him with the hammer, then hit him again.'] },
    { when: { captain: false }, focus: [3650, 300], lines: ['He\'s still holding on.', 'You could reach him.', 'Throw the chain to him and pull.'] },
    { when: { out: false }, focus: [3790, 280], lines: ['The bridge is down.', 'Keep going.', 'The way out is on the far side.'] },
  ],
};

const merlons = (from: number, to: number) => Array.from({ length: Math.floor((to - from) / 64) }, (_, i): [string, number, number, number] => ['merlon_0', from + 32 + i * 64, 305, 4]);
export const WALL: Stretch = {
  n: 18, key: 'Wall', name: 'The Castle Wall', tiles: 'keep', ambient: 0x4a4674, start: [70, FLOOR], enter: 'walk', sky: 'high', map: carve(W, H, CUTS), puzzle, fires: FIRES, people: PEOPLE,
  journal: [
    { when: (s) => PEOPLE.some((p) => !!s[p.id]), page: 'left', entry: { sketch: 'sk_empty', scale: 1.5, alt: 'Someone running from an empty suit of armour' } },
    { when: (s) => PEOPLE.some((p) => !!s[p.id]), page: 'left', entry: { text: 'There are people in these. When the armour comes open they just go home.' } },
    { when: (s) => !!s.captain, page: 'right', entry: { sketch: 'sk_captain', scale: 1.1, alt: 'A captain standing beside his flag' } },
    { when: (s) => !!s.captain, page: 'right', entry: { text: 'Somebody told him to hold the wall. Nobody told him he could stop.' } },
    { when: (s) => !!s.head, page: 'left', entry: { sketch: 'sk_head', scale: 1.3, alt: 'A stone head in a crown, with no face' } },
    { when: (s) => !!s.head, page: 'left', entry: { text: 'Another king. It\'s the same crown.' } },
  ],
  gear: () => ['chain', 'lantern', 'hammer', 'gauntlet', 'spear'], outfit: () => 'plate', sheets: [...['none', 'lantern', 'hammer', 'spear'].map((h) => `plate_${h}`), 'footman', 'archer', 'bearer', 'captain', 'captain_pole', 'jerkin_none'], boots: () => true,
  parts: [], exit: { x: 3790, y: FLOOR }, ledges: [[1660, 272], [1890, 268], [2404, 246], [2350, 214], HEAD],
  decor: [
    ...merlons(224, 416), ...merlons(480, 576), ...merlons(640, 736), ...merlons(1120, 1696), ...merlons(1824, 1920), ...merlons(2080, 2176), ...merlons(2528, 2592), ...merlons(3072, 3648),
    ['column_0', 70, 304, 3], ['armstand_1', 180, 304, 5], ['rack_0', 1060, 304, 4], ['crate_0', 1100, 304, 5], ['table_0', 2036, 304, 4], ['supper_0', 2036, 273, 5], ['armstand_0', 3040, 304, 4], ['barrel_0', 2920, 304, 5],
    ['barrel_0', 340, 304, 5], ['crate_0', 700, 304, 5], ['stonehead_0', 2296, 185, 7], ['gargoyle_0', 2424, 288, 5], ['skeleton_0', 2650, 304, 5],
  ],
  torches: [[40, 240], [1090, 240], [2062, 240], [3050, 240], [3780, 240]], candles: [],
  glows: [[420, 200, 260, 0xb89ae8, 1.7], [760, 200, 260, 0xb89ae8, 1.7], [1330, 200, 260, 0xb89ae8, 1.7], [1700, 170, 240, 0xffa070, 1.6], [2260, 200, 260, 0xb89ae8, 1.7], [2640, 200, 260, 0xc88ac8, 1.7], [3300, 200, 280, 0xc8a0d8, 1.9], [3600, 230, 200, 0xff9060, 1.4]],
  ghosts: [], kneel: [], ash: [224, 3700],
};
