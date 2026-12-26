import { centroid } from '../../core/poly.ts';
import type { Steps } from '../../core/steps.ts';
import { fillRings } from '../city/mesh.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import { OUTER } from './cores.ts';
import type { Frame } from './frame.ts';
import type { FloorPlan, Room } from './plan.ts';
import type { Glass } from './windows.ts';

/** A window as the sun sees it: its ends on the wall, its height over the floor, and how steep the sun has to stand to look over what is across the street. */
export interface Pane {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  low: number;
  high: number;
  /** Metres up for each metre away. */
  horizon: number;
}

/**
 * Whether the sun shines through a window onto a spot of the floor behind it. `toSun` is the way to it. The shader of
 * the light on floors has the same rule: change both or neither.
 */
export function sunOn(p: Pane, x: number, z: number, [sx, sy, sz]: readonly [number, number, number]): boolean {
  const flat = Math.hypot(sx, sz);
  const rise = sy / flat;
  if (rise <= Math.max(0, p.horizon)) return false;
  const [dx, dz] = [sx / flat, sz / flat];
  const [wx, wz] = [p.bx - p.ax, p.bz - p.az];
  const across = dx * wz - dz * wx;
  if (Math.abs(across) < 1e-4) return false;
  const [tx, tz] = [p.ax - x, p.az - z];
  const far = (tx * wz - tz * wx) / across;
  const along = (tx * dz - tz * dx) / across;
  return far > 0 && along >= 0 && along <= 1 && far * rise >= p.low && far * rise <= p.high;
}

/** Metres: as far as another house matters, and as far into a room as the light is laid out. Further in it is faint. */
const [ACROSS, DEEP] = [70, 5.5];
/** The same to both sides of a window. */
const ASIDE = 3.5;
/** Square metres. */
const SLIVER = 0.25;

const boxes = new WeakMap<PlaceFile, readonly (readonly [x0: number, z0: number, x1: number, z1: number, high: number])[]>();
const boxesOf = (place: PlaceFile): NonNullable<ReturnType<typeof boxes.get>> => {
  const had = boxes.get(place);
  if (had) return had;
  const made = place.buildings.map((b) => {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    const ring = b.rings[0] ?? [];
    for (let i = 0; i < ring.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, ring[i] as number), Math.min(z0, ring[i + 1] as number), Math.max(x1, ring[i] as number), Math.max(z1, ring[i + 1] as number)];
    return [x0, z0, x1, z1, b.height] as const;
  });
  boxes.set(place, made);
  return made;
};

/** How steep one looks up from a window, straight out, to see the sky over what stands there. */
export function horizonOf(place: PlaceFile, building: number, g: Pick<Glass, 'ax' | 'az' | 'bx' | 'bz' | 'low' | 'high'>, base: number, near?: readonly number[]): number {
  const [x, z] = [(g.ax + g.bx) / 2, (g.az + g.bz) / 2];
  const long = Math.hypot(g.bx - g.ax, g.bz - g.az) || 1;
  const own = centroid((place.buildings[building] as Building).rings[0] ?? []);
  let [nx, nz] = [(g.bz - g.az) / long, -(g.bx - g.ax) / long];
  if ((x - own.x) * nx + (z - own.z) * nz < 0) [nx, nz] = [-nx, -nz];
  const up = base + (g.low + g.high) / 2;
  const all = boxesOf(place);
  let steep = 0;
  for (const i of near ?? all.keys()) {
    if (i === building) continue;
    const [x0, z0, x1, z1, high] = all[i] as (typeof all)[number];
    if (high <= up) continue;
    // Where a line straight out comes into the box around it.
    let [from, to] = [0, ACROSS];
    for (const [at, way, a, b] of [[x, nx, x0, x1], [z, nz, z0, z1]] as const) {
      if (Math.abs(way) < 1e-6) {
        if (at < a || at > b) to = -1;
        continue;
      }
      const [s, e] = [(a - at) / way, (b - at) / way];
      [from, to] = [Math.max(from, Math.min(s, e)), Math.min(to, Math.max(s, e))];
    }
    if (to >= from) steep = Math.max(steep, (high - up) / Math.max(1.5, from));
  }
  return steep;
}

/** The floor behind every window, as triangles: for each corner its spot, its room and the window that it is asked about. */
export interface Sunspots {
  at: Float32Array;
  room: Uint16Array;
  /** Six numbers for each window that has any: its ends, and its lower and upper edge; then its horizon. */
  panes: Float32Array;
  /** For each corner which of them. */
  pane: Uint16Array;
  indexes: number[];
}

/** The part of a ring on one side of a line through (px, pz): where `nx` and `nz` point. */
function beside(ring: readonly number[], px: number, pz: number, nx: number, nz: number): number[] {
  const out: number[] = [];
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [ring[j] as number, ring[j + 1] as number, ring[i] as number, ring[i + 1] as number];
    const [a, b] = [(ax - px) * nx + (az - pz) * nz, (bx - px) * nx + (bz - pz) * nz];
    if (a >= 0 !== b >= 0) out.push(ax + ((bx - ax) * a) / (a - b), az + ((bz - az) * a) / (a - b));
    if (b >= 0) out.push(bx, bz);
  }
  return out;
}
const areaOf = (ring: readonly number[]): number => {
  let twice = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) twice += (ring[j] as number) * (ring[i + 1] as number) - (ring[i] as number) * (ring[j + 1] as number);
  return Math.abs(twice) / 2;
};

export const PANE_SIZE = 7;
export function* sunspotSteps(place: PlaceFile, frame: Frame, plan: FloorPlan, glass: readonly Glass[]): Steps<Sunspots> {
  const base = frame.storeys.find((s) => s.floor === plan.floor)?.base ?? 0;
  const [at, room, pane, panes, indexes]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  const all = boxesOf(place);
  yield { done: 0, total: glass.length };
  const [bx0, bz0, bx1, bz1] = all[frame.building] as (typeof all)[number];
  const near = all.flatMap(([x0, z0, x1, z1, high], i) => (high > base && x0 < bx1 + ACROSS && x1 > bx0 - ACROSS && z0 < bz1 + ACROSS && z1 > bz0 - ACROSS ? [i] : []));
  for (const [n, g] of glass.entries()) {
    if (n % 6 === 5) yield { done: n, total: glass.length };
    const r = plan.rooms[g.room] as Room | undefined;
    const long = Math.hypot(g.bx - g.ax, g.bz - g.az);
    if (!r || long < 0.3 || r.use === 'balcony' || r.use === 'lift') continue;
    const [ux, uz] = [(g.bx - g.ax) / long, (g.bz - g.az) / long];
    const [mx, mz] = [(g.ax + g.bx) / 2, (g.az + g.bz) / 2];
    // Into the room: the side of the wall that has more of it.
    const sides = [1, -1].map((s) => [-uz * s, ux * s] as const).map(([ix, iz]) => ({ ix, iz, part: cutOut(r.ring, mx, mz, ux, uz, ix, iz, long) }));
    const [best] = sides.sort((a, b) => areaOf(b.part) - areaOf(a.part));
    if (!best || areaOf(best.part) < SLIVER) continue;
    // A room with corners in it may be cut into parts that hang together by a line: that is nothing to light.
    const filled = fillRings([best.part]) ?? [];
    const corner = (i: number): [number, number] => [best.part[i * 2] as number, best.part[i * 2 + 1] as number];
    const triangles: number[] = [];
    for (let i = 0; i + 2 < filled.length; i += 3) {
      const three = filled.slice(i, i + 3);
      if (areaOf(three.flatMap(corner)) > 1e-3) triangles.push(...three);
    }
    const [first, own] = [at.length / 2, panes.length / PANE_SIZE];
    panes.push(g.ax, g.az, g.bx, g.bz, g.low, g.high, horizonOf(place, frame.building, g, base, near));
    at.push(...best.part);
    for (let i = 0; i < best.part.length / 2; i++) {
      room.push(r.id);
      pane.push(own);
    }
    indexes.push(...triangles.map((t) => t + first));
  }
  return { at: Float32Array.from(at), room: Uint16Array.from(room), pane: Uint16Array.from(pane), panes: Float32Array.from(panes), indexes };
}

function cutOut(ring: readonly number[], mx: number, mz: number, ux: number, uz: number, ix: number, iz: number, long: number): number[] {
  const wide = long / 2 + ASIDE;
  let out = beside(ring, mx + ix * OUTER, mz + iz * OUTER, ix, iz);
  out = beside(out, mx + ix * DEEP, mz + iz * DEEP, -ix, -iz);
  out = beside(out, mx - ux * wide, mz - uz * wide, ux, uz);
  return beside(out, mx + ux * wide, mz + uz * wide, -ux, -uz);
}
