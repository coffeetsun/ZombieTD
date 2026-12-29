import { contains } from '../../core/poly.ts';
import { pitchedOf } from '../city/buildings.ts';
import type { Prop } from '../city/props.ts';
import { solidsOf } from '../city/solids.ts';
import { block, fill, indexAt, type WalkMap } from '../city/walk.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import type { Roof } from './climb.ts';

/** Roofs that somebody can stand on: flat ones, each with a walk map of its own that ends a step before its edge. */

const [CELL, SEES] = [0.25, 100];
/** Square metres of a roof that is worth climbing onto, and how much higher another solid is that stands on it. */
const [LEAST, STANDS] = [6, 0.3];

export interface FlatRoof extends Roof {
  rings: readonly number[][];
}

const known = new WeakMap<PlaceFile, Map<number, FlatRoof[]>>();
/** The flat roofs of a building, by its solids. */
export function flatRoofs(place: PlaceFile, building: number): FlatRoof[] {
  const own = known.get(place) ?? new Map<number, FlatRoof[]>();
  known.set(place, own);
  const had = own.get(building);
  if (had) return had;
  const b = place.buildings[building] as Building;
  const solids = solidsOf(b);
  const out = pitchedOf(b, solids).length > 0 ? [] : solids.flatMap(({ rings, height }, solid): FlatRoof[] => (sizeOf(rings[0] ?? []) < LEAST ? [] : [{ building, solid, y: height, rings }]));
  own.set(building, out);
  return out;
}
function sizeOf(ring: readonly number[]): number {
  let sum = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) sum += (ring[j] as number) * (ring[i + 1] as number) - (ring[i] as number) * (ring[j + 1] as number);
  return Math.abs(sum) / 2;
}
export const roofOf = (place: PlaceFile, { building, solid }: Pick<Roof, 'building' | 'solid'>): FlatRoof | undefined => flatRoofs(place, building).find((r) => r.solid === solid);

/** Where one can walk on a roof: not over its edge, nor through what stands on it. */
export function makeRoofMap(place: PlaceFile, roof: FlatRoof, props: readonly Prop[]): WalkMap {
  const outer = roof.rings[0] as readonly number[];
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < outer.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, outer[i] as number), Math.min(z0, outer[i + 1] as number), Math.max(x1, outer[i] as number), Math.max(z1, outer[i + 1] as number)];
  const [width, height] = [Math.ceil((x1 - x0) / CELL) + 4, Math.ceil((z1 - z0) / CELL) + 4];
  const n = width * height;
  const map: WalkMap = { cell: CELL, originX: x0 - CELL * 2, originZ: z0 - CELL * 2, width, height, blocked: new Uint8Array(n).fill(1), clear: new Int8Array(n).fill(SEES), cost: new Uint8Array(n).fill(10), decks: null, version: 0 };
  fill(map, roof.rings, (i) => (map.blocked[i] = 0));
  const edge = (rings: readonly (readonly number[])[]): void => {
    for (const ring of rings) for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]] as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      if (long > 1e-6) block(map, { x: (ax + bx) / 2, z: (az + bz) / 2, turn: Math.atan2(bz - az, bx - ax), halfLong: long / 2, halfWide: 0.01, round: 0 });
    }
  };
  edge(roof.rings);
  // What is higher of the same building stands in the way.
  for (const { rings, base, height: top } of solidsOf(place.buildings[roof.building] as Building)) {
    if (top <= roof.y + STANDS || base > roof.y + 1.8 || rings === roof.rings) continue;
    edge(rings);
    fill(map, rings, (i) => (map.blocked[i] = 1));
  }
  for (const p of props) if (p.building === roof.building && p.blocks > 0 && Math.abs((p.y ?? 0) - roof.y) < 0.5 && contains(roof.rings, p.x, p.z)) block(map, { x: p.x, z: p.z, turn: 0, halfLong: 0, halfWide: 0, round: p.blocks });
  for (let i = 0; i < n; i++) if (map.blocked[i] !== 0) map.clear[i] = -Math.max(1, Math.abs(map.clear[i] as number));
  map.version = 1;
  return map;
}

/** Whether a spot is over a roof at all. */
export const isOnRoof = (map: WalkMap, x: number, z: number): boolean => map.blocked[indexAt(map, x, z)] === 0;

/** The edge of the lowest roof of a building that is nearest to a spot, with the way out of it. */
export function edgeNear(place: PlaceFile, building: number, { x, z }: { x: number; z: number }, highest: number): { roof: FlatRoof; x: number; z: number; nx: number; nz: number; off: number } | null {
  let best: ReturnType<typeof edgeNear> = null;
  for (const roof of flatRoofs(place, building)) {
    if (roof.y > highest || (solidsOf(place.buildings[building] as Building)[roof.solid]?.base ?? 0) > 0.5) continue;
    for (const ring of roof.rings.slice(0, 1)) for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]] as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      if (long < 1) continue;
      const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
      const t = Math.max(0.5, Math.min(long - 0.5, (x - ax) * dx + (z - az) * dz));
      const [px, pz] = [ax + dx * t, az + dz * t];
      const off = Math.hypot(px - x, pz - z);
      if (best && off >= best.off) continue;
      const way = contains(roof.rings, px + dz * 0.05, pz - dx * 0.05) ? -1 : 1;
      best = { roof, x: px, z: pz, nx: dz * way, nz: -dx * way, off };
    }
  }
  return best;
}
