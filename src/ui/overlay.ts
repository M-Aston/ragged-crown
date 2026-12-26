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
export interface Place { n: number; name: string }
/** One line of what the thing in your hand does: the key, then the word for it. */
export interface Grip { key: string; does: string }
/** Where the art lives. The game may be in a folder of somebody's site rather than at the top of it. */
export const ART = new URL(`${import.meta.env.BASE_URL}assets/`, document.baseURI).href;
type Frames = Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
/** For screen readers only. Nobody else is told. */
const KEEPS = ['A toy knight', 'A red ribbon', 'A music box', 'A wooden sword', 'A paper crown', 'A kite', 'A child\'s drawing of someone in a crown'];
const PAD: Record<string, string> = { E: 'X', Space: 'A', Click: 'RT', Hold: 'RT', S: '↓', A: '←', D: '→', Tab: 'Back', H: 'Y', Q: 'B', 1: 'LB', 2: 'RB', 3: 'RB', F: 'RT', 'Hold H': 'Hold Y', 'Hold E': 'Hold X', 'Hold F': 'Hold RT', 'Hold S': 'Hold ↓' };

/** All lettering and menus. Page elements rather than sprites, so they stay sharp and work with a screen reader. */
export class Overlay {
  readonly root = el('div', { id: 'overlay' });
  private tipsEl = el('div');
  private speech = el('div', { className: 'speech' });
  private gripEl = el('div', { className: 'grip' }); private gripId = '';
  private at: (() => Spot) | null = null;
  private timer = 0;
  private tipId = '';
  private modal: HTMLElement | null = null;
  private back: (() => void) | null = null;
  private atlases: Record<string, { frames: Frames; w: number; h: number }> = {};

  constructor(stage: HTMLElement, private input: Input) {
    this.speech.setAttribute('role', 'status');
    this.root.append(this.gripEl, this.tipsEl, this.speech);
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
    s.setProperty('--marker', `url(${ART}ui/ui.png)`); s.setProperty('--marker-size', `${u(w)} ${u(h)}`); s.setProperty('--marker-at', `${u(-f.x)} ${u(-f.y)}`);
  }

  get open() { return this.modal !== null; }

  private px(atlas: string, frame: string, scale: number, label = '') {
    const a = this.atlases[atlas], f = a.frames[frame].frame, n = el('div', { className: 'px' });
    if (label) { n.setAttribute('role', 'img'); n.setAttribute('aria-label', label); }
    const u = (v: number) => `calc(var(--p) * ${v * scale})`;
    Object.assign(n.style, { width: u(f.w), height: u(f.h), backgroundImage: `url(${ART}${atlas}/${atlas}.png)`, backgroundSize: `${u(a.w)} ${u(a.h)}`, backgroundPosition: `${u(-f.x)} ${u(-f.y)}` });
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
  /** Takes away any word still hanging in the air, when the room changes. */
  unpop() { this.popped?.el.remove(); this.popped = null; }
  /** A word off a blow, there and gone. One at a time, and never the same one twice in a breath. */
  pop(text: string, at: () => Spot, look: 'no' | 'yes') {
    if (this.popped && this.popped.text === text && performance.now() - this.popped.since < 450) return;
    this.popped?.el.remove();
    const n = el('div', { className: `pop ${look}` }, el('span', { textContent: text })); this.root.append(n); n.setAttribute('role', 'status');
    this.popped = { el: n, text, at, since: performance.now() }; this.placePop();
    n.firstElementChild!.addEventListener('animationend', () => { n.remove(); if (this.popped?.el === n) this.popped = null; });
  }
  private popped: { el: HTMLElement; text: string; at: () => Spot; since: number } | null = null;
  private placePop() { if (this.popped) { const p = this.popped.at(); this.put(this.popped.el, p.x, p.y); } }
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
      this.tipsEl.replaceChildren(...list.map((t) => el('div', { className: 'tip' }, ...t.keys.map((k) => this.keycap(k)))));
    }
    list.forEach((t, i) => this.put(this.tipsEl.children[i] as HTMLElement, t.x, t.y));
    if (this.speech.classList.contains('on')) this.place();
    this.placePop();
  }

  private keycap(k: string) { const pad = this.input.device === 'pad'; return !pad && (k === 'Click' || k === 'Hold') ? this.px('ui', k === 'Click' ? 'mouse_0' : 'mouse_1', 1, k) : el('span', { textContent: pad ? PAD[k] ?? k : k }); }
  /** Down in the corner: what the thing in your hand can do right now. Safe to call every frame. */
  grip(list: Grip[]) {
    const id = list.map((g) => g.key + g.does).join('|') + this.input.device;
    if (id === this.gripId) return;
    this.gripId = id;
    this.gripEl.replaceChildren(...list.map((g) => el('div', {}, el('b', {}, this.keycap(g.key)), el('span', { textContent: g.does }))));
  }

  // ---- menus
  private show(content: HTMLElement, back: (() => void) | null, clear = false) {
    this.modal?.remove();
    this.modal = el('div', { className: `modal${clear ? ' clear' : ''}` }, content);
    this.modal.setAttribute('role', 'dialog'); this.modal.setAttribute('aria-modal', 'true');
    this.back = back;
    // One marker for mouse, keys and pad: moving the mouse over a button moves the marker there.
    this.modal.addEventListener('pointermove', (e) => { const b = e.buttons ? null : (e.target as HTMLElement).closest('button'); if (b && !b.classList.contains('on')) this.mark(b); });
    this.modal.addEventListener('focusin', (e) => this.mark(e.target as HTMLElement));
    this.root.append(this.modal);
    this.tips([]); this.hush(); this.popped?.el.remove(); this.popped = null;
    this.input.clear();
    this.input.menu = (a) => this.nav(a);
    this.mark(this.modal.querySelector<HTMLElement>('button.main, button'));
  }
  /** Moves the one marker. It's a class, not :focus, so it holds up when the window itself isn't focused. */
  private mark(n?: HTMLElement | null) {
    if (!n) return;
    this.modal?.querySelectorAll('.on').forEach((q) => { if (q !== n) q.classList.remove('on'); });
    n.classList.add('on');
    if (n !== document.activeElement) n.focus({ preventScroll: true });
  }
  close() { this.modal?.remove(); this.modal = null; this.back = null; this.input.menu = null; this.input.clear(); }

  private move(by: number) {
    const f = [...this.modal!.querySelectorAll<HTMLElement>('button, input')], i = f.indexOf(document.activeElement as HTMLElement);
    this.mark(f[i < 0 ? (by > 0 ? 0 : f.length - 1) : (i + by + f.length) % f.length]);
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

  title(o: { level: string; canContinue: boolean; places: Place[]; start: () => void; resume: () => void; pick: (n: number) => void }) {
    const again = () => this.title(o);
    this.show(el('div', { className: 'title' }, el('h1', {}, 'Ragged', el('br'), 'Crown'),
      el('div', { className: 'menu' }, o.canContinue && this.button('Continue', o.resume, true), this.button('New game', o.start, !o.canContinue),
        o.places.length > 1 && this.button('Places', () => this.places(o.places, o.pick, again)), this.button('Settings', () => this.settings(again)))), null, true);
  }

  places(all: Place[], pick: (n: number) => void, back: () => void) {
    this.show(el('div', { className: 'sheet' }, el('h2', { textContent: 'Places' }), el('div', { className: all.length > 5 ? 'menu two' : 'menu' }, ...all.map((p, i) => this.button(p.name, () => pick(p.n), i === all.length - 1))), this.button('Back', back)), back);
  }

  pause(o: { name: string; resume: () => void; restart: () => void; title: () => void }) {
    const again = () => this.pause(o);
    this.show(el('div', { className: 'sheet' }, el('h2', { textContent: o.name }), el('div', { className: 'menu' }, this.button('Resume', o.resume, true), this.button('Controls', () => this.controls(again)),
      this.button('Settings', () => this.settings(again)), this.button('Start this room again', o.restart), this.button('Quit to title', o.title))), o.resume);
  }

  controls(back: () => void) {
    const rows: [string, string, string][] = [['Move', 'A D', 'Left stick'], ['Jump', 'Space', 'A'], ['Down, sink, stomp', 'S', 'Stick down'], ['Use what you\'re near', 'E', 'X'], ['Use what you\'re holding', 'Left click, or F', 'RT'],
      ['Let go, dismiss echoes', 'Right click, or Q', 'B'], ['Switch gear', '1 to 7, or wheel', 'LB RB'], ['Journal', 'Tab', 'Back'], ['Hint', 'Hold H', 'Hold Y']];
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

  private pages(list: Page[]) {
    return list.flatMap((p) => [p.sketch && this.sketch(p.sketch, p.scale ?? 1.8, p.alt ?? ''), p.text && el('p', { className: 'hand', textContent: p.text })]);
  }
  private sketch(name: string, scale: number, alt: string) {
    const n = el('img', { src: `${ART}pages/${name}.png`, alt, className: 'px' });
    n.onload = () => { n.style.width = `calc(var(--p) * ${n.naturalWidth * scale})`; };
    return n;
  }

  /** Left page, right page. */
  journal(left: Page[], right: Page[], keeps: number[], done: () => void) {
    audio.play('paper');
    this.leaf(el('div', { className: 'book' }, el('div', { className: 'leaf' }, ...this.pages(left)), el('div', { className: 'leaf' }, ...this.pages(right), keeps.length > 0 && el('div', { className: 'keeps' }, ...[...keeps].sort().map((n) => this.px('props', `keepsake_${n}`, 1.25, KEEPS[n]))))), done);
  }
  note(lines: string[], back: string, done: () => void) {
    audio.play('paper');
    this.leaf(el('div', { className: 'paper' }, el('p', { className: 'hand', style: 'text-align:center' }, ...lines.flatMap((l, i) => (i ? [el('br'), l] : [l]))), back && el('p', { className: 'hand small', textContent: back })), done);
  }
  peek(src: string, alt: string, done: () => void) { this.leaf(el('div', {}, el('img', { className: 'peek', src, alt })), done); }

/** The very end: the name, and nothing else to say. */
  fin(done: () => void) { this.show(el('div', { className: 'title fin' }, el('h1', {}, 'Ragged', el('br'), 'Crown'), el('div', { className: 'menu' }, this.button('Title', done, true))), done, true); }
}
