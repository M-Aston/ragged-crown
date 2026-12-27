import { LEVELS } from '../levels/index.ts';
import { rank } from '../levels/order.ts';
import { ART, type Chapter, type Overlay } from '../ui/overlay.ts';

/** Opens every menu and reports any that don't fit the picture. In the dev console: `checkMenus()`. */
export function checkMenus(ui: Overlay) {
  const places = LEVELS.map((L) => new L().def).filter((d) => rank(d.n) >= 0).map(({ n, name }) => ({ n, name })), none = () => {}, bad: string[] = [];
  const defs = LEVELS.map((L) => new L().def), chapters: Chapter[] = defs.filter((d) => rank(d.n) >= 0 && d.journal.length).sort((a, b) => rank(a.n) - rank(b.n)).map((d) => ({ n: d.n, name: d.name, left: d.journal.filter((j) => j.page === 'left').map((j) => j.entry), right: d.journal.filter((j) => j.page === 'right').map((j) => j.entry) }));
  const screens: [string, () => void][] = [
    ['title', () => ui.title({ level: '', canContinue: true, places, pick: none, start: none, resume: none })],
    ['places', () => ui.places(places, none, none)],
    ['pause', () => ui.pause({ name: 'The Drowned Cistern', resume: none, restart: none, title: none })],
    ['controls', () => ui.controls(none)], ['settings', () => ui.settings(none)],
    ...[0, ...Array(chapters.length).keys()].map((_, i): [string, () => void] => [`journal, page ${i}`, () => ui.journal({ chapters, here: chapters[i - 1]?.n ?? 0, been: i ? chapters.map((c) => c.n) : [1, 11], worn: i % 8, keeps: i ? [0, 1, 2, 3, 4, 5, 6] : [] }, none, none)]),
    ['note', () => ui.note(['Crow wakes,', 'moon sets,', 'key turns,', 'crown falls.'], 'Do not let him put it on again.', none)], ['peek', () => ui.peek(`${ART}level1/peek.png`, '', none)],
    ['fin', () => ui.fin(none)],
  ];
  for (const [name, open] of screens) {
    open();
    for (const a of ui.root.getAnimations({ subtree: true })) a.cancel(); // measure where things settle, not where they fly in from
    // However the mouse and keys are mixed, only one marker shows.
    for (const b of ui.root.querySelectorAll<HTMLElement>('.modal button:not(.sr)')) {
      b.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
      const lit = [...ui.root.querySelectorAll('.modal button')].filter((q) => getComputedStyle(q, '::before').opacity === '1');
      if (lit.length !== 1 || lit[0] !== b) bad.push(`${name}: ${lit.length} markers with the mouse on ${b.textContent}`);
    }
    const box = ui.root.querySelector<HTMLElement>('.modal > *')!, b = box.getBoundingClientRect(), s = ui.root.getBoundingClientRect();
    for (const l of box.querySelectorAll('.leaf')) if (l.scrollHeight > l.clientHeight + 1) bad.push(`${name}: a page runs over (${l.scrollHeight}/${l.clientHeight} px)`);
    if (box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1 || b.bottom > s.bottom + 1 || b.top < s.top - 1) bad.push(`${name} (${box.scrollHeight}/${box.clientHeight} px, picture ${Math.round(s.width)}x${Math.round(s.height)})`);
  }
  ui.close();
  return bad;
}
