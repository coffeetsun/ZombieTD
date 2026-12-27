import { runAll } from '../../src/core/steps.ts';
import { createInsides, type Insides } from '../../src/game/insides.ts';
import { createWalk, type Walk } from '../../src/game/walker.ts';
import { type Boarding, boardingOf } from '../../src/sim/city/boarding.ts';
import { acrossAt, type Platform } from '../../src/sim/city/platforms.ts';
import type { Spot } from '../../src/sim/city/levels.ts';
import { findPath } from '../../src/sim/city/path.ts';
import { isFree, type WalkMap } from '../../src/sim/city/walk.ts';
import { type Core, isWell } from '../../src/sim/building/cores.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import { footOf, headOf, type House } from '../../src/sim/building/house.ts';
import { isRailway } from '../../src/sim/place/sort.ts';
import type { PlaceFile } from '../../src/sim/place/shape.ts';
import { cityOf } from './city.ts';
import type { Landmark } from './landmarks.ts';
import { placeOf } from './places.ts';
import { R } from './ways.ts';

export interface Station {
  place: PlaceFile;
  boarding: Boarding;
  insides: Insides;
}

/** A landmark with its platforms, and with its insides as somebody who plays has them. */
export function stationsOf(name: Landmark): Station {
  const [place, city] = [placeOf(name), cityOf(name)];
  return { place, boarding: boardingOf(place), insides: createInsides(place, city.map, city.doors, 1) };
}

/** A spot of a platform to stand on, near so much of its length, half way across it or as near as one can. */
export function onPlatform({ insides }: Station, p: Platform, share: number): Spot | null {
  const from = Math.round((p.cuts.length - 1) * share);
  for (let k = 0; k < p.cuts.length; k++) {
    for (const c of [p.cuts[from + k], p.cuts[from - k]]) {
      if (!c) continue;
      for (const t of [0.5, 0.25, 0.75, 0.12, 0.88]) {
        const [x, z] = acrossAt(c, p.side, c.near + (c.far - c.near) * t);
        if (isFree(insides.outside, x, z, R, 1)) return { x, z, level: 1 };
      }
    }
  }
  return null;
}

/** A spot of a street with room, some way off: from there everybody else comes. */
export function inStreet({ place, insides }: Station, { x, z }: { x: number; z: number }, least = 40): Spot | null {
  let [best, off]: [Spot | null, number] = [null, Infinity];
  for (const s of place.streets) {
    if (s.level !== 'ground' || (s.cls !== 'main' && s.cls !== 'street')) continue;
    for (let i = 0; i < s.pts.length; i += 2) {
      const [px, pz] = [s.pts[i] as number, s.pts[i + 1] as number];
      const far = Math.hypot(px - x, pz - z);
      if (far < least || far >= off || Math.hypot(px, pz) > place.radius - 5 || !isFree(insides.outside, px, pz, R)) continue;
      [best, off] = [{ x: px, z: pz, level: 0 }, far];
    }
  }
  return best;
}

/** Sends somebody there and lets them walk until they stand. Gives back where they are, and how long it took in seconds. */
export function walkThere({ insides }: Station, from: Spot, to: Spot, most = 900): { walk: Walk; seconds: number; reached: boolean } {
  insides.settle(from);
  const walk = createWalk(insides.outside, from, () => 0, insides);
  walk.put(from);
  let reached = false;
  walk.send(to, { run: true, found: (p) => void (reached = p.reached) });
  walk.find();
  let seconds = 0;
  for (; walk.busy() && seconds < most; seconds += 0.1) {
    walk.step(0.1, { dx: 0, dz: 0 });
    insides.settle(walk.at());
  }
  return { walk, seconds, reached };
}

/** The hall of a station on a viaduct, its stairs up to platforms, and spots some metres of way from the foot of one or from its head. */
export function hallOf(name: Landmark): { building: number; frame: Frame; wells: Core[]; hall(w: Core, long: number): Spot; platform(w: Core, long: number): Spot } {
  const { insides } = stationsOf(name);
  const place = placeOf(name);
  const building = place.buildings.findIndex((_, i) => isRailway(place, i) && (runAll(insides.houseSteps(i))?.frame.cores.some(isWell) ?? false));
  const house = runAll(insides.houseSteps(building)) as House;
  const wells = house.frame.cores.filter(isWell);
  const from = (map: WalkMap, [x, z]: readonly [number, number], level: 0 | 1, long: number): { x: number; z: number; level: 0 | 1 } => {
    for (let r = long; r > long / 3; r -= 0.5) for (let a = 0; a < 6.28; a += 0.3) {
      const s = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, level };
      if (!isFree(map, s.x, s.z, 0.35, level)) continue;
      const path = runAll(findPath(map, s, { x, z, level }));
      if (path.reached && path.length > long * 0.7 && path.length < long * 1.3) return s;
    }
    throw new Error('no such spot');
  };
  return {
    building, frame: house.frame, wells,
    hall(w, long) {
      runAll(house.floorSteps(w.from));
      const inside = { building, floor: w.from, stair: null };
      return { ...from(house.mapOf(inside) as WalkMap, footOf(w), 0, long), inside };
    },
    platform: (w, long) => from(insides.outside, headOf(w), 1, long),
  };
}

export const settled = runAll;
