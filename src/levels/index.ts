import { Cell } from './CellScene.ts';
import { Chapel } from './ChapelScene.ts';
import { Cistern } from './CisternScene.ts';
import { Court } from './CourtScene.ts';
import { Forge } from './ForgeScene.ts';
import { Gaol } from './GaolScene.ts';
import { Keep } from './KeepScene.ts';
import { Library } from './LibraryScene.ts';
import { Oubliette } from './OublietteScene.ts';
import { Armoury, Drains, Gallery, HighWalk, Stairs, WellHouse } from './PassageScene.ts';
import { Road } from './RoadScene.ts';
import { Throne } from './ThroneScene.ts';
import { Wall } from './WallScene.ts';
import { Winding } from './WindingScene.ts';

/** From the bottom of the castle to the top, then the two ways it can end. The same order as `order.ts`. */
export const LEVELS = [Oubliette, Drains, Gaol, Stairs, Winding, Cistern, WellHouse, Forge, Armoury, Library, Court, Chapel, HighWalk, Wall, Keep, Gallery, Throne, Cell, Road];
