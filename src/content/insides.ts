import type { Kind } from './kinds.ts';
import { SHARED } from './homes.ts';
import type { InsideFloor, InsideWall } from './surfaces.ts';

/** What the walls and floor of a room wear. Until there is furniture this is all that tells one place from another. */
export interface RoomLook {
  wall: InsideWall;
  floor: InsideFloor;
  /** From 0 to 1: how far the wall is stained and the floor worn. */
  wear?: number;
}

/** A building's own rooms, its halls and corridors, and the shops on its ground floor. */
interface InsideLook {
  room: RoomLook;
  shared: RoomLook;
  unit: RoomLook;
}

const look = (wall: InsideWall, floor: InsideFloor): RoomLook => ({ wall, floor });
const SHOP = look('wall-plaster', 'floor-tile');

export const INSIDE_LOOKS: Record<Kind, InsideLook> = {
  flats: { room: look('wall-paper', 'floor-boards'), shared: look('wall-paint', 'floor-lino'), unit: SHOP },
  house: { room: look('wall-paper', 'floor-boards'), shared: look('wall-plaster', 'floor-boards'), unit: SHOP },
  supermarket: { room: look('wall-plaster', 'floor-concrete'), shared: look('wall-plaster', 'floor-tile'), unit: SHOP },
  shop: { room: look('wall-plaster', 'floor-boards'), shared: look('wall-plaster', 'floor-lino'), unit: SHOP },
  food: { room: look('wall-paint', 'floor-boards'), shared: look('wall-paint', 'floor-tile'), unit: SHOP },
  mall: { room: look('wall-plaster', 'floor-lino'), shared: look('wall-plaster', 'floor-tile'), unit: look('wall-plaster', 'floor-boards') },
  hospital: { room: look('wall-paint', 'floor-lino'), shared: look('wall-paint', 'floor-lino'), unit: SHOP },
  school: { room: look('wall-paint', 'floor-boards'), shared: look('wall-paint', 'floor-lino'), unit: SHOP },
  office: { room: look('wall-plaster', 'floor-carpet'), shared: look('wall-plaster', 'floor-tile'), unit: SHOP },
  police_fire: { room: look('wall-paint', 'floor-lino'), shared: look('wall-paint', 'floor-tile'), unit: SHOP },
  industrial: { room: look('wall-block', 'floor-concrete'), shared: look('wall-block', 'floor-concrete'), unit: SHOP },
  hotel: { room: look('wall-paper', 'floor-carpet'), shared: look('wall-paper', 'floor-carpet'), unit: SHOP },
  station: { room: look('wall-paint', 'floor-tile'), shared: look('wall-paint', 'floor-tile'), unit: SHOP },
  public: { room: look('wall-plaster', 'floor-boards'), shared: look('wall-plaster', 'floor-boards'), unit: SHOP },
  parking: { room: look('wall-block', 'floor-concrete'), shared: look('wall-block', 'floor-concrete'), unit: SHOP },
  misc: { room: look('wall-block', 'floor-concrete'), shared: look('wall-block', 'floor-concrete'), unit: SHOP },
};

const STAIRS = look('wall-block', 'floor-concrete');

/** What rooms wear that everybody in a block shares. */
const COMMON_LOOKS: Readonly<Record<string, RoomLook>> = {
  store: STAIRS,
  refuse: look('wall-tiles', 'floor-concrete'),
  plant: STAIRS,
  lockers: look('wall-block', 'floor-concrete'),
  cycles: look('wall-plaster', 'floor-concrete'),
  washing: look('wall-tiles-blue', 'floor-tile'),
  residents: look('wall-board', 'floor-boards'),
  'void-deck': look('wall-paint', 'floor-concrete'),
  deck: look('wall-block', 'floor-concrete'),
};

/** What a room wears, by what it is for. Below ground everything is bare. */
export function roomLook(kind: Kind, use: string, floor: number): RoomLook {
  if (use === 'core' || floor < 0) return STAIRS;
  const common = COMMON_LOOKS[use];
  if (common) return common;
  const { room, shared, unit } = INSIDE_LOOKS[kind];
  return use === 'unit' ? unit : SHARED.has(use) ? shared : room;
}

/** What homes wear, by how old the building is: rooms, and those that get wet. Each home takes one of a list, and its bedrooms another. */
export const HOME_WALLS: Record<'old' | 'new', readonly InsideWall[]> = {
  new: ['wall-white', 'wall-blue', 'wall-plaster', 'wall-stripes', 'wall-rose', 'wall-paper', 'wall-green'],
  old: ['wall-paper', 'wall-flowers', 'wall-green', 'wall-board', 'wall-blue', 'wall-rose'],
};
export const HOME_FLOORS: Record<'old' | 'new', readonly InsideFloor[]> = {
  new: ['floor-boards', 'floor-boards-pale', 'floor-parquet', 'floor-carpet-sand', 'floor-boards-dark', 'floor-lino'],
  old: ['floor-boards-dark', 'floor-straw', 'floor-lino-brown', 'floor-parquet', 'floor-carpet-red', 'floor-boards'],
};
const BED_FLOORS: readonly InsideFloor[] = ['floor-carpet-sand', 'floor-carpet', 'floor-carpet-red'];
const WET_WALLS: readonly InsideWall[] = ['wall-tiles', 'wall-tiles-green', 'wall-tiles-blue'];
const WET_FLOORS: readonly InsideFloor[] = ['floor-tile', 'floor-small-tiles', 'floor-check', 'floor-lino'];

const from = <T>(list: readonly T[], i: number): T => list[i % list.length] as T;

/** What a room of a home wears. `beds` counts its bedrooms so far, so that no two are alike. */
export function homeLook(use: string, home: { era: 'old' | 'new'; wall: number; floor: number; tiles: number }, beds: number): RoomLook {
  const [walls, floors] = [HOME_WALLS[home.era], HOME_FLOORS[home.era]];
  if (use === 'balcony') return look('wall-plaster', home.tiles % 2 === 0 ? 'floor-tile' : 'floor-concrete');
  if (use === 'cellar') return STAIRS;
  if (use === 'bath' || use === 'wc' || use === 'kitchen' || use === 'utility') {
    // The kitchen has other tiles than the bathroom.
    const other = use === 'kitchen' ? 1 : use === 'utility' ? 2 : 0;
    return look(from(WET_WALLS, home.tiles + other), from(WET_FLOORS, home.tiles + home.floor + other));
  }
  if (use === 'bedroom') return look(from(walls, home.wall + 1 + beds), home.floor % 3 === 0 ? from(BED_FLOORS, home.floor + beds) : from(floors, home.floor));
  if (use === 'study') return look(from(walls, home.wall + 3), from(floors, home.floor));
  return look(from(walls, home.wall), from(floors, home.floor));
}
