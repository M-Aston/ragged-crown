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
export interface Page { text?: string; sketch?: string; scale?: number; alt?: string; /** Not looked at yet: the ink goes on as you watch. */ fresh?: boolean }
/** One place's worth of the journal. */
export interface Chapter { n: number; name: string; left: Page[]; right: Page[] }
export interface Book { chapters: Chapter[]; here: number; /** Everywhere you've been, bottom to top. */ been: number[]; /** How far through the wardrobe you are. */ worn: number; keeps: number[] }
export interface Place { n: number; name: string }
/** One line of what the thing in your hand does: the key, then the word for it. */
export interface Grip { key: string; does: string }
/** Where the art lives. The game may be in a folder of somebody's site rather than at the top of it. */
export const ART = new URL(`${import.meta.env.BASE_URL}assets/`, document.baseURI).href;
type Frames = Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
/** For screen readers only. Nobody else is told. */
const KEEPS = ['A toy knight', 'A red ribbon', 'A music box', 'A wooden sword', 'A paper crown', 'A kite', 'A child\'s drawing of someone in a crown'];
const CLOTHES = ['prisoner', 'jerkin_none', 'studded_none', 'mail_none', 'runed_none', 'plate_none', 'aegis_none', 'dawn'];
/** The castle cut in half, bottom to top: where each place goes on the map in the front of the journal. */
const ROOMS: [n: number, x: number, y: number, w: number, h: number][] = [[1, 8, 162, 28, 14], [11, 40, 166, 42, 9], [2, 86, 160, 42, 15], [12, 130, 134, 12, 34], [19, 126, 96, 16, 32], [3, 78, 132, 46, 21], [13, 60, 124, 11, 32], [4, 6, 124, 48, 18], [14, 20, 108, 44, 10], [5, 76, 98, 46, 26], [15, 34, 88, 36, 13], [6, 6, 56, 24, 45], [16, 34, 66, 28, 7], [18, 64, 74, 26, 6], [7, 92, 52, 38, 36], [17, 62, 40, 58, 8], [8, 36, 8, 50, 27]];
const PAD: Record<string, string> = { E: 'X', Space: 'A', Click: 'RT', Hold: 'RT', S: '↓', A: '←', D: '→', Tab: 'Back', H: 'Y', Q: 'B', 1: 'LB', 2: 'RB', 3: 'RB', F: 'RT', 'Hold H': 'Hold Y', 'Hold E': 'Hold X', 'Hold F': 'Hold RT', 'Hold S': 'Hold ↓' };

/** All lettering and menus. Page elements rather than sprites, so they stay sharp and work with a screen reader. */
export class Overlay {
  readonly root = el('div', { id: 'overlay' });
  private tipsEl = el('div');
  private speech = el('div', { className: 'speech' });
  private full = el('button', { type: 'button', className: 'full', tabIndex: -1 });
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
    if (document.fullscreenEnabled) this.addFull();
    stage.append(this.root);
    addEventListener('keydown', (e) => {
      if (!this.modal) return;
      const dir = { ArrowUp: 'up', ArrowDown: 'down', KeyW: 'up', KeyS: 'down', Escape: 'back', KeyE: 'ok', ...(this.turn ? { ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'left', KeyD: 'right' } : {}) }[e.code];
      if (dir) { e.preventDefault(); if (!e.repeat || dir !== 'ok') this.nav(dir as 'up'); } else if (e.code === 'Tab') { e.preventDefault(); if (this.modal.querySelector('.book')) this.back?.(); else this.move(e.shiftKey ? -1 : 1); }
    });
  }

  /** The button in the corner that fills the whole screen, and puts it back. */
  private addFull() {
    const b = this.full, draw = () => {
      const on = !!document.fullscreenElement, d = on ? 'M2 0h2v4H0V2h2zM7 0h2v2h2v2H7zM0 7h4v4H2V9H0zM7 7h4v2H9v2H7z' : 'M0 0h4v2H2v2H0zM7 0h4v4H9V2H7zM0 7h2v2h2v2H0zM9 7h2v4H7V9h2z';
      b.innerHTML = `<svg viewBox="-1 -1 13 13" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}"/></svg>`;
      b.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen');
    };
    b.addEventListener('pointerdown', (e) => e.preventDefault()); // a menu's marker stays where it was
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', async () => {
      if (document.fullscreenElement) { await document.exitFullscreen().catch(() => {}); return; }
      try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { return; }
      // Esc pauses the game. Where the browser allows it, a tap still does that in full screen, and holding it leaves.
      await (navigator as Navigator & { keyboard?: { lock?(keys: string[]): Promise<void> } }).keyboard?.lock?.(['Escape']).catch(() => {});
    });
    document.addEventListener('fullscreenchange', draw);
    draw(); this.root.append(b);
  }
  /** Out of the way while a scene plays. */
  quiet(on: boolean) { this.full.classList.toggle('quiet', on); }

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
    this.modal?.remove(); this.turn = null;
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
  /** Turns the journal's page, while it's open. */
  private turn: ((by: number) => void) | null = null;
  close() { this.modal?.remove(); this.modal = null; this.turn = null; this.back = null; this.input.menu = null; this.input.clear(); }

  private move(by: number) {
    const f = [...this.modal!.querySelectorAll<HTMLElement>('button, input')], i = f.indexOf(document.activeElement as HTMLElement);
    this.mark(f[i < 0 ? (by > 0 ? 0 : f.length - 1) : (i + by + f.length) % f.length]);
    audio.play('tick');
  }
  private nav(a: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back') {
    if (this.turn && (a === 'left' || a === 'right')) { this.turn(a === 'left' ? -1 : 1); return; }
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
    return list.flatMap((p) => { const n = [p.sketch && this.sketch(p.sketch, p.scale ?? 1.8, p.alt ?? ''), p.text && el('p', { className: 'hand', textContent: p.text })]; if (p.fresh) n.forEach((q) => q && q.classList.add('fresh')); return n; });
  }
  private sketch(name: string, scale: number, alt: string) {
    const n = el('img', { src: `${ART}pages/${name}.png`, alt, className: 'px' });
    n.onload = () => { n.style.width = `calc(var(--p) * ${n.naturalWidth * scale})`; };
    return n;
  }

  /** The front of the book: how far up you are, what you've worn, and what somebody small dropped. */
  private front(o: Book): [Child[], Child[]] {
    const map = el('canvas', { className: 'map', width: 150, height: 178 }), g = map.getContext('2d')!, ink = '#43291f', paper = '#e8d9b0', next = ROOMS.findIndex(([n]) => !o.been.includes(n)), mid = ([, x, y, w, h]: (typeof ROOMS)[number]) => [Math.round(x + w / 2), Math.round(y + h / 2)];
    map.setAttribute('role', 'img'); map.setAttribute('aria-label', `A map of the castle, ${o.been.length} of ${ROOMS.length} places filled in`);
    const dots = (x0: number, y0: number, x1: number, y1: number, gap: number) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i += gap) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1); };
    g.fillStyle = ink;
    ROOMS.forEach((r, i) => { if (i && o.been.includes(r[0])) { const [ax, ay] = mid(ROOMS[i - 1]), [bx, by] = mid(r); dots(ax, ay, bx, ay, 2); dots(bx, ay, bx, by, 2); } });
    ROOMS.forEach(([n, x, y, w, h], i) => {
      const here = n === o.here; if (!o.been.includes(n) && i !== next) return;
      g.fillStyle = here ? '#c8574a' : paper; g.fillRect(x, y, w, h); g.fillStyle = ink;
      if (i === next) { dots(x, y, x + w, y, 3); dots(x, y + h, x + w, y + h, 3); dots(x, y, x, y + h, 3); dots(x + w, y, x + w, y + h, 3); return; }
      g.fillRect(x, y, w + 1, 1); g.fillRect(x, y + h, w + 1, 1); g.fillRect(x, y, 1, h); g.fillRect(x + w, y, 1, h);
      for (let k = 2; k < w; k += 2) g.fillRect(x + k, y + h - 1 - (k % 4 ? 1 : 0), 1, 1); // a bit of shading along the floor
      if (n === 8 || n === 7 || n === 16 || n === 18) for (let k = 0; k < w; k += 6) g.fillRect(x + k, y - 2, 3, 2); // battlements
      if (n === 6) for (let k = 0; k < 9; k++) g.fillRect(x + 4 + k, y - k, 17 - k * 2 > 0 ? 17 - k * 2 : 1, 1); // its steeple
      if (here) { const [cx, cy] = mid([n, x, y, w, h]); g.fillStyle = '#fff4d0'; g.fillRect(cx - 1, cy - 3, 3, 3); g.fillRect(cx - 2, cy, 5, 3); g.fillRect(cx - 1, cy + 3, 1, 2); g.fillRect(cx + 1, cy + 3, 1, 2); }
    });
    const suit = (sheet: string, i: number) => {
      const k = i === o.worn ? 1.5 : 0.92, u = (v: number) => `calc(var(--p) * ${v * k})`, n = el('div', { className: `px suit${i > o.worn ? ' unknown' : ''}` });
      Object.assign(n.style, { width: u(26), height: u(50), backgroundImage: `url(${ART}hero/${sheet}.png)`, backgroundSize: `${u(896)} auto`, backgroundPosition: `${u(-33)} ${u(-24)}` }); return n;
    };
    return [[el('h3', { textContent: 'The way up' }), map], [el('h3', { textContent: 'What I\'ve worn' }), el('div', { className: 'suits' }, ...CLOTHES.map(suit)), el('h3', { textContent: 'What they dropped' }), el('div', { className: 'keeps' }, ...KEEPS.map((name, n) => { const q = this.px('props', `keepsake_${n}`, 1, o.keeps.includes(n) ? name : 'Not found yet'); if (!o.keeps.includes(n)) q.classList.add('unknown'); return q; }))]];
  }
  /** Opens at the page for where you are. A and D, or a click on either page, turns it. */
  journal(o: Book, read: (n: number) => void, done: () => void) {
    audio.play('paper');
    const left = el('div', { className: 'leaf' }), right = el('div', { className: 'leaf' }), from = el('span', { className: 'turn back' }), to = el('span', { className: 'turn next' }), book = el('div', { className: 'book' }, left, right, from, to);
    let at = Math.max(0, o.chapters.findIndex((c) => c.n === o.here) + 1);
    const draw = () => {
      const c = o.chapters[at - 1], [l, r] = c ? [[el('h3', { textContent: c.name }), ...this.pages(c.left)], this.pages(c.right)] : this.front(o), pad = this.input.device === 'pad';
      left.replaceChildren(...l.filter((k): k is Node => !!k)); right.replaceChildren(...r.filter((k): k is Node => !!k)); right.classList.toggle('low', !!c); for (const p of [left, right]) p.classList.toggle('front', !c);
      from.textContent = at ? (pad ? '←' : 'A') : ''; to.textContent = at < o.chapters.length ? (pad ? '→' : 'D') : '';
      if (c) read(c.n);
    };
    draw(); this.show(book, done); const close = el('button', { type: 'button', className: 'main sr', textContent: 'Close', onclick: () => done() }); book.append(close); this.mark(close);
    this.turn = (by) => { const next = Math.min(o.chapters.length, Math.max(0, at + by)); if (next === at) return; at = next; audio.play('paper'); draw(); for (const p of [left, right]) { p.classList.remove('turned'); void p.offsetWidth; p.classList.add('turned'); } };
    this.modal!.addEventListener('click', (e) => { if (e.target === close) return; const b = book.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) done(); else this.turn?.(e.clientX < b.left + b.width / 2 ? -1 : 1); });
  }
  note(lines: string[], back: string, done: () => void) {
    audio.play('paper');
    this.leaf(el('div', { className: 'paper' }, el('p', { className: 'hand', style: 'text-align:center' }, ...lines.flatMap((l, i) => (i ? [el('br'), l] : [l]))), back && el('p', { className: 'hand small', textContent: back })), done);
  }
  peek(src: string, alt: string, done: () => void) { this.leaf(el('div', {}, el('img', { className: 'peek', src, alt })), done); }

/** The very end: the name, and nothing else to say. */
  fin(done: () => void) { this.show(el('div', { className: 'title fin' }, el('h1', {}, 'Ragged', el('br'), 'Crown'), el('div', { className: 'menu' }, this.button('Title', done, true))), done, true); }
}
