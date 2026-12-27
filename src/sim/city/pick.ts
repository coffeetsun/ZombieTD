import { type Box, BoxGrid } from '../../core/grid.ts';
import { contains } from '../../core/poly.ts';
import type { Door } from '../building/doors.ts';
import type { PlaceFile } from '../place/shape.ts';
import { heightAt, JOIN } from './levels.ts';
import { solidsOf, solidsOver } from './solids.ts';
import { isFree, type WalkMap } from './walk.ts';

export interface At3 {
  x: number;
  y: number;
  z: number;
}

/** What somebody pointed at. */
export interface Hit {
  x: number;
  z: number;
  level: 0 | 1;
  /** Index of the building, or null. */
  building: number | null;
}

/** The buildings of a place by where they are, worked out once. */
const grids = new WeakMap<PlaceFile, BoxGrid>();
function gridOf(place: PlaceFile): BoxGrid {
  const known = grids.get(place) ?? new BoxGrid(place.buildings.map((b): Box => {
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const { rings } of solidsOf(b)) {
      const outer = rings[0] ?? [];
      for (let i = 0; i < outer.length; i += 2) {
        const [x, z] = [outer[i] as number, outer[i + 1] as number];
        [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)];
      }
    }
    return box;
  }));
  grids.set(place, known);
  return known;
}

/** Metres between two looks for a deck along a line. */
const LOOK = 0.25;

/**
 * What a line from the eye through a spot meets first: a building, the deck of a bridge, or the ground. `topOf` says how
 * high a building is drawn now: one that is cut down is seen over, and one that is `open` at street level is seen under.
 * A line into the sky ends far off, that way.
 */
export function pick(place: PlaceFile, map: WalkMap, { from, to }: { from: At3; to: At3 }, topOf: (building: number) => number, open: (building: number) => boolean = () => false): Hit {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const flat = Math.hypot(dx, dz) || 1e-9;
  /** In lengths of the line. */
  let near = dy < -1e-9 ? -from.y / dy : Infinity;
  const most = (place.radius * 2.5) / flat;
  let building: number | null = null;
  near = Math.min(near, most);
  for (const n of gridOf(place).along(from.x, from.z, from.x + dx * near, from.z + dz * near)) {
    const cut = topOf(n);
    const b = place.buildings[n] as PlaceFile['buildings'][number];
    for (const { rings, base, height } of open(n) ? solidsOver(b) : solidsOf(b)) {
      if (base > 0 && base >= cut) continue;
      const top = Math.min(height, cut);
      const outer = rings[0];
      if (!outer || !mayHit(outer, from, dx, dz)) continue;
      for (const y of dy === 0 ? [] : [top, base]) {
        const t = (y - from.y) / dy;
        // The floor inside one that is cut down is hit where the ground would be.
        if (t > 0 && t <= near && contains(rings, from.x + dx * t, from.z + dz * t)) [near, building] = [t, n];
      }
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
          const [ax, az] = [ring[j] as number, ring[j + 1] as number];
          const [ex, ez] = [(ring[i] as number) - ax, (ring[i + 1] as number) - az];
          const across = dx * ez - dz * ex;
          if (Math.abs(across) < 1e-12) continue;
          const t = ((ax - from.x) * ez - (az - from.z) * ex) / across;
          const u = ((ax - from.x) * dz - (az - from.z) * dx) / across;
          const y = from.y + dy * t;
          if (t > 0 && t < near && u >= 0 && u <= 1 && y >= base && y <= top) [near, building] = [t, n];
        }
      }
    }
  }
  if (map.decks) {
    const long = Math.hypot(flat, dy);
    // Decks are low, and the platforms of a railway that goes over another hardly twice as high: nothing above them needs looking at.
    const first = dy < 0 ? Math.max(0, (from.y - (place.formatVersion < 4 ? 6 : 13)) / -dy) : 0;
    for (let t = first; t < near; t += LOOK / long) {
      const [x, z] = [from.x + dx * t, from.z + dz * t];
      if (!isFree(map, x, z, 0, 1)) continue;
      const high = heightAt(map, { x, z, level: 1 });
      if (high * 100 < JOIN || Math.abs(from.y + dy * t - high) > LOOK) continue;
      return { x, z, level: 1, building: null };
    }
  }
  return { x: from.x + dx * near, z: from.z + dz * near, level: 0, building };
}

/** Whether a line seen from above comes near an outline at all. */
function mayHit(ring: readonly number[], from: At3, dx: number, dz: number): boolean {
  let [left, right, ahead] = [false, false, false];
  for (let i = 0; i < ring.length; i += 2) {
    const [x, z] = [(ring[i] as number) - from.x, (ring[i + 1] as number) - from.z];
    if (x * dz - z * dx >= 0) left = true;
    else right = true;
    if (x * dx + z * dz > 0) ahead = true;
  }
  return left && right && ahead;
}

/** A tap this near to a door means that door; one this near to the person means whichever door they are beside. */
const ON_DOOR = 2;
const NEAR = 40;

/** The door of a building that somebody at `person` means when they point at `spot`. */
export function doorFor(doors: readonly Door[], building: number, spot: { x: number; z: number }, person: { x: number; z: number }): Door | null {
  const own = doors.filter((d) => d.building === building);
  const nearest = (to: { x: number; z: number }): Door | null => own.reduce<Door | null>((a, d) => (a === null || Math.hypot(d.x - to.x, d.z - to.z) < Math.hypot(a.x - to.x, a.z - to.z) ? d : a), null);
  const meant = nearest(spot);
  if (meant && Math.hypot(meant.x - spot.x, meant.z - spot.z) < ON_DOOR) return meant;
  const beside = nearest(person);
  if (beside && Math.hypot(beside.x - person.x, beside.z - person.z) < NEAR) return beside;
  return own.find((d) => d.kind === 'main') ?? beside;
}
