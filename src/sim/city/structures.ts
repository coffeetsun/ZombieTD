import { type SurfaceId, tileIndex } from '../../content/surfaces.ts';
import { type Colour, shade } from '../../core/colour.ts';
import { area, centroid, contains, distanceToRing } from '../../core/poly.ts';
import { hash32 } from '../../core/rng.ts';
import type { PlaceFile, Street, Structure } from '../place/shape.ts';
import { aroundOf } from './around.ts';
import { DECK } from './bridges.ts';
import { fillRings, type MeshBuilder, plain, type Point, soundRings, TILE_METRES } from './mesh.ts';
import { PIER_FROM, railsOf } from './rails.ts';
import { inset } from './roofs.ts';

/**
 * What stands there and is no building: the decks of footbridges, roofs on posts, tanks, masts. Drawn with the bridges,
 * so that whoever is under one is seen through it. Where its posts stand is said once, for the picture and for the walk map.
 */

/** Metres between the posts of a roof along its edge, and between those within a wide one; how far in from the edge they stand, and half their width. */
const [POST_EVERY, INNER_EVERY, POST_IN, POST_HALF] = [6, 9, 0.35, 0.09];
/** The same of the columns under a deck, which are thicker. */
const [COLUMN_EVERY, COLUMN_IN, COLUMN_HALF] = [11, 1.2, 0.35];
/** How thick a deck is, and its railing: height, and metres of it in one piece. */
const [DECK_THICK, RAILING, RAILING_PIECE] = [0.6, 1.1, 2];
/** The trunk of a mast that has a crown, against the width of the whole: at its foot and where the crown begins. */
const [TRUNK, NECK, CROWN_FROM] = [0.3, 0.17, 0.72];
/** Room over somebody's head under a roof that stands on a deck. */
const HEAD = 3.1;

const STEEL: Colour = [150, 154, 158];
const t = tileIndex;

export interface Post {
  x: number;
  z: number;
  half: number;
  from: number;
  to: number;
}

/** Whether a post would stand in the way of cars or trains, or in a building. */
function isInWay(place: PlaceFile, x: number, z: number): boolean {
  const around = aroundOf(place);
  if (around.roofAt(x, z, -1, 3) > 0) return true;
  const road = around.streetNear(x, z, 1, (s: Street) => s.cls !== 'footpath' && s.cls !== 'steps');
  return road !== null && road.off < (road.street.cls === 'rail' ? 0.6 : 0.25);
}

/** The posts of a roof and the columns of a deck, where there is room for them. */
export function postsOf(place: PlaceFile, s: Structure): Post[] {
  if (s.cls !== 'canopy' && s.cls !== 'deck') return [];
  const isDeck = s.cls === 'deck';
  const [every, back, half] = isDeck ? [COLUMN_EVERY, COLUMN_IN, COLUMN_HALF] : [POST_EVERY, POST_IN, POST_HALF];
  const ring = s.rings[0] ?? [];
  // One that is over a deck stands on it.
  const from = !isDeck && s.base > DECK + 2 ? s.base - HEAD : 0;
  const posts: Post[] = [];
  const put = (x: number, z: number): void => {
    if (!contains(s.rings, x, z) || posts.some((p) => Math.hypot(p.x - x, p.z - z) < every * 0.45) || (from === 0 && isInWay(place, x, z))) return;
    posts.push({ x, z, half, from, to: s.base });
  };
  const line = inset(ring, back);
  for (let i = 0; i < line.length; i += 2) {
    const k = (i + 2) % line.length;
    const [ax, az, bx, bz] = [line[i], line[i + 1], line[k], line[k + 1]] as [number, number, number, number];
    const long = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(long / every));
    for (let j = 0; j < n; j++) put(ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n);
  }
  const [x0, z0, x1, z1] = boxOf(ring);
  const step = isDeck ? COLUMN_EVERY : INNER_EVERY;
  for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) if (distanceToRing(ring, x, z) > step * 0.6) put(x, z);
  return posts;
}

export function boxOf(ring: readonly number[]): [number, number, number, number] {
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < ring.length; i += 2) {
    const [x, z] = [ring[i] as number, ring[i + 1] as number];
    [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)];
  }
  return box;
}

/** Where a mast or a tower stands, and how wide it is on the ground. */
export function footOf(s: Structure): { x: number; z: number; r: number } {
  const ring = s.rings[0] ?? [];
  const whole = Math.sqrt(Math.abs(area(ring)) / Math.PI);
  if (wheelOf(s)) return { ...centroid(ring), r: 2.4 };
  return { ...centroid(ring), r: s.cls === 'mast' ? Math.max(0.5, whole * TRUNK) : whole * 0.8 };
}

/** The way a tower lies when it is a thin blade as long as it is high: a great wheel. Null for any other. */
function wheelOf(s: Structure): { dx: number; dz: number; r: number } | null {
  const ring = s.rings[0] ?? [];
  let [long, dx, dz] = [0, 0, 0];
  for (let i = 0; i < ring.length; i += 2) {
    for (let k = i + 2; k < ring.length; k += 2) {
      const [x, z] = [(ring[k] as number) - (ring[i] as number), (ring[k + 1] as number) - (ring[i + 1] as number)];
      const far = Math.hypot(x, z);
      if (far > long) [long, dx, dz] = [far, x / far, z / far];
    }
  }
  return s.cls === 'tower' && s.height > 25 && long > s.height * 0.6 && Math.abs(area(ring)) < long * long * 0.14 ? { dx, dz, r: Math.min(long, s.height * 0.94) / 2 } : null;
}

/** The edges of a deck where nothing goes on: with a railing in the picture and a stop on the walk map. `joined` says whether a way goes on beyond a spot. */
export function rimOf(ring: readonly number[], outward: 1 | -1, joined: (x: number, z: number) => boolean): { ax: number; az: number; bx: number; bz: number; nx: number; nz: number }[] {
  const out: { ax: number; az: number; bx: number; bz: number; nx: number; nz: number }[] = [];
  const way = (area(ring) > 0 ? 1 : -1) * outward;
  for (let i = 0; i < ring.length; i += 2) {
    const k = (i + 2) % ring.length;
    const [ax, az, bx, bz] = [ring[i], ring[i + 1], ring[k], ring[k + 1]] as [number, number, number, number];
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 0.05) continue;
    const [nx, nz] = [((bz - az) / long) * way, (-(bx - ax) / long) * way];
    const n = Math.max(1, Math.round(long / RAILING_PIECE));
    for (let j = 0; j < n; j++) {
      const at = (u: number): [number, number] => [ax + ((bx - ax) * u) / n, az + ((bz - az) * u) / n];
      const [mx, mz] = at(j + 0.5);
      if (joined(mx + nx * 0.4, mz + nz * 0.4)) continue;
      const [[px, pz], [qx, qz]] = [at(j), at(j + 1)];
      out.push({ ax: px, az: pz, bx: qx, bz: qz, nx, nz });
    }
  }
  return out;
}

/** Everything of one structure. `joined` says where a bridge goes on from the edge of a deck. */
export function drawStructure(mesh: MeshBuilder, place: PlaceFile, s: Structure, joined: (x: number, z: number) => boolean): void {
  const rings = soundRings(s.rings);
  const triangles = rings && fillRings(rings);
  if (!rings || !triangles) return;
  if (s.cls === 'mast') return mast(mesh, s);
  if (s.cls === 'tower') return tower(mesh, s);
  const luck = hash32('structure', Math.round((rings[0]?.[0] ?? 0) * 10), Math.round((rings[0]?.[1] ?? 0) * 10));
  const slab = slabOf(mesh, rings, triangles);
  if (s.cls === 'tank') return slab(0, s.height, 'roof-sheet', [206, 208, 204], 'render', luck % 2 ? [212, 212, 204] : [176, 188, 178]);
  if (s.cls === 'plinth') return slab(0, s.height, 'paved-b', [236, 232, 226], 'deck', [220, 216, 208]);
  if (s.cls === 'deck') {
    // A hair under the ways that go over it.
    slab(s.height - DECK_THICK, s.height - 0.03, 'paved-a', [255, 255, 255], 'deck', [236, 234, 232]);
    mesh.brush = plain(t('render'), [205, 206, 208]);
    for (const [n, ring] of rings.entries()) for (const r of rimOf(ring, n === 0 ? 1 : -1, joined)) railing(mesh, r, s.height);
  } else slab(s.base, s.height, 'roof-sheet', luck % 3 === 0 ? [188, 206, 196] : [222, 222, 218], 'render', [198, 200, 198]);
  mesh.brush = s.cls === 'deck' ? plain(t('deck'), [212, 210, 208]) : plain(t('render'), STEEL);
  for (const p of postsOf(place, s)) post(mesh, p);
}

/** Draws a flat thing with a top, sides and an underside. */
const slabOf = (mesh: MeshBuilder, rings: number[][], triangles: readonly number[]) => (low: number, high: number, top: SurfaceId, topTint: Colour, side: SurfaceId, sideTint: Colour): void => {
  mesh.brush = plain(t(top), topTint);
  mesh.flat(rings, triangles, high);
  mesh.brush = plain(t(side), sideTint);
  mesh.walls(rings, low, high);
  if (low === 0) return;
  mesh.brush = plain(t('render'), shade(sideTint, 0.62));
  mesh.flat(rings, triangles, low, -1);
};

/** Metres: how high a platform is over its track, how thick, and a track so low that the platform is only paving. */
const [STEP_UP, PLATFORM_THICK, PLATFORM_FROM] = [0.9, 0.9, 0.5];
/** A platform goes with a track no further off than this. */
const ALONGSIDE = 6;
const platforms = new WeakMap<PlaceFile, readonly Structure[]>();
/** The platforms in the open beside tracks that lie high: on a bank they are solid, by a viaduct they stand on columns. */
export function platformsOf(place: PlaceFile): readonly Structure[] {
  const found = platforms.get(place) ?? raisedPlatforms(place);
  platforms.set(place, found);
  return found;
}

function raisedPlatforms(place: PlaceFile): Structure[] {
  // Since the fourth way they are laid along the tracks: see `platforms.ts`.
  if (place.formatVersion > 3) return [];
  const areas = place.ground.filter((g) => g.use === 'platform');
  if (areas.length === 0) return [];
  const tracks = railsOf(place);
  const around = aroundOf(place);
  return areas.flatMap(({ rings }): Structure[] => {
    const ring = rings[0] ?? [];
    const middle = centroid(ring);
    if (around.roofAt(middle.x, middle.z, -1, 2) > 0) return [];
    let [near, y] = [ALONGSIDE, 0];
    for (const { line } of tracks) for (const [x, h, z] of line) {
      const off = distanceToRing(ring, x, z);
      if (off < near) [near, y] = [off, h];
    }
    if (y < PLATFORM_FROM) return [];
    const height = y + STEP_UP;
    return [{ cls: y < PIER_FROM ? 'plinth' : 'deck', rings, height, base: y < PIER_FROM ? 0 : height - PLATFORM_THICK }];
  });
}

export function drawPlatform(mesh: MeshBuilder, place: PlaceFile, s: Structure): void {
  const rings = soundRings(s.rings);
  const triangles = rings && fillRings(rings);
  if (!rings || !triangles) return;
  slabOf(mesh, rings, triangles)(s.base, s.height, 'paved-a', [226, 224, 220], 'deck', [226, 224, 220]);
  mesh.brush = plain(t('render'), [205, 206, 208]);
  // A railing where no train stops.
  const tracks = railsOf(place);
  const isTrack = (x: number, z: number): boolean => tracks.some(({ line }) => line.some(([px, , pz]) => Math.hypot(px - x, pz - z) < ALONGSIDE));
  for (const r of rimOf(rings[0] ?? [], 1, isTrack)) railing(mesh, r, s.height);
  mesh.brush = plain(t('deck'), [212, 210, 208]);
  for (const p of postsOf(place, s)) post(mesh, p);
}

function post(mesh: MeshBuilder, { x, z, half, from, to }: Post): void {
  const corners = [[-half, -half], [half, -half], [half, half], [-half, half]] as const;
  corners.forEach(([u, v], i) => {
    const [p, q] = corners[(i + 1) % 4] as readonly [number, number];
    mesh.wall(x + u, z + v, x + p, z + q, from, to);
  });
}

function railing(mesh: MeshBuilder, { ax, az, bx, bz, nx, nz }: ReturnType<typeof rimOf>[number], y: number): void {
  const long = Math.hypot(bx - ax, bz - az) / TILE_METRES;
  const at = (x: number, z: number, off: number, up: number): Point => [x - nx * off, y + up, z - nz * off];
  const uv = (p: Point, i: number): [number, number] => [i === 1 || i === 2 ? long : 0, -p[1] / TILE_METRES];
  mesh.face([at(ax, az, 0, 0), at(bx, bz, 0, 0), at(bx, bz, 0, RAILING), at(ax, az, 0, RAILING)], [nx, 0, nz], uv);
  mesh.face([at(ax, az, 0.12, 0), at(bx, bz, 0.12, 0), at(bx, bz, 0.12, RAILING), at(ax, az, 0.12, RAILING)], [-nx, 0, -nz], uv);
  mesh.face([at(ax, az, 0, RAILING), at(bx, bz, 0, RAILING), at(bx, bz, 0.12, RAILING), at(ax, az, 0.12, RAILING)], [0, 1, 0], (_, i) => [i === 1 || i === 2 ? long : 0, i < 2 ? 0 : 0.04]);
}

/** A ring of so many corners around a spot, at one height. */
const circle = (x: number, z: number, r: number, y: number, n: number): Point[] => Array.from({ length: n }, (_, i): Point => [x + r * Math.cos((i / n) * Math.PI * 2), y, z + r * Math.sin((i / n) * Math.PI * 2)]);

/** A round shaft that grows narrower or wider from one height to another. */
function shaft(mesh: MeshBuilder, x: number, z: number, [r0, y0]: readonly [number, number], [r1, y1]: readonly [number, number], n: number): void {
  const [low, high] = [circle(x, z, r0, y0, n), circle(x, z, r1, y1, n)];
  const step = (Math.PI * 2 * Math.max(r0, r1)) / n / TILE_METRES;
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    const [a, b, c, d] = [low[i], low[k], high[k], high[i]] as [Point, Point, Point, Point];
    mesh.face([a, b, c, d], [(a[0] + b[0]) / 2 - x, (r0 - r1) / Math.max(0.1, y1 - y0), (a[2] + b[2]) / 2 - z], (p, j) => [(i + (j === 1 || j === 2 ? 1 : 0)) * step, -p[1] / TILE_METRES]);
  }
}

/** A steel tree: a trunk that plants grow on, and a crown of rods that opens like a fan. */
function mast(mesh: MeshBuilder, s: Structure): void {
  const { x, z } = footOf(s);
  const r = Math.sqrt(Math.abs(area(s.rings[0] ?? [])) / Math.PI);
  const from = s.height * CROWN_FROM;
  mesh.brush = plain(t('grass-c'), [196, 206, 178]);
  shaft(mesh, x, z, [r * TRUNK, 0], [r * NECK, from], 10);
  mesh.brush = plain(t('render'), [138, 104, 128]);
  const rods = 14;
  const wide = 0.16;
  for (let i = 0; i < rods; i++) {
    const a = (i / rods) * Math.PI * 2;
    const [c, q] = [Math.cos(a), Math.sin(a)];
    const at = (off: number, y: number, side: number): Point => [x + c * off - q * side, y, z + q * off + c * side];
    const rib = [[r * NECK, from * 0.92], [r * 0.42, s.height * 0.86], [r, s.height]] as const;
    for (let k = 0; k < 2; k++) {
      const [[r0, y0], [r1, y1]] = [rib[k], rib[k + 1]] as [readonly [number, number], readonly [number, number]];
      const [k0, k1] = [k === 0 ? 0.5 : 0.35, k === 0 ? 0.35 : 0.12];
      for (const side of [1, -1]) mesh.face([at(r0, y0, (wide / 2) * side), at(r1, y1, (wide / 2) * side), at(r1, y1 - k1, (wide / 2) * side), at(r0, y0 - k0, (wide / 2) * side)], [-q * side, 0, c * side], () => [0.5, 0.5]);
      mesh.face([at(r0, y0, wide / 2), at(r1, y1, wide / 2), at(r1, y1, -wide / 2), at(r0, y0, -wide / 2)], [0, 1, 0], () => [0.5, 0.5]);
    }
  }
  for (const [off, y] of [[r, s.height], [r * 0.7, s.height * 0.94]] as const) {
    const ring = circle(x, z, off, y, rods);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % rods] as Point;
      mesh.face([a, b, [b[0], y - 0.14, b[2]], [a[0], y - 0.14, a[2]]], [(a[0] + b[0]) / 2 - x, 0, (a[2] + b[2]) / 2 - z], () => [0.5, 0.5]);
      mesh.face([a, b, [b[0], y - 0.14, b[2]], [a[0], y - 0.14, a[2]]], [x - (a[0] + b[0]) / 2, 0, z - (a[2] + b[2]) / 2], () => [0.5, 0.5]);
    });
  }
}

/** A lighthouse, a chimney or a column: a shaft that grows a little narrower, with a head on it. */
function tower(mesh: MeshBuilder, s: Structure): void {
  const { x, z, r } = footOf(s);
  const round = wheelOf(s);
  if (round) return wheel(mesh, x, z, s.height, round);
  const [neck, head] = [r * 0.72, s.height * 0.9];
  mesh.brush = plain(t('render'), [232, 228, 218]);
  shaft(mesh, x, z, [r, 0], [neck, head], 12);
  mesh.brush = plain(t('render'), [150, 72, 66]);
  shaft(mesh, x, z, [neck * 1.25, head], [neck * 1.05, s.height * 0.97], 12);
  shaft(mesh, x, z, [neck * 1.05, s.height * 0.97], [0.05, s.height], 12);
}

/** A great wheel: its rim, its spokes, the cabins around it and four legs. */
function wheel(mesh: MeshBuilder, x: number, z: number, high: number, { dx, dz, r }: { dx: number; dz: number; r: number }): void {
  const hub = high - r;
  const cabins = 28;
  const at = (a: number, off: number, side: number): Point => [x + dx * Math.cos(a) * off - dz * side, hub + Math.sin(a) * off, z + dz * Math.cos(a) * off + dx * side];
  const beam = (a: Point, b: Point, wide: number): void => {
    // Two thin faces that cross, so that it is seen from everywhere.
    mesh.face([[a[0] - dz * wide, a[1], a[2] + dx * wide], [b[0] - dz * wide, b[1], b[2] + dx * wide], [b[0] + dz * wide, b[1], b[2] - dx * wide], [a[0] + dz * wide, a[1], a[2] - dx * wide]], [0, 1, 0], () => [0.5, 0.5]);
    mesh.face([[a[0], a[1] + wide, a[2]], [b[0], b[1] + wide, b[2]], [b[0], b[1] - wide, b[2]], [a[0], a[1] - wide, a[2]]], [-dz, 0, dx], () => [0.5, 0.5]);
    mesh.face([[a[0] + dx * wide, a[1], a[2] + dz * wide], [b[0] + dx * wide, b[1], b[2] + dz * wide], [b[0] - dx * wide, b[1], b[2] - dz * wide], [a[0] - dx * wide, a[1], a[2] - dz * wide]], [dz, 0, -dx], () => [0.5, 0.5]);
  };
  mesh.brush = plain(t('render'), [214, 218, 222]);
  for (let i = 0; i < cabins; i++) {
    const [a, b] = [(i / cabins) * Math.PI * 2, ((i + 1) / cabins) * Math.PI * 2];
    for (const side of [1.6, -1.6]) beam(at(a, r, side), at(b, r, side), 0.35);
    if (i % 2 === 0) beam(at(a, r, 0), at(a, 0, 0), 0.12);
  }
  for (const side of [9, -9]) for (const way of [1, -1]) beam([x + dx * way * r * 0.34 - dz * side, 0, z + dz * way * r * 0.34 + dx * side], at(0, 0, side * 0.3), 0.7);
  mesh.brush = plain(t('render'), [120, 150, 172]);
  for (let i = 0; i < cabins; i++) {
    const [cx, cy, cz] = at((i / cabins) * Math.PI * 2, r + 2, 0);
    const box = [[-1.5, -1.8], [1.5, -1.8], [1.5, 1.8], [-1.5, 1.8]].map(([u, v]): [number, number] => [cx + dx * (u as number) - dz * (v as number), cz + dz * (u as number) + dx * (v as number)]);
    box.forEach((p, k) => mesh.wall(...p, ...(box[(k + 1) % 4] as [number, number]), cy - 1.3, cy + 1.3));
    mesh.face(box.map(([px, pz]): Point => [px, cy + 1.3, pz]), [0, 1, 0], () => [0.5, 0.5]);
  }
}
