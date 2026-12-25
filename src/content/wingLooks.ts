import type { RoomLook } from './insides.ts';
import type { InsideFloor, InsideWall } from './surfaces.ts';

/** What the rooms of hospitals and stations wear: one of each list for a floor, so that one knows where one is. */
interface WingLook {
  walls: readonly InsideWall[];
  floors: readonly InsideFloor[];
}
type Named<T> = T extends `${string}-${infer N}` ? N : never;
const looks = (walls: readonly (InsideWall extends infer W ? Named<W> : never)[], floors: readonly string[]): WingLook => ({ walls: walls.map((n) => `wall-${n}` as InsideWall), floors: floors.map((n) => `floor-${n}` as InsideFloor) });

const HOSPITAL: Readonly<Record<string, WingLook>> = {
  hallway: looks(['paint', 'green', 'blue', 'white'], ['lino', 'white', 'lino', 'terrazzo']),
  reception: looks(['white', 'slats', 'teal'], ['terrazzo', 'polished', 'white']),
  waiting: looks(['blue', 'yellow', 'green', 'white'], ['lino', 'carpet', 'white']),
  emergency: looks(['white', 'green'], ['white', 'lino']),
  dispensary: looks(['white', 'green'], ['white', 'lino']),
  medicines: looks(['white', 'plaster'], ['white', 'lino']),
  xray: looks(['navy', 'dark', 'blue'], ['lino', 'dark-tiles']),
  ward: looks(['green', 'blue', 'white', 'yellow', 'pink'], ['lino', 'white', 'boards-pale']),
  nurses: looks(['white', 'yellow', 'blue'], ['lino', 'white']),
  recovery: looks(['blue', 'white', 'green'], ['white', 'lino']),
  theatre: looks(['tiles-green', 'tiles-blue', 'tiles'], ['white', 'small-tiles']),
  scrub: looks(['tiles-green', 'tiles-blue', 'tiles'], ['small-tiles', 'tile']),
  laboratory: looks(['white', 'tiles'], ['white', 'lino']),
  exercise: looks(['yellow', 'blue', 'green'], ['boards-pale', 'rubber']),
  meeting: looks(['white', 'blue', 'slats'], ['carpet', 'lino']),
};
const STATION: Readonly<Record<string, WingLook>> = {
  passage: looks(['paint', 'plaster', 'blue'], ['lino', 'tile', 'lino-brown']),
  'front-desk': looks(['paint', 'blue', 'white'], ['terrazzo', 'tile', 'lino']),
  office: looks(['plaster', 'green', 'blue', 'white'], ['lino', 'carpet', 'lino-brown']),
  interview: looks(['navy', 'plaster', 'green'], ['concrete', 'lino']),
  cells: looks(['block', 'tiles'], ['concrete', 'polished']),
  armoury: looks(['steel', 'block'], ['concrete', 'rubber']),
  records: looks(['plaster', 'green'], ['lino', 'lino-brown']),
  mess: looks(['yellow', 'green', 'brick'], ['check', 'red-tiles', 'lino']),
  bunks: looks(['blue', 'plaster', 'green'], ['boards', 'lino', 'boards-dark']),
  gear: looks(['block', 'plaster'], ['concrete', 'polished']),
  workshop: looks(['block', 'yellow'], ['concrete', 'polished']),
  engines: looks(['block', 'white', 'brick'], ['polished', 'concrete']),
  'gear-hall': looks(['block', 'white', 'brick'], ['polished', 'concrete']),
  exercise: looks(['red', 'block', 'blue'], ['rubber', 'boards']),
  meeting: looks(['plaster', 'blue', 'slats'], ['carpet', 'lino']),
};
const EITHER: Readonly<Record<string, WingLook>> = {
  toilet: looks(['tiles', 'tiles-green', 'tiles-blue'], ['tile', 'small-tiles', 'check']),
  'ward-bath': looks(['tiles', 'tiles-blue', 'tiles-green'], ['small-tiles', 'tile']),
  wash: looks(['tiles-blue', 'tiles', 'tiles-green'], ['small-tiles', 'tile']),
  showers: looks(['tiles', 'tiles-blue'], ['small-tiles', 'dark-tiles']),
  changing: looks(['tiles-blue', 'plaster', 'tiles'], ['tile', 'small-tiles']),
  linen: looks(['plaster', 'white'], ['lino', 'tile']),
  stock: looks(['block', 'plaster'], ['concrete', 'lino']),
  staffroom: looks(['yellow', 'green', 'plaster'], ['lino', 'lino-brown', 'tile']),
  'back-office': looks(['plaster', 'white', 'green'], ['lino', 'carpet']),
  consult: looks(['white', 'blue', 'green', 'pink'], ['lino', 'boards-pale', 'white']),
  treat: looks(['white', 'tiles-green', 'tiles'], ['white', 'tile', 'lino']),
  // Below ground.
  washhouse: looks(['tiles', 'tiles-blue'], ['concrete', 'tile']),
  mortuary: looks(['tiles', 'tiles-green'], ['tile', 'small-tiles']),
};

const from = <T>(list: readonly T[], i: number): T => list[i % list.length] as T;
/** `turn` is the same for all rooms of a kind on a floor. Null for what has no look of its own. */
export function wingLook(role: string, station: boolean, turn: number): RoomLook | null {
  const own = (station ? STATION : HOSPITAL)[role] ?? EITHER[role];
  return own ? { wall: from(own.walls, turn), floor: from(own.floors, turn) } : null;
}
