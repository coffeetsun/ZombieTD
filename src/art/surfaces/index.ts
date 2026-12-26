import { type DoorId, DOORS, FRONTS, type GroundId, HALL_GLASS, RAMP_GATE, type InsideId, INSIDES, STYLES, type SurfaceId, type ThingId, THINGS, WALL_PARTS } from '../../content/surfaces.ts';
import { drawThing } from '../props/pictures.ts';
import { drawGround } from './ground.ts';
import { drawInside } from './inside.ts';
import { TILE, Tile } from './tile.ts';
import { drawDoor, drawRampGate } from './doors.ts';
import { drawFront, drawHallGlass, drawWall } from './walls.ts';

export { TILE } from './tile.ts';

export interface DrawnTile {
  size: 96;
  rgba: Uint8ClampedArray;
  /**
   * How much each texel lights up at night: up to 128 while its window is lit, more than that all night. On pictures of
   * things with nothing around them it is 0 where there is nothing.
   */
  glow: Uint8ClampedArray;
}

/** Draws one tile of 3 by 3 m. The same name always gives the same picture. */
export function drawTile(id: SurfaceId | InsideId): DrawnTile {
  const t = new Tile(id);
  if (isInside(id)) {
    drawInside(t, id);
    return { size: TILE, rgba: t.rgba(), glow: t.glow };
  }
  const cut = id.lastIndexOf('-');
  const [head, tail] = [id.slice(0, cut), id.slice(cut + 1)];
  const style = STYLES.find((s) => s === head);
  const part = WALL_PARTS.find((p) => p === tail);
  const front = FRONTS.find((f) => f === head);
  if ((DOORS as readonly string[]).includes(id)) drawDoor(t, id as DoorId);
  else if (style && part) drawWall(t, style, part);
  else if (front) drawFront(t, front, tail === 'open');
  else if (id === HALL_GLASS.id) drawHallGlass(t);
  else if (id === RAMP_GATE) drawRampGate(t);
  else if ((THINGS as readonly string[]).includes(id)) drawThing(t, id as ThingId);
  else drawGround(t, id as GroundId);
  return { size: TILE, rgba: t.rgba(), glow: t.glow };
}

const isInside = (id: SurfaceId | InsideId): id is InsideId => (INSIDES as readonly string[]).includes(id);
