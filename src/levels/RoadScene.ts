import { audio } from '../core/audio.ts';
import { keeps } from '../core/settings.ts';
import type { Actor } from '../entities/actor.ts';
import { STEP } from '../entities/body.ts';
import { carve } from './map.ts';
import { ROAD } from './order.ts';
import { Room, type LevelDef } from './Room.ts';

const F = 224, END = 1700;
const DEF: LevelDef = {
  n: ROAD, key: 'Road', name: 'The Road', tiles: 'meadow', sky: 'dawn', map: carve(134, 17, [[0, 134, 0, 14, ' ']]), ambient: 0xe8d8c8, start: [150, F],
  puzzle: { initial: { out: false }, goal: { out: true }, rules: [{ on: 'escape', when: { out: false }, set: { out: true }, emit: ['home'] }], hints: [{ when: { out: false }, focus: [END, F - 20], lines: ['It\'s morning.', 'The gate\'s behind you.', 'Keep walking.'] }] },
  gear: () => [], outfit: () => 'dawn', sheets: ['dawn', 'aegis_none', 'plate_none', 'mail_none', 'jerkin_none', 'guard'], journal: [],
};
/** Where each piece comes off, and what's under it. */
const SHED: [number, string][] = [[470, 'aegis'], [720, 'plate'], [970, 'mail'], [1220, 'jerkin']];
const FOLK = [330, 600, 850, 890, 1100, 1370, 1410];

/** If you break the crown. The way down again, only outdoors and in the sun. */
export class Road extends Room {
  private off = 0; private folk: { a: Actor; x: number; up: boolean }[] = []; private birds = 1;
  constructor() { super(DEF); }

  protected build() {
    Object.assign(this, { off: 0, folk: [], birds: 1 });
    this.put('gatehouse_0', 116, F + 1, 3); this.block('back', 0, 0, 104, F); this.block('far', 2128, 0, 16, F);
    for (const [x, k] of [[330, 1], [560, 0], [800, 1], [1060, 1], [1330, 1], [1560, 1], [1840, 1], [1980, 1]]) this.put(`tree_${k}`, x, F + 2, 2);
    for (let x = 420; x < 2100; x += 48) if (x < 700 || (x > 1130 && x < 1300) || x > 1600) this.put('fence_0', x, F + 2, 4);
    for (let i = 0; i < 70; i++) { const x = 260 + i * 26 + ((i * 37) % 19); this.put(`flower_${(i * 7) % 3}`, x, F + 2, i % 4 ? 6 : 22); }
    this.folk = FOLK.map((x) => ({ x, up: false, a: this.cast('guard', x, F, [{ for: 9e9, pose: ['kneel', 3], face: -1 }], { stay: true, depth: 11 }) }));
    this.light(1100, 60, 1400, 0xffe0a8, 0.6, 120);
  }
  protected sync() { this.body.put(...DEF.start); this.chain.stow(); audio.setLayer(0); }
  protected begin() { super.begin(); audio.play('dawnnote', 0); }
  protected look() { return { x: this.body.x + 40, y: F - 60 }; }

  protected react(e: string) {
    if (e !== 'home') return;
    const x = this.body.x, all = keeps().length === 7, kid = this.cast('child', x + 260, F, [{ for: 0.5, face: -1, pose: 'up' }, { go: x + 19, speed: 118 }, { pose: 'up', for: 9e9, face: -1 }], { stay: true });
    this.cut([
      [0, () => { this.posed = 'idle'; this.facing = 1; }], [0.4, () => audio.play('giggle')], [2.5, () => { this.posed = ['kneel', 1]; }], [2.7, () => { this.posed = ['kneel', 3]; this.embers.explode(20, x + 10, F - 20); audio.play('brightend'); }],
      // Only if you picked up everything that was left lying about.
      [4.4, () => { if (all) { this.add.image(x + 9, F - 30, 'props', 'keepsake_4').setOrigin(0.5, 1).setDepth(24).setScale(0.8); audio.play('gain'); this.embers.explode(16, x + 9, F - 36); } }],
      // Whoever he was, he can stop now.
      [5.2, () => this.cast('dawn', x - 90, F, [{ for: 0.8, face: 1 }, { pose: 'kneel', for: 0.5, face: 1 }, { pose: ['kneel', 3], for: 1.6 }], { ghost: 'gold' })],
      [9.5, () => {}],
    ], { eye: () => ({ x: x + 40, y: F - 60 }), end: () => { this.mode = 'out'; kid.x = x + 19; this.posed = ['kneel', 3]; this.facing = 1; this.ui.fin(() => { this.registry.set('play', false); this.leave('Oubliette'); }); } });
  }

  protected tick(awake: boolean) {
    const b = this.body;
    if ((this.birds -= STEP) < 0) { this.birds = 2.5 + Math.random() * 4; audio.play('birds'); }
    for (const q of this.folk) if (!q.up && Math.abs(b.x - q.x) < 90) { q.up = true; q.a.play([{ pose: ['kneel', 2], for: 0.25, face: b.x < q.x ? -1 : 1 }, { pose: ['kneel', 0], for: 0.25 }, { for: 9e9 }]); }
    if (!awake) return;
    const next = SHED[this.off];
    if (next && b.x > next[0]) {
      const was = this.sheet(); this.off++; this.worn = next[1]; this.act = '';
      // What you were stays behind, and lets you go.
      this.cast(was, next[0], F, [{ for: 0.5, face: 1 }, { pose: 'kneel', for: 0.5, face: 1 }, { pose: ['kneel', 3], for: 1.6 }], { ghost: 'gold' });
      audio.play('dawnnote', this.off); this.embers.explode(26, b.x, b.y - 22); this.puff(b.x, b.y - 18);
    }
    if (b.x > END) this.machine.send('escape');
  }
}
