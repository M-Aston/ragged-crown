import Phaser from 'phaser';

const A = 'assets/';
export const TILE = 16;
export interface HeroMeta {
  frame: [number, number]; origin: [number, number]; columns: number;
  anims: Record<string, { row: number; frames: number }>; hands: Record<string, [number, number][]>;
}

/** Shared art plus one outfit. Only the outfit in use is ever loaded. */
export function loadCommon(scene: Phaser.Scene, tiles: string, ...sheets: string[]) {
  const l = scene.load;
  loadTiles(scene, tiles);
  for (const tier of sheets) if (!scene.textures.exists(`hero-${tier}`)) l.spritesheet({ key: `hero-${tier}`, url: `${A}hero/${tier}.png`, normalMap: `${A}hero/${tier}_n.png`, frameConfig: { frameWidth: 112, frameHeight: 80 } });
  if (scene.textures.exists('props')) return;
  l.json('heroMeta', `${A}hero/hero.json`);
  l.atlas('props', [`${A}props/props.png`, `${A}props/props_n.png`], `${A}props/props.json`);
  l.atlas('fx', `${A}fx/fx.png`, `${A}fx/fx.json`);
  l.json('propsAtlas', `${A}props/props.json`); l.json('uiAtlas', `${A}ui/ui.json`); // for the page overlay
  l.atlas('ui', `${A}ui/ui.png`, `${A}ui/ui.json`);
}

/** One more kind of wall, for places that need several. */
export function loadTiles(scene: Phaser.Scene, tiles: string) { if (!scene.textures.exists(tiles)) scene.load.spritesheet({ key: tiles, url: `${A}tiles/${tiles}.png`, normalMap: `${A}tiles/${tiles}_n.png`, frameConfig: { frameWidth: TILE, frameHeight: TILE } }); }
/** The things that only the Winding has: frame sizes by name. */
export function loadWinding(scene: Phaser.Scene) { for (const [key, frameWidth, frameHeight] of [['minder', 96, 80], ['cog_small', 54, 54], ['cog_big', 90, 90]] as const) if (!scene.textures.exists(key)) scene.load.spritesheet({ key, url: `${A}winding/${key}.png`, normalMap: `${A}winding/${key}_n.png`, frameConfig: { frameWidth, frameHeight } }); }

export function loadSky(scene: Phaser.Scene, name: string) { if (!scene.textures.exists(`sky-${name}`)) scene.load.image(`sky-${name}`, `${A}sky/${name}.png`); }

export function heroMeta(scene: Phaser.Scene) { return scene.cache.json.get('heroMeta') as HeroMeta; }

export function makeAnims(scene: Phaser.Scene, tier: string) {
  const { anims } = scene, meta = heroMeta(scene);
  const rate: Record<string, number> = { idle: 7, run: 13, jump: 10, pull: 8, attack: 16, reach: 14, rise: 5, kneel: 7 };
  if (!anims.exists(`${tier}-idle`)) for (const [name, a] of Object.entries(meta.anims)) {
    const start = a.row * meta.columns;
    anims.create({
      key: `${tier}-${name}`, frameRate: rate[name], repeat: ['idle', 'run', 'pull'].includes(name) ? -1 : 0,
      frames: anims.generateFrameNumbers(`hero-${tier}`, { start, end: start + a.frames - 1 }),
    });
  }
  if (!anims.exists('guard-run') && scene.textures.exists('hero-guard')) for (const name of ['run', 'idle']) {
    const a = meta.anims[name], start = a.row * meta.columns;
    anims.create({ key: `guard-${name}`, frameRate: rate[name], repeat: -1, frames: anims.generateFrameNumbers('hero-guard', { start, end: start + a.frames - 1 }) });
  }
  if (anims.exists('p-torch')) return;
  const strip = (tex: string, name: string, frames: number, frameRate: number, repeat: number, key: string) => anims.create({
    key, frameRate, repeat, frames: anims.generateFrameNames(tex, { prefix: `${name}_`, start: 0, end: frames - 1 }),
  });
  for (const [n, f] of [['torch', 6], ['brazier', 6], ['coldfire', 6], ['banner', 6], ['rat', 4], ['candle', 6]] as const) strip('props', n, f, 9, -1, `p-${n}`);
  for (const [n, f] of [['slash_dawn', 6], ['slash_ember', 6], ['slash_arcane', 6], ['shock', 7], ['sunburst', 8], ['puff', 6]] as const) strip('fx', n, f, n === 'puff' ? 14 : 20, 0, n);
}

/** Walls and edges, with a one-tile margin so camera shake never shows what's outside. */
export function buildTiles(scene: Phaser.Scene, tiles: string, solid: string[]) {
  const H = solid.length, W = solid[0].length;
  // Outside the map, carry on whatever is at the edge.
  const at = (x: number, y: number) => solid[Math.max(0, Math.min(H - 1, y))][Math.max(0, Math.min(W - 1, x))];
  const wall = (x: number, y: number) => at(x, y) === '#';
  const mod = (n: number) => ((n % 4) + 4) % 4;
  const base: number[][] = [], edge: number[][] = [];
  for (let y = -1; y <= H; y++) {
    const b: number[] = [], e: number[] = [];
    for (let x = -1; x <= W; x++) {
      const s = wall(x, y);
      b.push(at(x, y) === ' ' ? -1 : mod(y) * 8 + mod(x) + (s ? 4 : 0)); // nothing behind a space but sky
      e.push(!s ? -1 : !wall(x, y - 1) ? 32 + mod(x) : !wall(x, y + 1) ? 36 + (mod(x) % 2) : !wall(x - 1, y) ? 38 : !wall(x + 1, y) ? 39 : -1);
    }
    base.push(b); edge.push(e);
  }
  [base, edge].forEach((data, i) => {
    const map = scene.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    map.createLayer(0, map.addTilesetImage(tiles)!, -TILE, -TILE)!.setLighting(true).setDepth(i);
  });
  return { base, edge };
}

/** The rock again, in front of everything that moves except the hero, so nothing can be seen inside a wall. Leaves out any tile with a fitting drawn on it. */
export function coverTiles(scene: Phaser.Scene, tiles: string, grids: { base: number[][]; edge: number[][] }, depth: number, bare: (x: number, y: number) => boolean) {
  const { base, edge } = grids, hide = (x: number, y: number) => base[y][x] % 8 < 4 || base[y][x] < 0 || bare(x - 1, y - 1);
  [base, edge].forEach((grid, i) => {
    const map = scene.make.tilemap({ data: grid.map((r, y) => r.map((t, x) => (hide(x, y) ? -1 : t))), tileWidth: TILE, tileHeight: TILE });
    map.createLayer(0, map.addTilesetImage(tiles)!, -TILE, -TILE)!.setLighting(true).setDepth(depth + i * 0.01);
  });
}
