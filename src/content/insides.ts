import type { Kind } from './kinds.ts';
import { SHARED } from './homes.ts';
import type { InsideFloor, InsideWall } from './surfaces.ts';

/** What the walls and floor of a room wear. Until there is furniture this is all that tells one place from another. */
export interface RoomLook {
  wall: InsideWall;
  floor: InsideFloor;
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

/** What a room wears, by what it is for. Below ground everything is bare. */
export function roomLook(kind: Kind, use: string, floor: number): RoomLook {
  if (use === 'core' || floor < 0) return STAIRS;
  const { room, shared, unit } = INSIDE_LOOKS[kind];
  return use === 'unit' ? unit : SHARED.has(use) ? shared : room;
}
