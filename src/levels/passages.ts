import type { Beat } from '../entities/actor.ts';
import type { Puzzle, Rule, State } from '../puzzles/machine.ts';
import type { Gear } from './gear.ts';
import { carve, type Cut } from './map.ts';
import type { LevelDef } from './Room.ts';

/**
 * The rooms between the big rooms. Each is a stretch of castle to walk through, with a few small things in the way,
 * and somebody from years ago going the other way.
 */
type At = [x: number, y: number];
type Lines = [string, string, string];
export interface Part {
  id: string; x: number; /** The floor it stands on. */ y: number;
  /** burn: fire clears it. wall: two hammer blows. slab: stomp. ring: chain opens `gate`. lock: E opens `gate`. plate: weight holds `gate`. orb: lightning lowers the bridge.
   *  eye: light opens `gate`. wear: something to put on. salute: they let you through. duel: he doesn't. */
  kind: 'burn' | 'wall' | 'slab' | 'ring' | 'lock' | 'plate' | 'orb' | 'eye' | 'wear' | 'salute' | 'duel';
  gate?: At; frame?: string; /** Where to stand you up again afterwards. */ back: At; hint: Lines;
}
export interface Ghost { at: number; cast: { sheet: string; x: number; y: number; beats: Beat[]; ghost?: 'gold' | 'violet' }[] }
export interface Passage extends LevelDef {
  parts: Part[]; exit: { x: number; y: number }; enter: 'walk' | 'drop' | 'rise';
  /** Small wooden ledges: the middle of each, and its top. */
  ledges: At[]; /** Where one of the small things is, and which. */ keepsake?: At; which?: number;
  decor: [frame: string, x: number, y: number, depth?: number][]; torches: At[]; candles: At[]; glows: [x: number, y: number, r: number, color: number, k: number][];
  ghosts: Ghost[]; /** Empty suits that go down on one knee as you come by. */ kneel: At[];
  windows?: { x: number; y: number }[]; sun?: At; pool?: { from: number; to: number; y: number }; pit?: { from: number; to: number; back: At }; rain?: [number, number]; ash?: [number, number];
}

const flag = (id: string) => ({ [id]: true });
function rulesFor(parts: Part[], exit: { x: number; y: number }): Puzzle {
  const rules: Rule[] = parts.map((p, i) => ({ on: `do:${p.id}`, when: { [p.id]: false, ...(i ? flag(parts[i - 1].id) : {}) }, set: flag(p.id), emit: [p.id, 'save'] }));
  const all = Object.assign({}, ...parts.map((p) => flag(p.id)));
  rules.push({ on: 'escape', when: { ...all, out: false }, set: { out: true }, emit: ['level:complete', 'save'] });
  return {
    initial: { ...Object.fromEntries(parts.map((p) => [p.id, false])), out: false }, goal: { out: true }, rules,
    hints: [...parts.map((p) => ({ when: { [p.id]: false }, focus: [p.x, p.y - 24] as At, lines: p.hint })), { when: { out: false }, focus: [exit.x, exit.y - 24], lines: ['Nothing\'s in the way now.', 'Keep going.', 'The way out is at the far end.'] }],
  };
}
type Rough = Omit<Passage, 'map' | 'puzzle' | 'journal' | 'gear' | 'outfit'> & { size: [number, number]; cuts: Cut[]; has: Gear[]; on: string; /** What gets put on here, and by which part. */ then?: [part: string, outfit: string]; /** What you'd write down about it: a drawing of what you saw, and a line or two. */ saw: [when: string, sketch: string, scale: number, alt: string, ...lines: string[]] };
const make = ({ size, cuts, has, on, then, saw: [when, sketch, scale, alt, ...lines], ...p }: Rough): Passage => ({
  ...p, map: carve(...size, cuts), puzzle: rulesFor(p.parts, p.exit), journal: [{ when: (s) => !!s[when], page: 'left', entry: { sketch, scale, alt } }, ...lines.map((text) => ({ when: (s: State) => !!s[when], page: 'right' as const, entry: { text } }))], gear: () => has, outfit: (s: State) => (then && s[then[0]] ? then[1] : on),
});
const dressed = (outfit: string, ...held: string[]) => held.map((h) => `${outfit}_${h}`);

const drains = make({
  saw: ['lock', 'sk_coat', 1.6, 'A man of light leaving his coat in a laundry tub', 'A man made of light took his coat off and left it in the laundry.', 'It fits me.'],
  n: 11, key: 'Drains', name: 'The Drains', tiles: 'dungeon', ambient: 0x323a5e, size: [104, 26], start: [80, 352], enter: 'drop', which: 0,
  cuts: [[2, 22, 6, 22], [3, 7, 2, 6], [22, 30, 18, 22], [30, 44, 10, 22], [44, 60, 8, 19], [60, 66, 15, 19], [66, 82, 2, 19], [82, 102, 3, 9]],
  has: ['chain'], carry: (s) => (s.coat && !s.lock ? 8 : undefined), on: 'prisoner', then: ['coat', 'jerkin'], sheets: ['prisoner', 'jerkin_none'],
  parts: [
    { id: 'ring', kind: 'ring', x: 290, y: 276, gate: [456, 352], back: [410, 352], hint: ['There\'s a ring on the wall.', 'It\'s too high to reach by hand.', 'Throw the chain at the ring and pull.'] },
    { id: 'coat', kind: 'wear', x: 820, y: 304, frame: 'bin', back: [760, 304], hint: ['He left something in that tub.', 'It\'s warmer than what you\'re wearing.', 'Press E at the laundry tub.'] },
    { id: 'lock', kind: 'lock', x: 978, y: 304, gate: [1000, 304], back: [960, 304], hint: ['A locked gate.', 'There was something heavy in the coat pocket.', 'Press E at the gate.'] },
  ],
  exit: { x: 1588, y: 144 }, ledges: [[680, 328], [1110, 268], [1180, 232], [1250, 196], [1284, 162], [1092, 198]], keepsake: [1084, 198],
  decor: [['kingstat_2', 178, 352, 4], ['stonehead_0', 236, 353, 6], ['heap_0', 128, 353, 6], ['heap_0', 318, 353, 4], ['drain_0', 60, 200, 4], ['barrel_0', 520, 352], ['crate_0', 610, 352], ['crate_0', 632, 352], ['heap_0', 560, 353, 4], ['pegs_1', 760, 262, 4], ['bucket_0', 884, 304], ['barrel_0', 726, 304, 4], ['vine_0', 390, 326, 8], ['vine_1', 1070, 130, 8], ['window_1', 1180, 110, 3], ['barrel_0', 1290, 304], ['crate_0', 1262, 304]],
  torches: [[500, 300], [900, 254], [1420, 100]], candles: [], glows: [[82, 120, 200, 0xaecbff, 2.6], [1180, 90, 190, 0xaecbff, 2.2], [820, 270, 90, 0xffe0b0, 1.2], [1588, 120, 110, 0xffd9a0, 1.3]],
  ghosts: [{ at: 600, cast: [{ sheet: 'jerkin_none', x: 948, y: 304, beats: [{ go: 846, speed: 46 }, { pose: ['reach', 2], for: 0.9 }, { wear: 'prisoner', pose: ['reach', 3], for: 0.7 }, { for: 0.8 }, { go: 720, speed: 40 }] }] }], kneel: [],
});

const stairs = make({
  saw: ['web2', 'sk_child', 1.6, 'The same man sending a child back up the stairs', 'There\'s a child following him. He sent them back up.', 'They didn\'t want to go.'],
  n: 12, key: 'Stairs', name: 'The Guard Stairs', tiles: 'dungeon', ambient: 0x2c3052, size: [112, 26], start: [70, 352], enter: 'walk', which: 1,
  cuts: [[2, 24, 11, 22], [24, 27, 14, 22], [27, 56, 5, 22], [56, 60, 10, 14], [60, 84, 4, 14], [84, 87, 6, 14], [87, 110, 4, 14]],
  has: ['chain', 'lantern'], on: 'jerkin', sheets: [...dressed('jerkin', 'none', 'lantern')],
  parts: [
    { id: 'web', kind: 'burn', x: 408, y: 352, frame: 'webwall', back: [452, 352], hint: ['Webs, floor to ceiling.', 'They\'ll burn.', 'Hold the lantern and use it on the web.'] },
    { id: 'ring', kind: 'ring', x: 850, y: 150, gate: [928, 224], back: [900, 224], hint: ['A ring up by the top of the stairs.', 'Get close enough for the chain.', 'Climb the ledges, then hook the ring and pull.'] },
    { id: 'web2', kind: 'burn', x: 1368, y: 224, frame: 'webwall', back: [1412, 224], hint: ['More webs.', 'Same as before.', 'Burn the web with the lantern.'] },
  ],
  exit: { x: 1716, y: 224 }, ledges: [[700, 316], [770, 284], [840, 252], [612, 282]], keepsake: [606, 282],
  decor: [['bed_0', 130, 352], ['bed_0', 220, 352], ['chest_0', 300, 352], ['rack_0', 350, 352, 4], ['pegs_1', 170, 292, 4], ['kingstat_1', 520, 352, 3], ['table_0', 600, 352], ['supper_0', 600, 321, 6], ['barrel_0', 660, 352], ['armstand_0', 860, 352], ['armstand_1', 824, 352, 4], ['skeleton_0', 760, 352], ['kingstat_1', 1100, 224, 3], ['rack_0', 1240, 224], ['stonehead_0', 1052, 225, 6], ['bookcase_0', 1500, 224, 3], ['chair_0', 1580, 224], ['crate_0', 1460, 224]],
  torches: [[260, 296], [560, 260], [980, 170], [1640, 170]], candles: [[1180, 224]], glows: [[520, 180, 160, 0x9ab8ff, 1.4], [1716, 200, 110, 0x8ad8e0, 1.2]],
  ghosts: [{ at: 962, cast: [{ sheet: 'jerkin_lantern', x: 1330, y: 224, beats: [{ go: 1150, speed: 44 }, { for: 1, face: 1 }, { go: 990, speed: 44 }] }, { sheet: 'child', x: 1338, y: 224, beats: [{ for: 1.8, face: -1 }, { go: 1240, speed: 70 }, { pose: 'up', for: 1.8, face: -1 }, { for: 1.4 }] }] }], kneel: [],
});

const well = make({
  saw: ['roots', 'sk_pool', 1.6, 'You by a pool, and in the water, you with a crown on', 'I looked in the water. It was me.', 'I\'m not wearing a crown. It was.'],
  n: 13, key: 'WellHouse', name: 'The Well House', tiles: 'cistern', ambient: 0x263c58, size: [112, 28], start: [92, 208], enter: 'rise', which: 2,
  cuts: [[2, 26, 4, 13], [20, 23, 13, 24], [13, 60, 16, 24], [60, 64, 20, 24], [64, 84, 3, 24], [84, 98, 5, 13], [98, 102, 9, 13], [102, 110, 5, 13]],
  has: ['chain', 'lantern'], on: 'studded', sheets: [...dressed('studded', 'none', 'lantern'), 'hollow'], boots: () => true,
  parts: [
    { id: 'slab', kind: 'slab', x: 344, y: 208, back: [300, 384], hint: ['There\'s no door up here.', 'The floor sounds hollow on the right.', 'Jump, then press S in the air to stomp through the cracked floor.'] },
    { id: 'roots', kind: 'burn', x: 992, y: 384, frame: 'roots', back: [1050, 384], hint: ['Roots, right across the tunnel.', 'They\'re dry enough.', 'Burn the roots with the lantern.'] },
    { id: 'ring', kind: 'ring', x: 1490, y: 134, gate: [1600, 208], back: [1560, 208], hint: ['One more gate.', 'Same kind of ring.', 'Hook the ring with the chain and pull.'] },
  ],
  exit: { x: 1740, y: 208 }, ledges: [[1080, 348], [1150, 314], [1220, 280], [1294, 244]], keepsake: [236, 384],
  decor: [['well_0', 62, 208, 12], ['bucket_0', 130, 208], ['window_1', 210, 150, 3], ['barrel_0', 270, 208], ['vine_0', 330, 116, 8], ['vine_1', 560, 308, 8], ['kingstat_1', 470, 384, 3], ['vine_0', 880, 308, 8], ['barrel_0', 400, 384], ['crate_0', 880, 384], ['skeleton_0', 930, 384], ['vine_1', 1180, 100, 8], ['heap_0', 1300, 385, 4], ['grave_0', 1360, 208], ['pipe_0', 1420, 110, 4], ['crate_0', 1680, 208]],
  torches: [[1140, 330], [1400, 150], [1680, 150]], candles: [[590, 384], [850, 384]], glows: [[210, 130, 170, 0x9ad8ff, 2], [344, 260, 90, 0x7ab8c8, 0.8], [720, 350, 130, 0x8a60d0, 1.2], [1740, 180, 110, 0xff9a50, 1.4]],
  ghosts: [{ at: 520, cast: [{ sheet: 'studded_none', x: 950, y: 384, beats: [{ go: 818, speed: 42 }, { pose: 'kneel', for: 0.5 }, { pose: ['kneel', 3], for: 2.2 }, { pose: ['kneel', 0], for: 0.4 }, { for: 0.5 }, { go: 470, speed: 50 }] }] }],
  kneel: [], pool: { from: 640, to: 800, y: 384 },
});

const armoury = make({
  saw: ['mail', 'sk_kneel', 1.6, 'A dead knight on one knee, holding out a mail shirt', 'He\'d been on one knee for years, holding it out.', 'The others salute when I walk past in it.'],
  n: 14, key: 'Armoury', name: 'The Armoury', tiles: 'forge', ambient: 0x44303c, size: [122, 17], start: [70, 224], enter: 'walk', which: 3,
  cuts: [[2, 20, 5, 14], [20, 23, 8, 14], [23, 54, 3, 14], [54, 58, 10, 14], [58, 88, 3, 14], [88, 91, 8, 14], [91, 120, 3, 14]],
  has: ['chain', 'lantern', 'hammer'], on: 'studded', then: ['mail', 'mail'], sheets: [...dressed('studded', 'none', 'lantern', 'hammer'), ...dressed('mail', 'none', 'lantern', 'hammer'), 'empty'], boots: () => true,
  parts: [
    { id: 'wall', kind: 'wall', x: 344, y: 224, back: [390, 224], hint: ['Part of the roof came down here.', 'It\'s only loose stone.', 'Hit the cracked wall with the hammer.'] },
    { id: 'mail', kind: 'wear', x: 652, y: 224, frame: 'kneeler', back: [690, 224], hint: ['Someone\'s still on his knees in there.', 'He\'s holding something out.', 'Press E to take the mail shirt.'] },
    { id: 'salute', kind: 'salute', x: 800, y: 224, gate: [896, 224], back: [850, 224], hint: ['They\'re looking at what you\'re wearing.', 'They know it.', 'Walk up to them in the mail.'] },
    { id: 'wall2', kind: 'wall', x: 1432, y: 224, back: [1480, 224], hint: ['Another cave-in.', 'Hammer.', 'Hit the cracked wall twice.'] },
  ],
  exit: { x: 1896, y: 224 }, ledges: [[1130, 190], [1196, 156]], keepsake: [1200, 156],
  decor: [['crate_0', 150, 224], ['barrel_0', 176, 224], ['tools_0', 240, 160, 4], ['armstand_0', 430, 224, 4], ['armstand_0', 470, 224, 4], ['armstand_1', 510, 224, 4], ['armstand_0', 550, 224, 4], ['rack_0', 590, 224, 3], ['kingstat_1', 740, 224, 3], ['rack_0', 1000, 224, 4], ['armstand_1', 1070, 224, 4], ['suit_0', 1300, 224, 4], ['rack_0', 1370, 224, 4], ['bookcase_0', 1560, 224, 3], ['bookcase_0', 1640, 224, 3], ['crate_0', 1520, 224], ['kingstat_1', 1760, 224, 3], ['stonehead_0', 1804, 225, 6]],
  torches: [[90, 150], [660, 134], [960, 140], [1500, 140], [1850, 150]], candles: [[1700, 224]], glows: [[652, 190, 100, 0xffe0b0, 1.4], [1160, 90, 190, 0xffb070, 1.2], [1896, 200, 110, 0xe0b0ff, 1.2]],
  ghosts: [{ at: 440, cast: [{ sheet: 'mail_none', x: 860, y: 224, beats: [{ go: 690, speed: 48 }, { pose: ['reach', 2], for: 0.8, face: -1 }, { wear: 'studded_none', pose: ['reach', 3], for: 0.8 }, { for: 0.8 }, { go: 420, speed: 48 }] }] }],
  kneel: [[800, 224], [850, 224], [1040, 224], [1240, 224], [1330, 224]],
});

const court = make({
  saw: ['duel', 'sk_storm', 1.6, 'The Storm Knight on one knee in front of you', 'The knight had orders to let nobody through.', 'Then they knelt, and gave me the plate. They knew who I was before I did.'],
  n: 15, key: 'Court', name: 'The Rain Court', tiles: 'chapel', ambient: 0x36426a, size: [124, 17], start: [70, 224], enter: 'walk', which: 4, sky: 'storm',
  cuts: [[2, 30, 4, 14], [30, 34, 10, 14], [34, 96, 0, 14, ' '], [96, 100, 10, 14], [100, 122, 4, 14]],
  has: ['chain', 'lantern', 'hammer', 'gauntlet'], on: 'runed', then: ['duel', 'plate'], sheets: [...dressed('runed', 'none', 'lantern', 'hammer'), ...dressed('plate', 'none', 'lantern', 'hammer'), 'storm'], boots: () => true,
  parts: [
    { id: 'plate', kind: 'plate', x: 150, y: 224, gate: [512, 224], back: [580, 224], hint: ['A plate here, a gate over there.', 'It shuts before you can get to it. Somebody else could stand here.', 'Record yourself standing on the plate with the gauntlet, then walk through.'] },
    { id: 'duel', kind: 'duel', x: 1120, y: 224, gate: [1568, 224], back: [1300, 224], hint: ['His armour turns the hammer.', 'When he comes down, his spear sticks in the ground.', 'Jump the sparks, then hit him with the hammer while he pulls the spear out. He\'ll leap at an echo, too.'] },
  ],
  exit: { x: 1930, y: 224 }, ledges: [[380, 190], [440, 156]], keepsake: [446, 156],
  decor: [['column_0', 90, 224, 3], ['column_0', 250, 224, 3], ['crate_0', 300, 224], ['barrel_0', 324, 224], ['gargoyle_0', 600, 224, 4], ['tree_0', 720, 224, 2], ['grave_0', 830, 224, 4], ['grave_0', 880, 224, 4], ['kingstat_1', 1010, 224, 3], ['kingstat_1', 1230, 224, 3], ['grave_0', 1320, 224, 4], ['tree_0', 1400, 224, 2], ['gargoyle_0', 1500, 224, 4], ['column_0', 1660, 224, 3], ['pew_0', 1740, 224], ['pew_0', 1810, 224], ['column_0', 1870, 224, 3]],
  torches: [[210, 150], [420, 130]], candles: [[1700, 224], [1780, 224]], glows: [[720, 150, 190, 0x8aa8e8, 1.5], [1120, 130, 260, 0x9ab8ff, 1.9], [1400, 150, 190, 0x8aa8e8, 1.5], [1930, 200, 110, 0xaecbff, 1.3]],
  ghosts: [], kneel: [], rain: [544, 1536],
});

const walk = make({
  saw: ['out', 'sk_goodbye', 1.6, 'The man of light kneeling to say goodbye to the child', 'He said goodbye to the child up here. The town was already burning.', 'I know how he felt. I don\'t know how I know.'],
  n: 16, key: 'HighWalk', name: 'The High Walk', tiles: 'keep', ambient: 0x4a4674, size: [128, 17], start: [70, 224], enter: 'walk', which: 5, sky: 'high',
  cuts: [[2, 16, 4, 14], [16, 60, 0, 14, ' '], [36, 44, 14, 17, ' '], [60, 72, 5, 14], [72, 75, 8, 14], [75, 118, 0, 14, ' '], [84, 98, 12, 14, '#'], [89, 98, 10, 12, '#'], [118, 126, 6, 14]],
  has: ['chain', 'lantern', 'hammer', 'gauntlet', 'spear'], on: 'plate', sheets: [...dressed('plate', 'none', 'lantern', 'hammer', 'spear')], boots: () => true,
  parts: [
    { id: 'orb', kind: 'orb', x: 520, y: 224, back: [740, 224], hint: ['It\'s a long way down.', 'The bridge is wired to that brass ball.', 'Hit the ball with the spear.'] },
    { id: 'wall', kind: 'wall', x: 1176, y: 224, back: [1220, 224], hint: ['This tower\'s seen better days.', 'So has the wall.', 'Hit the cracked wall with the hammer.'] },
  ],
  exit: { x: 1990, y: 224 }, ledges: [[1020, 188], [1084, 154]], keepsake: [1090, 154],
  decor: [['column_0', 120, 224, 3], ['armstand_1', 180, 224], ['merlon_0', 300, 225, 4], ['merlon_0', 364, 225, 4], ['gargoyle_0', 440, 224, 4], ['merlon_0', 544, 225, 4], ['merlon_0', 736, 225, 4], ['merlon_0', 800, 225, 4], ['gargoyle_0', 880, 224, 4], ['bookcase_0', 980, 224, 3], ['crate_0', 1120, 224], ['merlon_0', 1232, 225, 4], ['merlon_0', 1296, 225, 4], ['gargoyle_0', 1390, 192, 4], ['merlon_0', 1460, 161, 4], ['merlon_0', 1530, 161, 4], ['merlon_0', 1610, 225, 4], ['merlon_0', 1674, 225, 4], ['merlon_0', 1738, 225, 4], ['merlon_0', 1802, 225, 4]],
  torches: [[220, 150], [1010, 130], [1950, 170]], candles: [], glows: [[360, 120, 260, 0xb89ae8, 1.7], [820, 120, 260, 0xb89ae8, 1.7], [1340, 110, 260, 0xb89ae8, 1.7], [1700, 110, 260, 0xc8a0d8, 1.9], [1990, 200, 100, 0xffe0a0, 1.2]],
  ghosts: [{ at: 1500, cast: [{ sheet: 'plate_spear', x: 1712, y: 224, beats: [{ for: 2.6, face: 1 }, { for: 0.6, face: 1 }, { pose: 'kneel', for: 0.5, face: 1 }, { pose: ['kneel', 3], for: 2.4 }, { pose: ['kneel', 0], for: 0.3 }, { for: 0.5, face: -1 }, { go: 1590, speed: 40 }] }, { sheet: 'child', x: 1800, y: 224, beats: [{ go: 1740, speed: 80 }, { pose: 'up', for: 2.2, face: -1 }, { for: 2.4 }, { go: 1690, speed: 60 }, { pose: 'up', for: 1.6, face: -1 }, { for: 1.2 }] }] }],
  kneel: [], pit: { from: 576, to: 704, back: [540, 224] }, ash: [256, 1888],
});

const gallery = make({
  saw: ['out', 'sk_crown', 2.4, 'A crown', 'Six windows, one story. A man finds a crown, and then the crown finds him.', 'In the last one he\'s in my cell.'],
  n: 17, key: 'Gallery', name: 'The Long Gallery', tiles: 'throne', ambient: 0x3a3258, size: [150, 17], start: [70, 224], enter: 'walk', which: 6,
  cuts: [[2, 24, 2, 14], [24, 28, 10, 14], [28, 134, 2, 14], [134, 138, 10, 14], [138, 148, 4, 14]],
  has: ['chain', 'lantern', 'hammer', 'gauntlet', 'spear', 'shield'], on: 'aegis', sheets: [...dressed('aegis', 'none', 'lantern', 'hammer', 'spear', 'shield'), 'empty'], boots: () => true,
  parts: [
    { id: 'eye', kind: 'eye', x: 330, y: 92, gate: [416, 224], back: [470, 224], hint: ['A dark crystal over the gate.', 'There\'s light coming in, just not where it\'s needed.', 'Stand in the sunbeam and aim the shield at the crystal.'] },
  ],
  exit: { x: 2330, y: 224 }, ledges: [], keepsake: [1790, 224], sun: [150, 34],
  decor: [['column_0', 90, 224, 3], ['kingstat_0', 270, 224, 3], ['banner_0', 210, 126, 3], ['column_0', 500, 224, 3], ...[0, 1, 2, 3, 4].map((i): [string, number, number, number] => ['column_0', 695 + i * 210, 224, 3]), ['column_0', 1760, 224, 3], ['kingstat_1', 1900, 224, 3], ['banner_0', 2000, 126, 3], ['column_0', 2090, 224, 3], ['kingstat_1', 2250, 224, 3]],
  torches: [], candles: [[230, 224], [545, 224], [1840, 224], [2050, 224]], glows: [[150, 90, 150, 0xffe6ae, 1.8], [2330, 200, 120, 0xc8a0ff, 1.4]],
  ghosts: [{ at: 1700, cast: [{ sheet: 'aegis_none', x: 2110, y: 224, beats: [{ go: 1960, speed: 44 }, { for: 1.6, face: 1 }, { go: 1720, speed: 44 }] }] }],
  kneel: [[640, 224], [750, 224], [1060, 224], [1170, 224], [1480, 224], [1590, 224], [1950, 224], [2040, 224]], windows: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 590 + i * 210, y: 160 })),
});

export const PASSAGES = [drains, stairs, well, armoury, court, walk, gallery];
/** The floor of the courtyard, and how far the fight can range. */
export const DUEL = { floor: 224, left: 572, right: 1510, home: 1120, begin: 800, hits: 4 };
