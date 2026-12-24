import Phaser from 'phaser';
import { buildTiles, heroMeta, loadCommon, makeAnims } from '../core/assets.ts';
import { VIEW_W } from '../core/pixelScale.ts';
import { Trauma } from '../fx/trauma.ts';

type LightDef = [x: number, y: number, radius: number, color: number, intensity: number, z: number, kind: string];
interface Room {
  tiles: string; ambient: number; hero: [number, number]; solid: string[];
  props: [string, number, number][]; lights: LightDef[]; beam: [number, number][];
}

const A = 'assets/';
const TIERS = ['rags', 'jerkin', 'studded', 'mail', 'runed', 'plate', 'aegis', 'dawn'];

/**
 * Checks that the art pipeline and the renderer hold the performance budget.
 * This is a test bench, not the game: there are no puzzles here.
 */
export class TechTest extends Phaser.Scene {
  private hero!: Phaser.GameObjects.Sprite;
  private heroX = 0;
  private busy = false;
  private hitStop = 0;
  private trauma!: Trauma;
  private lamps: { light: Phaser.GameObjects.Light; def: LightDef }[] = [];
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private keys!: Record<'left' | 'right' | 'a' | 'd' | 'space' | 'r', Phaser.Input.Keyboard.Key>;
  private floor = 0;
  private flash?: Phaser.GameObjects.Light;

  constructor() { super('TechTest'); }

  init(data: { room?: string; tier?: string }) {
    const q = new URLSearchParams(location.search);
    const room = data.room ?? q.get('room') ?? 'cell';
    const tier = data.tier ?? q.get('tier') ?? '';
    this.registry.set('room', room);
    this.registry.set('tier', TIERS.includes(tier) ? tier : room === 'cell' ? 'rags' : 'dawn');
  }

  preload() {
    this.load.json('scenes', A + 'scenes.json');
    loadCommon(this, this.registry.get('room') === 'cell' ? 'dungeon' : 'throne', this.registry.get('tier') as string);
  }

  create() {
    const room = this.cache.json.get('scenes')[this.registry.get('room')] as Room;
    const tier = this.registry.get('tier') as string;
    this.lamps = [];
    this.busy = false;
    this.lights.enable().setAmbientColor(room.ambient);
    makeAnims(this, tier);
    buildTiles(this, room.tiles, room.solid);
    this.buildProps(room);

    const meta = heroMeta(this);
    [this.heroX, this.floor] = room.hero;
    this.hero = this.add.sprite(this.heroX, this.floor, `hero-${tier}`)
      .setOrigin(meta.origin[0] / meta.frame[0], meta.origin[1] / meta.frame[1]).setLighting(true).setDepth(20);
    this.hero.play(`${tier}-idle`);

    for (const def of room.lights) {
      this.lamps.push({ def, light: this.lights.addLight(def[0], def[1], def[2], def[3], def[4], def[5]) });
    }
    this.flash = this.lights.addLight(0, 0, 230, 0xffc060, 0, 30);

    const beam = this.add.graphics().setDepth(15).setBlendMode(Phaser.BlendModes.ADD);
    beam.fillStyle(room.tiles === 'dungeon' ? 0x6a94f2 : 0x9e80f2, 0.15);
    beam.fillPoints(room.beam.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
    const xs = room.beam.map((p) => p[0]);
    this.add.particles(0, 0, 'fx', {
      frame: 'dot_3', x: { min: Math.min(...xs), max: Math.max(...xs) }, y: { min: 80, max: 215 }, lifespan: 5000,
      speedX: { min: -4, max: 4 }, speedY: { min: -3, max: 5 }, alpha: { values: [0, 0.7, 0] }, frequency: 120, advance: 5000,
      tint: 0xa8c8ff, blendMode: 'ADD',
    }).setDepth(16);

    this.sparks = this.add.particles(0, 0, 'fx', {
      frame: ['dot_2', 'dot_3'], emitting: false, reserve: 400, maxAliveParticles: 400, lifespan: { min: 400, max: 1300 },
      speed: { min: 40, max: 300 }, angle: { min: 190, max: 350 }, gravityY: 420, color: [0xffffff, 0xfcc23c, 0xf47a20, 0x6a1a24],
      blendMode: 'ADD', bounds: { x: 0, y: 0, width: VIEW_W, height: this.floor }, bounce: 0.35,
    }).setDepth(40);
    this.dust = this.add.particles(0, 0, 'fx', {
      frame: 'dot_2', emitting: false, reserve: 60, maxAliveParticles: 60, lifespan: 450, speedX: { min: -40, max: 40 },
      speedY: { min: -30, max: -5 }, alpha: { start: 0.5, end: 0 }, tint: 0x8f8c98,
    }).setDepth(19);

    this.scene.stop('Hud').launch('Hud');
    this.trauma = new Trauma(this.cameras.main);
    Phaser.Actions.AddEffectBloom(this.cameras.main, { threshold: 0.8, blurRadius: 2, blurSteps: 6, blurQuality: 2, blendAmount: 0.55 });
    const k = Phaser.Input.Keyboard.KeyCodes;
    this.keys = this.input.keyboard!.addKeys({ left: k.LEFT, right: k.RIGHT, a: k.A, d: k.D, space: k.SPACE, r: k.R }) as typeof this.keys;
    this.input.on('pointerdown', () => this.attack());
    this.keys.space.on('down', () => this.attack());
    this.keys.r.on('down', () => this.scene.restart({ room: this.registry.get('room') === 'cell' ? 'throne' : 'cell', tier: '' }));
  }

  /** The heaviest effect in the game: Dawnbreaker's charged swing. */
  attack() {
    if (this.busy) return;
    this.busy = true;
    const tier = this.hero.texture.key.slice(5);
    const dir = this.hero.flipX ? -1 : 1;
    this.hero.play(`${tier}-attack`);
    this.time.delayedCall(210, () => {
      const x = this.heroX + 62 * dir, y = this.floor - 24;
      const big = tier === 'dawn';
      this.fx(big ? 'slash_dawn' : tier === 'runed' ? 'slash_arcane' : 'slash_ember', this.heroX + 22 * dir, this.floor - 28, dir < 0);
      if (!big) { this.trauma.add(0.3); this.sparks.explode(14, x, this.floor - 4); return; }
      this.fx('sunburst', x + 8 * dir, y);
      this.fx('shock', x, this.floor - 2);
      this.sparks.explode(220, x, this.floor - 6);
      this.trauma.add(0.9);
      this.hitStop = 90;
      this.flash!.setPosition(x, y - 14).setIntensity(3.2);
      this.tweens.add({ targets: this.flash, intensity: 0, duration: 520, ease: 'Quad.easeOut' });
    });
    this.hero.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => { this.busy = false; this.hero.play(`${tier}-idle`); });
  }

  update(time: number, delta: number) {
    if (this.hitStop > 0) {
      this.hitStop -= delta;
      this.anims.pauseAll();
      if (this.hitStop <= 0) this.anims.resumeAll();
    }
    const tier = this.hero.texture.key.slice(5);
    const dir = Number(this.keys.right.isDown || this.keys.d.isDown) - Number(this.keys.left.isDown || this.keys.a.isDown);
    if (!this.busy) {
      if (dir) {
        this.heroX = Phaser.Math.Clamp(this.heroX + dir * delta * 0.105, 44, 436);
        this.hero.setFlipX(dir < 0);
        // The body sits left of centre in its frame, so mirror the origin with the sprite.
        this.hero.setOrigin(dir < 0 ? 1 - 46 / 112 : 46 / 112, 72 / 80);
        this.hero.play(`${tier}-run`, true);
        if (Math.random() < delta * 0.008) this.dust.emitParticleAt(this.heroX - dir * 6, this.floor - 1, 1);
      } else this.hero.play(`${tier}-idle`, true);
    }
    this.hero.x = Math.round(this.heroX);
    for (let i = 0; i < this.lamps.length; i++) {
      const { light, def } = this.lamps[i];
      if (def[6] === 'flicker') light.intensity = def[4] * (0.9 + 0.07 * Math.sin(time * 0.011 + i * 2) + 0.05 * Math.sin(time * 0.027 + i));
      else if (def[6] === 'hero') light.x = this.heroX;
    }
    this.trauma.update(delta);
  }

  private fx(name: string, x: number, y: number, flip = false) {
    const s = this.add.sprite(x, y, 'fx', `${name}_0`).setDepth(35).setFlipX(flip);
    // The sunburst keeps its gold by drawing normally; adding it to lit stone turns it white.
    if (name === 'sunburst') s.setAlpha(0.92).setDepth(18); else s.setBlendMode(Phaser.BlendModes.ADD);
    s.play(name).once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy());
  }

  private buildProps(room: Room) {
    for (const [key, x, y] of room.props) {
      const animated = !/_\d+$/.test(key);
      const s = this.add.sprite(x, y, 'props', animated ? `${key}_0` : key).setOrigin(0.5, 1).setDepth(5);
      // Light sources are drawn unlit, so they always look bright.
      s.setLighting(!['torch', 'brazier', 'tally_0', 'rose_0', 'window_1'].includes(key));
      if (animated) s.play({ key: `p-${key}`, startFrame: Phaser.Math.Between(0, 3) });
      if (key === 'torch' || key === 'brazier') this.add.pointlight(x, y - (key === 'torch' ? 26 : 42), 0xff8a30, 40, 0.1, 0.05).setDepth(6);
    }
  }
}
