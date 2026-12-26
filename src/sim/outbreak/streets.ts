import { PASSERS } from '../../content/people.ts';
import { distanceToRing } from '../../core/poly.ts';
import { createRng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import { solidsOf } from '../city/solids.ts';
import type { PlaceFile } from '../place/shape.ts';
import type { Census } from './census.ts';

/** One stretch of street: what of all streets lies in one square of the place. */
export interface Stretch {
  /** The square, counted from the middle of the place. */
  col: number;
  row: number;
  /** The middle of its streets. */
  x: number;
  z: number;
  /** Square metres of street and pavement. */
  area: number;
  /** Stretches that a street leads on to, each with how wide the ways there are. */
  next: { to: number; wide: number }[];
  /** The buildings along it. */
  buildings: number[];
  /** Spots on its streets, x and z by turns, with how far to both sides one may be. */
  spots: number[];
  half: number[];
}

/** Metres along a square's side, and between two spots on a street. */
export const SQUARE = 32;
const EACH = 4;
/** Metres of pavement on each side. */
const PAVEMENT = 2.2;
/** A building this near to a street is on it. Further ones are on the nearest there is. */
const ALONG = 16;
const FARTHEST = 6;

export interface Streets {
  stretches: Stretch[];
  /** The stretches along each building: at least one where there is any street. */
  beside: number[][];
  /** The stretch of a square, or undefined. */
  at(x: number, z: number): number | undefined;
}

const name = (col: number, row: number): number => (col + 4096) * 8192 + row + 4096;

/** The streets of a place, square by square, and which building is on which. */
export function* streetSteps(place: PlaceFile): Steps<Streets> {
  const total = place.streets.length + place.buildings.length;
  const stretches: Stretch[] = [];
  const known = new Map<number, number>();
  const at = (x: number, z: number): number | undefined => known.get(name(Math.floor(x / SQUARE), Math.floor(z / SQUARE)));
  const stretchAt = (x: number, z: number): number => {
    const [col, row] = [Math.floor(x / SQUARE), Math.floor(z / SQUARE)];
    const found = known.get(name(col, row));
    if (found !== undefined) return found;
    known.set(name(col, row), stretches.length);
    return stretches.push({ col, row, x: 0, z: 0, area: 0, next: [], buildings: [], spots: [], half: [] }) - 1;
  };
  const link = (a: number, b: number, wide: number): void => {
    for (const [from, to] of [[a, b], [b, a]] as const) {
      const { next } = stretches[from] as Stretch;
      const had = next.find((n) => n.to === to);
      if (had) had.wide += wide;
      else next.push({ to, wide });
    }
  };
  for (const [n, s] of place.streets.entries()) {
    if (n % 40 === 39) yield { done: n, total };
    if (s.cls === 'rail' || s.level === 'tunnel') continue;
    const half = s.width / 2 + (s.cls === 'footpath' || s.cls === 'steps' ? 0 : PAVEMENT);
    let last = -1;
    for (let i = 0; i + 3 < s.pts.length; i += 2) {
      const [ax, az, bx, bz] = s.pts.slice(i, i + 4) as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      const count = Math.max(1, Math.round(long / EACH));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
        if (Math.hypot(x, z) > place.radius - 2) {
          last = -1;
          continue;
        }
        const here = stretchAt(x, z);
        if (last >= 0 && last !== here) link(last, here, half * 2);
        last = here;
        // Over a bridge one gets from one stretch to the next, but the ground below is no street of it.
        if (s.level === 'bridge') continue;
        const own = stretches[here] as Stretch;
        const size = (long / count) * half * 2;
        [own.x, own.z, own.area] = [own.x + x * size, own.z + z * size, own.area + size];
        own.spots.push(x, z);
        own.half.push(half);
      }
    }
  }
  for (const s of stretches) [s.x, s.z] = s.area > 0 ? [s.x / s.area, s.z / s.area] : [(s.col + 0.5) * SQUARE, (s.row + 0.5) * SQUARE];
  const beside: number[][] = [];
  for (const [building, b] of place.buildings.entries()) {
    if (building % 20 === 19) yield { done: place.streets.length + building, total };
    const rings = solidsOf(b).map((s) => s.rings[0] ?? []);
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const ring of rings) for (let i = 0; i < ring.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, ring[i] as number), Math.min(z0, ring[i + 1] as number), Math.max(x1, ring[i] as number), Math.max(z1, ring[i + 1] as number)];
    const outer = b.rings[0] ?? [];
    const own: number[] = [];
    let [near, off] = [-1, Infinity];
    for (let reach = 1; reach <= FARTHEST && (own.length === 0 && near < 0); reach++) {
      const [c0, c1] = [Math.floor(x0 / SQUARE) - reach, Math.floor(x1 / SQUARE) + reach];
      for (let col = c0; col <= c1; col++) for (let row = Math.floor(z0 / SQUARE) - reach; row <= Math.floor(z1 / SQUARE) + reach; row++) {
        const n = known.get(name(col, row));
        const s = n === undefined ? undefined : stretches[n];
        if (n === undefined || !s || s.area === 0) continue;
        let least = Infinity;
        // One spot in two tells enough.
        for (let i = 0; i < s.spots.length; i += 4) {
          const [x, z] = [s.spots[i] as number, s.spots[i + 1] as number];
          if (x < x0 - ALONG - 20 || x > x1 + ALONG + 20 || z < z0 - ALONG - 20 || z > z1 + ALONG + 20) {
            least = Math.min(least, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)));
            continue;
          }
          least = Math.min(least, Math.abs(distanceToRing(outer, x, z)) - (s.half[i / 2] as number));
          if (least < 2) break;
        }
        if (least < ALONG) own.push(n);
        if (least < off) [near, off] = [n, least];
      }
    }
    if (own.length === 0 && near >= 0) own.push(near);
    for (const n of own) (stretches[n] as Stretch).buildings.push(building);
    beside.push(own);
  }
  return { stretches, beside, at };
}

/** Who walks along each stretch when it begins: more where there are many in the houses. */
export function passersOn({ stretches, beside }: Streets, { lots }: Census, seed: number): number[] {
  const luck = createRng(seed).fork('passers');
  const along = stretches.map((s) => s.area / PASSERS.each);
  for (const [building, own] of beside.entries()) for (const n of own) along[n] = (along[n] as number) + (((lots[building]?.grown ?? 0) / 100) * PASSERS.perHundred) / own.length;
  return along.map((n, i) => Math.floor(Math.min(n, (stretches[i]?.area ?? 0) * PASSERS.most) + luck.next()));
}
