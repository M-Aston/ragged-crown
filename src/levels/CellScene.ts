import { audio } from '../core/audio.ts';
import { STEP } from '../entities/body.ts';
import type { LevelDef } from './Room.ts';
import { CELL } from './order.ts';
import { LAYOUT as L, LEVEL } from './oubliette.ts';
import { Oubliette } from './OublietteScene.ts';

const DEF: LevelDef = { ...LEVEL, n: CELL, key: 'Cell', name: 'The Oubliette', puzzle: { ...LEVEL.puzzle, initial: { ...LEVEL.puzzle.initial, shutter: true } } };

/** If you wear the crown. One clear night, years on, he takes it off again, walks down, and locks himself in. It ends on the picture the game began with. */
export class Cell extends Oubliette {
  private tallies: Phaser.GameObjects.Image[] = []; private dark = 0; private put2 = false;
  constructor() { super(DEF); }

  protected sync() {
    super.sync(); this.tallies = []; this.dark = 0; this.put2 = false;
    this.chain.stow(); this.body.put(420, L.floor); this.facing = -1; this.act = '';
    // More of them than you saw when it was you.
    ([[L.tally.x + 58, L.tally.y - 4], [L.tally.x - 52, L.tally.y + 6], [L.tally.x + 22, L.tally.y - 34]] as const).forEach(([x, y]) => this.tallies.push(this.put('tally_0', x, y, 5, false).setAlpha(0)));
  }
  protected begin() {
    const tie = () => { if (this.put2) return; this.put2 = true; this.body.put(L.start, L.floor); this.chain.bolt(this.handAt(), ...L.ring.anchor, L.tether); audio.play('hook'); audio.play('clang'); this.trauma.add(0.3); };
    const steps: [number, () => void][] = [
      [0.6, () => { this.stroll = -1; }], [0.6 + (420 - L.start) / 110, () => { this.stroll = 0; this.posed = 'idle'; }],
      [4.6, () => { this.posed = ['kneel', 1]; audio.play('kneel'); }], [4.9, () => { this.posed = ['kneel', 3]; }], [5.6, tie], [6.8, () => { this.posed = ['kneel', 0]; }], [7.1, () => { this.posed = ['reach', 2]; }],
      ...this.tallies.flatMap((t, i): [number, () => void][] => [[7.4 + i * 0.7, () => { audio.play('scratch'); this.trauma.add(0.05); t.setAlpha(0.5); }], [7.7 + i * 0.7, () => { audio.play('scratch'); t.setAlpha(0.95); }]]),
      [9.8, () => { this.posed = 'idle'; audio.play('darkend'); }], [10.6, () => { this.dark = 1; audio.play('creak'); this.machine.state = { ...this.s, shutter: false }; this.shutter.setFrame('window_0').setLighting(true); this.motes.stop(); }],
      ...[5, 4, 3, 2, 1, 0].map((f, i): [number, () => void] => [11.4 + i * 0.28, () => { this.posed = ['rise', f]; if (f === 2) audio.play('links'); }]),
      [16, () => {}],
    ];
    this.cut(steps, { end: () => { tie(); this.mode = 'out'; this.posed = ['rise', 0]; this.dark = 1; this.ui.fin(() => { this.registry.set('play', false); this.leave('Oubliette'); }); } });
  }
  protected look() { return { x: 240, y: 135 }; }
  protected tick(awake: boolean) { super.tick(awake); if (this.dark) this.moon = Math.max(0, this.moon - STEP / 1.6); }
  protected frame(alpha: number, delta: number) { super.frame(alpha, delta); if (this.dark) for (const t of this.tallies) t.setAlpha(Math.min(t.alpha, this.moon)); }
}
