import type { Overlay } from '../ui/overlay.ts';

/** Opens every menu and reports any that don't fit the picture. In the dev console: `checkMenus()`. */
export function checkMenus(ui: Overlay) {
  const none = () => {}, bad: string[] = [];
  const screens: [string, () => void][] = [
    ['title', () => ui.title({ level: '', canContinue: true, reached: 4, names: ['The Oubliette', 'Gaol Row', 'The Drowned Cistern', 'The Under-Forge'], pick: none, start: none, resume: none })],
    ['levels', () => ui.levels(['The Oubliette', 'Gaol Row', 'The Drowned Cistern', 'The Under-Forge'], none, none)],
    ['pause', () => ui.pause({ name: 'The Drowned Cistern', resume: none, restart: none, title: none })],
    ['controls', () => ui.controls(none)], ['settings', () => ui.settings(none)], ['claim', () => ui.claim({ icon: 1, name: 'Warden\'s Lantern', line: 'Lights lamps. Burns webs, rope and roots.' }, none)],
    ['journal', () => ui.journal([{ sketch: 'sk_rota', scale: 1.5 }, { text: 'On the guards\' board. Only shows in lantern light.' }], [{ text: '"Melt down the king\'s armour. All of it. He must never wear it again."' }, { text: 'My handwriting again.' }], none)], ['note', () => ui.note(['Crow wakes,', 'moon sets,', 'key turns,', 'crown falls.'], 'Do not let him put it on again.', none)], ['peek', () => ui.peek('/assets/level1/peek.png', '', none)],
    ['complete', () => ui.complete({ name: 'The Drowned Cistern', next: none, seconds: 754, hints: 12, again: none, title: none })],
  ];
  for (const [name, open] of screens) {
    open();
    for (const a of ui.root.getAnimations({ subtree: true })) a.cancel(); // measure where things settle, not where they fly in from
    const box = ui.root.querySelector<HTMLElement>('.modal > *')!, b = box.getBoundingClientRect(), s = ui.root.getBoundingClientRect();
    for (const l of box.querySelectorAll('.leaf')) if (l.scrollHeight > l.clientHeight + 1) bad.push(`${name}: a page runs over (${l.scrollHeight}/${l.clientHeight} px)`);
    if (box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1 || b.bottom > s.bottom + 1 || b.top < s.top - 1) bad.push(`${name} (${box.scrollHeight}/${box.clientHeight} px, picture ${Math.round(s.width)}x${Math.round(s.height)})`);
  }
  ui.close();
  return bad;
}
