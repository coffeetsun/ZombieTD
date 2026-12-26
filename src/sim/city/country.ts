import { area, centroid } from '../../core/poly.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import type { PlaceFile, Street } from '../place/shape.ts';

/** Metres between two looks along a street, and from it to a building that stands on it. */
const [LOOK, BESIDE] = [20, 45];
/** A street with buildings along less than this share of it runs through open country. */
const SHARE = 0.18;
const CELL = 60;

const known = new WeakMap<PlaceFile, ReadonlySet<Street>>();

/**
 * The streets of a place that run through open country: no pavement, no lamps, no parked cars. Places from before there
 * was a second way of making them have none, so that nothing in them moves.
 */
export function* countrySteps(place: PlaceFile): Steps<ReadonlySet<Street>> {
  const had = known.get(place);
  if (had) return had;
  const out = new Set<Street>();
  if (place.formatVersion === 1) return out;
  const total = place.streets.length;
  const cells = new Map<string, { x: number; z: number; half: number }[]>();
  for (const b of place.buildings) {
    const ring = b.rings[0] ?? [];
    const { x, z } = centroid(ring);
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    cells.set(key, [...(cells.get(key) ?? []), { x, z, half: Math.min(60, Math.sqrt(Math.abs(area(ring))) / 2) }]);
  }
  const beside = (x: number, z: number): boolean => {
    const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const b of cells.get(`${cx + i},${cz + j}`) ?? []) if (Math.hypot(b.x - x, b.z - z) < BESIDE + b.half) return true;
    return false;
  };
  for (const [n, s] of place.streets.entries()) {
    if (n % 60 === 0) yield { done: n, total };
    // The lanes of a car park are in town, however wide it is.
    if (s.cls === 'rail' || s.use === 'aisle') continue;
    let [all, near] = [0, 0];
    for (let i = 0; i + 3 < s.pts.length; i += 2) {
      const [ax, az, bx, bz] = [s.pts[i], s.pts[i + 1], s.pts[i + 2], s.pts[i + 3]] as [number, number, number, number];
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / LOOK));
      for (let k = 0; k < n; k++) {
        all++;
        if (beside(ax + ((bx - ax) * (k + 0.5)) / n, az + ((bz - az) * (k + 0.5)) / n)) near++;
      }
    }
    if (near < all * SHARE) out.add(s);
  }
  known.set(place, out);
  return out;
}

export const countryRoads = (place: PlaceFile): ReadonlySet<Street> => runAll(countrySteps(place));
