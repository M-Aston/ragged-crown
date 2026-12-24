import Phaser from 'phaser';
import { buildTiles, heroMeta, loadCommon, makeAnims, type HeroMeta } from '../core/assets.ts';
import { audio } from '../core/audio.ts';
import type { Input } from '../core/input.ts';
import { VIEW_H, VIEW_W } from '../core/pixelScale.ts';
import { Quality } from '../core/quality.ts';
import { clearSave, loadSave, onSettings, reached, settings, unlock, wipe, writeSave } from '../core/settings.ts';
import { Body, solidsOf, STEP, type Rect, type World } from '../entities/body.ts';
import { Chain, RANGE, STRETCH } from '../entities/chain.ts';
import { Trauma } from '../fx/trauma.ts';
import { Machine, type Puzzle, type State } from '../puzzles/machine.ts';
import type { Hud } from '../ui/Hud.ts';
import type { Overlay, Page, Tip } from '../ui/overlay.ts';

export type Gear = 'chain' | 'lantern' | 'hammer';
const ICON: Record<Gear, number> = { chain: 0, lantern: 1, hammer: 3 };
const SHOULDER = 26;
/** How far a splash of lantern fire carries. */
const FIRE = 78;

export interface LevelDef {
  /** 1 for the first level. */
  n: number; key: string; name: string; tiles: string; map: string[]; ambient: number; start: [number, number]; puzzle: Puzzle;
  gear: (s: State) => Gear[];
  /** What is being worn. */
  outfit: (s: State) => string;
  sheets: string[];
  /** Wearing the anchor boots: hold down to sink, press it in the air to stomp. */
  boots?: (s: State) => boolean;
  journal: { when: (s: State) => boolean; page: 'left' | 'right'; entry: Page }[];
}

/** Something the gear can touch: `pull` for the chain, `burn` for fire, `smash` for the hammer, `poke` for a harmless chain hit. */
export interface Thing {
  id: string; at: () => [number, number]; r: number; live: () => boolean;
  poke?: (x: number, y: number) => void;
  burn?: () => void;
  smash?: () => void;
  pull?: {
    seconds: number;
    /** Why it won't move, if it won't. Null means it will. */
    stuck?: () => string | null;
    /** Draws it part way, 0 to 1. Called every step, so it must only depend on k. */
    show: (k: number) => void;
    /** About six times a second while heaving. */
    beat?: () => void;
    done: () => void;
    /** Pulled hand over hand rather than once: never finishes by itself. */
    drag?: (dir: number) => void;
  };
}
export interface Use { id: string; x: number; y: number; reach?: number; live: () => boolean; act: () => void }
export interface Flicker { light: Phaser.GameObjects.Light; base: number; seed: number }

/** Everything the levels share: the hero, the gear, light, sound, saving, hints and menus. */
export abstract class Room extends Phaser.Scene {
  protected machine!: Machine; protected body!: Body; protected world!: World; protected chain!: Chain;
  protected hero!: Phaser.GameObjects.Sprite; protected meta!: HeroMeta;
  protected was = { x: 0, y: 0 }; protected facing = 1;
  /** A one-off animation that has to finish before the usual ones take over. */
  protected act = ''; protected stun = 0; protected hold = 0; protected clock = 0;
  protected mode: 'title' | 'intro' | 'play' | 'out' | 'done' = 'title';
  protected things: Thing[] = []; protected uses: Use[] = [];
  protected blocks = new Map<string, Rect>();
  protected held = 0;
  protected hooked: Thing | null = null;
  protected strain: Record<string, number> = {};
  protected trauma!: Trauma; protected quality!: Quality;
  protected dust!: Phaser.GameObjects.Particles.ParticleEmitter; protected sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  protected chips!: Phaser.GameObjects.Particles.ParticleEmitter; protected embers!: Phaser.GameObjects.Particles.ParticleEmitter; protected drops!: Phaser.GameObjects.Particles.ParticleEmitter;
  protected heroLight!: Phaser.GameObjects.Light; protected flashLight!: Phaser.GameObjects.Light; protected hintLight!: Phaser.GameObjects.Light;
  protected flickers: Flicker[] = [];
  protected seconds = 0; protected hints = 0; protected stuck = 0;
  protected taught = new Set<string>();
  protected camX = 0; protected camY = 0; protected lookX = 0;
  protected ui!: Overlay; protected keys!: Input;
  private rising: { im: Phaser.GameObjects.Image; id: string; t: number; seconds: number; then?: () => void }[] = [];
  private slackFor = 0; private acc = 0; private beatAt = 0; private pullFace = 1; private rope = 0; private cool = 0; private stepped = false;
  private hintFor = ''; private hintStep = 0; private hintHeld = 0; private lastFoot = 0; private glint = 0; private base: Rect[] = []; private sinceNo = 0;

  constructor(readonly def: LevelDef) { super(def.key); }

  // ---------------------------------------------------------------- what each level fills in
  protected abstract build(): void;
  /** Puts everything where the saved state says it is, with no fanfare. */
  protected abstract sync(): void;
  protected abstract react(event: string): void;
  protected begin() { this.play(); }
  protected tick(_awake: boolean) {}
  protected frame(_alpha: number, _delta: number) {}
  protected lesson(): Tip[] { return []; }
  protected look(): { x: number; y: number } { return { x: this.body.x + this.facing * 24, y: this.body.y - 60 }; }

  // ---------------------------------------------------------------- life cycle
  init() { this.ui = this.registry.get('ui') as Overlay; this.keys = this.registry.get('input') as Input; }
  preload() { loadCommon(this, this.def.tiles, ...this.def.sheets); }

  create() {
    const { def } = this, save = loadSave(def.n), keep = save && !save.state.out ? save : null;
    this.ui.useAtlas('props', this.cache.json.get('propsAtlas')); this.ui.useAtlas('ui', this.cache.json.get('uiAtlas'));
    def.sheets.forEach((s) => makeAnims(this, s));
    this.meta = heroMeta(this);
    this.machine = new Machine(def.puzzle, keep?.state);
    this.seconds = keep?.seconds ?? 0; this.hints = keep?.hints ?? 0;
    this.base = solidsOf(def.map);
    this.blocks = new Map(); this.world = { solids: this.base, platforms: [], water: null, heavy: false };
    this.body = new Body(...def.start); this.was = { x: def.start[0], y: def.start[1] };
    this.facing = 1; this.act = ''; this.mode = 'title'; this.hooked = null; this.held = 0; this.strain = {};
    this.stun = this.hold = this.acc = this.clock = this.cool = this.stuck = this.hintStep = this.hintHeld = this.glint = this.lookX = 0; this.hintFor = '';
    this.things = []; this.uses = []; this.flickers = []; this.rising = []; this.taught = new Set();
    this.held = Math.max(0, def.gear(this.s).length - 1);
    audio.theme = def.n; audio.setLayer(0);

    this.lights.enable().setAmbientColor(def.ambient);
    buildTiles(this, def.tiles, def.map);
    this.heroLight = this.lights.addLight(0, 0, 78, 0xffd0a0, 1.25, 24);
    this.flashLight = this.lights.addLight(0, 0, 220, 0xffd9a0, 0, 26);
    this.hintLight = this.lights.addLight(0, 0, 60, 0xb8f4ff, 0, 18);
    this.emitters();
    this.hero = this.add.sprite(...def.start, `hero-${this.sheet()}`).setLighting(true).setDepth(20);
    this.hero.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => { const a = this.act; this.act = ''; if (a) this.acted(a); });
    this.chain = new Chain(this, 22, (x, y) => this.floorUnder(x, y));

    const cam = this.cameras.main;
    this.trauma = new Trauma(cam);
    const [bloom] = Phaser.Actions.AddEffectBloom(cam, { threshold: 0.8, blurRadius: 2, blurSteps: 6, blurQuality: 2, blendAmount: 0.55 });
    this.quality = new Quality([() => { bloom.parallelFilters.active = false; }, () => { this.dust.maxAliveParticles = 30; this.embers.maxAliveParticles = 40; }]);
    const apply = () => { this.trauma.scale = settings.shake; audio.volumes(); };
    apply(); onSettings(apply);

    this.build();
    this.machine.onEmit((e) => { if (e === 'save') { this.save(); this.stuck = 0; } else this.react(e); });
    this.sync(); this.solids();
    if (this.gearNow === 'chain') this.chain.hang(this.handAt()); else if (this.gearNow) this.chain.stow();
    this.was = { x: this.body.x, y: this.body.y };
    const eye = this.look(); this.camX = this.clampX(eye.x - VIEW_W / 2); this.camY = this.clampY(eye.y - VIEW_H / 2);
    this.trauma.x = Math.round(this.camX); this.trauma.y = Math.round(this.camY); this.trauma.update(0);
    this.scene.launch('Hud');
    this.events.once(Phaser.Scenes.Events.UPDATE, () => {
      if (this.registry.get('play')) { this.registry.set('play', false); this.start(); return; }
      const p = reached();
      this.ui.title({ level: def.name, canContinue: !!save || p.reached > 1, reached: p.reached, names: this.registry.get('names') as string[], start: () => { wipe(); this.goto(1); }, resume: () => this.start(), pick: (n) => { clearSave(n); this.goto(n); } });
    });
  }

  protected get hud() { return this.scene.get('Hud') as Hud; }
  protected get s() { return this.machine.state; }
  protected get awake() { return this.mode === 'play' && !this.ui.open; }

  private start() {
    this.ui.close(); unlock(this.def.n);
    this.begin();
  }
  protected play() { this.mode = 'play'; this.showHud(); }
  protected goto(n: number) { this.registry.set('play', true); this.leave((this.registry.get('levels') as string[])[n - 1]); }
  private leave(key: string) { this.ui.close(); this.go(); this.scene.stop('Hud'); if (key === this.def.key) this.scene.restart(); else this.scene.start(key); }
  private save() { writeSave(this.def.n, { state: this.s, seconds: this.seconds, hints: this.hints }); }

  /** Freezes the world while something is on screen to read. */
  protected halt() { this.keys.clear(); this.time.paused = true; this.tweens.pauseAll(); this.anims.pauseAll(); this.ui.tips([]); this.hud.reticle(null); this.aiming(false); }
  protected go() { this.ui.close(); this.time.paused = false; this.tweens.resumeAll(); this.anims.resumeAll(); }
  private pause() { this.halt(); this.ui.pause({ name: this.def.name, resume: () => this.go(), restart: () => { clearSave(this.def.n); this.goto(this.def.n); }, title: () => { this.registry.set('play', false); this.leave(this.def.key); } }); }
  private aiming(on: boolean) { document.getElementById('stage')!.classList.toggle('aiming', on); }

  /** Fades out, moves the hero, fades back. */
  protected respawn(x: number, y: number, then?: () => void) {
    if (this.mode !== 'play') return;
    this.mode = 'out'; this.release(true);
    this.cameras.main.fadeOut(260, 7, 6, 13);
    this.time.delayedCall(420, () => {
      this.body.put(x, y); this.rising = []; this.was = { x, y }; this.act = ''; this.stun = 0; then?.();
      if (this.gearNow === 'chain') this.chain.hang(this.handAt());
      this.cameras.main.fadeIn(300, 7, 6, 13); this.mode = 'play';
    });
  }
  protected finish(wait = 1100) {
    this.mode = 'out'; this.release(true); this.ui.tips([]); this.hud.reticle(null); this.aiming(false);
    this.cameras.main.fadeOut(wait, 7, 6, 13);
    const names = this.registry.get('levels') as string[], more = this.def.n < names.length;
    if (more) unlock(this.def.n + 1);
    this.time.delayedCall(wait + 350, () => {
      this.mode = 'done'; this.halt(); this.hud.show({ gear: [], held: 0, journal: false });
      this.ui.complete({ name: this.def.name, seconds: this.seconds, hints: this.hints, next: more ? () => this.goto(this.def.n + 1) : null, again: () => { clearSave(this.def.n); this.goto(this.def.n); }, title: () => { this.registry.set('play', false); this.leave(more ? names[this.def.n] : this.def.key); } });
    });
  }

  // ---------------------------------------------------------------- building blocks
  protected put(frame: string, x: number, y: number, depth = 5, lit = true) { return this.add.image(x, y, 'props', frame).setOrigin(0.5, 1).setDepth(depth).setLighting(lit); }
  protected light(x: number, y: number, r: number, color: number, k: number, z = 24) { return this.lights.addLight(x, y, r, color, k, z); }
  protected flicker(light: Phaser.GameObjects.Light) { const f = { light, base: light.intensity, seed: this.flickers.length * 1.7 }; this.flickers.push(f); return f; }
  protected torchAt(x: number, y: number, k = 2.6, r = 180) {
    this.add.sprite(x, y, 'props', 'torch_0').setOrigin(0.5, 1).setDepth(5).play({ key: 'p-torch', startFrame: Math.floor(x) % 6 });
    this.add.pointlight(x, y - 26, 0xff8a30, 40, 0.1, 0.05).setDepth(6);
    return this.flicker(this.light(x, y - 26, r, 0xffa050, k, 26));
  }
  /** A gate that rises into the stone above it. */
  protected setGate(im: Phaser.GameObjects.Image, id: string, k: number) {
    const h = im.frame.height, up = Math.round(h * 0.86 * k), foot = (im.getData('foot') as number | undefined) ?? im.y;
    im.setData('foot', foot);
    im.setCrop(0, up, im.frame.width, h - up).setY(foot - up);
    if (k > 0.8) this.unblock(id);
  }
  protected raise(im: Phaser.GameObjects.Image, id: string, ms = 700, then?: () => void) {
    audio.play('gate'); this.trauma.add(0.25);
    this.rising.push({ im, id, t: 0, seconds: ms / 1000, then });
  }
  /** Gates move in game time, because they decide where you can walk. */
  private lift() {
    for (const g of this.rising) {
      g.t = Math.min(1, g.t + STEP / g.seconds); this.setGate(g.im, g.id, g.t * g.t);
      if (g.t >= 1) g.then?.();
    }
    this.rising = this.rising.filter((g) => g.t < 1);
  }
  protected block(id: string, x: number, y: number, w: number, h: number) { this.blocks.set(id, { x, y, w, h }); this.solids(); }
  protected unblock(id: string) { if (this.blocks.delete(id)) this.solids(); }
  private solids() { this.world.solids = [...this.base, ...this.blocks.values()]; }
  private floorUnder(x: number, y: number) {
    let f = Infinity;
    for (const s of this.world.solids) if (x > s.x && x < s.x + s.w && s.y >= y - 2) f = Math.min(f, s.y);
    return f;
  }
  protected flash(x: number, y: number, k: number, color = 0xffd9a0) {
    this.flashLight.setPosition(x, y).setColor(color).setIntensity(k * settings.flash);
    this.tweens.add({ targets: this.flashLight, intensity: 0, duration: 520, ease: 'Quad.easeOut' });
  }
  protected puff(x: number, y: number) { const p = this.add.sprite(x, y, 'fx', 'puff_0').setDepth(30).play('puff'); p.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => p.destroy()); }
  protected view(x: number, y: number) { return { x: x - this.trauma.x, y: y - this.trauma.y }; }
  protected say(text: string) { this.ui.say(text, () => this.view(this.hero.x, this.hero.y - 46)); }
  protected sayFrom(text: string, at: () => [number, number]) { this.ui.say(text, () => this.view(...at())); }
  protected hear(text: string, x: number, y: number) { this.ui.hear(text, () => this.view(x, y)); }
  protected entry() { this.showHud(); this.hud.pulse('book'); audio.play('note'); }
  protected showHud() { const g = this.def.gear(this.s); this.hud.show({ gear: g.map((k) => ICON[k]), held: Math.min(this.held, g.length - 1), journal: this.def.journal.some((j) => j.when(this.s)) }); }
  /** Stops everything for the new piece of gear. */
  protected claim(icon: number, name: string, line: string, then?: () => void) { this.halt(); this.ui.claim({ icon, name, line }, () => { this.go(); this.held = Math.max(0, this.def.gear(this.s).length - 1); this.regear(); this.hud.pulse('gear'); then?.(); }); }

  private emitters() {
    const dot = (frame: string | string[], max: number, c: object) => this.add.particles(0, 0, 'fx', { frame, emitting: false, reserve: max, maxAliveParticles: max, ...c } as never).setDepth(30);
    this.dust = dot(['dot_1', 'dot_2'], 90, { lifespan: { min: 300, max: 900 }, speedX: { min: -45, max: 45 }, speedY: { min: -40, max: 4 }, gravityY: 30, alpha: { start: 0.55, end: 0 }, tint: 0x8f8c98 });
    this.sparks = dot(['dot_2', 'dot_3'], 120, { lifespan: { min: 200, max: 600 }, speed: { min: 40, max: 190 }, gravityY: 420, color: [0xffffff, 0xfcc23c, 0xf47a20, 0x6a1a24], blendMode: 'ADD' });
    this.embers = dot(['dot_1', 'dot_2', 'dot_3'], 160, { lifespan: { min: 300, max: 1000 }, speedX: { min: -26, max: 26 }, speedY: { min: -80, max: -14 }, gravityY: -40, scale: { start: 1, end: 0.3 }, color: [0xfff4b0, 0xfcc23c, 0xf47a20, 0xc23a1e, 0x3a1420], blendMode: 'ADD' });
    this.drops = dot(['dot_2', 'dot_3'], 90, { lifespan: { min: 300, max: 800 }, speedX: { min: -70, max: 70 }, speedY: { min: -170, max: -40 }, gravityY: 520, tint: [0x94dccc, 0x4aa0a4, 0xe4ffff] });
    this.chips = this.add.particles(0, 0, 'props', { frame: ['chip_0', 'chip_1', 'chip_2'], emitting: false, reserve: 50, maxAliveParticles: 50, lifespan: 1300, speedX: { min: -120, max: 120 }, speedY: { min: -190, max: 20 }, gravityY: 620, alpha: { values: [1, 1, 1, 0] } }).setDepth(17);
  }

  // ---------------------------------------------------------------- gear
  protected get gearNow(): Gear | undefined { const g = this.def.gear(this.s); return g[Math.min(this.held, g.length - 1)]; }
  protected sheet() { const o = this.def.outfit(this.s); return o === 'prisoner' ? o : `${o}_${this.gearNow === 'lantern' || this.gearNow === 'hammer' ? this.gearNow : 'none'}`; }
  private swap(to: number) {
    const n = this.def.gear(this.s).length;
    if (n < 2 || this.hooked || this.act === 'reach') return;
    this.act = ''; this.held = (to + n) % n; audio.play(this.gearNow === 'chain' ? 'links' : 'clunk'); this.taught.add('swap'); this.regear();
  }
  protected regear() { if (this.gearNow === 'chain') { if (this.chain.mode === 'away') this.chain.hang(this.handAt()); } else { this.release(true); this.chain.stow(); } this.showHud(); }

  // ---------------------------------------------------------------- the hero
  protected pose(name: string, frame: number) { this.hero.stop().setTexture(`hero-${this.sheet()}`, this.meta.anims[name].row * this.meta.columns + frame); }
  protected loop(name: string) { this.hero.play(`${this.sheet()}-${name}`, true); }
  protected playAct(name: string, from = 0) { this.act = name; this.hero.play({ key: `${this.sheet()}-${name}`, startFrame: from }); }
  protected acted(_name: string) {}
  protected handAt(x = this.body.x, y = this.body.y) {
    const f = Number(this.hero?.frame?.name ?? 0) || 0, row = Math.floor(f / this.meta.columns), col = f % this.meta.columns;
    const name = Object.keys(this.meta.anims).find((n) => this.meta.anims[n].row === row) ?? 'idle', h = this.meta.hands[name];
    const [hx, hy] = h[Math.min(col, h.length - 1)];
    return { x: x + hx * this.facing, y: y + hy };
  }

  update(_time: number, delta: number) {
    this.keys.poll();
    const busy = this.ui.open;
    if (this.awake) this.commands(delta);
    this.stepped = false;
    if (this.hold > 0) this.hold -= delta / 1000;
    else if (!busy || this.mode === 'title') {
      this.acc = Math.min(this.acc + delta / 1000, 0.1);
      while (this.acc >= STEP) { this.acc -= STEP; this.step(); this.stepped = true; }
    }
    this.keys.endFrame(this.stepped);
    this.draw(this.acc / STEP, delta);
    this.quality.frame(delta);
  }

  private commands(delta: number) {
    const k = this.keys;
    if (k.hit('pause')) { this.pause(); return; }
    if (k.hit('journal') && this.def.journal.some((j) => j.when(this.s))) { this.openJournal(); return; }
    this.seconds += delta / 1000; this.stuck += delta / 1000;
    if (k.down('hint')) { this.hintHeld += delta; if (this.hintHeld > 450 && this.hintHeld - delta <= 450) this.whisper(); } else this.hintHeld = 0;
    (['gear1', 'gear2', 'gear3'] as const).forEach((g, i) => { if (k.hit(g) && i < this.def.gear(this.s).length && i !== this.held) this.swap(i); });
    if (k.hit('next')) this.swap(this.held + 1); if (k.hit('prev')) this.swap(this.held - 1);
    if (k.hit('release') && this.hooked) this.release();
    const use = this.nearest();
    if (k.hit('interact')) { if (this.hooked) this.release(); if (use && this.act !== 'reach') { this.act = ''; use.act(); return; } }
    if (k.hit('use')) this.fire();
    const tips: Tip[] = [];
    if (use && this.act !== 'reach' && !this.keys.down('use')) tips.push({ ...this.view(use.x, use.y), keys: ['E'] });
    else if (this.hooked) { if (!this.taught.has('pull')) tips.push(...this.overHead(this.keys.autoAim ? 'Hold F' : 'Hold')); } else tips.push(...this.lesson());
    if (this.stuck > 50 && !tips.length) tips.push({ ...this.view(this.hero.x, this.hero.y - 46), keys: ['Hold H'] });
    if (this.hudBook()) tips.push({ ...this.hud.bookAt, y: 48, keys: ['Tab'] });
    this.ui.tips(tips);
    this.aim();
  }
  private hudBook() { return !this.taught.has('journal') && this.def.journal.some((j) => j.when(this.s)); }
  /** Keys over the hero's own head. */
  protected overHead(...keys: string[]): Tip[] { return [{ ...this.view(this.hero.x, this.hero.y - 48), keys }]; }

  private openJournal() {
    this.taught.add('journal'); this.halt();
    const on = (p: 'left' | 'right') => this.def.journal.filter((j) => j.page === p && j.when(this.s)).map((j) => j.entry);
    this.ui.journal(on('left'), on('right'), () => this.go());
  }

  private nearest() {
    return this.uses.filter((u) => Math.abs(u.x - this.body.x) < (u.reach ?? 20) && this.body.y - u.y > -10 && this.body.y - u.y < 96 && (this.body.grounded || this.body.wet) && u.live()).sort((a, b) => Math.abs(a.x - this.body.x) - Math.abs(b.x - this.body.x))[0];
  }

  private whisper() {
    const h = this.machine.hint();
    if (!h) return;
    if (h.lines[0] !== this.hintFor) { this.hintFor = h.lines[0]; this.hintStep = 0; }
    audio.play('whisper');
    this.ui.say(h.lines[Math.min(2, this.hintStep)], () => this.view(this.hero.x, this.hero.y - 46), { look: 'whisper', ms: 5500 });
    this.hintStep++; this.hints++; this.stuck = 0;
    this.hintLight.setPosition(...h.focus);
    this.tweens.killTweensOf(this.hintLight);
    this.tweens.add({ targets: this.hintLight, intensity: { from: 0, to: 3.2 }, duration: 700, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
  }

  // ---------------------------------------------------------------- aiming and using
  private get from() { return { x: this.body.x, y: this.body.y - SHOULDER }; }
  protected reach(t: Thing) { const [x, y] = t.at(); return Math.hypot(x - this.from.x, y - this.from.y); }
  private aimPoint() {
    const f = this.from, k = this.keys;
    if (k.stick) return { x: f.x + k.stick.x * 90, y: f.y + k.stick.y * 90 };
    if (k.pointer && !k.autoAim && k.device === 'keys') return { x: k.pointer.x + this.trauma.x, y: k.pointer.y + this.trauma.y };
    return null;
  }
  private fits(t: Thing) { const g = this.gearNow; return g === 'chain' ? !!t.pull : g === 'lantern' ? !!t.burn : !!t.smash; }
  private get far() { return this.gearNow === 'lantern' ? FIRE : RANGE; }

  /** What a throw towards this point would catch. Forgiving, and useful targets win ties. */
  private targetAt(p: { x: number; y: number } | null): Thing | null {
    const live = this.things.filter((t) => t.live()), good = live.filter((t) => this.fits(t)), f = this.from;
    const near = (a: Thing, b: Thing) => this.reach(a) - this.reach(b);
    if (!p) return good.filter((t) => this.reach(t) < this.far * 1.35).sort(near)[0] ?? null;
    const on = (t: Thing, slack: number) => { const [x, y] = t.at(); return Math.hypot(x - p.x, y - p.y) < t.r + slack; };
    const under = good.find((t) => on(t, 7)) ?? (this.gearNow === 'chain' ? live.find((t) => t.poke && on(t, 2)) : undefined);
    if (under) return under;
    const angle = Math.atan2(p.y - f.y, p.x - f.x);
    return good.filter((t) => this.reach(t) < this.far && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.at()[1] - f.y, t.at()[0] - f.x) - angle)) < 0.22).sort(near)[0] ?? null;
  }

  private aim() {
    const p = this.aimPoint(), g = this.gearNow, ready = !!g && g !== 'hammer' && !this.hooked;
    this.aiming(ready && this.keys.device === 'keys');
    if (!ready || !(p || this.keys.pointer)) { this.hud.reticle(null); return; }
    const at = p ?? { x: this.keys.pointer!.x + this.trauma.x, y: this.keys.pointer!.y + this.trauma.y }, t = this.targetAt(at);
    if (t && this.fits(t)) { const v = this.view(...t.at()); this.hud.reticle({ ...v, kind: this.reach(t) <= this.far ? 1 : 2 }); } else this.hud.reticle({ ...this.view(at.x, at.y), kind: 0 });
  }

  private fire() {
    const g = this.gearNow;
    if (this.stun > 0 || this.cool > 0) return;
    if (g === 'chain') { if (this.chain.mode === 'idle') this.throwChain(); } else if (g === 'lantern') this.throwFire(); else if (g === 'hammer') this.swing();
  }

  private turnTo(x: number) { if (Math.abs(x - this.body.x) > 3) this.facing = Math.sign(x - this.body.x); }

  private throwChain() {
    const f = this.from, p = this.aimPoint(), t = this.targetAt(p), tp = t ? { x: t.at()[0], y: t.at()[1] } : null;
    const to = tp && t!.pull ? tp : p ?? { x: f.x + this.facing * 70, y: f.y + 4 };
    const d = Math.hypot(to.x - f.x, to.y - f.y) || 1, k = Math.min(1, RANGE / d);
    const x = f.x + (to.x - f.x) * k, y = Math.min(this.floorUnder(this.body.x, this.body.y), f.y + (to.y - f.y) * k);
    this.taught.add('throw'); this.turnTo(to.x);
    this.playAct('attack', 2); audio.play('throw');
    this.chain.throwTo(x, y, () => {
      if (t && k === 1 && t.live()) {
        if (t.pull) {
          this.chain.hook(...t.at()); this.hooked = t; this.beatAt = 0; this.act = '';
          this.rope = Math.max(STRETCH, this.reach(t) + 4);
          this.pullFace = Math.abs(t.at()[0] - this.body.x) > 14 ? Math.sign(t.at()[0] - this.body.x) : this.facing;
          audio.play('hook'); this.sparks.explode(7, ...t.at()); this.trauma.add(0.1);
        } else t.poke!(x, y);
      } else if (t?.pull) { this.taught.add('far'); this.missed(t); } else if (!this.chainHit(x, y) && k === 1) { audio.play('clink'); this.sparks.explode(3, x, y); }
    });
  }
  /** Anything loose the chain might clip. */
  protected chainHit(_x: number, _y: number) { return false; }
  protected missed(_t: Thing) {}

  private throwFire() {
    const f = this.from, p = this.aimPoint(), t = this.targetAt(p);
    const to = t ? { x: t.at()[0], y: t.at()[1] } : p ?? { x: f.x + this.facing * 60, y: f.y };
    const a = Math.atan2(to.y - f.y, to.x - f.x), d = Math.min(FIRE, Math.hypot(to.x - f.x, to.y - f.y));
    this.turnTo(to.x); this.cool = 0.36; this.playAct('attack', 2); this.taught.add('fire');
    if (this.body.wet && this.body.y - TALL_WET > (this.world.water ?? Infinity)) { audio.play('hiss'); audio.play('bubble'); return; }
    audio.play('fire'); this.trauma.add(0.08); this.flash(f.x + Math.cos(a) * d * 0.7, f.y + Math.sin(a) * d * 0.7, 2.4, 0xff9a40);
    for (let i = 0; i < 26; i++) {
      const u = (i / 26) * d, w = (Math.random() - 0.5) * u * 0.42;
      this.time.delayedCall((u / d) * 110, () => this.embers.emitParticleAt(f.x + Math.cos(a) * u - Math.sin(a) * w, f.y + Math.sin(a) * u + Math.cos(a) * w, 2));
    }
    this.time.delayedCall(110, () => { for (const q of this.things) if (q.burn && q.live() && this.reach(q) < FIRE + 4 && (q === t || Math.hypot(q.at()[0] - f.x - Math.cos(a) * d, q.at()[1] - f.y - Math.sin(a) * d) < q.r + 6)) { q.burn(); break; } });
  }

  private swing() {
    this.cool = 0.42; this.playAct('attack', 1); this.taught.add('swing'); audio.play('swing');
    this.time.delayedCall(170, () => {
      const x = this.body.x + this.facing * 24, y = this.body.y - 14;
      const t = this.things.filter((q) => q.smash && q.live() && Math.hypot(q.at()[0] - x, (q.at()[1] - y) * 0.6) < q.r + 14).sort((a, b) => Math.abs(a.at()[0] - x) - Math.abs(b.at()[0] - x))[0];
      if (t) { this.hold = 0.06; this.trauma.add(0.45); this.sparks.explode(18, x, y); this.flash(x, y, 2.6); t.smash!(); return; }
      if (!this.body.grounded) return;
      audio.play('slam'); this.trauma.add(0.34); this.dust.explode(16, x, this.body.y);
      const s = this.add.sprite(x, this.body.y - 8, 'fx', 'shock_0').setDepth(29).setScale(0.7).setBlendMode(Phaser.BlendModes.ADD).play('shock');
      s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy());
    });
  }

  protected release(quiet = false) {
    if (this.hooked) { this.hooked = null; if (!quiet) audio.play('links'); }
    this.chain.tension = 0; this.chain.letGo();
  }

  /** One step of leaning on the chain. The thing's position depends only on how much work has gone in. */
  private pullStep(dir: number): boolean {
    const t = this.hooked!, b = this.body, pull = t.pull!, [tx, ty] = t.at();
    this.chain.end = { x: tx, y: ty };
    if (!t.live()) { this.release(true); return false; }
    // Something you drag along is let go when you stop holding on.
    this.slackFor = this.keys.down('use') ? 0 : this.slackFor + STEP;
    if (pull.drag && this.slackFor > 0.4) { this.release(); return false; }
    const backing = dir !== 0 && dir === -this.pullFace && this.reach(t) > this.rope - 4;
    const on = (this.keys.down('use') || backing) && (b.grounded || b.wet) && this.stun <= 0;
    this.chain.tension = on ? 1 : this.keys.down('use') ? 0.6 : 0;
    if (!on) { if (Math.abs(tx - b.x) > 14) this.pullFace = Math.sign(tx - b.x); return false; }
    this.facing = this.pullFace; this.beatAt -= STEP;
    const no = pull.stuck?.();
    if (no !== null && no !== undefined) {
      if (this.beatAt <= 0) { this.beatAt = 0.5; audio.play('taut'); if (no && this.clock - this.sinceNo > 4) { this.say(no); this.sinceNo = this.clock; } }
      return true;
    }
    if (this.beatAt <= 0) { this.beatAt = 0.17; audio.play('heave'); pull.beat?.(); }
    if (pull.drag) {
      pull.drag(Math.sign(b.x - tx));
      if ((this.strain[t.id] = (this.strain[t.id] ?? 0) + STEP) > 0.6) this.taught.add('pull');
      return true;
    }
    const k = this.strain[t.id] = Math.min(1, (this.strain[t.id] ?? 0) + STEP / pull.seconds);
    pull.show(k);
    if (k >= 1) { this.taught.add('pull'); this.strain[t.id] = 0; this.release(true); this.stun = 0.14; b.vx = -this.pullFace * 60; pull.done(); }
    return true;
  }

  /** The chain only pays out so far. On the ground that stops you; in the air it swings you. */
  private tetherTo([tx, ty]: [number, number]) {
    const b = this.body, dx = b.x - tx, dy = b.y - SHOULDER - ty, d = Math.hypot(dx, dy);
    if (d <= this.rope) return;
    if (b.grounded || b.wet) {
      const most = Math.sqrt(Math.max(0, this.rope ** 2 - dy * dy));
      if (Math.abs(dx) > most) { b.x = tx + Math.sign(dx) * most; if (b.vx * dx > 0) b.vx = 0; }
      return;
    }
    const nx = dx / d, ny = dy / d, out = b.vx * nx + b.vy * ny;
    b.x = tx + nx * this.rope; b.y = ty + ny * this.rope + SHOULDER;
    if (out > 0) { b.vx -= out * nx; b.vy -= out * ny; }
  }

  // ---------------------------------------------------------------- one sixtieth of a second
  private step() {
    const b = this.body, k = this.keys, awake = this.awake;
    this.was = { x: b.x, y: b.y }; this.clock += STEP;
    this.stun = Math.max(0, this.stun - STEP); this.cool = Math.max(0, this.cool - STEP);
    const input = awake && this.stun <= 0 && this.act !== 'reach' ? Number(k.down('right')) - Number(k.down('left')) : 0;
    const heaving = this.hooked && awake ? this.pullStep(input) : false;
    const dir = heaving ? 0 : input;
    if (this.mode !== 'done') {
      const push = b.vx, boots = this.def.boots?.(this.s);
      this.world.heavy = !!boots && awake && b.wet && k.down('down');
      if (boots && awake && k.hit('down') && !b.grounded && !b.wet && !this.hooked) { b.stomping = true; b.vx = 0; b.vy = Math.max(b.vy, 160); audio.play('swing'); }
      b.step({ dir, jump: awake && this.stun <= 0 && !heaving && k.hit('jump'), jumpHeld: k.down('jump'), down: awake && k.down('down') }, this.world);
      if (this.stun > 0 && this.mode !== 'title') b.vx = push * 0.95; // let a shove carry
      if (this.hooked) this.tetherTo(this.hooked.at());
    }
    if (dir) { this.taught.add('move'); this.facing = dir; }
    if (b.jumped) { this.taught.add('jump'); if (b.wet) { audio.play('splash'); this.drops.explode(12, b.x, this.world.water!); } else { audio.play('jump'); this.dust.explode(4, b.x, b.y); } }
    if (b.landed > 120) { audio.play('land'); if (this.gearNow === 'chain') audio.play('links'); this.dust.explode(6, b.x, b.y); if (b.landed > 280) this.trauma.add(0.08); }
    if (b.slammed) { audio.play('slam'); this.trauma.add(0.4); this.dust.explode(22, b.x, b.y); }
    this.lift(); this.tick(awake);
    this.animate(heaving);
    this.chain.step(this.handAt());
  }

  private animate(heaving: boolean) {
    const b = this.body;
    if (this.mode === 'title' || this.act) return;
    if (this.mode === 'done') { this.pose('jump', 3); return; }
    if (heaving) this.loop('pull');
    else if (this.stun > 0) this.pose('pull', 3);
    else if (b.stomping) this.pose('jump', 3);
    else if (b.floating && !this.world.heavy) this.pose('jump', Math.floor(this.clock * 2.4) % 2 + 1);
    else if (!b.grounded) this.pose('jump', b.vy < -140 ? 0 : b.vy < 0 ? 1 : b.vy < 140 ? 2 : 3);
    else if (Math.abs(b.vx) > 25) {
      this.loop('run');
      const f = this.hero.anims.currentFrame?.index ?? 0;
      if (f !== this.lastFoot && (f === 1 || f === 5)) {
        audio.play(b.wet ? 'bubble' : 'step'); if (Math.random() < 0.5 && !b.wet) this.dust.explode(1, b.x, b.y - 1);
        if (this.chain.mode !== 'away') audio.play('links');
      }
      this.lastFoot = f;
    } else this.loop('idle');
  }

  private clampX(x: number) { return Phaser.Math.Clamp(x, 0, this.def.map[0].length * 16 - VIEW_W); }
  private clampY(y: number) { return Phaser.Math.Clamp(y, 0, Math.max(0, this.def.map.length * 16 - VIEW_H - (this.def.map.length * 16 - VIEW_H < 16 ? 16 : 0))); }

  private draw(alpha: number, delta: number) {
    const b = this.body, rx = Phaser.Math.Linear(this.was.x, b.x, alpha), ry = Phaser.Math.Linear(this.was.y, b.y, alpha), x = Math.round(rx), y = Math.round(ry);
    const [ox, oy] = this.meta.origin, [fw, fh] = this.meta.frame;
    // The body sits left of centre in its frame, so the origin mirrors with it.
    this.hero.setFlipX(this.facing < 0).setOrigin(this.facing < 0 ? 1 - ox / fw : ox / fw, oy / fh).setPosition(x, y);
    this.chain.draw(alpha, this.handAt(x, y));

    const eye = this.look(), ease = 1 - Math.exp(-delta * 0.006);
    this.camX += (this.clampX(eye.x - VIEW_W / 2) - this.camX) * ease; this.camY += (this.clampY(eye.y - VIEW_H / 2) - this.camY) * ease;
    this.trauma.x = Math.round(this.camX); this.trauma.y = Math.round(this.camY);

    const t = this.clock * 1000, lit = this.gearNow === 'lantern';
    for (const f of this.flickers) f.light.intensity = f.base * (0.9 + 0.07 * Math.sin(t * 0.011 + f.seed) + 0.05 * Math.sin(t * 0.027 + f.seed * 2));
    this.heroLight.setPosition(x + (lit ? this.facing * 6 : 0), y - (lit ? 16 : 28));
    this.heroLight.radius = lit ? 150 : 78; this.heroLight.intensity = lit ? 2.3 + 0.12 * Math.sin(t * 0.013) : 1.25;
    this.heroLight.setColor(lit ? 0xffb45a : 0xffd0a0);
    this.frame(alpha, delta);
    this.trauma.update(delta);
    this.shine(delta);
  }

  /** Things worth touching catch the light now and then. */
  private shine(delta: number) {
    if (!this.awake || (this.glint -= delta) > 0) return;
    this.glint = 1500;
    const near = (x: number, y: number) => x > this.trauma.x && x < this.trauma.x + VIEW_W && y > this.trauma.y && y < this.trauma.y + VIEW_H;
    const spots = [...this.things.filter((q) => q.live() && this.fits(q)).map((q) => q.at()), ...this.uses.filter((u) => u.live()).map((u) => [u.x, u.y + 12] as [number, number]), ...this.lures()].filter(([x, y]) => near(x, y));
    const p = Phaser.Math.RND.pick(spots);
    if (!p) return;
    const g = this.add.image(p[0], p[1], 'fx', 'dot_4').setDepth(31).setBlendMode(Phaser.BlendModes.ADD).setScale(0);
    this.tweens.add({ targets: g, scale: 1, duration: 170, yoyo: true, hold: 60, onComplete: () => g.destroy() });
  }
  protected lures(): [number, number][] { return []; }
  /** The button for whatever is in hand, as a lesson. */
  protected useKey() { return this.keys.autoAim ? 'F' : 'Click'; }
}
const TALL_WET = 30;
