import type { Input } from '../core/input.ts';
import { audio } from '../core/audio.ts';
import { saveSettings, settings } from '../core/settings.ts';
import { VIEW_H, VIEW_W } from '../core/pixelScale.ts';

type Child = Node | string | false | null | undefined;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<Omit<HTMLElementTagNameMap[K], 'style'>> & { style?: string } = {}, ...kids: Child[]) {
  const n = document.createElement(tag);
  Object.assign(n, props);
  n.append(...kids.filter((k): k is Node | string => !!k));
  return n;
}

export interface Spot { x: number; y: number }
/** Keys floating over the thing they work on. Names are the keyboard's; a gamepad gets its own. */
export interface Tip extends Spot { keys: string[] }
export interface Page { text?: string; sketch?: string; scale?: number; alt?: string }
export interface Prize { icon: number; name: string; line: string }
type Frames = Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
const PAD: Record<string, string> = { E: 'X', Space: 'A', Click: 'RT', Hold: 'RT', S: '↓', A: '←', D: '→', Tab: 'Back', H: 'Y', Q: 'B', 1: 'LB', 2: 'RB', 3: 'RB', F: 'RT', 'Hold H': 'Hold Y', 'Hold F': 'Hold RT', 'Hold S': 'Hold ↓' };

/** All lettering and menus. Page elements rather than sprites, so they stay sharp and work with a screen reader. */
export class Overlay {
  readonly root = el('div', { id: 'overlay' });
  private tipsEl = el('div');
  private speech = el('div', { className: 'speech' });
  private at: (() => Spot) | null = null;
  private timer = 0;
  private tipId = '';
  private modal: HTMLElement | null = null;
  private back: (() => void) | null = null;
  private atlases: Record<string, { frames: Frames; w: number; h: number }> = {};

  constructor(stage: HTMLElement, private input: Input) {
    this.speech.setAttribute('role', 'status');
    this.root.append(this.tipsEl, this.speech);
    stage.append(this.root);
    addEventListener('keydown', (e) => {
      if (!this.modal) return;
      const dir = { ArrowUp: 'up', ArrowDown: 'down', KeyW: 'up', KeyS: 'down', Escape: 'back', KeyE: 'ok' }[e.code];
      if (dir) { e.preventDefault(); if (!e.repeat || dir !== 'ok') this.nav(dir as 'up'); } else if (e.code === 'Tab') { e.preventDefault(); if (this.modal.querySelector('.book')) this.back?.(); else this.move(e.shiftKey ? -1 : 1); }
    });
  }

  useAtlas(name: string, data: { frames: Frames; meta: { size: { w: number; h: number } } }) {
    this.atlases[name] = { frames: data.frames, ...data.meta.size };
    if (name !== 'ui') return;
    const f = data.frames.marker_0.frame, { w, h } = data.meta.size, u = (v: number) => `calc(var(--p) * ${v})`;
    const s = this.root.style;
    s.setProperty('--marker', 'url(/assets/ui/ui.png)'); s.setProperty('--marker-size', `${u(w)} ${u(h)}`); s.setProperty('--marker-at', `${u(-f.x)} ${u(-f.y)}`);
  }

  get open() { return this.modal !== null; }

  private px(atlas: string, frame: string, scale: number, label = '') {
    const a = this.atlases[atlas], f = a.frames[frame].frame, n = el('div', { className: 'px' });
    if (label) { n.setAttribute('role', 'img'); n.setAttribute('aria-label', label); }
    const u = (v: number) => `calc(var(--p) * ${v * scale})`;
    Object.assign(n.style, { width: u(f.w), height: u(f.h), backgroundImage: `url(/assets/${atlas}/${atlas}.png)`, backgroundSize: `${u(a.w)} ${u(a.h)}`, backgroundPosition: `${u(-f.x)} ${u(-f.y)}` });
    return n;
  }

  // ---- in the world
  /** A line of speech over whoever says it. */
  say(text: string, at: () => Spot, o: { ms?: number; look?: 'whisper' | 'sound' } = {}) {
    clearTimeout(this.timer);
    this.at = at;
    this.speech.textContent = text;
    this.speech.className = `speech on ${o.look ?? ''}`;
    this.timer = window.setTimeout(() => this.hush(), o.ms ?? 1200 + text.length * 55);
    this.place();
  }
  hush() { clearTimeout(this.timer); this.speech.classList.remove('on'); }
  /** Describes a sound that carries meaning, for anyone playing without it. */
  hear(text: string, at: () => Spot) { if (settings.captions) this.say(`(${text})`, at, { look: 'sound', ms: 2000 }); }

  private put(n: HTMLElement, x: number, y: number) {
    const w = this.root.clientWidth, h = this.root.clientHeight, hw = n.offsetWidth / 2, m = w * 0.015;
    const px = Math.max(m, Math.min(w - m - hw * 2, (x / VIEW_W) * w - hw)), py = Math.max(m, (y / VIEW_H) * h - n.offsetHeight);
    n.style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`;
  }
  private place() { if (this.at) { const p = this.at(); this.put(this.speech, p.x, p.y); } }

  /** Call every frame: keeps speech and keys over the things they belong to. */
  tips(list: Tip[]) {
    const pad = this.input.device === 'pad', id = list.map((t) => t.keys.join()).join('|') + pad;
    if (id !== this.tipId) {
      this.tipId = id;
      this.tipsEl.replaceChildren(...list.map((t) => el('div', { className: 'tip' }, ...t.keys.map((k) => (!pad && (k === 'Click' || k === 'Hold') ? this.px('ui', k === 'Click' ? 'mouse_0' : 'mouse_1', 1, k) : el('span', { textContent: pad ? PAD[k] ?? k : k }))))));
    }
    list.forEach((t, i) => this.put(this.tipsEl.children[i] as HTMLElement, t.x, t.y));
    if (this.speech.classList.contains('on')) this.place();
  }

  // ---- menus
  private show(content: HTMLElement, back: (() => void) | null, clear = false) {
    this.modal?.remove();
    this.modal = el('div', { className: `modal${clear ? ' clear' : ''}` }, content);
    this.modal.setAttribute('role', 'dialog'); this.modal.setAttribute('aria-modal', 'true');
    this.back = back;
    this.root.append(this.modal);
    this.tips([]); this.hush();
    this.input.clear();
    this.input.menu = (a) => this.nav(a);
    this.modal.querySelector<HTMLElement>('button.main, button')?.focus();
  }
  close() { this.modal?.remove(); this.modal = null; this.back = null; this.input.menu = null; this.input.clear(); }

  private move(by: number) {
    const f = [...this.modal!.querySelectorAll<HTMLElement>('button, input')], i = f.indexOf(document.activeElement as HTMLElement);
    f[(i + by + f.length) % f.length]?.focus();
    audio.play('tick');
  }
  private nav(a: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back') {
    const now = document.activeElement;
    if (a === 'up' || a === 'down') this.move(a === 'up' ? -1 : 1);
    else if (a === 'back') this.back?.();
    else if (a === 'ok') (now as HTMLElement)?.click?.();
    else if (now instanceof HTMLInputElement && now.type === 'range') { if (a === 'left') now.stepDown(); else now.stepUp(); now.dispatchEvent(new Event('input')); }
  }
  private button(text: string, fn: () => void, main = false) { return el('button', { type: 'button', textContent: text, className: main ? 'main' : '', onclick: () => { audio.unlock(); audio.play('tick'); fn(); } }); }
  /** Something to look at that a click or any key puts away. */
  private leaf(content: HTMLElement, done: () => void) {
    const close = el('button', { type: 'button', className: 'main sr', textContent: 'Close', onclick: (e) => { e.stopPropagation(); done(); } });
    content.append(close);
    this.show(content, done);
    this.modal!.addEventListener('click', done);
  }

  title(o: { level: string; canContinue: boolean; reached: number; names: string[]; start: () => void; resume: () => void; pick: (n: number) => void }) {
    const again = () => this.title(o);
    this.show(el('div', { className: 'title' }, el('h1', {}, 'Ragged', el('br'), 'Crown'),
      el('div', { className: 'menu' }, o.canContinue && this.button('Continue', o.resume, true), this.button('New game', o.start, !o.canContinue),
        o.reached > 1 && this.button('Levels', () => this.levels(o.names.slice(0, o.reached), o.pick, again)), this.button('Settings', () => this.settings(again)))), null, true);
  }

  levels(names: string[], pick: (n: number) => void, back: () => void) {
    this.show(el('div', { className: 'sheet' }, el('h2', { textContent: 'Levels' }), el('div', { className: 'menu' }, ...names.map((n, i) => this.button(n, () => pick(i + 1), i === names.length - 1)), this.button('Back', back))), back);
  }

  pause(o: { name: string; resume: () => void; restart: () => void; title: () => void }) {
    const again = () => this.pause(o);
    this.show(el('div', { className: 'sheet' }, el('h2', { textContent: o.name }), el('div', { className: 'menu' }, this.button('Resume', o.resume, true), this.button('Controls', () => this.controls(again)),
      this.button('Settings', () => this.settings(again)), this.button('Restart level', o.restart), this.button('Quit to title', o.title))), o.resume);
  }

  controls(back: () => void) {
    const rows: [string, string, string][] = [['Move', 'A D', 'Left stick'], ['Jump', 'Space', 'A'], ['Down, sink, stomp', 'S', 'Stick down'], ['Use what you\'re near', 'E', 'X'], ['Use what you\'re holding', 'Left click, or F', 'RT'],
      ['Let go of the chain', 'Right click, or Q', 'B'], ['Switch gear', '1 2 3, or wheel', 'LB RB'], ['Journal', 'Tab', 'Back'], ['Hint', 'Hold H', 'Hold Y']];
    const list = el('dl', { className: 'stats' });
    for (const [what, keys, pad] of rows) list.append(el('dt', { textContent: what }), el('dd', { textContent: this.input.device === 'pad' ? pad : keys }));
    this.show(el('div', { className: 'sheet' }, el('h2', { textContent: 'Controls' }), list, this.button('Back', back, true)), back);
  }

  settings(back: () => void) {
    const slider = (name: string, key: 'music' | 'sound' | 'shake' | 'flash') => {
      const out = el('output', { textContent: `${Math.round(settings[key] * 100)}` });
      const input = el('input', { type: 'range', min: '0', max: '100', step: '10', value: String(Math.round(settings[key] * 100)), id: `set-${key}` });
      input.addEventListener('input', () => { settings[key] = Number(input.value) / 100; out.textContent = input.value; saveSettings(); if (key === 'sound') audio.play('barrel'); });
      return [el('label', { textContent: name, htmlFor: `set-${key}` }), input, out];
    };
    const cap = el('input', { type: 'checkbox', checked: settings.captions, id: 'set-cap' });
    cap.addEventListener('change', () => { settings.captions = cap.checked; saveSettings(); });
    this.show(el('div', { className: 'sheet' }, el('h2', { textContent: 'Settings' }),
      el('div', { className: 'rows' }, ...slider('Music', 'music'), ...slider('Sound', 'sound'), ...slider('Screen shake', 'shake'), ...slider('Flashes', 'flash'), el('label', { textContent: 'Sound captions', htmlFor: 'set-cap' }), cap, el('span')),
      this.button('Back', back, true)), back);
  }

  claim(p: Prize, done: () => void) {
    audio.play('claim');
    this.show(el('div', { className: 'sheet' }, el('div', { className: 'prize' }, this.px('ui', `icon_${p.icon}`, 3)), el('h2', { textContent: p.name }), el('p', { textContent: p.line }), this.button('Take it', done, true)), done);
  }

  private pages(list: Page[]) {
    return list.flatMap((p) => [p.sketch && this.sketch(p.sketch, p.scale ?? 1.8, p.alt ?? ''), p.text && el('p', { className: 'hand', textContent: p.text })]);
  }
  private sketch(name: string, scale: number, alt: string) {
    const n = el('img', { src: `/assets/pages/${name}.png`, alt, className: 'px' });
    n.onload = () => { n.style.width = `calc(var(--p) * ${n.naturalWidth * scale})`; };
    return n;
  }

  /** Left page, right page. */
  journal(left: Page[], right: Page[], done: () => void) {
    audio.play('paper');
    this.leaf(el('div', { className: 'book' }, el('div', { className: 'leaf' }, ...this.pages(left)), el('div', { className: 'leaf' }, ...this.pages(right))), done);
  }
  note(lines: string[], back: string, done: () => void) {
    audio.play('paper');
    this.leaf(el('div', { className: 'paper' }, el('p', { className: 'hand', style: 'text-align:center' }, ...lines.flatMap((l, i) => (i ? [el('br'), l] : [l]))), back && el('p', { className: 'hand small', textContent: back })), done);
  }
  peek(src: string, alt: string, done: () => void) { this.leaf(el('div', {}, el('img', { className: 'peek', src, alt })), done); }

  complete(o: { name: string; seconds: number; hints: number; next: (() => void) | null; again: () => void; title: () => void }) {
    const t = Math.round(o.seconds), time = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    audio.play('complete');
    this.show(el('div', { className: 'sheet' }, el('h2', { textContent: o.name }), el('p', { className: 'dim', textContent: 'Escaped' }),
      el('dl', { className: 'stats' }, el('dt', { textContent: 'Time' }), el('dd', { textContent: time }), el('dt', { textContent: 'Hints' }), el('dd', { textContent: String(o.hints) })),
      el('div', { className: 'menu across' }, o.next && this.button('Next level', o.next, true), this.button('Play again', o.again, !o.next), this.button('Title', o.title))), null);
  }
}
