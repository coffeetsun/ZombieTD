import { type FrontId, type StyleId, type SurfaceId, tileIndex } from '../../content/surfaces.ts';
import { type Colour, shade } from '../../core/colour.ts';
import type { Rng } from '../../core/rng.ts';
import { contains, distanceToRing } from '../../core/poly.ts';
import type { Door } from '../building/doors.ts';
import { BAY, type Edge, type Storeys } from './facades.ts';
import { type Brush, CUT, type MeshBuilder, plain, type Point, SURFACE, TILE_METRES } from './mesh.ts';
import { type Gable, inset } from './roofs.ts';

/** What stands out from walls and roofs. It is drawn only near the person. */

const WHITE: Colour = [255, 255, 255];
const CANVASES: readonly Colour[] = [[214, 92, 82], [96, 150, 116], [92, 122, 176], [226, 176, 88], [150, 130, 120], [206, 204, 196]];
export const PARAPET = 0.6;
const PARAPET_THICK = 0.2;

const metres = (p: Point, ax: number, az: number, dx: number, dz: number): [number, number] => [((p[0] - ax) * dx + (p[2] - az) * dz) / TILE_METRES, -p[1] / TILE_METRES];

/** The back of the parapet and its top. When the building is cut, they are the inside and the thickness of its walls. */
export function parapet(mesh: MeshBuilder, rings: readonly number[][], roof: number, tint: Colour, flat: boolean, base: number): void {
  const top = flat ? roof + PARAPET : roof - 0.02;
  rings.forEach((ring, r) => {
    // The inside of a hole is out of the building.
    const inner = inset(ring, r === 0 ? PARAPET_THICK : -PARAPET_THICK);
    const n = ring.length / 2;
    const wear = (by: number, cut: number): Brush => ({ ...plain(tileIndex('render'), shade(tint, by), cut), walls: [0, 0, 0, base] });
    const [cap, back, foot] = [wear(1, CUT.cap), wear(0.86, CUT.follow), wear(0.86, CUT.sink)];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [ax, az, bx, bz] = [ring[i * 2], ring[i * 2 + 1], ring[j * 2], ring[j * 2 + 1]] as [number, number, number, number];
      const [cx, cz, dx, dz] = [inner[i * 2], inner[i * 2 + 1], inner[j * 2], inner[j * 2 + 1]] as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      if (long < 0.05) continue;
      mesh.brush = cap;
      mesh.face([[ax, top, az], [bx, top, bz], [dx, top, dz], [cx, top, cz]], [0, 1, 0], (p) => [p[0] / TILE_METRES, p[2] / TILE_METRES]);
      const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
      const first = mesh.corners;
      mesh.brush = back;
      mesh.face([[cx, top, cz], [dx, top, dz], [dx, roof - 0.04, dz], [cx, roof - 0.04, cz]], [cx - ax, 0, cz - az], (p) => metres(p, ax, az, ux, uz));
      if (mesh.corners > first) for (const k of [2, 3]) mesh.repaint(first + k, foot);
    }
  });
}

/** Balconies along a wall, one for each storey over the ground floor. `clear` says whether there is room in front of a spot. */
export function balconies(mesh: MeshBuilder, e: Edge, out: readonly [number, number], s: Storeys, tint: Colour, clear: (x: number, z: number) => boolean, { bays, blank }: { bays: number; blank: number }): void {
  const [from, to] = [Math.max(e.from, blank + 0.1), Math.min(e.to, blank + bays * BAY - 0.1)];
  if (to - from < 2.4) return;
  const deep = 1.1;
  const size = e.to - e.from;
  const spot = (along: number, off: number): [number, number] => {
    const t = (along - e.from) / size;
    return [e.ax + (e.bx - e.ax) * t + out[0] * off, e.az + (e.bz - e.az) * t + out[1] * off];
  };
  for (const at of [from, (from + to) / 2, to]) if (!clear(...spot(at, deep + 0.4))) return;
  const [dx, dz] = [(e.bx - e.ax) / size, (e.bz - e.az) / size];
  const uv = (p: Point): [number, number] => metres(p, e.ax, e.az, dx, dz);
  const flat = (p: Point): [number, number] => [p[0] / TILE_METRES, p[2] / TILE_METRES];
  const [a, b, c, d] = [spot(from, 0), spot(to, 0), spot(to, deep), spot(from, deep)];
  const [ci, di] = [spot(to - 0.12, deep - 0.12), spot(from + 0.12, deep - 0.12)];
  const [ai, bi] = [spot(from + 0.12, 0), spot(to - 0.12, 0)];
  const front = plain(tileIndex('render'), tint, CUT.gone);
  const inside = plain(tileIndex('render'), shade(tint, 0.74), CUT.gone);
  const floor = plain(tileIndex('deck'), shade(tint, 0.8), CUT.gone);
  for (let k = 1; k < s.count; k++) {
    const y = s.low + s.first + (k - 1) * s.each;
    const [low, high] = [y - 0.18, y + 1.0];
    const p = ([x, z]: [number, number], h: number): Point => [x, h, z];
    mesh.brush = front;
    mesh.face([p(d, low), p(c, low), p(c, high), p(d, high)], [out[0], 0, out[1]], uv);
    mesh.face([p(a, low), p(d, low), p(d, high), p(a, high)], [-dx, 0, -dz], (q) => [(q[0] * out[0] + q[2] * out[1]) / TILE_METRES, -q[1] / TILE_METRES]);
    mesh.face([p(b, low), p(c, low), p(c, high), p(b, high)], [dx, 0, dz], (q) => [(q[0] * out[0] + q[2] * out[1]) / TILE_METRES, -q[1] / TILE_METRES]);
    mesh.face([p(d, high), p(c, high), p(ci, high), p(di, high)], [0, 1, 0], flat);
    mesh.face([p(a, high), p(d, high), p(di, high), p(ai, high)], [0, 1, 0], flat);
    mesh.face([p(b, high), p(c, high), p(ci, high), p(bi, high)], [0, 1, 0], flat);
    mesh.brush = inside;
    mesh.face([p(di, y), p(ci, y), p(ci, high), p(di, high)], [-out[0], 0, -out[1]], uv);
    mesh.face([p(ai, y), p(di, y), p(di, high), p(ai, high)], [dx, 0, dz], uv);
    mesh.face([p(bi, y), p(ci, y), p(ci, high), p(bi, high)], [-dx, 0, -dz], uv);
    mesh.face([p(a, low), p(b, low), p(c, low), p(d, low)], [0, -1, 0], flat);
    mesh.brush = floor;
    mesh.face([p(ai, y), p(bi, y), p(ci, y), p(di, y)], [0, 1, 0], flat);
  }
}

/** A cloth or a metal hood over a shop's front. */
export function awning(mesh: MeshBuilder, e: Edge, out: readonly [number, number], s: Storeys, front: FrontId, luck: Rng, clear: (x: number, z: number) => boolean, { bays, blank }: { bays: number; blank: number }): void {
  const [from, to] = [Math.max(e.from, blank), Math.min(e.to, blank + bays * BAY)];
  if (to - from < 1.5 || s.first < 2.4) return;
  const soft = front === 'front-awning' || front === 'front-stall' || luck.next() < 0.45;
  const deep = soft ? 1.3 : 0.9;
  const size = e.to - e.from;
  const spot = (along: number, off: number): [number, number] => {
    const t = (along - e.from) / size;
    return [e.ax + (e.bx - e.ax) * t + out[0] * off, e.az + (e.bz - e.az) * t + out[1] * off];
  };
  for (const at of [from, (from + to) / 2, to]) if (!clear(...spot(at, deep + 0.2))) return;
  const [a, b, c, d] = [spot(from, 0), spot(to, 0), spot(to, deep), spot(from, deep)];
  const [high, low] = [Math.min(2.78, s.first - 0.05), soft ? 2.32 : 2.62];
  const along = (p: Point): number => ((p[0] - e.ax) * (e.bx - e.ax) + (p[2] - e.az) * (e.bz - e.az)) / size / TILE_METRES;
  const tint = soft ? luck.pick(CANVASES) : shade(WHITE, 0.72);
  mesh.brush = plain(tileIndex(soft ? 'canvas' : 'render'), tint, CUT.gone);
  mesh.face([[a[0], high, a[1]], [b[0], high, b[1]], [c[0], low, c[1]], [d[0], low, d[1]]], [0, 1, 0], (p, i) => [along(p), i < 2 ? 0.02 : 0.46]);
  // Cloth hangs over at the front.
  const lip = soft ? 0.24 : 0.14;
  mesh.brush = plain(tileIndex(soft ? 'canvas' : 'render'), shade(tint, 0.9), CUT.gone);
  mesh.face([[d[0], low, d[1]], [c[0], low, c[1]], [c[0], low - lip, c[1]], [d[0], low - lip, d[1]]], [out[0], 0, out[1]], (p, i) => [along(p), i < 2 ? 0.5 : 0.58]);
  mesh.brush = plain(tileIndex(soft ? 'canvas' : 'render'), shade(tint, 0.62), CUT.gone);
  mesh.face([[a[0], high, a[1]], [d[0], low, d[1]], [d[0], low - lip, d[1]]], [e.ax - e.bx, 0, e.az - e.bz], (p) => [0.01, -p[1] / TILE_METRES]);
  mesh.face([[b[0], high, b[1]], [c[0], low, c[1]], [c[0], low - lip, c[1]]], [e.bx - e.ax, 0, e.bz - e.az], (p) => [0.01, -p[1] / TILE_METRES]);
}

/** A box against a wall in front of a door: `wide` along it, `deep` out from it, between two heights. */
function boxAt(mesh: MeshBuilder, { x, z, nx, nz }: Door, wide: number, deep: number, low: number, high: number, brush: (side: 'front' | 'top' | 'under' | 'end') => Brush): void {
  const at = (side: number, off: number, y: number): Point => [x - nz * side + nx * off, y, z + nx * side + nz * off];
  const half = wide / 2;
  const uv = (p: Point): [number, number] => [((p[0] - x) * -nz + (p[2] - z) * nx) / TILE_METRES + 0.5, -p[1] / TILE_METRES];
  const flat = (p: Point): [number, number] => [p[0] / TILE_METRES, p[2] / TILE_METRES];
  mesh.brush = brush('front');
  mesh.face([at(-half, deep, low), at(half, deep, low), at(half, deep, high), at(-half, deep, high)], [nx, 0, nz], uv);
  mesh.brush = brush('top');
  mesh.face([at(-half, 0, high), at(half, 0, high), at(half, deep, high), at(-half, deep, high)], [0, 1, 0], flat);
  if (low > 0) {
    mesh.brush = brush('under');
    mesh.face([at(-half, 0, low), at(half, 0, low), at(half, deep, low), at(-half, deep, low)], [0, -1, 0], flat);
  }
  mesh.brush = brush('end');
  for (const side of [1, -1]) mesh.face([at(half * side, 0, low), at(half * side, deep, low), at(half * side, deep, high), at(half * side, 0, high)], [-nz * side, 0, nx * side], (p) => [0.5, -p[1] / TILE_METRES]);
}

/** A lamp on the wall over a door: a hood of dark metal with the light under it. */
export function doorLamp(mesh: MeshBuilder, door: Door): void {
  const wide = door.width > 1 ? 0.62 : 0.34;
  const [metal, light] = [plain(tileIndex('render'), [64, 66, 74], CUT.gone), plain(tileIndex('lamp'), WHITE, CUT.gone)];
  boxAt(mesh, door, wide + 0.06, 0.2, 2.35, 2.4, () => metal);
  boxAt(mesh, door, wide, 0.15, 2.25, 2.35, () => light);
}

/** One step up to a door. */
export function doorStep(mesh: MeshBuilder, door: Door): void {
  const [top, side] = [plain(tileIndex('render'), [188, 186, 180]), plain(tileIndex('render'), [138, 136, 134])];
  boxAt(mesh, door, door.width + 0.36, 0.28, 0, 0.15, (which) => (which === 'top' ? top : side));
}

const BLADE_WIDE = 0.8;
const BLADE_THICK = 0.22;

/** Signs that stand out from a wall, one above the other, at one end of it. */
export function blades(mesh: MeshBuilder, e: Edge, out: readonly [number, number], s: Storeys, top: number, luck: Rng, clear: (x: number, z: number) => boolean): void {
  const size = e.to - e.from;
  const from = Math.max(3.5, s.first + 0.2);
  const count = Math.min(luck.int(1, 3), Math.floor((top - from - 0.3) / 3));
  if (size < 3 || count < 1) return;
  const at = luck.next() < 0.5 ? 0.45 : size - 0.45;
  const [dx, dz] = [(e.bx - e.ax) / size, (e.bz - e.az) / size];
  const [x, z] = [e.ax + dx * at, e.az + dz * at];
  if (!clear(x + out[0] * 1.4, z + out[1] * 1.4)) return;
  const half = BLADE_THICK / 2;
  const spot = (off: number, side: number, y: number): Point => [x + out[0] * off + dx * side, y, z + out[1] * off + dz * side];
  const [near, far] = [0.14, 0.14 + BLADE_WIDE];
  // Seen from one side the picture begins at the wall, from the other at the street.
  const facing = dx * -out[1] + dz * out[0] > 0 ? 1 : -1;
  for (let n = 0; n < count; n++) {
    const [low, high] = [from + n * 3.05, from + n * 3.05 + 3];
    const look = luck.int(0, 2);
    mesh.brush = plain(tileIndex('blades'), WHITE, CUT.gone);
    for (const side of [1, -1]) {
      const [a, b] = side * facing > 0 ? [far, near] : [near, far];
      mesh.face([spot(a, half * side, high), spot(b, half * side, high), spot(b, half * side, low), spot(a, half * side, low)], [dx * side, 0, dz * side], (_, i) => [(look * 32 + (i === 1 || i === 2 ? 26 : 0)) / 96, i < 2 ? 0 : 1]);
    }
    mesh.brush = plain(tileIndex('render'), [70, 72, 80], CUT.gone);
    mesh.face([spot(far, half, high), spot(far, -half, high), spot(far, -half, low), spot(far, half, low)], [out[0], 0, out[1]], () => [0.5, 0.5]);
    mesh.face([spot(near, half, high), spot(near, -half, high), spot(far, -half, high), spot(far, half, high)], [0, 1, 0], () => [0.5, 0.5]);
    for (const y of [low + 0.5, high - 0.5]) mesh.face([spot(0, 0.03, y), spot(near, 0.03, y), spot(near, -0.03, y), spot(0, -0.03, y)], [0, 1, 0], () => [0.5, 0.5]);
  }
}

/** Where the stairs come out on a flat roof, or null when it is too narrow. `luck` is the same for whoever asks. */
export function stairSpot(rings: readonly number[][], luck: Rng): { x: number; z: number } | null {
  const outer = rings[0] as number[];
  let best: { x: number; z: number; room: number } | null = null;
  const box = [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number];
  for (let i = 0; i < outer.length; i += 2) {
    const [x, z] = [outer[i] as number, outer[i + 1] as number];
    [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)];
  }
  for (let n = 0; n < 24; n++) {
    const [x, z] = [box[0] + (box[2] - box[0]) * luck.next(), box[1] + (box[3] - box[1]) * luck.next()];
    if (!contains(rings, x, z)) continue;
    const room = Math.min(...rings.map((ring) => distanceToRing(ring, x, z)));
    if (best === null || room > best.room) best = { x, z, room };
  }
  return best === null || best.room < 2.9 ? null : best;
}

/** The little house over the stairs on a flat roof, with its door. */
export function stairHead(mesh: MeshBuilder, rings: readonly number[][], roof: number, turn: number, style: StyleId, tint: Colour, luck: Rng): void {
  const [w, d, h] = [3, 3.4, 2.5];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const best = stairSpot(rings, luck);
  if (best === null) return;
  const { x, z } = best;
  const at = (u: number, v: number): [number, number] => [x + u * c - v * s, z + u * s + v * c];
  const corners = [at(-w / 2, -d / 2), at(w / 2, -d / 2), at(w / 2, d / 2), at(-w / 2, d / 2)];
  const side = luck.int(0, 3);
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % 4] as [number, number];
    const id: SurfaceId = i === side ? 'industrial-block-door' : `${style}-blank`;
    const long = Math.hypot(bx - ax, bz - az);
    mesh.brush = plain(tileIndex(id), tint, CUT.gone);
    const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
    const middle: Point = [(ax + bx) / 2 - x, 0, (az + bz) / 2 - z];
    mesh.face([[ax, roof, az], [bx, roof, bz], [bx, roof + h, bz], [ax, roof + h, az]], middle, (p) => [((p[0] - ax) * ux + (p[2] - az) * uz - long / 2) / TILE_METRES + 0.5, 1 - (p[1] - roof) / TILE_METRES]);
  });
  mesh.brush = plain(tileIndex('roof-slab'), shade(tint, 0.95), CUT.gone);
  mesh.face(corners.map(([px, pz]): Point => [px, roof + h, pz]), [0, 1, 0], (p) => [p[0] / TILE_METRES, p[2] / TILE_METRES]);
}

const OVER = 0.3;

/** A pitched roof and the walls under its two ends. */
export function gable(mesh: MeshBuilder, g: Gable, eaves: number, tile: number, tint: Colour, wallTile: number, wallTint: Colour): void {
  const [ux, uz] = g.along;
  const [vx, vz] = [-uz, ux];
  const at = (u: number, v: number, y: number): Point => [g.x + ux * u + vx * v, y, g.z + uz * u + vz * v];
  const half = g.short / 2;
  const slope = g.rise / half;
  const [ridge, low] = [eaves + g.rise, eaves - OVER * slope];
  const [end, wide] = [g.long / 2 + OVER, half + OVER];
  const slant = Math.hypot(1, slope);
  for (const way of [1, -1]) {
    mesh.brush = plain(tile, way > 0 ? tint : shade(tint, 0.97), CUT.gone);
    mesh.face([at(-end, 0, ridge), at(end, 0, ridge), at(end, wide * way, low), at(-end, wide * way, low)], [0, 1, 0], (_, i) => [(i === 1 || i === 2 ? end : -end) / TILE_METRES, i < 2 ? 0 : (wide * slant) / TILE_METRES]);
    mesh.brush = plain(wallTile, wallTint, CUT.gone);
    mesh.face([at((g.long / 2) * way, -half, eaves), at((g.long / 2) * way, half, eaves), at((g.long / 2) * way, 0, ridge)], [ux * way, 0, uz * way], (p, i) => [(i === 0 ? -half : i === 1 ? half : 0) / TILE_METRES, -p[1] / TILE_METRES]);
  }
}

/** The boards along the edges of a pitched roof, a line along its ridge, and sometimes a chimney. */
export function gableTrim(mesh: MeshBuilder, g: Gable, eaves: number, luck: Rng): void {
  const [ux, uz] = g.along;
  const [vx, vz] = [-uz, ux];
  const at = (u: number, v: number, y: number): Point => [g.x + ux * u + vx * v, y, g.z + uz * u + vz * v];
  const half = g.short / 2;
  const slope = g.rise / half;
  const [ridge, low] = [eaves + g.rise, eaves - OVER * slope];
  const [end, wide] = [g.long / 2 + OVER, half + OVER];
  const uv = (p: Point): [number, number] => [(p[0] * ux + p[2] * uz) / TILE_METRES, -p[1] / TILE_METRES];
  mesh.brush = plain(tileIndex('render'), WHITE, CUT.gone);
  for (const way of [1, -1]) {
    mesh.face([at(-end, wide * way, low + 0.02), at(end, wide * way, low + 0.02), at(end, wide * way, low - 0.18), at(-end, wide * way, low - 0.18)], [vx * way, 0, vz * way], uv);
    for (const side of [1, -1]) {
      mesh.face([at(end * way, 0, ridge + 0.02), at(end * way, wide * side, low + 0.02), at(end * way, wide * side, low - 0.18), at(end * way, 0, ridge - 0.18)], [ux * way, 0, uz * way], (p) => [(p[0] * vx + p[2] * vz) / TILE_METRES, -p[1] / TILE_METRES]);
    }
  }
  mesh.brush = plain(tileIndex('render'), [150, 142, 140], CUT.gone);
  for (const side of [1, -1]) mesh.face([at(-end, 0, ridge + 0.09), at(end, 0, ridge + 0.09), at(end, 0.2 * side, ridge + 0.05 - 0.2 * slope), at(-end, 0.2 * side, ridge + 0.05 - 0.2 * slope)], [vx * side, 1, vz * side], uv);
  if (g.long * g.short < 45 || luck.next() < 0.45) return;
  const [cu, cv, r] = [(luck.next() - 0.5) * g.long * 0.6, half * 0.35 * (luck.next() < 0.5 ? 1 : -1), 0.38];
  const top = ridge + 0.7;
  const foot = eaves + g.rise * 0.4;
  const base = [at(cu - r, cv - r, 0), at(cu + r, cv - r, 0), at(cu + r, cv + r, 0), at(cu - r, cv + r, 0)];
  const [mx, , mz] = at(cu, cv, 0);
  mesh.brush = plain(tileIndex('house-brick-blank'), WHITE, CUT.gone);
  base.forEach((p, i) => {
    const q = base[(i + 1) % 4] as Point;
    mesh.face([[p[0], foot, p[2]], [q[0], foot, q[2]], [q[0], top, q[2]], [p[0], top, p[2]]], [(p[0] + q[0]) / 2 - mx, 0, (p[2] + q[2]) / 2 - mz], (c, k) => [k === 1 || k === 2 ? (2 * r) / TILE_METRES : 0, -c[1] / TILE_METRES]);
  });
  mesh.brush = plain(tileIndex('floor'), WHITE, CUT.gone);
  mesh.face(base.map((p): Point => [p[0], top, p[2]]), [0, 1, 0], () => [0.1, 0.1]);
}

/** Walls of a style, ready for the storeys and bays to be told. */
export const wallBrush = (tint: Colour): Brush => ({ ...plain(0, tint), more: [0, 0, SURFACE.wall, CUT.follow] });
