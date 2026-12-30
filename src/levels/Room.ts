import Phaser from 'phaser';
import { buildTiles, coverTiles, heroMeta, loadCommon, loadSky, makeAnims, type HeroMeta } from '../core/assets.ts';
import { audio } from '../core/audio.ts';
import type { Input } from '../core/input.ts';
import { VIEW_H, VIEW_W } from '../core/pixelScale.ts';
import { Quality } from '../core/quality.ts';
import { clearSave, keep, keeps, loadSave, onSettings, reached, markRead, settings, unlock, unread, wipe, writeDown, writeSave, written } from '../core/settings.ts';
import { Actor, type Beat, type Ground } from '../entities/actor.ts';
import { Body, solidsOf, STEP, type Platform, type Rect, type World } from '../entities/body.ts';
import { Chain, RANGE, STRETCH } from '../entities/chain.ts';
import { Echo, LONGEST, Tape } from '../entities/echo.ts';
import { Trauma } from '../fx/trauma.ts';
import { Machine, type Puzzle, type State } from '../puzzles/machine.ts';
import type { Hud } from '../ui/Hud.ts';
import type { Chapter, Grip, Overlay, Page, Tip } from '../ui/overlay.ts';
import { ICON, sheetOf, type Gear } from './gear.ts';
import { after, rank } from './order.ts';

const SHOULDER = 26;
/** How far a splash of lantern fire carries. */
const FIRE = 78;
/** How far the spear throws lightning, and how far lightning will jump from one piece of metal to the next. */
export const SPARK = 90, ARC = 125;
/** The shield can be aimed at anything it can see. */
const GLARE = 420;
/** How much of the shield catches light. Wide enough that standing in the beam is enough. */
const GUARD = 15;
const HEARTS = 5, ECHOES = 3;
/** Everything there is to wear, in the order you find it. */
const OUTFITS = ['prisoner', 'jerkin', 'studded', 'mail', 'runed', 'plate', 'aegis', 'dawn'];
/** How long the sword has to be held for the big swing, from the moment the button goes down. */
export const FULL = 0.6;

export interface LevelDef {
  /** Its number in `order.ts`. */
  n: number; key: string; name: string; tiles: string; map: string[]; ambient: number; start: [number, number]; puzzle: Puzzle;
  gear: (s: State) => Gear[];
  /** What is being worn. */
  outfit: (s: State) => string;
  sheets: string[];
  /** What's behind the parts of the map that are open to the sky. */
  sky?: string;
  /** Wearing the anchor boots: hold down to sink, press it in the air to stomp. */
  boots?: (s: State) => boolean;
  /** Something in your pocket that isn't gear: a frame of the HUD icons. */
  carry?: (s: State) => number | undefined;
  journal: { when: (s: State) => boolean; page: 'left' | 'right'; entry: Page }[];
}

/** Something the gear can touch: `pull` for the chain, `burn` for fire, `smash` for the hammer, `poke` for a harmless chain hit. */
export interface Thing {
  id: string; at: () => [number, number]; r: number; live: () => boolean;
  poke?: (x: number, y: number) => void;
  burn?: () => void;
  smash?: () => void;
  /** Conducts lightning on to the next thing, unless it `ends` there. */
  zap?: () => void; ends?: boolean;
  /** Wants light from the shield. */
  shine?: boolean;
  /** Hit by the sword. `n` is how hard. */
  cut?: (n: number) => void;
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
export interface Use { id: string; x: number; y: number; reach?: number; /** How far above the floor it can hang. */ up?: number; live: () => boolean; act: () => void; /** What an echo does here. Left out if it can't. */ echo?: () => void }
/** A gate that is only up while something holds it. `k` is how far up, `late` how long until it drops. */
export interface HeldGate { im: Phaser.GameObjects.Image; id: string; x: number; k: number; late: number }
export interface Flicker { light: Phaser.GameObjects.Light; base: number; seed: number }

/** Everything the levels share: the hero, the gear, light, sound, saving, hints and menus. */
export abstract class Room extends Phaser.Scene {
  protected machine!: Machine; protected body!: Body; protected world!: World; protected chain!: Chain;
  protected hero!: Phaser.GameObjects.Sprite; protected meta!: HeroMeta;
  protected was = { x: 0, y: 0 }; protected facing = 1;
  /** A one-off animation that has to finish before the usual ones take over. */
  protected act = ''; protected stun = 0; protected hold = 0; protected clock = 0;
  protected mode: 'title' | 'intro' | 'play' | 'cine' | 'out' = 'title';
  /** What's on your back. It only changes when you're seen to put something on. */
  protected worn = '';
  /** Walks the hero this way when nobody is at the controls. */
  protected stroll = 0; private strollFor = 0;
  /** Holds the hero in a pose during a scene. */
  protected posed: string | [string, number] | null = null;
  protected actors: Actor[] = [];
  /** A scene being played out: what happens when, and what it leaves behind. */
  private cine: { steps: [number, () => void][]; i: number; t: number; end?: () => void; eye?: () => { x: number; y: number } } | null = null;
  /** True while the rest of a scene is being hurried through. */
  protected skipping = false;
  protected gather = 0; private showKey = 0; protected fresh = false;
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
  /** Seconds since anyone touched the controls. */
  private still = 0;
  protected taught = new Set<string>();
  protected camX = 0; protected camY = 0; protected lookX = 0;
  protected ui!: Overlay; protected keys!: Input;
  /** Which way the shield is facing while it's up. */
  protected braced: number | null = null;
  protected echoes: Echo[] = []; protected tape: Tape | null = null;
  /** Null while there's nothing here that hurts. */
  protected hearts: number | null = null; protected safe = 0;
  /** How long the sword has been held back, and how long a tap that came too early is still good for. */
  protected charge = 0; private flick = 0;
  private arcs: { pts: [number, number][]; t: number }[] = []; private spark!: Phaser.GameObjects.Graphics; private dial!: Phaser.GameObjects.Graphics;
  private rising: { im: Phaser.GameObjects.Image; id: string; t: number; seconds: number; then?: () => void }[] = [];
  private slackFor = 0; private slipFor = 0; private acc = 0; private beatAt = 0; private pullFace = 1; private rope = 0; private cool = 0; private stepped = false;
  private hintFor = ''; private hintStep = 0; private hintHeld = 0; private lastFoot = 0; private glint = 0; private base: Rect[] = []; private sinceNo = 0;

  constructor(readonly def: LevelDef) { super(def.key); }

  // ---------------------------------------------------------------- what each level fills in
  protected abstract build(): void;
  /** Puts everything where the saved state says it is, with no fanfare. */
  protected abstract sync(): void;
  protected abstract react(event: string): void;
  protected begin() { this.play(); if (this.fresh) this.walkIn(); }
  protected tick(_awake: boolean) {}
  protected frame(_alpha: number, _delta: number) {}
  protected lesson(): Tip[] { return []; }
  protected look(): { x: number; y: number } { return { x: this.body.x + this.facing * 24, y: this.body.y - 60 }; }

  // ---------------------------------------------------------------- life cycle
  init() { this.ui = this.registry.get('ui') as Overlay; this.keys = this.registry.get('input') as Input; }
  preload() { loadCommon(this, this.def.tiles, ...this.def.sheets); if (this.def.sky) loadSky(this, this.def.sky); }

  create() {
    const { def } = this, save = loadSave(def.n), keep = save && !save.state.out ? save : null;
    this.ui.hush(); this.ui.unpop(); this.ui.useAtlas('props', this.cache.json.get('propsAtlas')); this.ui.useAtlas('ui', this.cache.json.get('uiAtlas'));
    def.sheets.forEach((s) => makeAnims(this, s));
    this.meta = heroMeta(this);
    this.machine = new Machine(def.puzzle, keep?.state);
    this.seconds = keep?.seconds ?? 0; this.hints = keep?.hints ?? 0;
    this.base = solidsOf(def.map);
    this.blocks = new Map(); this.world = { solids: this.base, platforms: [], water: null, heavy: false };
    this.body = new Body(...def.start); this.was = { x: def.start[0], y: def.start[1] };
    audio.roar(0); this.facing = 1; this.act = ''; this.mode = 'title'; this.hooked = null; this.held = 0; this.strain = {};
    this.stun = this.hold = this.acc = this.clock = this.cool = this.stuck = this.hintStep = this.hintHeld = this.glint = this.lookX = 0; this.hintFor = '';
    this.things = []; this.uses = []; this.flickers = []; this.rising = []; this.taught = new Set();
    this.braced = null; this.echoes = []; this.tape = null; this.hearts = null; this.safe = this.charge = 0; this.flick = 0; this.arcs = []; this.live = [];
    this.held = Math.max(0, def.gear(this.s).length - 1);
    this.still = 0; this.fresh = !keep; this.stroll = this.strollFor = this.gather = this.showKey = 0; this.posed = null; this.actors = []; this.cine = null; this.skipping = false; this.worn = def.outfit(this.s);
    audio.theme = def.n % 10; audio.setLayer(0); audio.song(); audio.rain(0);

    this.lights.enable().setAmbientColor(def.ambient);
    if (def.sky) this.add.image(0, 0, `sky-${def.sky}`).setOrigin(0).setScrollFactor(0).setDepth(-5);
    const grids = this.tiled(); this.bare = [];
    this.heroLight = this.lights.addLight(0, 0, 78, 0xffd0a0, 1.25, 24);
    this.flashLight = this.lights.addLight(0, 0, 220, 0xffd9a0, 0, 26);
    this.hintLight = this.lights.addLight(0, 0, 60, 0xb8f4ff, 0, 18);
    this.emitters();
    this.hero = this.add.sprite(...def.start, `hero-${this.sheet()}`).setLighting(true).setDepth(20);
    this.hero.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => { const a = this.act; this.act = ''; if (a) this.acted(a); });
    this.spark = this.add.graphics().setDepth(32).setBlendMode(Phaser.BlendModes.ADD); this.dial = this.add.graphics().setDepth(33);
    this.chain = new Chain(this, 22, (x, y) => this.floorUnder(x, y));

    const cam = this.cameras.main;
    this.trauma = new Trauma(cam);
    const [bloom] = Phaser.Actions.AddEffectBloom(cam, { threshold: 0.8, blurRadius: 2, blurSteps: 6, blurQuality: 2, blendAmount: 0.55 });
    this.quality = new Quality([() => { bloom.parallelFilters.active = false; }, () => { this.dust.maxAliveParticles = 30; this.embers.maxAliveParticles = 40; }]);
    const apply = () => { this.trauma.scale = settings.shake; audio.volumes(); };
    apply(); onSettings(apply);

    this.build();
    this.machine.onEmit((e) => { if (e === 'save') { this.save(); this.stuck = 0; this.jot(); } else this.react(e); });
    this.sync(); this.worn = def.outfit(this.s); this.solids(); if (grids) this.cover(grids);
    if (this.gearNow === 'chain') this.chain.hang(this.handAt()); else if (this.gearNow) this.chain.stow();
    this.was = { x: this.body.x, y: this.body.y };
    const eye = this.look(); this.camX = this.clampX(eye.x - VIEW_W / 2); this.camY = this.clampY(eye.y - VIEW_H / 2);
    this.trauma.x = Math.round(this.camX); this.trauma.y = Math.round(this.camY); this.trauma.update(0);
    this.scene.launch('Hud');
    this.events.once(Phaser.Scenes.Events.UPDATE, () => {
      if (this.registry.get('play')) { this.registry.set('play', false); this.start(); return; }
      const p = reached();
      this.ui.title({ level: def.name, canContinue: !!save || p.reached > 1, places: this.places, start: () => { wipe(); this.goto(1); }, resume: () => { const to = reached().current; if (to === def.n) this.start(); else this.goto(to); }, pick: (n) => { clearSave(n); this.goto(n); } });
    });
  }

  /** Draws the walls. Null if a level draws its own. */
  protected tiled(): ReturnType<typeof buildTiles> | null { return buildTiles(this, this.def.tiles, this.def.map); }
  /** The map has changed under everybody's feet. */
  protected remap() { this.base = solidsOf(this.def.map); this.solids(); }
  /** Parts of the rock that have something of their own drawn on them. */
  protected bare: Rect[] = [];
  /** Puts the rock in front of whatever moves. */
  private cover(grids: ReturnType<typeof buildTiles>) {
    const on = new Set<string>(), mark = (x: number, y: number, w: number, h: number) => { for (let j = Math.floor(y / 16); j * 16 < y + h; j++) for (let i = Math.floor(x / 16); i * 16 < x + w; i++) on.add(`${i},${j}`); };
    for (const c of this.children.list) {
      const im = c as Phaser.GameObjects.Image;
      if ((im.type === 'Image' || im.type === 'Sprite') && im.texture.key === 'props' && im.depth < 19.4 && !im.getData('loose')) { const b = im.getBounds(); mark(b.x + 1, b.y + 1, b.width - 2, b.height - 2); }
    }
    for (const r of this.bare) mark(r.x, r.y, r.w, r.h);
    coverTiles(this, this.def.tiles, grids, 19.5, (x, y) => on.has(`${x},${y}`));
  }
  /** Not inside solid rock. Sparks and dust go out when they leave it. A little slack above and below, because things land on floors. */
  protected readonly inside = { contains: (x: number, y: number) => this.openAt(x, y) || this.openAt(x, y - 7) || this.openAt(x, y + 7) };
  private openAt(x: number, y: number) { const c = this.def.map[Math.floor(y / 16)]?.[Math.floor(x / 16)]; return c !== '#'; }
  protected get loose() { return { deathZone: { type: 'onLeave', source: this.inside } }; }
  /** What people who aren't you walk on and bump into. */
  private readonly ground: Ground = {
    wall: (x, y) => this.world.solids.some((s) => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h),
    floor: (x, y) => {
      let f = Infinity;
      for (const s of this.world.solids) if (x > s.x && x < s.x + s.w && s.y >= y - 2) f = Math.min(f, s.y);
      for (const p of this.world.platforms) if (x > p.from && x < p.to && p.top >= y - 2) f = Math.min(f, p.top);
      return f;
    },
  };
  /** How far something could run from here along the same floor. */
  protected runTo(x: number, y: number, dir: number, far: number) { let d = 0; while (d < far && !this.ground.wall(x + dir * (d + 12), y - 6) && this.ground.floor(x + dir * (d + 8), y) === y) d += 4; return x + dir * d; }

  protected get hud() { return this.scene.get('Hud') as Hud; }
  protected get s() { return this.machine.state; }
  protected get awake() { return this.mode === 'play' && !this.ui.open; }

  /** Everywhere you've got to so far, in order. */
  private get places() { const all = this.registry.get('places') as { n: number; name: string }[], far = rank(reached().reached); return all.filter((p) => rank(p.n) >= 0 && rank(p.n) <= far); }
  private start() {
    this.ui.close(); unlock(this.def.n); this.cameras.main.fadeIn(420, 7, 6, 13);
    this.begin();
  }
  protected play() { this.mode = 'play'; this.showHud(); }
  protected goto(n: number) { this.registry.set('play', true); this.leave((this.registry.get('places') as { n: number; key: string }[]).find((p) => p.n === n)!.key); }
  protected leave(key: string) { this.ui.close(); this.go(); this.scene.stop('Hud'); if (key === this.def.key) this.scene.restart(); else this.scene.start(key); }
  /** Writes down anything new in here. */
  private jot() { const j = this.def.journal; if (writeDown(this.def.n, j.flatMap((q, i) => (q.when(this.s) ? [i] : []))) && this.mode === 'play') this.entry(); }
  protected save() { writeSave(this.def.n, { state: this.s, seconds: this.seconds, hints: this.hints }); }

  /** Freezes the world while something is on screen to read. */
  protected halt() { audio.roar(0); this.keys.clear(); this.time.paused = true; this.tweens.pauseAll(); this.anims.pauseAll(); this.ui.tips([]); this.hud.reticle(null); this.aiming(false); }
  protected go() { this.ui.close(); this.time.paused = false; this.tweens.resumeAll(); this.anims.resumeAll(); }
  private pause() { this.halt(); this.ui.pause({ name: this.def.name, resume: () => this.go(), restart: () => { clearSave(this.def.n); this.goto(this.def.n); }, title: () => { this.registry.set('play', false); this.leave(this.def.key); } }); }
  private aiming(on: boolean) { document.getElementById('stage')!.classList.toggle('aiming', on); }

  /** Fades out, moves the hero, fades back. */
  protected respawn(x: number, y: number, then?: () => void) {
    if (this.mode !== 'play') return;
    this.mode = 'out'; this.release(true); this.tape = null; this.braced = null; this.charge = 0;
    this.cameras.main.fadeOut(260, 7, 6, 13);
    this.time.delayedCall(420, () => {
      this.body.put(x, y); this.rising = []; this.was = { x, y }; this.act = ''; this.stun = 0; then?.();
      if (this.gearNow === 'chain') this.chain.hang(this.handAt());
      this.cameras.main.fadeIn(300, 7, 6, 13); this.mode = 'play';
    });
  }
  /** Goes on to whatever comes next, without stopping. `walk` keeps the hero going that way as the picture fades. */
  protected finish(wait = 700, o: { walk?: number; to?: number } = {}) {
    this.mode = 'out'; this.tape = null; this.braced = null; this.charge = 0; this.release(true); this.ui.tips([]); this.hud.reticle(null); this.aiming(false);
    this.stroll = o.walk ?? 0; this.strollFor = 0; audio.song();
    this.cameras.main.fadeOut(wait, 7, 6, 13);
    const to = o.to ?? after(this.def.n);
    if (to) unlock(to);
    this.time.delayedCall(wait + 120, () => { this.hud.bars(false); this.hud.health(null); this.hud.boss(null); this.stroll = 0; if (to) this.goto(to); });
  }
  /** Comes in through the door rather than already standing there. */
  protected walkIn(dir = 1, far = 26) { this.body.put(this.body.x - dir * far, this.body.y); this.was = { x: this.body.x, y: this.body.y }; this.facing = dir; this.stroll = dir; this.strollFor = far / 100; }

  // ---------------------------------------------------------------- scenes
  /** Takes over for a moment to show something happening. Each step runs once, at its time in seconds. Any key hurries it along. */
  protected cut(steps: [number, () => void][], o: { end?: () => void; eye?: () => { x: number; y: number } } = {}) {
    this.release(true); this.tape = null; this.braced = null; this.charge = 0; this.stun = 0; this.body.vx = 0; this.act = '';
    this.mode = 'cine'; this.cine = { steps, i: 0, t: 0, ...o }; this.ui.tips([]); this.hud.reticle(null); this.aiming(false); this.hud.bars(true);
  }
  private playCine() {
    const c = this.cine;
    if (!c) return;
    c.t += STEP;
    while (c.i < c.steps.length && c.t >= c.steps[c.i][0]) c.steps[c.i++][1]();
    if (this.gather > 0) { this.gather -= STEP; for (let i = 0; i < 2; i++) { const a = Math.random() * 6.3, r = 34; this.embers.emitParticleAt(this.body.x + Math.cos(a) * r, this.body.y - 20 + Math.sin(a) * r, 1); } }
    if (c.i >= c.steps.length && this.cine === c) this.endCine();
  }
  private skipCine() {
    const c = this.cine!; this.skipping = true;
    while (c.i < c.steps.length) c.steps[c.i++][1]();
    this.actors.forEach((a) => a.finish()); this.skipping = false;
    if (this.cine === c) this.endCine();
  }
  private endCine() { const end = this.cine!.end; this.cine = null; this.posed = null; this.stroll = 0; this.gather = 0; this.mode = 'play'; this.keys.clear(); this.hud.bars(false); end?.(); }
  protected cast(sheet: string, x: number, floor: number, beats: Beat[], o: ConstructorParameters<typeof Actor>[6] = {}) { const a = new Actor(this, this.meta, sheet, x, floor, beats, o, this.ground); this.actors.push(a); return a; }

  /** Puts on whatever was just found, there and then, where you can see it happen. */
  protected don(then?: () => void, grand = false) {
    const k = grand ? 1.5 : 1;
    this.cut([
      [0, () => { this.posed = ['reach', 2]; audio.play('gain'); }],
      [0.35 * k, () => { this.posed = ['kneel', 1]; audio.play('don'); this.gather = 0.7 * k; }],
      [0.5 * k, () => { this.posed = ['kneel', 3]; }],
      [1.1 * k, () => {
        this.newest(); this.worn = this.def.outfit(this.s); audio.play(grand ? 'burst' : 'clash'); this.hud.flash(grand ? 0.8 : 0.35); this.trauma.add(grand ? 0.8 : 0.4);
        this.puff(this.body.x, this.body.y - 18); this.flash(this.body.x, this.body.y - 24, grand ? 6 : 4, 0xffe0a0); this.embers.explode(grand ? 80 : 40, this.body.x, this.body.y - 22);
      }],
      [1.45 * k, () => { this.posed = ['kneel', 0]; }], [1.6 * k, () => { this.posed = 'idle'; }], [2 * k, () => {}],
    ], { end: () => { this.newest(); this.worn = this.def.outfit(this.s); this.hud.pulse('gear'); this.showKey = 6; then?.(); } });
  }
  /** Picks up something to hold. No fuss: it's in your hand, and its key shows for a moment. */
  protected gain(then?: () => void) { audio.play('gain'); this.newest(); this.hud.pulse('gear'); if (this.def.gear(this.s).length > 1) this.showKey = 6; then?.(); }
  private newest() { this.held = Math.max(0, this.def.gear(this.s).length - 1); this.regear(); }
  /** One of the small things. Whoever left it runs by, just for a second. */
  protected keepsakeAt(n: number, x: number, y: number) {
    const im = this.add.image(x, y, 'props', `keepsake_${n}`).setOrigin(0.5, 1).setDepth(9).setLighting(true).setVisible(!keeps().includes(n)), l = this.light(x, y - 8, 46, 0xffe0a0, im.visible ? 1 : 0, 14);
    this.uses.push({ id: `keep${n}`, x, y: y - 24, reach: 16, live: () => im.visible, act: () => {
      keep(n); im.setVisible(false); l.setIntensity(0); this.playAct('reach'); audio.play('giggle'); audio.play('theme', n); this.embers.explode(14, x, y - 8); this.entry();
      const room = (q: number) => Math.abs(this.runTo(x, y, q, 60) - x), d = room(this.facing) >= Math.min(60, room(-this.facing)) ? this.facing : -this.facing; this.cast('child', x + d * 16, y, [{ pose: 'up', for: 0.7, face: d > 0 ? -1 : 1 }, { go: x + d * 60, speed: 95 }], { ghost: 'gold' });
    } });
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
  protected holdGate(g: HeldGate, held: boolean, foot: number, delay = 0.45) {
    g.late = held ? delay : Math.max(0, g.late - STEP);
    const want = g.late > 0 ? 1 : 0;
    if (g.k === want) return;
    if (g.k === 1 - want) audio.play('gate');
    g.k = Phaser.Math.Clamp(g.k + (want ? 2.6 : -2.2) * STEP, 0, 1); this.setGate(g.im, '', g.k);
    if (g.k > 0.6) this.unblock(g.id); else if (!this.blocks.has(g.id) && Math.abs(this.body.x - g.x) > 14) this.block(g.id, g.x - 7, foot - 64, 14, 64);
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
  /** One word off a blow, over whoever took it. */
  protected pop(text: string, at: () => [number, number], look: 'no' | 'yes') { this.ui.pop(text, () => this.view(...at()), look); }
  protected hear(text: string, x: number, y: number) { this.ui.hear(text, () => this.view(x, y)); }
  protected entry() { this.showHud(); this.hud.pulse('book'); audio.play('note'); }
  /** Moves a platform, taking along anyone standing on it. */
  protected lower(p: Platform, top: number) {
    const b = this.body;
    if (b.grounded && Math.abs(b.y - p.top) < 1 && b.x + 5 > p.from + 5 && b.x - 5 < p.to - 5) b.y = top;
    p.top = top;
  }
  /** Is the hero, or an echo, standing here? */
  protected stoodOn(x: number, y: number, half = 16) {
    return (this.body.grounded && Math.abs(this.body.x - x) < half && Math.abs(this.body.y - y) < 5) || this.echoes.some((e) => Math.abs(e.x - x) < half && Math.abs(e.y - y) < 6);
  }
  protected showHud() { const g = this.def.gear(this.s); this.hud.show({ gear: g.map((k) => ICON[k]), held: Math.min(this.held, g.length - 1), journal: this.anyNotes, fresh: unread().length > 0, carry: this.def.carry?.(this.s) }); }
  private emitters() {
    const dot = (frame: string | string[], max: number, c: object) => this.add.particles(0, 0, 'fx', { frame, emitting: false, reserve: max, maxAliveParticles: max, ...this.loose, ...c } as never).setDepth(30);
    this.dust = dot(['dot_1', 'dot_2'], 90, { lifespan: { min: 300, max: 900 }, speedX: { min: -45, max: 45 }, speedY: { min: -40, max: 4 }, gravityY: 30, alpha: { start: 0.55, end: 0 }, tint: 0x8f8c98 });
    this.sparks = dot(['dot_2', 'dot_3'], 120, { lifespan: { min: 200, max: 600 }, speed: { min: 40, max: 190 }, gravityY: 420, color: [0xffffff, 0xfcc23c, 0xf47a20, 0x6a1a24], blendMode: 'ADD' });
    this.embers = dot(['dot_1', 'dot_2', 'dot_3'], 160, { lifespan: { min: 300, max: 1000 }, speedX: { min: -26, max: 26 }, speedY: { min: -80, max: -14 }, gravityY: -40, scale: { start: 1, end: 0.3 }, color: [0xfff4b0, 0xfcc23c, 0xf47a20, 0xc23a1e, 0x3a1420], blendMode: 'ADD' });
    this.drops = dot(['dot_2', 'dot_3'], 90, { lifespan: { min: 300, max: 800 }, speedX: { min: -70, max: 70 }, speedY: { min: -170, max: -40 }, gravityY: 520, tint: [0x94dccc, 0x4aa0a4, 0xe4ffff] });
    this.chips = this.add.particles(0, 0, 'props', { frame: ['chip_0', 'chip_1', 'chip_2'], emitting: false, reserve: 50, maxAliveParticles: 50, ...this.loose, lifespan: 1300, speedX: { min: -120, max: 120 }, speedY: { min: -190, max: 20 }, gravityY: 620, alpha: { values: [1, 1, 1, 0] } } as never).setDepth(17);
  }

  // ---------------------------------------------------------------- gear
  protected get gearNow(): Gear | undefined { const g = this.def.gear(this.s); return g[Math.min(this.held, g.length - 1)]; }
  protected sheet() { const g = this.gearNow; return sheetOf(this.worn, g === 'sword' && this.worn !== 'dawn' ? undefined : g); }
  private swap(to: number) {
    const n = this.def.gear(this.s).length;
    if (n < 2 || this.act === 'reach') return;
    if (this.hooked) this.release();
    this.act = ''; this.charge = 0; this.held = (to + n) % n; audio.play(this.gearNow === 'chain' ? 'links' : 'clunk'); this.taught.add('swap'); this.regear();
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
    if (this.cine && !busy && this.cine.t > 0.5 && (this.keys.hit('interact') || this.keys.hit('pause') || this.keys.hit('jump'))) this.skipCine();
    if (this.awake) this.commands(delta);
    this.ui.grip(this.awake ? this.grips() : []);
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
    if (k.hit('journal') && this.anyNotes) { this.openJournal(); return; }
    this.seconds += delta / 1000; this.stuck += delta / 1000; this.still = k.busy ? 0 : this.still + delta / 1000;
    if (k.down('hint')) { this.hintHeld += delta; if (this.hintHeld > 450 && this.hintHeld - delta <= 450) this.whisper(); } else this.hintHeld = 0;
    (['gear1', 'gear2', 'gear3', 'gear4', 'gear5', 'gear6', 'gear7'] as const).forEach((g, i) => { if (k.hit(g) && i < this.def.gear(this.s).length && i !== this.held) this.swap(i); });
    if (k.hit('next')) this.swap(this.held + 1); if (k.hit('prev')) this.swap(this.held - 1);
    if (k.hit('release')) { if (this.hooked) this.release(); else if (this.echoes.length) this.dismiss(); }
    const use = this.nearest();
    if (k.hit('interact')) { if (this.hooked) this.release(); if (use && this.act !== 'reach') { this.act = ''; if (use.echo) this.record(use.echo); use.act(); return; } }
    if (k.hit('use')) this.fire();
    const tips: Tip[] = [];
    if (use && this.act !== 'reach' && !this.keys.down('use')) tips.push({ ...this.view(use.x, use.y), keys: ['E'] });
    else if (this.hooked) { if (!this.taught.has('pull')) tips.push(...this.overHead(this.keys.autoAim ? 'Hold F' : 'Hold')); } else tips.push(...this.lesson());
    // Only for someone who has stopped and is standing there. It goes the moment they move.
    if (this.stuck > 50 && this.still > 7 && !tips.length) tips.push({ ...this.view(this.hero.x, this.hero.y - 46), keys: ['Hold H'] });
    if (this.showKey > 0) { this.showKey -= delta / 1000; tips.push({ x: VIEW_W - 22 - (this.def.gear(this.s).length - 1 - this.held) * 36, y: VIEW_H - 42, keys: [String(this.held + 1)] }); }
    if (this.hudBook()) tips.push({ ...this.hud.bookAt, y: 48, keys: ['Tab'] });
    this.ui.tips(tips);
    this.aim();
  }
  private get anyNotes() { return rank(this.def.n) > 0 || keeps().length > 0 || written(this.def.n).length > 0; }
  private hudBook() { return !this.taught.has('journal') && this.anyNotes; }
  /** What the keys do with this in hand, as things stand. Only ever lists what would work now. */
  private grips(): Grip[] {
    const g = this.gearNow, tap = this.useKey(), hold = this.keys.autoAim ? 'Hold F' : 'Hold', on = (key: string, does: string): Grip => ({ key, does });
    if (this.hooked) return [on(hold, 'Pull'), on('Q', 'Let go')];
    const list: Grip[] = g === 'chain' ? [on(tap, 'Throw chain')] : g === 'lantern' ? [on(tap, 'Throw fire')] : g === 'hammer' ? [on(tap, 'Swing')] : g === 'gauntlet' ? [on(tap, this.tape ? 'Call echo' : 'Record echo')]
      : g === 'spear' ? [on(tap, 'Throw lightning')] : g === 'shield' ? [on(hold, 'Raise shield')] : g === 'sword' ? [on(tap, 'Slash'), on(hold, 'Charge')] : [];
    if (this.echoes.length) list.push(on('Q', this.echoes.length > 1 ? 'Dismiss echoes' : 'Dismiss echo'));
    return list;
  }
  /** Keys over the hero's own head. */
  protected overHead(...keys: string[]): Tip[] { return [{ ...this.view(this.hero.x, this.hero.y - 48), keys }]; }

  /** The whole book, open where you are. */
  private openJournal() {
    this.taught.add('journal'); this.halt(); this.jot();
    const all = this.registry.get('places') as { n: number; name: string; journal: LevelDef['journal'] }[], far = this.places.map((p) => p.n), fresh = unread();
    // Saves from before there was a book to write in still know what was found.
    for (const p of all) { const was = far.includes(p.n) && !written(p.n).length ? loadSave(p.n) : null; if (was) writeDown(p.n, p.journal.flatMap((j, i) => (j.when(was.state) ? [i] : []))); }
    const chapters: Chapter[] = all.filter((p) => far.includes(p.n) && written(p.n).length).sort((a, b) => rank(a.n) - rank(b.n)).map((p) => {
      const on = (side: 'left' | 'right') => p.journal.flatMap((j, i) => (j.page === side && written(p.n).includes(i) ? [{ ...j.entry, fresh: fresh.includes(`${p.n}.${i}`) }] : []));
      return { n: p.n, name: p.name, left: on('left'), right: on('right') };
    });
    this.ui.journal({ chapters, here: this.def.n, been: far, worn: OUTFITS.indexOf(this.worn), keeps: keeps() }, (n) => markRead(n), () => { this.go(); this.showHud(); });
  }

  private nearest() {
    return this.uses.filter((u) => Math.abs(u.x - this.body.x) < (u.reach ?? 20) && this.body.y - u.y > -10 && this.body.y - u.y < (u.up ?? 96) && (this.body.grounded || this.body.wet) && u.live()).sort((a, b) => Math.abs(a.x - this.body.x) - Math.abs(b.x - this.body.x))[0];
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
  private fits(t: Thing) {
    switch (this.gearNow) { case 'chain': return !!t.pull; case 'lantern': return !!t.burn; case 'hammer': return !!t.smash; case 'spear': return !!t.zap; case 'shield': return !!t.shine; case 'sword': return !!t.cut; default: return false; }
  }
  private get far() { return this.gearNow === 'lantern' ? FIRE : this.gearNow === 'spear' ? SPARK : this.gearNow === 'shield' ? GLARE : RANGE; }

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
    const p = this.aimPoint(), g = this.gearNow, ready = !!g && g !== 'hammer' && g !== 'gauntlet' && g !== 'sword' && !this.hooked;
    this.aiming(ready && this.keys.device === 'keys');
    if (!ready || !(p || this.keys.pointer)) { this.hud.reticle(null); return; }
    const at = p ?? { x: this.keys.pointer!.x + this.trauma.x, y: this.keys.pointer!.y + this.trauma.y }, t = this.targetAt(at);
    if (t && this.fits(t)) { const v = this.view(...t.at()); this.hud.reticle({ ...v, kind: this.reach(t) <= this.far ? 1 : 2 }); } else this.hud.reticle({ ...this.view(at.x, at.y), kind: 0 });
  }

  private fire() {
    const g = this.gearNow;
    if (g === 'sword') { this.flick = 0.3; return; } // nothing yet: letting go decides what it was
    if (this.stun > 0 || this.cool > 0) return;
    if (g === 'chain') { if (this.chain.mode === 'idle') this.throwChain(); } else if (g === 'lantern') this.throwFire(); else if (g === 'hammer') this.swing(); else if (g === 'gauntlet') this.remember(); else if (g === 'spear') this.throwSpark();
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
          this.chain.hook(...t.at()); this.hooked = t; this.beatAt = this.slackFor = this.slipFor = 0; this.act = '';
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

  // ---------------------------------------------------------------- the gauntlet
  /** Starts or ends a recording. An echo then does it all again, for as long as it's wanted. */
  private remember() {
    this.cool = 0.25; this.taught.add('echo');
    if (this.tape) { this.playBack(); return; }
    if (this.echoes.length >= ECHOES) this.fade(this.echoes.shift()!);
    this.tape = new Tape(); audio.play('record'); this.flash(this.body.x, this.body.y - 20, 1.6, 0x7ceaf0);
  }
  private playBack() {
    const tape = this.tape!;
    this.tape = null; if (tape.n < 2) return;
    this.echoes.push(new Echo(this, tape)); audio.play('echo'); this.taught.add('echoed'); this.trauma.add(0.18); this.flash(tape.x[0], tape.y[0] - 20, 2.4, 0x7ceaf0); this.puff(tape.x[0], tape.y[0] - 18);
  }
  protected record(run: () => void) { this.tape?.events.push({ at: this.tape.n, run }); }
  /** Somebody hit it. It goes out. */
  protected lose(e: Echo) { this.echoes = this.echoes.filter((q) => q !== e); this.fade(e); audio.play('vanish'); }
  private fade(e: Echo) { this.puff(e.x, e.y - 18); e.sprite.destroy(); }
  protected dismiss(quiet = false) { this.echoes.forEach((e) => (quiet ? e.sprite.destroy() : this.fade(e))); this.echoes = []; if (!quiet) audio.play('vanish'); }

  // ---------------------------------------------------------------- the spear
  private throwSpark() {
    const f = this.from, p = this.aimPoint(), t = this.targetAt(p), ok = t && t.zap && this.reach(t) <= SPARK + 6 ? t : null;
    const to = t ? { x: t.at()[0], y: t.at()[1] } : p ?? { x: f.x + this.facing * 80, y: f.y - 6 }, d = Math.hypot(to.x - f.x, to.y - f.y) || 1, k = Math.min(1, SPARK / d);
    this.turnTo(to.x); this.cool = 0.5; this.playAct('attack', 3); this.taught.add('spark');
    const x = f.x + this.facing * 16, y = f.y + 4, end: [number, number] = ok ? ok.at() : [f.x + (to.x - f.x) * k, f.y + (to.y - f.y) * k];
    const go = () => this.discharge(x, y, ok, end);
    this.record(go); go();
  }
  /** Lightning, from here to there and on through everything metal nearby. */
  protected discharge(x: number, y: number, first: Thing | null, end: [number, number]) {
    audio.play('zap'); this.trauma.add(0.3); this.hold = Math.max(this.hold, 0.03); this.arc([x, y], end); this.flash(...end, 3, 0x9adfff); this.sparks.explode(10, ...end);
    if (!first?.live()) return;
    const hit = [first];
    for (const a of hit) { if (a.ends) continue; for (const b of this.things) if (b.zap && b.live() && !hit.includes(b) && Math.hypot(b.at()[0] - a.at()[0], b.at()[1] - a.at()[1]) < ARC) { hit.push(b); this.arc(a.at(), b.at()); } }
    if (hit.length > 1) this.trauma.add(0.15);
    for (const t of hit) t.zap!();
  }
  /** Draws one jagged fork for a moment. */
  protected arc(a: [number, number], b: [number, number], t = 0.2) { this.arcs.push({ pts: [a, b], t }); }

  /** Metal with lightning loose in it: it spits, and glows blue, until it runs out. */
  private live: { im: Phaser.GameObjects.Image; t: number; long: number; next: number }[] = [];
  /** Sends lightning from `from` into something heavy, and leaves it crackling. */
  protected electrify(im: Phaser.GameObjects.Image, from: [number, number], seconds = 1.4) {
    const b = im.getBounds(), top: [number, number] = [b.centerX, b.y + 6];
    for (let i = 0; i < 3; i++) this.arc(from, [b.centerX + (i - 1) * 4, b.y + b.height * (0.1 + i * 0.35)], 0.3 + i * 0.12);
    audio.play('zap'); audio.play('live'); this.hold = Math.max(this.hold, 0.05); this.trauma.add(0.45); this.flash(top[0], b.centerY, 5, 0x7ad0ff);
    this.sparks.explode(26, b.centerX, b.centerY); this.live.push({ im, t: seconds, long: seconds, next: 0 });
  }
  private sizzle() {
    for (const q of this.live) {
      q.t -= STEP; const { im } = q, k = Math.max(0, q.t / q.long), w = im.width / 2, h = im.height;
      if (q.t <= 0) { im.clearTint(); continue; }
      im.setTint(Phaser.Display.Color.GetColor(255 - 150 * k, 255 - 40 * k, 255));
      if ((q.next -= STEP) > 0) continue;
      q.next = 0.05 + (1 - k) * 0.09;
      // Up and down the bars, across them, and off the corners.
      const x = im.x, y = im.y + (1 - im.originY) * h, seen = h - (((im.getData('foot') as number | undefined) ?? im.y) - im.y), at = (): [number, number] => [x + Phaser.Math.Between(-w - 3, w + 3), y - Math.random() * seen * 0.96], a = at(), b = at();
      this.arc(a, b, 0.09); if (Math.random() < 0.55) this.arc(b, [b[0] + Phaser.Math.Between(-16, 16), b[1] + Phaser.Math.Between(-12, 12)], 0.07);
      if (Math.random() < 0.4) this.sparks.explode(2, ...a); if (Math.random() < 0.3) this.flash(x, y - h / 2, 2.4 * k + 0.8, 0x7ad0ff);
    }
    this.live = this.live.filter((q) => q.t > 0);
  }
  private drawArcs() {
    const g = this.spark.clear();
    if (!this.arcs.length) return;
    for (const { pts: [[ax, ay], [bx, by]], t } of this.arcs) {
      const d = Math.hypot(bx - ax, by - ay), n = Math.max(3, Math.round(d / 9)), nx = -(by - ay) / (d || 1), ny = (bx - ax) / (d || 1), line: Phaser.Math.Vector2[] = [];
      for (let i = 0; i <= n; i++) { const u = i / n, w = (Math.random() - 0.5) * Math.min(18, d * 0.22) * Math.sin(u * Math.PI); line.push(new Phaser.Math.Vector2(ax + (bx - ax) * u + nx * w, ay + (by - ay) * u + ny * w)); }
      const a = Math.min(1, t * 8);
      g.lineStyle(5, 0x2c8cd4, 0.35 * a).strokePoints(line).lineStyle(3, 0x7ceaf0, 0.7 * a).strokePoints(line).lineStyle(1, 0xffffff, a).strokePoints(line);
    }
  }

  // ---------------------------------------------------------------- the shield
  private raiseShield() {
    if (this.gearNow !== 'shield' || !this.awake || !this.keys.down('use') || this.stun > 0 || this.act) { this.braced = null; return; }
    if (this.braced === null) { audio.play('mirror'); this.taught.add('guard'); }
    const h = this.guardAt, p = this.aimPoint(), t = this.targetAt(p), to = t ? { x: t.at()[0], y: t.at()[1] } : p;
    this.braced = to ? Math.atan2(to.y - h.y, to.x - h.x) : this.facing > 0 ? 0 : Math.PI;
    if (Math.abs(Math.cos(this.braced)) > 0.1) this.facing = Math.sign(Math.cos(this.braced));
  }
  /** Everything that is turning light right now: you, and any echo with its shield up. */
  private get guardAt() { return { x: this.body.x + this.facing * 8, y: this.body.y - 24 }; }
  protected shields() {
    const all = this.echoes.flatMap((e) => (e.guard ? [{ ...e.guard, r: GUARD }] : []));
    if (this.braced !== null) all.push({ ...this.guardAt, out: this.braced, r: GUARD });
    return all;
  }

  // ---------------------------------------------------------------- the sword
  private slash() {
    this.cool = 0.3; this.playAct('attack', 3); this.taught.add('slash'); audio.play('swing');
    this.time.delayedCall(50, () => {
      const x = this.body.x + this.facing * 24, y = this.body.y - 24;
      const s = this.add.sprite(x, y, 'fx', 'slash_dawn_0').setDepth(29).setFlipX(this.facing < 0).setScale(0.8).setBlendMode(Phaser.BlendModes.ADD).play('slash_dawn');
      s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy());
      this.embers.explode(8, x + this.facing * 14, y); this.strike(x + this.facing * 12, y, 38, 1);
    });
  }
  private strike(x: number, y: number, r: number, n: number) {
    let any = this.swung(x, y, r, n);
    for (const t of this.things) if (t.cut && t.live() && Math.hypot(t.at()[0] - x, (t.at()[1] - y) * 0.7) < r + t.r) { t.cut(n); any = true; }
    if (any) { this.hold = n > 1 ? 0.11 : 0.055; this.trauma.add(n > 1 ? 0.5 : 0.3); this.sparks.explode(16, x, y); }
  }
  /** For things in the air that a blade can catch. */
  protected swung(_x: number, _y: number, _r: number, _n: number) { return false; }
  /** One button. Press and let go to slash; keep hold and it goes straight into the big swing, with nothing wasted first. */
  private wind() {
    if (this.gearNow !== 'sword' || !this.awake || this.stun > 0) { this.charge = this.flick = 0; return; }
    const busy = !!this.act || this.cool > 0;
    if (this.keys.down('use')) {
      if (busy) return;
      const was = this.charge; this.charge += STEP; this.flick = 0.3;
      if (was < 0.14 && this.charge >= 0.14) audio.play('gather');
      if (was < FULL && this.charge >= FULL) { audio.play('charged'); this.flash(this.body.x, this.body.y - 40, 2, 0xffe9a0); this.sparks.explode(10, this.body.x, this.body.y - 40); }
      const h = this.body, a = Math.random() * 6.3, r = 30 * Math.max(0.3, 1 - this.charge);
      if (this.charge > 0.14) this.embers.emitParticleAt(h.x + Math.cos(a) * r, h.y - 28 + Math.sin(a) * r, this.charge > FULL ? 2 : 1);
      return;
    }
    if (this.charge >= FULL) { this.burst(); this.flick = 0; } else if (this.flick > 0) { if (busy) { this.flick -= STEP; return; } this.slash(); this.flick = 0; }
    this.charge = 0;
  }
  /** The biggest thing in the game. */
  private burst() {
    this.cool = 0.6; this.playAct('attack', 3); this.taught.add('burst');
    this.time.delayedCall(90, () => {
      const x = this.body.x + this.facing * 40, y = this.body.y - 26, once = (key: string, px: number, py: number, depth: number, add: boolean) => { const s = this.add.sprite(px, py, 'fx', `${key}_0`).setDepth(depth).setAlpha(0.92).play(key); if (add) s.setBlendMode(Phaser.BlendModes.ADD); s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy()); };
      once('sunburst', x, y, 17, false); once('shock', x, this.body.y - 4, 29, true); once('slash_dawn', this.body.x + this.facing * 22, this.body.y - 28, 30, true);
      audio.play('burst'); this.hold = 0.09; this.trauma.add(0.9); this.hud.flash(0.3); this.flash(x, y, 5, 0xffe0a0); this.sparks.explode(70, x, y); this.embers.explode(50, x, y);
      this.strike(x, y, 74, 3);
    });
  }

  // ---------------------------------------------------------------- getting hurt
  /** Loses a heart, unless one was lost a moment ago. */
  protected hurt(from: number) {
    if (this.hearts === null || this.safe > 0 || this.mode !== 'play') return false;
    this.hearts--; this.safe = 1.3; this.charge = 0; this.braced = null;
    audio.play('hurt'); this.trauma.add(0.55); this.hold = 0.07; this.sparks.explode(12, this.body.x, this.body.y - 20); this.hud.health(this.hearts);
    this.stun = 0.22; this.body.vx = Math.sign(this.body.x - from || 1) * 190; this.body.vy = -120; this.body.grounded = false;
    if (this.hearts <= 0) this.downed();
    return true;
  }
  protected downed() {}
  protected heal() { this.hearts = HEARTS; this.hud.health(this.hearts); }

  protected release(quiet = false) {
    if (this.hooked) { this.hooked = null; if (!quiet) audio.play('links'); }
    this.chain.tension = 0; this.chain.letGo();
  }

  /** One step of leaning on the chain. The thing's position depends only on how much work has gone in. */
  private pullStep(dir: number): boolean {
    const t = this.hooked!, b = this.body, pull = t.pull!, [tx, ty] = t.at();
    this.chain.end = { x: tx, y: ty };
    if (!t.live()) { this.release(true); return false; }
    // The chain is only ever on while you want it on. Stop pulling and it comes off by itself, so nobody has to know how to unhook it.
    const no = pull.stuck?.() ?? null, leaning = dir !== 0 && dir === -this.pullFace && no === null && !pull.drag;
    this.slackFor = this.keys.down('use') || leaning ? 0 : this.slackFor + STEP;
    // A little longer the first time, so there's a chance to see that it wants holding.
    if (this.slackFor > (no !== null || pull.drag || this.taught.has('pull') ? 0.35 : 1.2)) { this.release(); return false; }
    const backing = leaning && this.reach(t) > this.rope - 4;
    const on = (this.keys.down('use') || backing) && (b.grounded || b.wet) && this.stun <= 0;
    this.chain.tension = on ? 1 : this.keys.down('use') ? 0.6 : 0;
    if (!on) { if (Math.abs(tx - b.x) > 14) this.pullFace = Math.sign(tx - b.x); return false; }
    this.facing = this.pullFace; this.beatAt -= STEP;
    if (no !== null) {
      // It won't budge: the hook slips off instead of holding you there.
      if ((this.slipFor += STEP) > 0.8) { this.release(); audio.play('clink'); this.sparks.explode(5, tx, ty); this.stun = 0.12; b.vx = -this.pullFace * 50; return false; }
      if (this.beatAt <= 0) { this.beatAt = 0.5; audio.play('taut'); if (no && this.clock - this.sinceNo > 4) { this.say(no); this.sinceNo = this.clock; } }
      return true;
    }
    this.slipFor = 0;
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
    this.stun = Math.max(0, this.stun - STEP); this.cool = Math.max(0, this.cool - STEP); this.safe = Math.max(0, this.safe - STEP);
    this.raiseShield(); this.wind();
    if (this.strollFor > 0 && (this.strollFor -= STEP) <= 0) this.stroll = 0;
    this.playCine(); this.actors = this.actors.filter((a) => { a.step(); if (a.done) a.destroy(); return !a.done; });
    const input = this.stroll && this.mode !== 'title' ? this.stroll : awake && this.stun <= 0 && this.act !== 'reach' ? Number(k.down('right')) - Number(k.down('left')) : 0;
    const heaving = this.hooked && awake ? this.pullStep(input) : false;
    const dir = this.stroll ? input : heaving || this.braced !== null ? 0 : this.charge > 0.15 ? input * 0.4 : input;
    {
      const push = b.vx, boots = this.def.boots?.(this.s);
      this.world.heavy = !!boots && awake && b.wet && k.down('down');
      if (boots && awake && k.hit('down') && !b.grounded && !b.wet && !this.hooked) { b.stomping = true; b.vx = 0; b.vy = Math.max(b.vy, 160); audio.play('swing'); }
      b.step({ dir, jump: awake && this.stun <= 0 && !heaving && k.hit('jump'), jumpHeld: k.down('jump'), down: awake && k.down('down') }, this.world);
      if (this.stun > 0 && this.mode !== 'title') b.vx = push * 0.95; // let a shove carry
      if (this.hooked) this.tetherTo(this.hooked.at());
    }
    if (dir) { this.taught.add('move'); this.facing = Math.sign(dir); }
    if (b.jumped) { this.taught.add('jump'); if (b.wet) { audio.play('splash'); this.drops.explode(12, b.x, this.world.water!); } else { audio.play('jump'); this.dust.explode(4, b.x, b.y); } }
    if (b.landed > 120) { audio.play('land'); if (this.gearNow === 'chain') audio.play('links'); this.dust.explode(6, b.x, b.y); if (b.landed > 280) this.trauma.add(0.08); }
    if (b.slammed) { audio.play('slam'); this.trauma.add(0.4); this.dust.explode(22, b.x, b.y); }
    this.lift(); this.tick(awake);
    this.animate(heaving);
    this.chain.step(this.handAt());
    for (const e of this.echoes) e.step();
    if (this.tape && awake && this.tape.add(b.x, b.y, this.facing, Number(this.hero.frame.name) || 0, this.hero.texture.key.slice(5), this.guardAt, this.braced)) this.playBack();
    this.sizzle();
    for (const a of this.arcs) a.t -= STEP;
    if (this.arcs.length) this.arcs = this.arcs.filter((a) => a.t > 0);
  }

  private animate(heaving: boolean) {
    const b = this.body;
    if (this.mode === 'title' || this.act) return;
    if (this.posed) { if (typeof this.posed === 'string') this.loop(this.posed); else this.pose(...this.posed); return; }
    if (this.braced !== null) this.pose('attack', 4);
    else if (this.charge > 0.02) this.pose('attack', this.charge > 0.14 ? 2 : 1);
    else if (heaving) this.loop('pull');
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
    this.hero.setAlpha(this.safe > 0 && Math.floor(this.clock * 14) % 2 ? 0.35 : 1);
    this.chain.draw(alpha, this.handAt(x, y));
    for (const a of this.actors) a.draw(alpha);
    for (const e of this.echoes) e.draw(this.clock, this.meta.origin, this.meta.frame);
    this.drawArcs();
    const g = this.dial.clear();
    if (this.tape) {
      // The six seconds, running out over your head.
      const left = Math.round((1 - this.tape.n / LONGEST) * 24);
      g.fillStyle(0x0b0812, 0.85).fillRect(x - 13, y - 53, 26, 4).fillStyle(0x14709a).fillRect(x - 12, y - 52, 24, 2).fillStyle(0xe4ffff).fillRect(x - 12, y - 52, left, 2);
      if (Math.floor(this.clock * 3) % 2) g.fillStyle(0xf05a4c).fillRect(x - 18, y - 53, 3, 3);
    }

    const eye = this.cine?.eye?.() ?? this.look(), ease = 1 - Math.exp(-delta * (this.cine?.eye ? 0.0035 : 0.006));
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
