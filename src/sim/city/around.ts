import { runAll, type Steps } from '../../core/steps.ts';
import type { PlaceFile, Street } from '../place/shape.ts';
import { solidsOf } from './solids.ts';

/** What stands and runs near a spot. For placing things, and for walls to know what they look at. */
export interface Around {
  /** The top of the highest building over this spot, or 0. `except` is left out, and so is what begins above `below`. */
  roofAt(x: number, z: number, except?: number, below?: number): number;
  /** The street whose edge is nearest, with the metres to that edge (less than 0 on the street), if within `reach`. */
  streetNear(x: number, z: number, reach: number, only?: (s: Street) => boolean): { street: Street; off: number; x: number; z: number; dx: number; dz: number } | null;
  /** Whether the middle of a street, but no rail, lies within `reach` in front of a wall here, with nothing between. */
  facesStreet(x: number, z: number, nx: number, nz: number, reach: number): boolean;
}

const CELL = 16;
/** In front of a wall is within 60 degrees of straight out of it. */
const AHEAD = 0.5;

const known = new WeakMap<PlaceFile, Around>();

/** Worked out once for a place. */
export function* aroundSteps(place: PlaceFile): Steps<Around> {
  const found = known.get(place) ?? (yield* lookAround(place));
  known.set(place, found);
  return found;
}

export const aroundOf = (place: PlaceFile): Around => runAll(aroundSteps(place));

function* lookAround(place: PlaceFile): Steps<Around> {
  const total = place.buildings.length + place.streets.length;
  const solids: { building: number; rings: number[][]; base: number; height: number; box: [number, number, number, number] }[] = [];
  const solidCells = new Map<number, number[]>();
  const key = (cx: number, cz: number): number => (cx + 4096) * 8192 + cz + 4096;
  const put = (cells: Map<number, number[]>, x0: number, z0: number, x1: number, z1: number, item: number): void => {
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
        const list = cells.get(key(cx, cz));
        if (list) list.push(item);
        else cells.set(key(cx, cz), [item]);
      }
    }
  };
  for (const [building, b] of place.buildings.entries()) {
    if (building % 200 === 199) yield { done: building, total };
    for (const { rings, base, height } of solidsOf(b)) {
      const ring = rings[0] ?? [];
      const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < ring.length; i += 2) {
        const [x, z] = [ring[i] as number, ring[i + 1] as number];
        box[0] = Math.min(box[0], x);
        box[1] = Math.min(box[1], z);
        box[2] = Math.max(box[2], x);
        box[3] = Math.max(box[3], z);
      }
      if (ring.length < 6) continue;
      put(solidCells, ...box, solids.push({ building, rings, base, height, box }) - 1);
    }
  }

  const pieces: { street: Street; ax: number; az: number; dx: number; dz: number; long: number }[] = [];
  const pieceCells = new Map<number, number[]>();
  for (const [n, street] of place.streets.entries()) {
    if (n % 200 === 0) yield { done: place.buildings.length + n, total };
    if (street.level !== 'ground') continue;
    for (let i = 0; i + 3 < street.pts.length; i += 2) {
      const [ax, az, bx, bz] = [street.pts[i], street.pts[i + 1], street.pts[i + 2], street.pts[i + 3]] as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      if (long < 1e-6) continue;
      const half = street.width / 2;
      const at = pieces.push({ street, ax, az, dx: (bx - ax) / long, dz: (bz - az) / long, long }) - 1;
      put(pieceCells, Math.min(ax, bx) - half, Math.min(az, bz) - half, Math.max(ax, bx) + half, Math.max(az, bz) + half, at);
    }
  }

  const roofAt = (x: number, z: number, except = -1, below = Infinity): number => {
      let top = 0;
      for (const n of solidCells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
        const s = solids[n] as (typeof solids)[number];
        if (s.building === except || s.height <= top || s.base >= below || x < s.box[0] || z < s.box[1] || x > s.box[2] || z > s.box[3]) continue;
        if (inside(s.rings, x, z)) top = s.height;
      }
      return top;
  };
  return {
    roofAt,
    facesStreet(x, z, nx, nz, reach) {
      const spots: { x: number; z: number; far: number }[] = [];
      const seen = new Set<number>();
      for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
        for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
          for (const n of pieceCells.get(key(cx, cz)) ?? []) {
            if (seen.has(n)) continue;
            seen.add(n);
            const { street, ax, az, dx, dz, long } = pieces[n] as (typeof pieces)[number];
            if (street.cls === 'rail') continue;
            // The nearest spot of the piece, and where it crosses the line straight out of the wall.
            const across = nx * dz - nz * dx;
            const ahead = Math.abs(across) < 1e-6 ? 0 : ((ax - x) * nz - (az - z) * nx) / across;
            for (const s of [(x - ax) * dx + (z - az) * dz, ahead]) {
              const t = Math.max(0, Math.min(long, s));
              const [px, pz] = [ax + dx * t, az + dz * t];
              const far = Math.hypot(px - x, pz - z);
              if (far <= reach && (px - x) * nx + (pz - z) * nz >= AHEAD * far) spots.push({ x: px, z: pz, far });
            }
          }
        }
      }
      return spots.some((s) => {
        for (let d = 0.3; d < s.far; d += 0.7) if (roofAt(x + ((s.x - x) * d) / s.far, z + ((s.z - z) * d) / s.far, -1, 2.5) > 0) return false;
        return true;
      });
    },
    streetNear(x, z, reach, only) {
      let best: ReturnType<Around['streetNear']> = null;
      const seen = new Set<number>();
      for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
        for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
          for (const n of pieceCells.get(key(cx, cz)) ?? []) {
            if (seen.has(n)) continue;
            seen.add(n);
            const { street, ax, az, dx, dz, long } = pieces[n] as (typeof pieces)[number];
            if (only && !only(street)) continue;
            const t = Math.max(0, Math.min(long, (x - ax) * dx + (z - az) * dz));
            const [px, pz] = [ax + dx * t, az + dz * t];
            const off = Math.hypot(x - px, z - pz) - street.width / 2;
            if (off <= reach && (best === null || off < best.off)) best = { street, off, x: px, z: pz, dx, dz };
          }
        }
      }
      return best;
    },
  };
}

function inside(rings: readonly (readonly number[])[], x: number, z: number): boolean {
  let odd = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 2; i + 1 < ring.length; j = i, i += 2) {
      const [zi, zj, xi, xj] = [ring[i + 1], ring[j + 1], ring[i], ring[j]] as [number, number, number, number];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) odd = !odd;
    }
  }
  return odd;
}
