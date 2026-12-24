/** Player preferences and saves. Both survive a reload, and both fail quietly if storage is blocked. */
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
interface Progress { current: number; reached: number; levels: Record<number, Save | undefined> }
const SAVE = 'ragged-crown.save';
const progress = (): Progress => read(SAVE, { current: 1, reached: 1, levels: {} });

export const reached = () => { const p = progress(); return { current: p.current, reached: p.reached }; };
export function loadSave(level: number): Save | null {
  const s = progress().levels?.[level];
  return s && typeof s.state === 'object' && s.state ? { state: s.state, seconds: Number(s.seconds) || 0, hints: Number(s.hints) || 0 } : null;
}
export function writeSave(level: number, s: Save) { const p = progress(); write(SAVE, { ...p, current: level, levels: { ...p.levels, [level]: s } }); }
export function clearSave(level: number) { const p = progress(); write(SAVE, { ...p, levels: { ...p.levels, [level]: undefined } }); }
export function unlock(level: number) { const p = progress(); write(SAVE, { ...p, current: level, reached: Math.max(p.reached, level) }); }
export function wipe() { try { localStorage.removeItem(SAVE); } catch { /* private mode */ } }
