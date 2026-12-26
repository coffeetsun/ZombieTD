import { pieceOf } from '../../content/furniture.ts';
import { contains } from '../../core/poly.ts';
import { type Placed, quadOf } from '../building/fit.ts';
import type { FloorPlan, Room } from '../building/plan.ts';
import { isFree, type WalkMap } from '../city/walk.ts';

/** Metres: half of somebody, and how near they come to what they search. */
export const BODY = 0.3;
/** As far as an arm goes from their middle: over a bedside table, to a shelf over a sofa. */
const [CLOSE, ARM] = [0.32, 1.25];
/** And as far as they lean when nothing nearer is free. */
const LEAN = 2;

/**
 * Where somebody stands to use a thing: before its front if that is open, else at its nearest side, else as near as they
 * come within an arm's length. `near` breaks ties toward whoever comes. Null when nobody gets to it.
 */
export function standAt(placed: Placed, plan: FloorPlan, map: WalkMap, near?: { x: number; z: number }): { x: number; z: number } | null {
  const piece = pieceOf(placed.piece);
  const room = plan.rooms[placed.room] as Room;
  const { x, z, c, s, hw, hd } = quadOf(placed, piece);
  const rings = [room.ring, ...room.holes];
  let [best, least]: [{ x: number; z: number } | null, number] = [null, Infinity];
  const take = (u: number, v: number, worth: number): void => {
    const at = { x: x + c * u - s * v, z: z + s * u + c * v };
    const cost = worth + (near ? Math.hypot(near.x - at.x, near.z - at.z) * 0.12 : 0);
    if (cost < least && isFree(map, at.x, at.z, BODY) && contains(rings, at.x, at.z)) [best, least] = [at, cost];
  };
  // A thing against a wall is used from its front; what stands free is as good from any side.
  const side = piece.stand === 'any' ? 0.2 : 1.6;
  for (let off = CLOSE; off <= ARM; off += 0.1) {
    for (let v = -hw; v <= hw + 1e-6; v += Math.max(0.1, hw / 4)) {
      take(hd + off, v, off * 2 + Math.abs(v) / (hw + 0.3) / 2);
      take(-hd - off, v, off * 2 + side * 1.5 + Math.abs(v) / (hw + 0.3) / 2);
    }
    for (let u = -hd; u <= hd + 1e-6; u += Math.max(0.1, hd / 4)) for (const way of [1, -1]) take(u, way * (hw + off), off * 2 + side - (u / (hd + 0.3)) * 0.2);
    // Around the corners.
    for (const a of [-1, 1]) for (const b of [-1, 1]) take(a * (hd + off * 0.7), b * (hw + off * 0.7), off * 2 + (a > 0 ? 0.6 : side + 0.6));
    if (best && least < off * 2) break;
  }
  if (best) return best;
  // Wedged between other things: from the nearest free floor of the room they lean over.
  for (let off = ARM; off <= LEAN; off += 0.15) {
    for (let k = 0; k < 16; k++) {
      const [c1, s1] = [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)];
      take(c1 * (hd + off), s1 * (hw + off), off * 2 + (c1 > 0 ? 0 : 1));
    }
    if (best) break;
  }
  return best;
}
