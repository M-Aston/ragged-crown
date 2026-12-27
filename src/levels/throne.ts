import type { Puzzle, Rule } from '../puzzles/machine.ts';
import type { LevelDef } from './Room.ts';

/** Level 8: The Throne. Four seals that each need two things at once, then his sword to put back together, then the king. */
const W = 132, FLOOR = 224;
const row = (y: number) => { const r = '##' + '.'.repeat(W - 4) + '##'; return y < 8 ? r.slice(0, 56) + '#' + r.slice(57, 71) + '#' + r.slice(72) : r; };

export const LAYOUT = {
  map: [...Array(2).fill('#'.repeat(W)), ...Array.from({ length: 12 }, (_, i) => row(i + 2)), ...Array(3).fill('#'.repeat(W))] as string[],
  floor: FLOOR,
  clasp: { x: 130, y: 172 }, orbs: [230, 560], pedal: 640, ring: { x: 720, y: 164 }, curtain: 836, sun: { x: 836, y: 100 }, eye: { x: 766, y: 54 },
  tablets: [{ x: 130, y: 122 }, { x: 395, y: 134 }, { x: 660, y: 116 }, { x: 766, y: 116 }], doors: 904,
  /** His sword on its slab, the armour beside it, and the door that won't open until both are yours. */
  slab: 1000, altar: 1088, inner: 1144, back: 1156, start: 1710, throne: 1940, crown: 1600, edge: 2060,
};
export const SEALS = ['clasp', 'orbs', 'ring', 'light'] as const;

const done = (k: string): Rule['set'] => ({ [k]: true });
export const PUZZLE: Puzzle = {
  initial: { hot: false, blows: 0, clasp: false, q0: false, q1: false, orbs: false, lifted: false, ring: false, curtain: false, light: false, doors: false, fire: false, joined: false, weld: 0, spark: false, dawn: false, fight: false, king: false, crack: 0, end: '', out: false },
  goal: { out: true },
  rules: [
    { on: 'burn:clasp', when: { clasp: false, hot: false }, set: { hot: true }, emit: ['hot'] },
    { on: 'cooled', when: { hot: true }, set: { hot: false }, emit: ['cold'] },
    { on: 'hit:clasp', when: { hot: true, clasp: false, blows: 0 }, set: { blows: 1 }, emit: ['bent'] },
    { on: 'hit:clasp', when: { hot: true, clasp: false, blows: 1 }, set: { blows: 2, hot: false, ...done('clasp') }, emit: ['seal:0', 'save'] },
    ...[0, 1].flatMap((i): Rule[] => [{ on: `zap:${i}`, when: { orbs: false, [`q${i}`]: false }, set: { [`q${i}`]: true }, emit: [`charged:${i}`] }, { on: `fade:${i}`, when: { [`q${i}`]: true, orbs: false }, set: { [`q${i}`]: false }, emit: [`faded:${i}`] }]),
    { on: '*', when: { q0: true, q1: true, orbs: false }, set: { q0: false, q1: false, ...done('orbs') }, emit: ['seal:1', 'save'] },
    { on: 'stomp', when: { ring: false, lifted: false }, set: { lifted: true }, emit: ['lifted'] },
    { on: 'shut', when: { lifted: true, ring: false }, set: { lifted: false }, emit: ['shut'] },
    { on: 'pull:ring', when: { lifted: true, ring: false }, set: done('ring'), emit: ['seal:2', 'save'] },
    { on: 'burn:curtain', when: { curtain: false }, set: { curtain: true }, emit: ['curtain', 'save'] },
    { on: 'light:eye', when: { curtain: true, light: false }, set: done('light'), emit: ['seal:3', 'save'] },
    { on: '*', when: { clasp: true, orbs: true, ring: true, light: true, doors: false }, set: { doors: true }, emit: ['doors', 'save'] },
    { on: 'burn:sword', when: { doors: true, dawn: false, fire: false }, set: { fire: true }, emit: ['fire', 'save'] },
    { on: 'pull:tip', when: { fire: true, dawn: false, joined: false }, set: { joined: true }, emit: ['joined', 'save'] },
    { on: 'hit:sword', when: { joined: true, dawn: false, weld: { lt: 2 } }, add: { weld: 1 }, emit: ['weld', 'save'] },
    { on: 'hit:sword', when: { joined: true, dawn: false, weld: 2 }, set: { weld: 3 }, emit: ['weld', 'whole', 'save'] },
    { on: 'zap:sword', when: { weld: 3, dawn: false, spark: false }, set: { spark: true }, emit: ['spark', 'save'] },
    { on: 'take:dawn', when: { spark: true, dawn: false }, set: { dawn: true }, emit: ['dawn', 'save'] },
    { on: 'begin', when: { dawn: true, fight: false, king: false }, set: { fight: true }, emit: ['fight'] },
    { on: 'downed', when: { fight: true }, set: { fight: false }, emit: ['downed'] },
    { on: 'fallen', when: { fight: true }, set: { fight: false, king: true }, emit: ['fallen', 'save'] },
    { on: 'hit:crown', when: { king: true, out: false, crack: { lt: 2 } }, add: { crack: 1 }, emit: ['cracked'] },
    { on: 'hit:crown', when: { king: true, out: false }, set: { crack: 3, end: 'broke', out: true }, emit: ['ending:broke'] },
    { on: 'wear:crown', when: { king: true, out: false }, set: { end: 'wore', out: true }, emit: ['ending:wore'] },
  ],
  hints: [
    { when: { clasp: false }, focus: [130, 172], lines: ['The first seal is an iron clasp.', 'The tablet shows a lantern and a hammer.', 'Heat the clasp with the lantern, then hit it twice with the hammer before it cools.'] },
    { when: { orbs: false }, focus: [395, 180], lines: ['Two brass balls, a long way apart.', 'They lose their charge in about a second. The tablet shows the gauntlet and the spear.', 'Record yourself hitting one ball with the spear. Then hit the other when your echo does.'] },
    { when: { ring: false }, focus: [680, 180], lines: ['There\'s a ring behind that shutter.', 'The pedal lifts the shutter for a few seconds. It needs a heavy boot.', 'Jump and press S to stomp on the pedal, then pull the ring with the chain.'] },
    { when: { light: false }, focus: [766, 54], lines: ['A dark crystal, and a curtain.', 'There\'s sun behind the curtain.', 'Burn the curtain, stand in the light and aim the shield at the crystal.'] },
    { when: { doors: true, fire: false, dawn: false }, focus: [1000, 180], lines: ['His sword, in two pieces.', 'The tablet over it shows four things you\'re carrying, in order.', 'Heat the broken blade with the lantern.'] },
    { when: { fire: true, joined: false, dawn: false }, focus: [1030, 180], lines: ['It\'s hot enough to work.', 'The chain\'s next on the tablet.', 'Stand on the hilt\'s side and pull the tip in with the chain.'] },
    { when: { joined: true, weld: { lt: 3 }, dawn: false }, focus: [1000, 180], lines: ['The two halves are touching.', 'The hammer\'s next.', 'Hit the blade three times with the hammer.'] },
    { when: { weld: 3, spark: false, dawn: false }, focus: [1000, 180], lines: ['It\'s whole. It\'s only steel, though.', 'One picture left on the tablet.', 'Hit the blade with lightning from the spear.'] },
    { when: { dawn: false }, focus: [1000, 180], lines: ['It\'s awake.', 'It\'s yours. It always was.', 'Press E at the slab.'] },
    { when: { king: false }, focus: [1700, 170], lines: ['Each of his attacks starts its own way. Watch his sword.', 'Jump the charge and the shockwaves. Knock the bolts back. Stand between the spikes. If he vanishes, run.', 'He\'s open after every attack. Hold the button for a big swing, and let go when he stops.'] },
    { when: { out: false }, focus: [1600, 210], lines: ['The crown\'s still talking.', 'You can put it on. You don\'t have to.', 'Hold E to put it on, or hit it with the sword until it breaks.'] },
  ],
};

export const LEVEL: LevelDef = {
  n: 8, key: 'Throne', name: 'The Throne', tiles: 'throne', map: LAYOUT.map, ambient: 0x4a4068, start: [66, FLOOR], puzzle: PUZZLE,
  gear: (s) => (s.dawn ? ['sword'] : ['chain', 'lantern', 'hammer', 'gauntlet', 'spear', 'shield']), outfit: (s) => (s.dawn ? 'dawn' : 'aegis'),
  sheets: ['aegis_none', 'aegis_lantern', 'aegis_hammer', 'aegis_spear', 'aegis_shield', 'dawn', 'hollow', 'plate_none', 'mail_none', 'prisoner', 'empty', 'guard'], boots: () => true,
  journal: [
    { when: () => true, page: 'left', entry: { text: 'Four seals. Each one wants two things at once.' } },
    { when: (s) => !!s.doors, page: 'left', entry: { sketch: 'sk_sword', scale: 1.5, alt: 'A sword in two pieces on a stone slab' } },
    { when: (s) => !!s.doors, page: 'left', entry: { text: 'My sword. I think I\'m the one who broke it.' } },
    { when: (s) => !!s.dawn, page: 'right', entry: { text: 'Everything I carried up here went into it.' } },
    { when: (s) => !!s.dawn, page: 'right', entry: { text: 'All of the armour fits. Of course it does.' } },
    { when: (s) => !!s.king, page: 'right', entry: { text: 'It was only ever wearing me.' } },
  ],
};
