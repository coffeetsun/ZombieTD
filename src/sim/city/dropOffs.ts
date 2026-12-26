import type { Kind } from '../../content/kinds.ts';
import { area, contains } from '../../core/poly.ts';
import { partOf, type Steps } from '../../core/steps.ts';
import type { Door } from '../building/doors.ts';
import type { Building, PlaceFile, Street } from '../place/shape.ts';
import type { Around } from './around.ts';
import { crossingSteps } from './ground.ts';
import { junctionSteps } from './junctions.ts';
import { wayAt } from './lanes.ts';

/**
 * Where people get out of cars before a building: a bay off the road in front of its main door, with pavement behind it.
 * Where the map already has a way for cars past the door it has no bay of its own.
 */
export interface DropOff {
  /** Index into the place's buildings. */
  building: number;
  kind: Kind;
  /** The middle of it at the edge of the road, along the road, and away from it toward the building. */
  x: number;
  z: number;
  dx: number;
  dz: number;
  nx: number;
  nz: number;
  long: number;
  /** Metres that it goes in from the edge of the road: 0 where cars stop on the way itself. */
  deep: number;
  door: { x: number; z: number; width: number };
  /** Metres from the edge of the road to the door. */
  far: number;
  /** Whether taxis wait here, and people for them. */
  taxi: boolean;
  queue: boolean;
}

const KINDS: ReadonlySet<Kind> = new Set<Kind>(['mall', 'hotel', 'hospital', 'station', 'office', 'school']);
/** Square metres of all floors from which an office, a school, or a mall has one. */
const LARGE: Readonly<Partial<Record<Kind, number>>> = { office: 7000, school: 900, mall: 1200, hotel: 700, hospital: 700 };
const TAXIS: ReadonlySet<Kind> = new Set<Kind>(['mall', 'hotel', 'hospital', 'station']);
/** Metres: how deep a bay is, how much pavement stays behind it, and how long it is where there is room, and at least. */
export const [DEEP, BEHIND] = [2.6, 1.8];
const LONGS = [26, 20, 15] as const;
/** Along the road from right before the door. */
const SHIFTS = [0, 3, -3, 6, -6, 10, -10, 14, -14] as const;
/** The furthest that a door may be from the road, and the nearest way of the map that will do as it is. */
const [FAR, PAST] = [30, 7.5];
const [FROM_JUNCTION, FROM_CROSSING, FROM_RAMP] = [7, 4, 3.5];
const STOP = { done: 0, total: 1 };

export const wantsDropOff = (b: Building): boolean => KINDS.has(b.kind) && Math.abs(area(b.rings[0] ?? [])) * b.floors.length >= (LARGE[b.kind] ?? 0);

const isDrivenPast = (s: Street): boolean => s.cls === 'lane' && (s.use === null || s.use === 'link' || s.use === 'driveway');
const isStreet = (s: Street): boolean => s.cls === 'main' || s.cls === 'street' || isDrivenPast(s);

export function* dropOffSteps(place: PlaceFile, doors: readonly Door[], around: Around): Steps<DropOff[]> {
  const junctions = (yield* partOf(junctionSteps(place), STOP)).filter((j) => j.arms.length > 2);
  const crossings = yield* partOf(crossingSteps(place), STOP);
  const own = new Map<number, Door[]>();
  for (const d of doors) if (d.kind === 'main') own.set(d.building, [...(own.get(d.building) ?? []), d]);
  const out: DropOff[] = [];
  const ramps = doors.filter((d) => d.kind === 'ramp');
  const water = place.ground.filter((g) => g.cls === 'water');
  for (const [building, b] of place.buildings.entries()) {
    if (!wantsDropOff(b)) continue;
    yield STOP;
    let best: { d: DropOff; worth: number } | null = null;
    for (const door of own.get(building) ?? []) {
      const found = before(door);
      if (found && (best === null || found.worth > best.worth)) best = found;
    }
    if (best) out.push({ ...best.d, building, kind: b.kind, taxi: TAXIS.has(b.kind), queue: b.kind === 'station' || b.kind === 'mall' });
  }
  return out;

  function before(door: Door): { d: DropOff; worth: number } | null {
    const road = around.streetNear(door.x + door.nx, door.z + door.nz, FAR, isStreet);
    if (!road) return null;
    const { street, dx, dz } = road;
    const half = street.width / 2;
    const side = (door.x - road.x) * -dz + (door.z - road.z) * dx > 0 ? 1 : -1;
    const [nx, nz] = [-dz * side, dx * side];
    // Somebody comes out of the door towards it, not away from it.
    if (door.nx * -nx + door.nz * -nz < 0.35) return null;
    const far = (door.x - road.x) * nx + (door.z - road.z) * nz - half;
    const passes = isDrivenPast(street) && far < PAST;
    if (far < (passes ? 1.7 : DEEP + BEHIND)) return null;
    const base = (door.x - road.x) * dx + (door.z - road.z) * dz;
    const deep = passes ? 0 : DEEP;
    for (const long of passes ? [12, 9] : LONGS) for (const shift of SHIFTS) {
      const [mx, mz] = [road.x + dx * (base + shift) + nx * half, road.z + dz * (base + shift) + nz * half];
      if (Math.abs(shift) > long / 2 + 4 || !isFree(mx, mz, long)) continue;
      // Along it as cars go on that side.
      const way = wayAt(place, street, side);
      return { d: { building: 0, kind: 'misc', x: mx, z: mz, dx: dx * way, dz: dz * way, nx, nz, long, deep, door: { x: door.x, z: door.z, width: door.width }, far, taxi: false, queue: false }, worth: long - Math.abs(shift) * 0.5 - far * 0.3 + (street.cls === 'main' ? 4 : 0) + door.width };
    }
    return null;

    function isFree(mx: number, mz: number, long: number): boolean {
      for (let u = -long / 2; u <= long / 2; u += 1.5) {
        const [x, z] = [mx + dx * u, mz + dz * u];
        // The road has to be as straight as the bay.
        const at = around.streetNear(x, z, 1.2, (s) => s === street);
        if (!at || Math.abs(at.off) > 0.7) return false;
        for (let v = 0.5; v <= deep + BEHIND; v += 0.9) {
          const [px, pz] = [x + nx * v, z + nz * v];
          if (around.roofAt(px, pz, -1, 3.5) > 0 || around.streetNear(px, pz, 0.2, (s) => s !== street && s.cls !== 'footpath' && s.cls !== 'steps')) return false;
        }
        if (Math.hypot(x, z) > place.radius - 4 || water.some((g) => contains(g.rings, x + nx * 2, z + nz * 2))) return false;
      }
      return !junctions.some((j) => near(j, FROM_JUNCTION)) && !crossings.some((c) => near(c, FROM_CROSSING)) && !ramps.some((d) => [1, 4, 7, 10, 13, 16].some((off) => crosses(d.x + d.nx * off, d.z + d.nz * off)));

      /** Whether it lies on the pavement of the bay, or beside it: the lane to a ramp goes past there. */
      function crosses(px: number, pz: number): boolean {
        const [u, v] = [(px - mx) * dx + (pz - mz) * dz, (px - mx) * nx + (pz - mz) * nz];
        return Math.abs(u) < long / 2 + FROM_RAMP && v > -1 && v < deep + BEHIND + 2;
      }

      function near(p: { x: number; z: number }, off: number): boolean {
        const [u, v] = [(p.x - mx) * dx + (p.z - mz) * dz, (p.x - mx) * nx + (p.z - mz) * nz];
        return Math.abs(u) < long / 2 + off && Math.abs(v) < half * 2 + off;
      }
    }
  }
}
