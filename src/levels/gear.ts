export type Gear = 'chain' | 'lantern' | 'hammer' | 'gauntlet' | 'spear' | 'shield' | 'sword';
/** Frames of the HUD icons. The boots (2) are worn, not held. */
export const ICON: Record<Gear, number> = { chain: 0, lantern: 1, hammer: 3, gauntlet: 4, spear: 5, shield: 6, sword: 7 };
/** The sprite sheet for an outfit with something in hand. The chain is simulated and the gauntlet is worn, so neither is drawn on. The dawn outfit always has its sword. */
export const sheetOf = (outfit: string, gear?: Gear) => (outfit === 'prisoner' || outfit === 'dawn' ? outfit : `${outfit}_${!gear || gear === 'chain' || gear === 'gauntlet' ? 'none' : gear}`);
