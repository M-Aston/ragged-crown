/**
 * The music for the great fights: the Storm Knight's, the Captain's and the king's. A choir, low brass, strings and war drums, written out in bars.
 * His has no tune you could whistle: it's low, slow and minor, and most of it is the space between blows, so each of his attacks can be heard over it.
 * All of it is built from the king's six notes, D F A G E D, which you've been hearing since the first ghost.
 */
export type Note = [at: number, freq: number, long: number];
export interface Part {
  bars: number;
  /** One chord to the bar, lowest note first. */
  chords: number[][];
  /** Sixteen to the bar. K war drum, T tom, S snare, A anvil, r a soft roll, h tick. Capitals are loud. */
  drums?: string;
  /** Which note of the chord the strings play on each sixteenth. '.' is a rest, and an octave up is 4 to 7. */
  strings?: string;
  brass?: Note[]; bell?: Note[];
  /** How loud the choir is, 0 to 1. */
  choir?: number; organ?: number;
  /** A cymbal on the first beat, and a rush up to the end. */
  crash?: boolean; rise?: boolean;
  /** Everything stops after this many sixteenths of the bar. */
  cut?: number;
}
export interface Score { bpm: number; parts: Part[]; loop: boolean; /** How loud the whole thing sits, 1 if it isn't said. */ vol?: number; /** Where the repeat goes back to. */ from?: number }

const N: Record<string, number> = { C: -9, 'C#': -8, D: -7, Eb: -6, E: -5, F: -4, 'F#': -3, G: -2, Ab: -1, A: 0, Bb: 1, B: 2 };
/** 'D4' to hertz. */
export const hz = (n: string) => 440 * 2 ** ((N[n.slice(0, -1)] + (Number(n.slice(-1)) - 4) * 12) / 12);
const chord = (s: string) => s.split(' ').map(hz);
const tune = (s: string, up = 0): Note[] => { let at = 0; return s.split(' ').flatMap((q) => { const [n, l] = q.split(':'), long = Number(l), t = at; at += long; return n === '-' ? [] : [[t, hz(n) * 2 ** (up / 12), long] as Note]; }); };

const Dm = chord('D2 A3 D4 F4'), Gm = chord('G2 Bb3 D4 G4'), A = chord('A1 A3 C#4 E4'), Bb = chord('Bb1 Bb3 D4 F4'), Eb = chord('Eb2 Bb3 Eb4 G4'), C = chord('C2 G3 C4 E4'), Asus = chord('A1 A3 D4 E4');

const RUN = '0123454301234543';

/** While he's still sitting down. Four bars, and the last one ends in silence. */
const wake: Score = {
  bpm: 84, loop: false, vol: 0.8, parts: [
    { bars: 1, chords: [Dm], organ: 0.35, drums: 'K..k............', bell: tune('D5:8 F5:8') },
    { bars: 1, chords: [Dm], organ: 0.6, choir: 0.25, drums: 'K..k....K..k....', bell: tune('A5:8 G5:8') },
    { bars: 1, chords: [Eb], organ: 0.8, choir: 0.65, drums: 'K..kK..kK..kK.kk', bell: tune('E5:8 D5:8'), brass: tune('Eb2:16') },
    { bars: 1, chords: [Asus], organ: 1, choir: 1, drums: 'KrrrTrrrKTKTK...', brass: tune('A1:12'), rise: true, cut: 12.5 },
  ],
};

/** Everything in his piece sits low, and there isn't a major chord in it. The flat second (Eb over D) is the sound of the crown. */
const low = chord('D2 D3 F3 A3'), flat = chord('Eb2 D3 F#3 Bb3'), dim = chord('C#2 C#3 E3 G3'), pit = chord('Ab1 D3 F3 Ab3'), minor = chord('Bb1 C#3 F3 Bb3'), sour = chord('A1 A2 E3 Bb3');
/** One blow, and then you listen to it die away. */
const weight: Part = { bars: 4, chords: [low, low, flat, low], drums: 'K...........k...', choir: 0.3, crash: true, brass: tune('D2:12 -:4 -:16 Eb2:12 -:4 D2:16') };
/** Something walking towards you. */
const tread: Part = { bars: 4, chords: [low, pit, low, dim], drums: 'K.....k.K.......', strings: '0..0..0.........', choir: 0.35, brass: tune('D2:6 F2:6 -:4 Ab2:8 G2:8 D2:6 F2:6 -:4 E2:8 C#2:8') };
/** The choir on its own, over a heartbeat. */
const hollow: Part = { bars: 4, chords: [low, flat, pit, sour], drums: 'k..k............', choir: 0.75, organ: 0.25 };
const closing: Part = { bars: 4, chords: [low, flat, dim, sour], drums: 'K..kK...A.......', strings: '0.0.0.0.0.0.0.0.', choir: 0.45, brass: tune('D2:4 -:4 D2:4 -:4 Eb2:4 -:4 Eb2:4 -:4 E2:4 G2:4 Bb2:8 A2:16'), rise: true };
const king: Score = { bpm: 92, loop: true, vol: 0.62, parts: [weight, tread, hollow, { ...tread, strings: '0..0..0.0..0..1.', drums: 'K.....k.K...k.kk' }, closing] };

/** Once he's lost his temper. The same steps, but running, with iron in them. */
const hunt: Part = { bars: 4, chords: [low, low, flat, dim], drums: 'K..kK.k.A..kK...', strings: '0.00.00.0.00.01.', choir: 0.4, crash: true, brass: tune('D2:3 D2:3 D2:2 -:8 D2:3 F2:3 Eb2:2 -:8 Eb2:3 Eb2:3 Eb2:2 -:8 E2:4 G2:4 C#2:8') };
const drag: Part = { bars: 4, chords: [pit, pit, minor, sour], drums: 'K.......A.......', strings: '0..0..0..0..0.0.', choir: 0.8, brass: tune('Ab2:16 F2:8 Ab2:8 Bb2:12 C#3:4 A2:16') };
const break_: Part = { bars: 2, chords: [low, flat], drums: 'K...............', choir: 0.6, organ: 0.35 };
const king2: Score = { bpm: 116, loop: true, vol: 0.66, parts: [hunt, drag, { ...hunt, strings: '0100010001000121', choir: 0.6 }, break_, { ...closing, drums: 'K.kKk.kKA.kKk.KK', choir: 0.7 }] };

/** The knight getting up: one bar of iron and thunder, one bar of everything arriving. Ends on the beat his own piece starts on. */
const arise: Score = {
  bpm: 100, loop: false, parts: [
    { bars: 1, chords: [Dm], organ: 0.6, crash: true, drums: 'A.......K..kK..k', brass: tune('D2:14') },
    { bars: 1, chords: [Asus], organ: 0.5, choir: 0.7, drums: 'A..kK.k.KrKrTTTT', brass: tune('D3:3 F3:3 A3:2 C#4:7'), rise: true },
  ],
};

/** His fight. Hooves and iron: an anvil where the king has a choir. */
const RIDE = 'K.rrS.rrK.KrS.TT', HOOVES = '0.010.010.010.12';
const charge: Part = { bars: 4, chords: [Dm, Dm, Bb, C], drums: RIDE, strings: HOOVES, crash: true, brass: tune('D3:4 F3:4 A3:4 G3:4 E3:4 D3:4 E3:4 F3:4 Bb3:8 A3:8 G3:8 E3:8') };
const lance: Part = { bars: 4, chords: [Dm, Bb, Gm, A], drums: RIDE, strings: RUN, choir: 0.35, brass: tune('D4:6 -:2 C4:4 A3:4 Bb3:8 G3:8 F3:8 G3:8 A3:6 C#4:6 E4:4') };
const iron: Part = { bars: 4, chords: [Dm, Dm, Eb, A], drums: 'A..kK...A..kK.kk', strings: '0...0...0...0.0.', choir: 0.5, bell: tune('D5:4 F5:4 A5:8 G5:4 E5:4 D5:8 Eb5:8 G5:8 E5:8 C#5:8'), rise: true };
const knight: Score = { bpm: 144, loop: true, parts: [charge, lance, { ...charge, choir: 0.4, bell: tune('D5:4 F5:4 A5:4 G5:4 E5:4 D5:4 E5:4 F5:4 Bb5:8 A5:8 G5:8 E5:8') }, lance, iron] };

/** The Captain's. A march that's been going far too long: drums, low brass, and a snare that never gets a rest. */
const MARCH = 'K..rK.r.S..rK.rr';
const step_: Part = { bars: 4, chords: [low, low, pit, dim], drums: MARCH, strings: '0...0...0...0.0.', crash: true, brass: tune('D2:6 D2:2 F2:4 E2:4 D2:12 -:4 Ab2:6 G2:2 F2:8 E2:8 C#2:8') };
const hold_: Part = { bars: 4, chords: [low, minor, pit, sour], drums: 'K.r.S.r.K.rrS.r.', strings: '0.0.1.0.0.0.1.2.', choir: 0.35, brass: tune('A2:8 F2:8 Bb2:8 F2:8 Ab2:12 F2:4 A2:16') };
const captain: Score = { bpm: 112, loop: true, vol: 0.66, parts: [step_, hold_, { ...step_, strings: '0..0..0.0..0..0.' }, { ...hold_, drums: 'K.rrS.rrK.KrS.TT', rise: true }] };

export const SCORES = { wake, king, king2, arise, knight, captain };
export type ScoreName = keyof typeof SCORES;
