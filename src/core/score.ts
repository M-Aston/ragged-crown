/**
 * The music for the two great fights, the Storm Knight's and the king's. The king's is bigger than anything else here: a choir, low brass, racing strings and war drums, written out in bars.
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
export interface Score { bpm: number; parts: Part[]; loop: boolean; /** Where the repeat goes back to. */ from?: number }

const N: Record<string, number> = { C: -9, 'C#': -8, D: -7, Eb: -6, E: -5, F: -4, 'F#': -3, G: -2, Ab: -1, A: 0, Bb: 1, B: 2 };
/** 'D4' to hertz. */
export const hz = (n: string) => 440 * 2 ** ((N[n.slice(0, -1)] + (Number(n.slice(-1)) - 4) * 12) / 12);
const chord = (s: string) => s.split(' ').map(hz);
const tune = (s: string, up = 0): Note[] => { let at = 0; return s.split(' ').flatMap((q) => { const [n, l] = q.split(':'), long = Number(l), t = at; at += long; return n === '-' ? [] : [[t, hz(n) * 2 ** (up / 12), long] as Note]; }); };
const shift = (p: Part, up: number): Part => { const k = 2 ** (up / 12), move = (q?: Note[]) => q?.map(([a, f, l]): Note => [a, f * k, l]); return { ...p, chords: p.chords.map((c) => c.map((f) => f * k)), brass: move(p.brass), bell: move(p.bell) }; };

const Dm = chord('D2 A3 D4 F4'), F = chord('F2 A3 C4 F4'), Gm = chord('G2 Bb3 D4 G4'), A = chord('A1 A3 C#4 E4'), Bb = chord('Bb1 Bb3 D4 F4'), Eb = chord('Eb2 Bb3 Eb4 G4'), C = chord('C2 G3 C4 E4'), Cm = chord('C2 G3 C4 Eb4'), Asus = chord('A1 A3 D4 E4');

const WAR = 'K..KT.K.S..KT.TT', RUN = '0123454301234543', DRIVE = 'K.KKT.KKS.KKT.TS', GALLOP = '0.010.120.010.32';

/** While he's still sitting down. Four bars, and the last one ends in silence. */
const wake: Score = {
  bpm: 84, loop: false, parts: [
    { bars: 1, chords: [Dm], organ: 0.35, drums: 'K..k............', bell: tune('D5:8 F5:8') },
    { bars: 1, chords: [Dm], organ: 0.6, choir: 0.25, drums: 'K..k....K..k....', bell: tune('A5:8 G5:8') },
    { bars: 1, chords: [Eb], organ: 0.8, choir: 0.65, drums: 'K..kK..kK..kK.kk', bell: tune('E5:8 D5:8'), brass: tune('Eb2:16') },
    { bars: 1, chords: [Asus], organ: 1, choir: 1, drums: 'KrrrTrrrKTKTK...', brass: tune('A1:12'), rise: true, cut: 12.5 },
  ],
};

const theme: Part = { bars: 4, chords: [Dm, Asus, F, Gm], drums: WAR, strings: GALLOP, choir: 0.45, crash: true, brass: tune('D3:4 F3:4 A3:8 G3:4 E3:4 D3:8 F3:4 A3:4 C4:8 Bb3:4 G3:4 F3:8') };
const answer: Part = { bars: 4, chords: [Bb, Gm, Eb, A], drums: WAR, strings: RUN, choir: 0.7, crash: true, brass: tune('D4:6 C4:2 Bb3:8 Bb3:6 A3:2 G3:8 G3:4 Bb3:4 Eb4:8 E4:8 C#4:8') };
const dread: Part = { bars: 4, chords: [Dm, Dm, Eb, A], drums: 'K.......K...k...', strings: '0...0...0...0...', choir: 0.9, organ: 0.5, bell: tune('D5:4 F5:4 A5:8 G5:4 E5:4 D5:8 Eb5:8 G5:8 E5:16') };
const climb: Part = { bars: 4, chords: [Gm, Cm, Eb, A], drums: 'K.K.T.K.K.K.T.TT', strings: RUN, choir: 0.6, brass: tune('G2:2 -:2 G2:2 -:2 G2:2 G2:2 Bb2:4 C3:2 -:2 C3:2 -:2 C3:2 C3:2 Eb3:4 Eb3:2 -:2 Eb3:2 -:2 G3:4 Bb3:4 A3:4 C#4:4 E4:8'), rise: true };

const king: Score = { bpm: 138, loop: true, parts: [theme, answer, { ...theme, choir: 0.8, bell: tune('D5:4 F5:4 A5:8 G5:4 E5:4 D5:8 F5:4 A5:4 C6:8 Bb5:4 G5:4 F5:8') }, dread, climb] };

/** Once he's lost his temper: faster, up a tone, and nobody gets a rest. */
const up = (p: Part) => shift(p, 2);
const fury: Part = { bars: 4, chords: [Dm, Bb, Gm, A], drums: DRIVE, strings: RUN, choir: 0.85, crash: true, brass: tune('D4:2 F4:2 A4:4 G4:2 E4:2 D4:4 D4:2 F4:2 Bb4:4 A4:2 F4:2 D4:4 G4:4 Bb4:4 A4:4 G4:4 E4:4 G4:4 C#4:8') };
const rage: Part = { bars: 4, chords: [Eb, Eb, Dm, A], drums: 'K.KKA.KKK.KKA.KK', strings: '0011223344332211', choir: 1, crash: true, brass: tune('Eb3:3 Eb3:3 Eb3:2 G3:4 Bb3:4 Eb4:3 D4:3 Bb3:2 G3:8 D3:3 D3:3 D3:2 F3:4 A3:4 C#4:4 E4:4 G4:8') };
const king2: Score = { bpm: 156, loop: true, from: 0, parts: [up(fury), up(rage), up({ ...theme, drums: DRIVE, strings: RUN, choir: 1, bell: tune('D5:4 F5:4 A5:8 G5:4 E5:4 D5:8 F5:4 A5:4 C6:8 Bb5:4 G5:4 F5:8') }), up({ ...answer, drums: DRIVE, rise: true })] };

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

export const SCORES = { wake, king, king2, arise, knight };
export type ScoreName = keyof typeof SCORES;
