/** Player preferences and saves. Both survive a reload, and both fail quietly if storage is blocked. */
import { rank } from '../levels/order.ts';
import type { State } from '../puzzles/machine.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const read = <T extends object>(key: string, fallback: T): T => {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) ?? '{}') }; } catch { return { ...fallback }; }
};
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } };

export const settings = read('ragged-crown.settings', {
  music: 0.6, sound: 0.8, shake: calm ? 0 : 1, flash: calm ? 0 : 1, captions: false,
});
const listeners: (() => void)[] = [];
export const onSettings = (fn: () => void) => { listeners.push(fn); };
export function saveSettings() { write('ragged-crown.settings', settings); listeners.forEach((f) => f()); }

export interface Save { state: State; seconds: number; hints: number }
interface Progress { current: number; reached: number; levels: Record<number, Save | undefined>; keeps: number[]; /** What's been written in the journal, by place, and which of it has been looked at. */ pages: Record<number, number[]>; read: string[] }
const SAVE = 'ragged-crown.save';
/** While trying something out, the save lives here and the real one isn't touched. */
let trial: Progress | null = null;
const get = (blank: Progress): Progress => trial ?? read(SAVE, blank), put = (p: Progress) => { if (trial) trial = p; else write(SAVE, p); };
/** Starts from a made-up save until the page is reloaded. */
export function tryOut(level: number, state: State) { trial = { current: level, reached: level, levels: { [level]: { state, seconds: 0, hints: 0 } }, keeps: [], pages: {}, read: [] }; }
const progress = (): Progress => get({ current: 1, reached: 1, levels: {}, keeps: [], pages: {}, read: [] });

export const reached = () => { const p = progress(); return { current: p.current, reached: p.reached }; };
export function loadSave(level: number): Save | null {
  const s = progress().levels?.[level];
  return s && typeof s.state === 'object' && s.state ? { state: s.state, seconds: Number(s.seconds) || 0, hints: Number(s.hints) || 0 } : null;
}
export function writeSave(level: number, s: Save) { const p = progress(); put({ ...p, current: level, levels: { ...p.levels, [level]: s } }); }
export function clearSave(level: number) { const p = progress(); put({ ...p, levels: { ...p.levels, [level]: undefined } }); }
/** Remembers getting this far. Endings don't count: carrying on afterwards goes back to the choice. */
export function unlock(level: number) { if (rank(level) < 0) return; const p = progress(); put({ ...p, current: level, reached: rank(level) > rank(p.reached) ? level : p.reached }); }
/** The small things somebody left lying about. They belong to the whole castle, not to one room. */
export const keeps = () => progress().keeps;
export function keep(n: number) { const p = progress(); if (!p.keeps.includes(n)) put({ ...p, keeps: [...p.keeps, n] }); }
/** The journal keeps what you wrote even if you go back and start a room again. */
export const written = (level: number): number[] => progress().pages[level] ?? [];
/** Writes down whatever isn't there already. True if anything was new. */
export function writeDown(level: number, lines: number[]) {
  const p = progress(), had = p.pages[level] ?? [], add = lines.filter((i) => !had.includes(i));
  if (add.length) put({ ...p, pages: { ...p.pages, [level]: [...had, ...add].sort((a, b) => a - b) } });
  return add.length > 0;
}
export const unread = () => { const p = progress(); return Object.entries(p.pages).flatMap(([n, l]) => l.map((i) => `${n}.${i}`)).filter((k) => !p.read.includes(k)); };
export function markRead(level: number) { const p = progress(), all = new Set([...p.read, ...(p.pages[level] ?? []).map((i) => `${level}.${i}`)]); put({ ...p, read: [...all] }); }
export const played = () => Object.values(progress().levels).reduce((t, l) => t + (Number(l?.seconds) || 0), 0);
export function wipe() { if (trial) { trial = { current: 1, reached: 1, levels: {}, keeps: [], pages: {}, read: [] }; return; } try { localStorage.removeItem(SAVE); } catch { /* private mode */ } }
