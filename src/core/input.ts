/** One place for keyboard, mouse and gamepad. The game asks about actions, never about keys. */
export type Action = 'left' | 'right' | 'down' | 'jump' | 'interact' | 'use' | 'release' | 'journal' | 'hint' | 'pause' | 'gear1' | 'gear2' | 'gear3' | 'gear4' | 'gear5' | 'gear6' | 'gear7' | 'next' | 'prev';
export type Device = 'keys' | 'pad';

const KEYS: Record<string, Action> = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyS: 'down', ArrowDown: 'down',
  Space: 'jump', KeyW: 'jump', ArrowUp: 'jump', KeyE: 'interact', KeyF: 'use', KeyQ: 'release',
  Digit1: 'gear1', Digit2: 'gear2', Digit3: 'gear3', Digit4: 'gear4', Digit5: 'gear5', Digit6: 'gear6', Digit7: 'gear7', Tab: 'journal', KeyH: 'hint', Escape: 'pause',
};
/** Standard gamepad mapping. */
const PAD: [number, Action][] = [[0, 'jump'], [2, 'interact'], [7, 'use'], [1, 'release'], [8, 'journal'], [3, 'hint'], [9, 'pause'], [14, 'left'], [15, 'right'], [13, 'down'], [5, 'next'], [4, 'prev']];

export class Input {
  /** Pointer in game pixels, or null until the mouse has moved. */
  pointer: { x: number; y: number } | null = null;
  /** Direction of the right stick, when it is being held. */
  stick: { x: number; y: number } | null = null;
  device: Device = 'keys';
  /** True when the last throw came from a key, so the game should choose the target. */
  autoAim = false;
  /** While a menu is open the game hears nothing. */
  menu: ((a: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back') => void) | null = null;
  private held = new Set<Action>();
  private pad = new Set<Action>();
  private hits = new Set<Action>();
  private padMenu = new Set<string>();
  private lastMenu: Input['menu'] = null;
  private off = new AbortController();

  constructor(private stage: HTMLElement, view: { w: number; h: number }) {
    const o = { signal: this.off.signal };
    addEventListener('keydown', (e) => {
      const a = KEYS[e.code];
      if (!a || this.menu || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      this.device = 'keys';
      if (e.repeat) return;
      if (a === 'use') this.autoAim = true;
      this.press(a);
    }, o);
    addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.held.delete(a); }, o);
    addEventListener('blur', () => this.held.clear(), o);
    addEventListener('pointermove', (e) => {
      const r = this.stage.getBoundingClientRect();
      this.pointer = { x: ((e.clientX - r.left) / r.width) * view.w, y: ((e.clientY - r.top) / r.height) * view.h };
      this.device = 'keys';
    }, o);
    this.stage.addEventListener('pointerdown', (e) => {
      if (this.menu || (e.target as HTMLElement).closest('button')) return;
      this.autoAim = false; this.device = 'keys';
      if (e.button === 0) this.press('use'); else if (e.button === 2) this.press('release');
    }, o);
    addEventListener('pointerup', (e) => { if (e.button === 0) this.held.delete('use'); }, o);
    this.stage.addEventListener('wheel', (e) => { if (!this.menu) this.hits.add(e.deltaY > 0 ? 'next' : 'prev'); }, { ...o, passive: true });
    this.stage.addEventListener('contextmenu', (e) => e.preventDefault(), o);
  }

  private press(a: Action) { this.held.add(a); this.hits.add(a); }

  /** Call once per frame. */
  poll() {
    const p = navigator.getGamepads?.().find((g) => g?.connected && g.mapping === 'standard');
    if (!p) { this.pad.clear(); this.stick = null; return; }
    const now = new Set<Action>(PAD.filter(([i]) => p.buttons[i]?.pressed).map(([, a]) => a));
    if (p.axes[0] < -0.4) now.add('left'); if (p.axes[0] > 0.4) now.add('right'); if (p.axes[1] > 0.7) now.add('down');
    const [rx = 0, ry = 0] = [p.axes[2], p.axes[3]];
    this.stick = Math.hypot(rx, ry) > 0.4 ? { x: rx, y: ry } : null;
    if (now.size || this.stick) this.device = 'pad';
    if (this.menu) {
      const nav = new Set<string>();
      if (p.buttons[12]?.pressed || p.axes[1] < -0.6) nav.add('up'); if (p.buttons[13]?.pressed || p.axes[1] > 0.6) nav.add('down');
      if (now.has('left')) nav.add('left'); if (now.has('right')) nav.add('right');
      if (p.buttons[0]?.pressed) nav.add('ok'); if (p.buttons[1]?.pressed || p.buttons[9]?.pressed) nav.add('back');
      // A button still held from opening this menu must not also act inside it.
      const fresh = this.menu !== this.lastMenu;
      this.lastMenu = this.menu;
      if (!fresh) for (const n of nav) if (!this.padMenu.has(n)) this.menu?.(n as 'up');
      this.padMenu = nav; this.pad = now;
      return;
    }
    this.lastMenu = null;
    for (const a of now) if (!this.pad.has(a)) { this.hits.add(a); if (a === 'use') this.autoAim = !this.stick; }
    this.pad = now;
  }

  down(a: Action) { return !this.menu && (this.held.has(a) || this.pad.has(a)); }
  /** True while anything but the hint key is being pressed: somebody is playing. */
  get busy() { return [...this.held, ...this.pad].some((a) => a !== 'hint'); }
  /** True once per press. */
  hit(a: Action) { return this.hits.delete(a); }
  /** Presses nobody wanted are forgotten, so they can't fire later. Jump and down wait for the next physics step. */
  endFrame(stepped: boolean) { const keep = stepped ? [] : (['jump', 'down'] as const).filter((a) => this.hits.has(a)); this.hits.clear(); keep.forEach((a) => this.hits.add(a)); }
  clear() { this.held.clear(); this.hits.clear(); }
  destroy() { this.off.abort(); }
}
