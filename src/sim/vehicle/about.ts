import { heightIn, type Ways as Houses } from '../building/house.ts';
import { alongRamp, rampAt, RAMP, RAMP_FLOOR } from '../building/ramp.ts';
import type { Door } from '../building/doors.ts';
import { room } from '../city/walk.ts';
import { outsideWays, type Ways } from './drive.ts';
import type { Pose } from './fleet.ts';

/** Metres: half of a gate at the street without its posts, how far before it and behind it only the gate counts, and from how far off one is looked for. */
const [GATE, BEFORE, BEHIND, NEAR] = [1.62, 2.4, 1.3, 9];

/** Metres that the foot of a ladder or a rope in a road keeps free around it. */
const FOOT = 0.12;

/**
 * Where a vehicle may go: over the ground, onto bridges, and down a ramp to the deck below a building, when that floor is
 * there. For whoever is at `at` just now; asked anew every frame.
 */
export function vehicleWays(houses: Houses, at: Pose, feet: readonly { x: number; z: number }[] = []): Ways {
  const bare = outsideWays(houses.outside);
  const near = feet.filter((f) => Math.hypot(f.x - at.x, f.z - at.z) < NEAR);
  // Under a bridge a ladder is in nobody's way who is on it.
  const outside: Ways = near.length === 0 || at.level === 1 ? bare : { ...bare, room: (x, z, high) => Math.min(bare.room(x, z, high), ...near.map((f) => Math.hypot(f.x - x, f.z - z) - FOOT)) };
  const inside = at.inside?.building ?? null;
  const door: Door | undefined = inside !== null ? houses.house(inside)?.frame.ramp?.door : houses.doorsNear(at.x, at.z, NEAR).find((d) => d.kind === 'ramp');
  const building = inside ?? door?.building ?? null;
  const house = building === null ? undefined : houses.house(building);
  const map = house?.known(RAMP_FLOOR) ? house.mapOf({ building: building as number, floor: RAMP_FLOOR, stair: null }) : null;
  if (building === null || !map) return outside;
  const ramp = door && rampAt(door);
  const on = { building, floor: RAMP_FLOOR, stair: null };
  /** Metres into the building along its ramp, and to the side. Without a ramp all of it is inside. */
  const into = (x: number, z: number): readonly [number, number] => (ramp ? alongRamp(ramp, x, z) : [Infinity, 0]);
  const isIn = (x: number, z: number): boolean => {
    const [u, v] = into(x, z);
    return u > 0 && (inside !== null || (Math.abs(v) < RAMP.wide / 2 && u < RAMP.run));
  };
  return {
    room(x, z, high) {
      const [u, v] = into(x, z);
      if (u > -BEFORE && u < BEHIND && Math.abs(v) < RAMP.wide / 2) {
        // Between the posts neither the map of the street nor that of the floor sees far enough.
        const gate = GATE - Math.abs(v);
        return u < -1 ? Math.max(gate, outside.room(x, z, high)) : gate;
      }
      return isIn(x, z) ? room(map, x, z, 0) : outside.room(x, z, high);
    },
    ground: (x, z, high, now) => (isIn(x, z) ? { high: heightIn(houses, { x, z, level: 0, inside: on }), level: 0, inside: on } : outside.ground(x, z, high, now)),
    isRoad: (x, z, now) => isIn(x, z) || outside.isRoad(x, z, now),
  };
}
