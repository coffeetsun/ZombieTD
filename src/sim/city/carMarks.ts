import { tileIndex } from '../../content/surfaces.ts';
import type { Colour } from '../../core/colour.ts';
import type { Steps } from '../../core/steps.ts';
import type { PlaceFile, Street } from '../place/shape.ts';
import { BAY, type CarPlan, KERB_BAY, lengthOf } from './cars.ts';
import { BEHIND, type DropOff } from './dropOffs.ts';
import type { Stretch } from './ground.ts';
import { edging, stripe } from './groundUses.ts';
import { lanesOf } from './lanes.ts';
import { type Brush, type MeshBuilder, plain, SURFACE } from './mesh.ts';

/** What is painted and paved for cars that stand: the lines of bays, drives, kerbed greens, and bays before large doors. */

const t = tileIndex;
const field = (a: 'asphalt-a' | 'deck' | 'grass-a' | 'pavement-a' | 'paved-a', tint: Colour = [255, 255, 255]): Brush => ({ ...plain(t(a), tint), tiles: [t(a), t(a), t(a), 0], more: [0, 0, SURFACE.field, 0] });
const WHITE = plain(t('render'), [214, 212, 204]);
const YELLOW = plain(t('render'), [214, 172, 84]);
const CONCRETE = field('deck', [206, 202, 196]);
const TAR = field('asphalt-a');
const KERB = plain(t('deck'), [214, 210, 204]);
const LINE = 0.1;

type Spot = readonly [number, number];
function quad(mesh: MeshBuilder, spots: readonly [Spot, Spot, Spot, Spot], y: number): void {
  const [a, b, c, d] = spots.map(([x, z]) => mesh.corner(x, y, z, 0, 1, 0)) as [number, number, number, number];
  mesh.level(a, b, c);
  mesh.level(a, c, d);
}

/** What lies under the lines of roads: the way into a car park, and to the side of a house. */
export function* drawDrives(mesh: MeshBuilder, plan: CarPlan, y: number): Steps<void> {
  for (const [n, { pts, width, kind }] of plan.drives.entries()) {
    if (n % 40 === 39) yield { done: 0, total: 1 };
    mesh.brush = kind === 'house' ? CONCRETE : TAR;
    for (let i = 0; i + 3 < pts.length; i += 2) stripe(mesh, [pts[i] as number, pts[i + 1] as number], [pts[i + 2] as number, pts[i + 3] as number], width, y);
  }
}

/** Metres from one arrow to the next on a road of one way, from its beginning to the first, and how long a road has one. */
const [ARROWS_APART, ARROW_FIRST, ARROW_FROM] = [64, 15, 30];

/** Which way cars go on roads of one way: an arrow in each lane, now and then. */
export function* drawWays(mesh: MeshBuilder, place: PlaceFile, country: ReadonlySet<Street>, bare: ReadonlyMap<number, readonly Stretch[]>, y: number): Steps<void> {
  for (const [i, s] of place.streets.entries()) {
    if (s.oneWay === 0 || s.level !== 'ground' || (s.cls !== 'main' && s.cls !== 'street') || country.has(s)) continue;
    yield { done: 0, total: 1 };
    const lanes = lanesOf(place, s);
    let [walked, next] = [0, ARROW_FIRST];
    const total = lengthOf(s.pts);
    if (total < ARROW_FROM) continue;
    mesh.brush = WHITE;
    for (let k = 0; k + 3 < s.pts.length; k += 2) {
      const [ax, az, bx, bz] = [s.pts[k], s.pts[k + 1], s.pts[k + 2], s.pts[k + 3]] as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      for (; next < walked + long; next += ARROWS_APART) {
        // All of it on one straight piece, and on none that others cross.
        const at = Math.max(walked + 2, Math.min(walked + long - 2, next));
        if (long < 4 || at > total - 8 || bare.get(i)?.some(([from, to]) => at > from - 2.5 && at < to + 2.5)) continue;
        const [dx, dz] = [((bx - ax) / long) * s.oneWay, ((bz - az) / long) * s.oneWay];
        const [mx, mz] = [ax + ((bx - ax) * (at - walked)) / long, az + ((bz - az) * (at - walked)) / long];
        for (const { off } of lanes) {
          const [x, z] = [mx - (dz * off) / s.oneWay, mz + (dx * off) / s.oneWay];
          const spot = (u: number, v: number): Spot => [x + dx * u - dz * v, z + dz * u + dx * v];
          stripe(mesh, spot(-1.4, 0), spot(0.5, 0), 0.16, y);
          const [a, b, c] = [spot(0.5, -0.36), spot(1.5, 0), spot(0.5, 0.36)].map(([px, pz]) => mesh.corner(px, y, pz, 0, 1, 0)) as [number, number, number];
          mesh.level(a, b, c);
        }
      }
      walked += long;
    }
  }
}

/** What is painted over all of it. */
export function* drawBays(mesh: MeshBuilder, plan: CarPlan, y: number): Steps<void> {
  for (const d of plan.dropOffs) drawDropOff(mesh, d, y);
  for (const [n, { x, z, turn, kind }] of plan.bays.entries()) {
    if (n % 60 === 59) yield { done: 0, total: 1 };
    if (kind === 'drive') continue;
    mesh.brush = kind === 'load' ? YELLOW : WHITE;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (u: number, v: number): Spot => [x + u * c - v * s, z + u * s + v * c];
    if (kind === 'lot') for (const v of [-BAY.wide / 2, BAY.wide / 2]) stripe(mesh, at(-BAY.long / 2 + 0.1, v), at(BAY.long / 2 - 0.2, v), LINE, y);
    else if (kind === 'load') edging(mesh, [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([u, v]) => at(((u as number) * KERB_BAY.long) / 2, ((v as number) * KERB_BAY.wide) / 2)), LINE, y, YELLOW);
    else for (const u of [-KERB_BAY.long / 2, KERB_BAY.long / 2]) stripe(mesh, at(u, -KERB_BAY.wide / 2), at(u, KERB_BAY.wide / 2), LINE, y);
  }
  for (const { x, z, turn } of plan.islands) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]): Spot => [x + (u as number) * (BAY.long / 2 - 0.25) * c - (v as number) * (BAY.wide / 2 - 0.2) * s, z + (u as number) * (BAY.long / 2 - 0.25) * s + (v as number) * (BAY.wide / 2 - 0.2) * c]) as [Spot, Spot, Spot, Spot];
    mesh.brush = field('grass-a');
    quad(mesh, ring, y);
    edging(mesh, ring.flat(), 0.18, y);
  }
}

function drawDropOff(mesh: MeshBuilder, { x, z, dx, dz, nx, nz, long, deep, door, far }: DropOff, y: number): void {
  const at = (u: number, v: number): Spot => [x + dx * u + nx * v, z + dz * u + nz * v];
  const h = long / 2;
  // Pavement behind the bay, and from there to the door.
  const flat = h - deep * 1.3;
  const walk = Math.min(far, deep + BEHIND);
  if (deep > 0) {
    mesh.brush = field('pavement-a');
    quad(mesh, [at(-h - 1, 0.05), at(h + 1, 0.05), at(flat + 1.6, walk), at(-flat - 1.6, walk)], y);
  }
  const u = (door.x - x) * dx + (door.z - z) * dz;
  const half = Math.max(door.width / 2 + 1.2, 2.6);
  if (far - walk > 0.1) {
    mesh.brush = field('paved-a');
    const middle = Math.max(-flat, Math.min(flat, u));
    quad(mesh, [at(middle - half, walk - 0.1), at(middle + half, walk - 0.1), at(u + half, far), at(u - half, far)], y);
  }
  if (deep > 0) {
    mesh.brush = TAR;
    quad(mesh, [at(-h, -0.35), at(h, -0.35), at(flat, deep), at(-flat, deep)], y);
    mesh.brush = KERB;
    for (const [a, b] of [[at(-h, 0), at(-flat, deep)], [at(-flat, deep), at(flat, deep)], [at(flat, deep), at(h, 0)]] as const) stripe(mesh, a, b, 0.2, y);
    mesh.brush = WHITE;
    for (let k = -h + 0.6; k < h - 1; k += 2) stripe(mesh, at(k, -0.1), at(k + 1, -0.1), LINE, y);
  }
  mesh.brush = YELLOW;
  stripe(mesh, at(-flat + 0.4, Math.max(0.1, deep) - 0.35), at(flat - 0.4, Math.max(0.1, deep) - 0.35), LINE, y);
}
