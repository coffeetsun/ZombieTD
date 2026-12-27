import { type SurfaceId, tileIndex } from '../../content/surfaces.ts';
import { type Colour, shade } from '../../core/colour.ts';
import type { Steps } from '../../core/steps.ts';
import { area, distanceToRing } from '../../core/poly.ts';
import { hash32 } from '../../core/rng.ts';
import type { PlaceFile } from '../place/shape.ts';
import { isRailway } from '../place/sort.ts';
import { at, type Core, liftBox } from '../building/cores.ts';
import { aroundOf } from './around.ts';
import { type Boarding, boardingOf, type OpenStair, type Planks } from './boarding.ts';
import type { SignSpot } from './buildings.ts';
import { type MeshBuilder, plain, type Point, TILE_METRES } from './mesh.ts';
import { acrossAt, type Cut, type Platform, STANDS_FROM } from './platforms.ts';

/** The pictures of platforms and of what leads onto them: slabs along the tracks with their edge lines, roofs, stairs, planks over rails. */

const t = tileIndex;
/** Metres: how far a platform reaches down where it stands on columns, under its rails; and one that lies goes to the ground. */
const UNDER = 1.25;
/** How far from the edge of a platform its line begins, and how wide it and the pale edge itself are. */
const [LINE, WIDE, LIP] = [0.75, 0.34, 0.16];
/** A hair over what it is painted on. */
const HAIR = 0.012;
/** A railing: how high, how thick, and metres of it in one piece. */
const [RAIL, THIN] = [1.1, 0.06];
/** The roof of a platform: its underside over the platform, how thick, how far it stays in from the edge, the share of the length it has, metres between its posts and half their width. */
const [ROOF, SHEET, IN, COVERS, POSTS, POST] = [3.3, 0.24, 0.35, 0.72, 9, 0.13];
/** Metres that a step is high, about. */
const STEP = 0.17;
/** Metres between two columns under a platform, and half of one along it and across. */
const [COLUMNS, COLUMN] = [13.5, 0.42];

const YELLOW: Colour = [214, 172, 78];
const PALE: Colour = [232, 230, 222];
const STEEL: Colour = [150, 154, 158];
const CONCRETE: Colour = [226, 224, 220];
const ROOFS: readonly Colour[] = [[196, 204, 206], [188, 206, 196], [206, 200, 190]];

const paint = (id: SurfaceId, tint: Colour): ReturnType<typeof plain> => plain(t(id), tint);
const UV = ([x, y, z]: Point): [number, number] => [(x + z) / TILE_METRES, -y / TILE_METRES];
const DOWN = ([x, , z]: Point): [number, number] => [x / TILE_METRES, z / TILE_METRES];

/** A cut with the height of the surface there. */
type Slice = Cut & { top: number };
/** A piece of a platform that is not there: along its track and across it. */
export interface Hole {
  s0: number;
  s1: number;
  v0: number;
  v1: number;
  /** Which end of it is open, where the stair arrives: 1 at the greater `s`. */
  head: 1 | -1;
  /** Of steps across the platform the edge that they go down through. */
  edge?: 'near' | 'far';
}

/** Metres that a piece may be long, and by how much what lies between its ends may be off it. */
const [PIECE, OFF] = [24, 0.02];
/** Without the slices that say nothing new: a straight stretch is one piece. */
function fewer(all: readonly Slice[], keep: (s: number) => boolean): Slice[] {
  const isEven = (i: number, j: number): boolean => {
    const [a, b] = [all[i], all[j]] as [Slice, Slice];
    if (b.s - a.s > PIECE || lies(a) !== lies(b) || a.island !== b.island) return false;
    for (let k = i + 1; k < j; k++) {
      const c = all[k] as Slice;
      const u = (c.s - a.s) / (b.s - a.s);
      if (keep(c.s) || c.island !== a.island || lies(c) !== lies(a)) return false;
      for (const key of ['x', 'z', 'y', 'near', 'far', 'top'] as const) if (Math.abs(a[key] + (b[key] - a[key]) * u - c[key]) > OFF) return false;
    }
    return true;
  };
  const out = all.slice(0, 1);
  for (let i = 0; i < all.length - 1; ) {
    let j = i + 1;
    while (j + 1 < all.length && isEven(i, j + 1)) j++;
    out.push(all[j] as Slice);
    i = j;
  }
  return out;
}

/** The cuts of a platform with one more wherever a hole begins or ends. */
function slicesOf(p: Platform, tops: readonly number[], more: readonly number[]): Slice[] {
  const own = p.cuts.map((c, i): Slice => ({ ...c, top: tops[i] as number }));
  const at = (s: number): Slice => {
    const k = Math.max(1, own.findIndex((c) => c.s >= s));
    const [a, b] = [own[k - 1], own[k]] as [Slice, Slice];
    const u = (s - a.s) / (b.s - a.s || 1);
    const mix = (key: 'x' | 'y' | 'z' | 'dx' | 'dz' | 'near' | 'far' | 'top'): number => a[key] + (b[key] - a[key]) * u;
    return { ...a, s, x: mix('x'), y: mix('y'), z: mix('z'), dx: mix('dx'), dz: mix('dz'), near: mix('near'), far: mix('far'), top: mix('top') };
  };
  const [first, last] = [(own[0] as Slice).s, (own.at(-1) as Slice).s];
  const extra = more.filter((s) => s > first + 0.05 && s < last - 0.05 && !own.some((c) => Math.abs(c.s - s) < 0.02)).map(at);
  return fewer([...own, ...extra].sort((a, b) => a.s - b.s), (s) => more.some((m) => Math.abs(m - s) < 0.03));
}

/** Where a spot is as a platform counts: metres along its track, and off the middle of it. */
function inOwn(p: Platform, x: number, z: number): [s: number, v: number] {
  const c = p.cuts.reduce((best, o) => (Math.hypot(o.x - x, o.z - z) < Math.hypot(best.x - x, best.z - z) ? o : best));
  return [c.s + (x - c.x) * c.dx + (z - c.z) * c.dz, ((x - c.x) * c.dz - (z - c.z) * c.dx) * p.side];
}

/** The holes that stairs come up through. */
export function holesOf(p: Platform, b: Boarding): Hole[] {
  const hole = (x0: number, z0: number, x1: number, z1: number, half: number): Hole => {
    const [[s0, v0], [s1, v1]] = [inOwn(p, x0, z0), inOwn(p, x1, z1)];
    const middle = (v0 + v1) / 2;
    return { s0: Math.min(s0, s1), s1: Math.max(s0, s1), v0: middle - half, v1: middle + half, head: s1 > s0 ? 1 : -1 };
  };
  /** Steps across it: as wide along the track as they are, and from the edge as deep as they go. */
  const notch = (s: OpenStair): Hole => {
    const [[at, v0], [, v1]] = [inOwn(p, s.x, s.z), inOwn(p, s.x + s.dx * s.long, s.z + s.dz * s.long)];
    const edge = s.across === 'near' ? Math.min(v0, v1) - 0.02 : Math.max(v0, v1) + 0.02;
    return { s0: at - s.wide / 2 - 0.05, s1: at + s.wide / 2 + 0.05, v0: s.across === 'near' ? edge : Math.min(v0, v1), v1: s.across === 'near' ? Math.max(v0, v1) : edge, head: 1, edge: s.across as 'near' | 'far' };
  };
  return [
    ...b.wells.filter((w) => w.platform === p.id).map(({ core: c }) => {
      const [dx, dz] = [Math.cos(c.turn), Math.sin(c.turn)];
      return hole(c.x + dx * c.land, c.z + dz * c.land, c.x + dx * (c.land + c.run), c.z + dz * (c.land + c.run), c.lane + 0.05);
    }),
    ...b.stairs.filter((s) => s.platform === p.id && s.across).map(notch),
    ...b.stairs.filter((s) => s.platform === p.id && s.through && !s.across).map((s) => hole(s.x, s.z, s.x + s.dx * s.long, s.z + s.dz * s.long, s.wide / 2 + 0.05)),
  ];
}

export function* drawStations(mesh: MeshBuilder, place: PlaceFile): Steps<void> {
  const b = boardingOf(place);
  for (const p of b.platforms) {
    yield STOP;
    const holes = holesOf(p, b);
    const slices = slicesOf(p, b.tops[p.id] as number[], [...holes.flatMap((h) => [h.s0, h.s1]), roofOf(p).from, roofOf(p).to, ...headsBeside(p, b.stairs).flatMap((s) => [s - HEAD, s + HEAD])]);
    slab(mesh, p, slices, holes);
    yield STOP;
    lines(mesh, p, slices, headsBeside(p, b.stairs), holes);
    for (const h of holes) well(mesh, p, slices, h);
    yield STOP;
    columns(mesh, place, p, b.tops[p.id] as number[]);
    if (p.up > 0.5) roof(mesh, p, slices, holes);
  }
  for (const s of b.stairs) {
    yield STOP;
    flight(mesh, { x: s.x, z: s.z, dx: s.dx, dz: s.dz, long: s.long, half: s.wide / 2, low: 0, high: s.high });
    sides(mesh, s, b);
  }
  for (const { core: c } of b.wells) {
    yield STOP;
    const [dx, dz, rise] = [Math.cos(c.turn), Math.sin(c.turn), c.climb % 100];
    const head = b.platforms.flatMap((p) => p.cuts.map((o, i) => ({ off: Math.hypot(o.x - c.x, o.z - c.z), top: (b.tops[p.id] as number[])[i] as number }))).sort((p, q) => p.off - q.off)[0]?.top ?? rise;
    // The upper half of it, as it is seen from the platform; whoever is in the hall sees the whole stair of the building.
    flight(mesh, { x: c.x + dx * c.land, z: c.z + dz * c.land, dx, dz, long: c.run, half: c.lane, low: head - rise, high: head });
  }
  for (const w of b.wells) if (w.core.lift !== 0) cabin(mesh, w.core, b);
  for (const w of b.planks) planks(mesh, w);
}
const STOP = { done: 0, total: 1 };

const at3 = (c: Slice, side: 1 | -1, off: number, y: number): Point => {
  const [x, z] = acrossAt(c, side, off);
  return [x, y, z];
};
const lies = (c: Slice): boolean => c.y < STANDS_FROM;
/** How far down a platform goes at a cut. */
const footAt = (c: Slice): number => (lies(c) ? 0 : c.y - UNDER);

function slab(mesh: MeshBuilder, p: Platform, slices: readonly Slice[], holes: readonly Hole[]): void {
  const { side } = p;
  for (let i = 1; i < slices.length; i++) {
    const [a, b] = [slices[i - 1], slices[i]] as [Slice, Slice];
    const middle = (a.s + b.s) / 2;
    const own = holes.filter((h) => h.s0 < middle && h.s1 > middle).sort((q, r) => q.v0 - r.v0);
    mesh.brush = paint('paved-a', CONCRETE);
    const strip = (a0: number, b0: number, a1: number, b1: number): void => void mesh.face([at3(a, side, a0, a.top), at3(b, side, b0, b.top), at3(b, side, b1, b.top), at3(a, side, a1, a.top)], [0, 1, 0], DOWN);
    let [na, nb] = [a.near, b.near];
    for (const h of own) {
      strip(na, nb, h.v0, h.v0);
      [na, nb] = [h.v1, h.v1];
    }
    strip(na, nb, a.far, b.far);
    // Its sides, and its underside where it stands on columns.
    for (const [ka, kb, way] of [[a.near, b.near, -1], [a.far, b.far, 1]] as const) {
      if (own.some((h) => h.edge === (way < 0 ? 'near' : 'far'))) continue;
      mesh.brush = paint('deck', shade(CONCRETE, 0.94));
      const out: Point = [a.dz * side * way, 0, -a.dx * side * way];
      mesh.face([at3(a, side, ka, footAt(a)), at3(b, side, kb, footAt(b)), at3(b, side, kb, b.top), at3(a, side, ka, a.top)], out, UV);
    }
    if (!lies(a) && !lies(b)) {
      mesh.brush = paint('deck', [150, 149, 150]);
      mesh.face([at3(a, side, a.near, footAt(a)), at3(b, side, b.near, footAt(b)), at3(b, side, b.far, footAt(b)), at3(a, side, a.far, footAt(a))], [0, -1, 0], DOWN);
    }
    if (lies(a) !== lies(b)) {
      // Where the bank ends the platform shows its end.
      mesh.brush = paint('deck', CONCRETE);
      const c = lies(a) ? a : b;
      mesh.face([at3(c, side, c.near, 0), at3(c, side, c.far, 0), at3(c, side, c.far, c.top), at3(c, side, c.near, c.top)], [c.dx * (lies(a) ? 1 : -1), 0, c.dz * (lies(a) ? 1 : -1)], UV);
    }
  }
  for (const [c, way] of [[slices[0], -1], [slices.at(-1), 1]] as [Slice, 1 | -1][]) {
    if (c.top < 0.05) continue;
    mesh.brush = paint('deck', CONCRETE);
    const foot = footAt(c);
    mesh.face([at3(c, side, c.near, foot), at3(c, side, c.far, foot), at3(c, side, c.far, c.top), at3(c, side, c.near, c.top)], [c.dx * way, 0, c.dz * way], UV);
    // Nobody walks off its end.
    railing(mesh, at3(c, side, c.near + 0.1, c.top), at3(c, side, c.far - 0.1, c.top));
  }
}

/** Where stairs beside a platform come onto it, in metres along its track, and how far from there it has no railing. */
const headsBeside = (p: Platform, stairs: readonly OpenStair[]): number[] => stairs.filter((s) => s.platform === p.id && !s.through).map((s) => inOwn(p, s.x + s.dx * (s.long + 0.35), s.z + s.dz * (s.long + 0.35))[0]);
const HEAD = 0.9;

/** The pale lip and the yellow line along every edge that trains stop at, and a railing along the others. */
function lines(mesh: MeshBuilder, p: Platform, slices: readonly Slice[], beside: readonly number[], holes: readonly Hole[]): void {
  const { side } = p;
  for (let i = 1; i < slices.length; i++) {
    const [a, b] = [slices[i - 1], slices[i]] as [Slice, Slice];
    const band = (from: number, to: number, edge: 'near' | 'far', tint: Colour, lift = HAIR): void => {
      const at = (c: Slice, off: number): number => (edge === 'near' ? c.near + off : c.far - off);
      mesh.brush = paint('render', tint);
      mesh.face([at3(a, side, at(a, from), a.top + lift), at3(b, side, at(b, from), b.top + lift), at3(b, side, at(b, to), b.top + lift), at3(a, side, at(a, to), a.top + lift)], [0, 1, 0], DOWN);
    };
    for (const edge of ['near', 'far'] as const) {
      if (holes.some((h) => h.edge === edge && h.s0 < (a.s + b.s) / 2 && h.s1 > (a.s + b.s) / 2)) continue;
      if (edge === 'near' || (a.island && b.island)) {
        band(0, LIP, edge, PALE);
        if (p.up > 0.5) band(LINE, LINE + WIDE, edge, YELLOW);
      } else if (a.top > 0.6 && !beside.some((s) => Math.abs(s - (a.s + b.s) / 2) < HEAD)) railing(mesh, at3(a, side, a.far - 0.06, a.top), at3(b, side, b.far - 0.06, b.top));
    }
  }
}

/** The walls of a hole, and a railing around its three shut sides. */
function well(mesh: MeshBuilder, p: Platform, slices: readonly Slice[], h: Hole): void {
  const near = (s: number): Slice => slices.reduce((best, c) => (Math.abs(c.s - s) < Math.abs(best.s - s) ? c : best));
  const [a, b] = [near(h.s0), near(h.s1)];
  const corner = (c: Slice, v: number, y = c.top): Point => at3(c, p.side, v, y);
  if (h.edge) {
    // Down through an edge: a wall and a railing on both sides of the steps, and nothing at either of their ends.
    for (const [c, way] of [[a, 1], [b, -1]] as const) {
      mesh.brush = paint('render', shade(CONCRETE, 0.86));
      mesh.face([corner(c, h.v0, footAt(c)), corner(c, h.v1, footAt(c)), corner(c, h.v1), corner(c, h.v0)], [c.dx * way, 0, c.dz * way], UV);
      railing(mesh, corner(c, h.v0 + 0.1), corner(c, h.v1));
    }
    return;
  }
  const [low, high] = [footAt(a), footAt(b)];
  mesh.brush = paint('render', shade(CONCRETE, 0.86));
  for (const [v, way] of [[h.v0, 1], [h.v1, -1]] as const) mesh.face([corner(a, v, low), corner(b, v, high), corner(b, v), corner(a, v)], [a.dz * p.side * way, 0, -a.dx * p.side * way], UV);
  const foot = h.head > 0 ? a : b;
  mesh.face([corner(foot, h.v0, footAt(foot)), corner(foot, h.v1, footAt(foot)), corner(foot, h.v1), corner(foot, h.v0)], [foot.dx * h.head, 0, foot.dz * h.head], UV);
  railing(mesh, corner(a, h.v0), corner(b, h.v0));
  railing(mesh, corner(a, h.v1), corner(b, h.v1));
  railing(mesh, corner(foot, h.v0), corner(foot, h.v1));
}

/** A straight flight of steps with a cheek on both sides. */
function flight(mesh: MeshBuilder, { x, z, dx, dz, long, half, low, high }: { x: number; z: number; dx: number; dz: number; long: number; half: number; low: number; high: number }): void {
  const n = Math.max(2, Math.round((high - low) / STEP));
  const at = (u: number, v: number, y: number): Point => [x + dx * u - dz * v, y, z + dz * u + dx * v];
  const [deep, rise] = [long / n, (high - low) / n];
  for (let i = 0; i < n; i++) {
    const [u0, u1, y] = [deep * i, deep * (i + 1), low + rise * (i + 1)];
    mesh.brush = paint('steps', [232, 230, 226]);
    mesh.face([at(u0, -half, y), at(u1, -half, y), at(u1, half, y), at(u0, half, y)], [0, 1, 0], (_, k) => [k > 1 ? (half * 2) / TILE_METRES : 0, k === 0 || k === 3 ? 0 : 0.1]);
    mesh.brush = paint('render', shade(CONCRETE, 0.78));
    mesh.face([at(u0, -half, y - rise), at(u0, half, y - rise), at(u0, half, y), at(u0, -half, y)], [-dx, 0, -dz], UV);
  }
  mesh.brush = paint('render', shade(CONCRETE, 0.86));
  for (const v of [-half, half]) mesh.face([at(0, v, low), at(long, v, high - 0.35), at(long, v, high), at(0, v, low + rise)], [-dz * v, 0, dx * v], UV);
  mesh.brush = paint('deck', [150, 149, 150]);
  mesh.face([at(0, -half, low), at(long, -half, high - 0.35), at(long, half, high - 0.35), at(0, half, low)], [0, -1, 0], DOWN);
}

/** Metres: how high the sides of a lift stand on its platform, how high its frame, and how thick that is. */
const [SOLID, FRAME, BEAM] = [0.95, 2.35, 0.09];
/** A lift on a platform: sides that one looks over, a frame of steel above them, and nothing on the side where one gets in. */
function cabin(mesh: MeshBuilder, c: Omit<Core, 'id'>, b: Boarding): void {
  const box = liftBox(c);
  if (!box) return;
  const [u0, v0, u1, v1] = box;
  const spot = (u: number, v: number): [number, number] => at(c, u, v);
  const [x, z] = spot((u0 + u1) / 2, (v0 + v1) / 2);
  const y = b.platforms.flatMap((p) => p.cuts.map((o, i) => ({ off: Math.hypot(o.x - x, o.z - z), top: (b.tops[p.id] as number[])[i] as number }))).sort((p, q) => p.off - q.off)[0]?.top ?? 0;
  const point = ([px, pz]: [number, number], up: number): Point => [px, y + up, pz];
  mesh.brush = paint('render', shade(STEEL, 0.9));
  const middle: Point = [x, y, z];
  const wall = (p: [number, number], q: [number, number], low: number, high: number): void => {
    const [nx, nz] = [q[1] - p[1], p[0] - q[0]];
    const long = Math.hypot(nx, nz) || 1;
    const out = (nx * ((p[0] + q[0]) / 2 - middle[0]) + nz * ((p[1] + q[1]) / 2 - middle[2]) > 0 ? 1 : -1) / long;
    // Seen from both sides.
    for (const way of [1, -1]) mesh.face([point(p, low), point(q, low), point(q, high), point(p, high)], [nx * out * way, 0, nz * out * way], UV);
  };
  const [a, d, e, f] = [spot(u0, v0), spot(u1, v0), spot(u1, v1), spot(u0, v1)];
  for (const [p, q] of [[a, d], [d, e], [e, f]] as const) wall(p, q, 0, SOLID);
  mesh.brush = paint('render', STEEL);
  for (const [p, q] of [[a, d], [d, e], [e, f], [f, a]] as const) wall(p, q, FRAME - BEAM * 2, FRAME);
  for (const [px, pz] of [a, d, e, f]) post(mesh, [px, 0, pz], BEAM / 2, y, y + FRAME);
  mesh.brush = paint('deck', shade(CONCRETE, 0.72));
  mesh.face([point(a, HAIR), point(d, HAIR), point(e, HAIR), point(f, HAIR)], [0, 1, 0], DOWN);
}

/** The railings of a stair in the open, and the landing of one beside its platform. */
function sides(mesh: MeshBuilder, s: OpenStair, b: Boarding): void {
  if (s.across) return;
  const half = s.wide / 2;
  const at = (u: number, v: number, y: number): Point => [s.x + s.dx * u - s.dz * v, y, s.z + s.dz * u + s.dx * v];
  const p = b.platforms[s.platform] as Platform;
  // One through a platform is railed there; in the open only as far as that.
  const until = s.through ? s.long * Math.max(0.2, (s.high - 1.4) / s.high) : s.long;
  for (const v of [-half, half]) railing(mesh, at(0, v, 0), at(until, v, (s.high * until) / s.long));
  if (s.through) return;
  const deep = 1.1;
  // The side that is toward the platform is open.
  const toward = distanceToRing(p.ring, ...(at(s.long, 1, 0).filter((_, i) => i !== 1) as [number, number])) < distanceToRing(p.ring, ...(at(s.long, -1, 0).filter((_, i) => i !== 1) as [number, number])) ? 1 : -1;
  const reach = half + 0.35;
  const [v0, v1] = toward > 0 ? [-half, reach] : [-reach, half];
  mesh.brush = paint('paved-a', CONCRETE);
  mesh.face([at(s.long, v0, s.high), at(s.long + deep, v0, s.high), at(s.long + deep, v1, s.high), at(s.long, v1, s.high)], [0, 1, 0], DOWN);
  mesh.brush = paint('deck', shade(CONCRETE, 0.94));
  for (const [q, r, out] of [[at(s.long, -half * toward, 0), at(s.long + deep, -half * toward, 0), [s.dz * toward, 0, -s.dx * toward]], [at(s.long + deep, v0, 0), at(s.long + deep, v1, 0), [s.dx, 0, s.dz]]] as [Point, Point, Point][]) {
    mesh.face([[q[0], s.high - 0.35, q[2]], [r[0], s.high - 0.35, r[2]], [r[0], s.high, r[2]], [q[0], s.high, q[2]]], out, UV);
    railing(mesh, [q[0], s.high, q[2]], [r[0], s.high, r[2]]);
  }
  mesh.brush = paint('deck', [150, 149, 150]);
  mesh.face([at(s.long, v0, s.high - 0.35), at(s.long + deep, v0, s.high - 0.35), at(s.long + deep, v1, s.high - 0.35), at(s.long, v1, s.high - 0.35)], [0, -1, 0], DOWN);
  post(mesh, at(s.long + deep - 0.2, 0, 0), 0.16, 0, s.high - 0.35);
}

function railing(mesh: MeshBuilder, a: Point, b: Point): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  if (long < 0.05) return;
  const [nx, nz] = [(b[2] - a[2]) / long, -(b[0] - a[0]) / long];
  const [dx, dy, dz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long, (b[2] - a[2]) / long];
  const at = (u: number, up: number, off = 0): Point => [a[0] + dx * u + nx * off, a[1] + dy * u + up, a[2] + dz * u + nz * off];
  mesh.brush = paint('render', STEEL);
  // A rail at the top and one half way, and posts: one sees through it.
  for (const [low, high] of [[RAIL - THIN, RAIL], [RAIL * 0.5, RAIL * 0.5 + THIN * 0.7]] as const) mesh.face([at(0, low), at(long, low), at(long, high), at(0, high)], [nx, 0, nz], UV);
  mesh.face([at(0, RAIL, -THIN / 2), at(long, RAIL, -THIN / 2), at(long, RAIL, THIN / 2), at(0, RAIL, THIN / 2)], [0, 1, 0], DOWN);
  const n = Math.max(1, Math.round(long / 1.6));
  for (let k = 0; k <= n; k++) {
    const u = Math.min(long - THIN / 2, Math.max(THIN / 2, (long * k) / n));
    mesh.face([at(u - THIN / 2, 0), at(u + THIN / 2, 0), at(u + THIN / 2, RAIL), at(u - THIN / 2, RAIL)], [nx, 0, nz], UV);
  }
}

function post(mesh: MeshBuilder, [x, , z]: Point, half: number, from: number, to: number): void {
  const corners = [[-half, -half], [half, -half], [half, half], [-half, half]] as const;
  corners.forEach(([u, v], i) => {
    const [q, r] = corners[(i + 1) % 4] as readonly [number, number];
    mesh.wall(x + u, z + v, x + q, z + r, from, to);
  });
}

/** What a platform stands on, where nothing is in the way: a hall under it carries it itself. */
function columns(mesh: MeshBuilder, place: PlaceFile, p: Platform, tops: readonly number[]): void {
  for (const { x, z, top } of columnsUnder(place, p, tops)) {
    mesh.brush = paint('deck', CONCRETE);
    post(mesh, [x, 0, z], COLUMN, 0, top);
  }
}
export function columnsUnder(place: PlaceFile, p: Platform, tops: readonly number[]): { x: number; z: number; half: number; top: number }[] {
  const around = aroundOf(place);
  const out: { x: number; z: number; half: number; top: number }[] = [];
  let next = (p.cuts[0] as Cut).s + COLUMNS / 2;
  for (const [i, c] of p.cuts.entries()) {
    if (c.s < next) continue;
    next = c.s + COLUMNS;
    if (c.y < STANDS_FROM) continue;
    const [x, z] = acrossAt(c, p.side, (c.near + c.far) / 2);
    const road = around.streetNear(x, z, 1.2, (s) => s.cls !== 'footpath' && s.cls !== 'steps');
    if (around.roofAt(x, z) > 0 || (road && road.off < 0.7) || boardingOf(place).stairs.some((s) => { const u = (x - s.x) * s.dx + (z - s.z) * s.dz; return u > -2.5 && u < s.long + 1.5 && Math.abs((z - s.z) * s.dx - (x - s.x) * s.dz) < s.wide / 2 + 1.4; })) continue;
    out.push({ x, z, half: COLUMN, top: (tops[i] as number) - p.up - UNDER });
  }
  return out;
}

/** The middle of a roof on one row of posts, over the greater part of a platform. */
export function roofOf(p: Platform): { from: number; to: number } {
  const [a, b] = [(p.cuts[0] as Cut).s, (p.cuts.at(-1) as Cut).s];
  const off = ((b - a) * (1 - COVERS)) / 2;
  return { from: a + off, to: b - off };
}
/** The posts of a platform's roof: along its middle, or its back where it has one edge, and clear of its stairs. */
export function postsUnder(p: Platform, b: Boarding): { x: number; z: number; half: number; top: number }[] {
  const { from, to } = roofOf(p);
  const holes = holesOf(p, b);
  const out: { x: number; z: number; half: number; top: number }[] = [];
  let next = from + 1;
  for (const [i, c] of p.cuts.entries()) {
    if (c.s < next || c.s > to - 1) continue;
    const v = c.island ? (c.near + c.far) / 2 : c.far - 0.5;
    if (holes.some((h) => c.s > h.s0 - 1.8 && c.s < h.s1 + 1.8)) continue;
    next = c.s + POSTS;
    const [x, z] = acrossAt(c, p.side, v);
    out.push({ x, z, half: POST, top: (b.tops[p.id] as number[])[i] as number });
  }
  return out;
}

function roof(mesh: MeshBuilder, p: Platform, slices: readonly Slice[], holes: readonly Hole[]): void {
  const { side } = p;
  const { from, to } = roofOf(p);
  const own = slices.filter((c) => c.s >= from && c.s <= to && !holes.some((h) => c.s > h.s0 + 0.05 && c.s < h.s1 - 0.05));
  const tint = ROOFS[hash32('roof', Math.round(area(p.ring))) % ROOFS.length] as Colour;
  const edge = (c: Slice, which: 'near' | 'far'): number => (which === 'near' ? c.near + IN : c.island ? c.far - IN : c.far + 0.1);
  // It falls to its middle by a hand, as the wings of a bird do.
  const high = (c: Slice, which: 'near' | 'far' | 'middle'): number => c.top + ROOF + (which === 'middle' ? 0 : 0.22);
  const middle = (c: Slice): number => (c.near + c.far) / 2;
  for (let i = 1; i < own.length; i++) {
    const [a, b] = [own[i - 1], own[i]] as [Slice, Slice];
    for (const which of ['near', 'far'] as const) {
      for (const [up, tile, colour, way] of [[SHEET, 'roof-sheet', tint, 1], [0, 'render', shade(tint, 0.8), -1]] as const) {
        mesh.brush = paint(tile, colour);
        mesh.face([at3(a, side, edge(a, which), high(a, which) + up), at3(b, side, edge(b, which), high(b, which) + up), at3(b, side, middle(b), high(b, 'middle') + up), at3(a, side, middle(a), high(a, 'middle') + up)], [0, way, 0], DOWN);
      }
      mesh.brush = paint('render', shade(tint, 0.9));
      const out = which === 'near' ? -1 : 1;
      mesh.face([at3(a, side, edge(a, which), high(a, which)), at3(b, side, edge(b, which), high(b, which)), at3(b, side, edge(b, which), high(b, which) + SHEET), at3(a, side, edge(a, which), high(a, which) + SHEET)], [a.dz * side * out, 0, -a.dx * side * out], UV);
    }
  }
  for (const [c, way] of [[own[0], -1], [own.at(-1), 1]] as [Slice | undefined, 1 | -1][]) {
    if (!c) continue;
    mesh.brush = paint('render', shade(tint, 0.9));
    for (const which of ['near', 'far'] as const) mesh.face([at3(c, side, edge(c, which), high(c, which)), at3(c, side, middle(c), high(c, 'middle')), at3(c, side, middle(c), high(c, 'middle') + SHEET), at3(c, side, edge(c, which), high(c, which) + SHEET)], [c.dx * way, 0, c.dz * way], UV);
  }
}

/** The posts of all roofs. They stand on the platforms, and are drawn apart from the roofs because the walk map has them too. */
export function drawPosts(mesh: MeshBuilder, place: PlaceFile): void {
  const b = boardingOf(place);
  mesh.brush = paint('render', STEEL);
  for (const p of b.platforms) if (p.up > 0.5) for (const { x, z, half, top } of postsUnder(p, b)) post(mesh, [x, 0, z], half, top, top + ROOF + 0.05);
}

function planks(mesh: MeshBuilder, { ax, az, bx, bz, wide }: Planks): void {
  const long = Math.hypot(bx - ax, bz - az) || 1;
  const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
  const at = (u: number, v: number, y: number): Point => [ax + dx * u - dz * v, y, az + dz * u + dx * v];
  const n = Math.max(1, Math.round((long + 1.6) / 0.3));
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [-0.8 + ((long + 1.6) * i) / n + 0.02, -0.8 + ((long + 1.6) * (i + 1)) / n - 0.02];
    mesh.brush = paint('deck', i % 2 === 0 ? [150, 122, 96] : [138, 112, 90]);
    mesh.face([at(u0, -wide / 2, 0.075), at(u1, -wide / 2, 0.075), at(u1, wide / 2, 0.075), at(u0, wide / 2, 0.075)], [0, 1, 0], DOWN);
  }
}

/** The name of each station over the middle of its platforms, on both sides of a roof's edge, by the building at it or the nearest thing that the map calls one. */
export function stationSigns(place: PlaceFile): SignSpot[] {
  const b = boardingOf(place);
  const out: SignSpot[] = [];
  for (const p of b.platforms) {
    const name = nameOf(place, p);
    if (!name || p.up < 0.5) continue;
    const { from, to } = roofOf(p);
    const n = Math.max(1, Math.round((to - from) / 45));
    for (let i = 0; i < n; i++) {
      const s = from + ((to - from) * (i + 0.5)) / n;
      const k = p.cuts.findIndex((c) => c.s >= s);
      const c = p.cuts[k];
      if (!c) continue;
      for (const which of ['near', 'far'] as const) {
        const [off, way] = which === 'near' ? [c.near + IN - 0.03, -1] : [(c.island ? c.far - IN : c.far + 0.1) + 0.03, 1];
        const [x, z] = acrossAt(c, p.side, off);
        // It belongs to no building that could be cut down.
        for (const face of [1, -1]) {
          const [nx, nz] = [c.dz * p.side * way * face, -c.dx * p.side * way * face];
          out.push({ building: place.buildings.length, name, x: x + nx * 0.03, z: z + nz * 0.03, y: ((b.tops[p.id] as number[])[k] as number) + ROOF - 0.62, nx, nz, wide: 7 });
        }
      }
    }
  }
  return out;
}

/** Metres within which a building or a point names a platform. */
const [BUILDING, POINT] = [60, 160];
export function nameOf(place: PlaceFile, p: Platform): string | null {
  const off = (x: number, z: number): number => Math.min(...p.cuts.filter((_, i) => i % 6 === 0).map((c) => Math.hypot(c.x - x, c.z - z)));
  let [best, least]: [string | null, number] = [null, Infinity];
  for (const [i, b] of place.buildings.entries()) {
    if (!b.name || !isRailway(place, i)) continue;
    const far = Math.min(...p.cuts.filter((_, i) => i % 6 === 0).map((c) => distanceToRing(b.rings[0] ?? [], c.x, c.z)));
    if (far < BUILDING && far < least) [best, least] = [b.name, far];
  }
  if (best) return best;
  for (const q of place.points) {
    if (q.kind !== 'station' || !q.name || /bus|\u30d0\u30b9|\u5df4\u58eb/i.test(q.name)) continue;
    const far = off(q.x, q.z);
    if (far < POINT && far < least) [best, least] = [q.name, far];
  }
  return best;
}
