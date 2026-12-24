import type { Kind } from '../../content/kinds.ts';
import { type RoomLook, roomLook } from '../../content/insides.ts';
import { insideIndex, type InsideId, leavesOf, SURFACES, tileIndex } from '../../content/surfaces.ts';
import { WINDOWS } from '../../content/windows.ts';
import type { Steps } from '../../core/steps.ts';
import type { FacadePiece } from '../city/buildings.ts';
import { tileIn } from '../city/facades.ts';
import { type Brush, CUT, fillArea, fillRings, FLOOR, MeshBuilder, type MeshData, SURFACE } from '../city/mesh.ts';
import { corners, INNER, longOf, OUTER } from './cores.ts';
import type { Frame } from './frame.ts';
import type { FloorPlan, InnerDoor, Room, Wall } from './plan.ts';
import type { Storey } from './storeys.ts';

/** One part of a mesh with, for each corner, the number of the wall it belongs to. 0 is never cut down. */
export interface Part {
  mesh: MeshData;
  wallOf: Float32Array;
}

/** A wall as the camera needs to know it. Its place in the list and one more is its number. */
export interface Standing {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  base: number;
  top: number;
  /** The rooms left and right of it, as in the plan. */
  rooms: readonly [number, number];
}

/** A door that moves: its leaves are drawn apart. */
export interface Leaves {
  x: number;
  z: number;
  /** Out of the room it is seen from: for a door to the street the way out. */
  nx: number;
  nz: number;
  /** The foot of it, and how wide and high the opening is. */
  y: number;
  width: number;
  high: number;
  kind: 'swing' | 'slide' | 'roll';
  /** The picture on it, as a layer of the city's stack, and where on it the leaves are in texels. Null for a lift. */
  tile: number | null;
  box: { from: number; to: number; top: number };
  tint: readonly [number, number, number];
  /** The building's own number and the door's bay, by which the wall around it chooses which glass has a light behind it. */
  luck: readonly [own: number, bay: number];
  /** Number of the wall it is in. */
  wall: number;
  /** For a door to the street its place in the frame's doors. */
  outer: number | null;
}

export interface InsideMesh {
  plan: FloorPlan;
  /** Floors, the inner faces of walls, frames of glass: in tiles of the inside's stack. */
  rooms: Part;
  /** The faces toward the street, worn as the city's own walls are. */
  shell: Part;
  walls: Standing[];
  leaves: Leaves[];
}

/** A door inside is this high, and one for lorries. */
const DOOR_HIGH = 2.1;
const BAY_HIGH = 2.78;
/** Floors lie this much over the one that a cut building shows from outside, and nothing but the outer face comes so near to the outline. */
const HAIR = 0.012;
/** What is left standing of a wall that is cut, in metres. */
export const FOOT = 1;
/** How far in from the face of an outer wall its glass is. */
const GLASS = 0.12;
const BAR = 0.05;
/** One bar in the glass for so many metres. */
const PANE = 1.3;
const TEXELS = 32;
/** One that is cut to less than this by the end of its wall is left out. */
const LEAST = 0.2;

export interface Opening {
  from: number;
  to: number;
  low: number;
  high: number;
  kind: 'door' | 'glass';
  door?: InnerDoor;
}

const wall = (tile: InsideId, base: number, tall: number, cut: number = CUT.follow, surface: number = SURFACE.wall): Brush => ({
  tint: [255, 255, 255],
  door: 255,
  tiles: [insideIndex(tile), 0, 0, 0],
  more: [0, 0, surface, cut],
  // The picture stands on the floor, which lies a little over the foot of the storey.
  facts: [base + FLOOR, tall - FLOOR, 0, 0],
  walls: [0, 0, 0, 0],
});
const flat = (tile: InsideId, cut: number = CUT.follow): Brush => wall(tile, 0, 3, cut, SURFACE.plain);

class Builder {
  readonly mesh = new MeshBuilder();
  readonly wallOf: number[] = [];
  number = 0;
  note(): void {
    while (this.wallOf.length < this.mesh.corners) this.wallOf.push(this.number);
  }
  done(): Part {
    this.note();
    return { mesh: this.mesh.done(), wallOf: Float32Array.from(this.wallOf) };
  }
}

interface Line {
  dx: number;
  dz: number;
  long: number;
  /** Left of the way from a to b. */
  lx: number;
  lz: number;
}
const lineOf = (w: Pick<Wall, 'ax' | 'az' | 'bx' | 'bz'>): Line => {
  const long = Math.hypot(w.bx - w.ax, w.bz - w.az) || 1e-9;
  const [dx, dz] = [(w.bx - w.ax) / long, (w.bz - w.az) / long];
  return { dx, dz, long, lx: dz, lz: -dx };
};

/** The pieces of the outside that a stretch of outer wall shows, each with where it begins and ends along the wall. */
function outsideOn(pieces: readonly FacadePiece[], w: Pick<Wall, 'ax' | 'az' | 'bx' | 'bz'>, base: number, top: number): { piece: FacadePiece; from: number; to: number; u: (along: number) => number }[] {
  const { dx, dz, long, lx, lz } = lineOf(w);
  const out: { piece: FacadePiece; from: number; to: number; u: (along: number) => number }[] = [];
  for (const piece of pieces) {
    if (piece.high <= base + 0.02 || piece.low >= top - 0.02) continue;
    const at = (x: number, z: number): [along: number, off: number] => [(x - w.ax) * dx + (z - w.az) * dz, (x - w.ax) * lx + (z - w.az) * lz];
    const [[a, offA], [b, offB]] = [at(piece.ax, piece.az), at(piece.bx, piece.bz)];
    // Both lie on one line, give or take what joining the parts moved.
    if (Math.abs(offA) > 0.2 || Math.abs(offB) > 0.2 || Math.abs(b - a) < 0.02) continue;
    const [from, to] = [Math.max(0, Math.min(a, b)), Math.min(long, Math.max(a, b))];
    if (to - from < 0.02) continue;
    const [ua, ub] = piece.along;
    out.push({ piece, from, to, u: (along) => ua + ((ub - ua) * (along - a)) / (b - a) });
  }
  return out;
}

/** The windows in a stretch of outer wall between two heights, right where the outside shows them. */
export function windowsOn(pieces: readonly FacadePiece[], w: Pick<Wall, 'ax' | 'az' | 'bx' | 'bz'>, base: number, top: number): Opening[] {
  const out: Opening[] = [];
  for (const { piece, from, to, u } of outsideOn(pieces, w, base, top)) {
    const { brush } = piece;
    const [low, first, each, count] = brush.facts;
    const above = first > 0 ? 1 : 0;
    const [u0, u1] = [Math.min(u(from), u(to)), Math.max(u(from), u(to))];
    const slope = (u(to) - u(from)) / (to - from);
    for (let storey = 0; storey < count + above; storey++) {
      const onGround = storey === 0 && above === 1;
      const foot = low + (onGround ? 0 : first + (storey - above) * each);
      const tall = onGround ? first : each;
      if (foot >= Math.min(top, piece.high) || foot + tall <= Math.max(base, piece.low)) continue;
      for (let bay = Math.floor(u0 / 3); bay * 3 < u1; bay++) {
        const tile = tileIn(brush, bay, storey);
        for (const [x, y, wide, high] of WINDOWS[SURFACES[tile] as (typeof SURFACES)[number]] ?? []) {
          const ends = [bay * 3 + x / TEXELS, bay * 3 + (x + wide) / TEXELS].map((v) => from + (v - u(from)) / slope);
          const [a, b] = [Math.max(from, Math.min(...ends)), Math.min(to, Math.max(...ends))];
          const [y0, y1] = [Math.max(base + FLOOR, foot + (96 - y - high) / TEXELS), Math.min(top - 0.05, foot + Math.min(tall, (96 - y) / TEXELS))];
          if (b - a >= LEAST && y1 - y0 >= LEAST) out.push({ from: a, to: b, low: y0, high: y1, kind: 'glass' });
        }
      }
    }
  }
  return out.sort((a, b) => a.from - b.from || a.low - b.low);
}

/** The doors of a plan that are in this wall. */
export function doorsOn(plan: FloorPlan, w: Wall, base: number, tall: number): Opening[] {
  const { dx, dz, long } = lineOf(w);
  return plan.doors.flatMap((door): Opening[] => {
    if ((door.outer !== null) !== w.outer) return [];
    const [px, pz] = [door.x - w.ax, door.z - w.az];
    const along = px * dx + pz * dz;
    if (Math.abs(px * dz - pz * dx) > (w.outer ? 0.3 : 0.05) || Math.abs(door.nx * dx + door.nz * dz) > 0.5) return [];
    const [from, to] = [Math.max(0, along - door.width / 2), Math.min(long, along + door.width / 2)];
    return to - from < 0.05 ? [] : [{ from, to, low: base, high: base + Math.min(door.width > 2 ? BAY_HIGH : DOOR_HIGH, tall - 0.1), kind: 'door', door }];
  });
}

/** The solid pieces of a face with openings in it: upright strips between their sides. */
function* solidIn(from: number, to: number, low: number, high: number, openings: readonly Opening[]): Generator<[from: number, to: number, low: number, high: number]> {
  const ends = [...new Set([from, to, ...openings.flatMap((o) => [o.from, o.to])])].filter((v) => v >= from && v <= to).sort((a, b) => a - b);
  for (let i = 1; i < ends.length; i++) {
    const [a, b] = [ends[i - 1] as number, ends[i] as number];
    if (b - a < 1e-6) continue;
    const middle = (a + b) / 2;
    let y = low;
    for (const o of openings.filter((p) => p.from < middle && p.to > middle).sort((p, q) => p.low - q.low)) {
      if (o.low > y + 1e-6) yield [a, b, y, o.low];
      y = Math.max(y, o.high);
    }
    if (high > y + 1e-6) yield [a, b, y, high];
  }
}

/** A floor of a building ready to draw. `pieces` are its outside walls, from `facadeOf`. */
export function* insideSteps(plan: FloorPlan, frame: Frame, storey: Storey, kind: Kind, pieces: readonly FacadePiece[]): Steps<InsideMesh> {
  const { base, height: tall } = storey;
  const top = base + tall;
  const [rooms, shell] = [new Builder(), new Builder()];
  const walls: Standing[] = [];
  const leaves: Leaves[] = [];
  const looks = plan.rooms.map((r) => roomLook(kind, r.use, plan.floor));

  for (const [i, room] of plan.rooms.entries()) {
    floorOf(rooms.mesh, room, looks[i] as RoomLook, plan, frame, base + FLOOR + HAIR);
    if (i % 40 === 39) yield { done: 0, total: 1 };
  }
  rooms.note();
  yield { done: 0, total: 1 };

  const joints = jointsOf(plan.walls);
  yield { done: 0, total: 1 };
  for (const [n, w] of plan.walls.entries()) {
    if (n % 8 === 7) yield { done: n, total: plan.walls.length };
    const line = lineOf(w);
    if (line.long < 1e-3) continue;
    walls.push({ ax: w.ax, az: w.az, bx: w.bx, bz: w.bz, base, top, rooms: w.rooms });
    rooms.number = shell.number = walls.length;
    const doors = doorsOn(plan, w, base, tall);
    const windows = w.outer && plan.floor >= 0 ? windowsOn(pieces, w, base, top).flatMap((o) => without(o, doors)) : [];
    raise(w, line, [...doors, ...windows], n);
    for (const { door, high } of doors) if (door) moving(door, high, w);
    rooms.note();
    shell.note();
  }
  for (const { shape } of frame.shut.filter((s) => s.floor === plan.floor)) {
    // Nobody gets in there. It stands as a block.
    walls.push({ ax: shape[0]?.[0] ?? 0, az: shape[0]?.[1] ?? 0, bx: shape[0]?.[2] ?? 0, bz: shape[0]?.[3] ?? 0, base, top, rooms: [-1, -1] });
    shell.number = rooms.number = walls.length;
    for (const ring of shape) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const w = { ax: ring[j] as number, az: ring[j + 1] as number, bx: ring[i] as number, bz: ring[i + 1] as number };
        street(w, lineOf(w), [], 1);
        street({ ax: w.bx, az: w.bz, bx: w.ax, bz: w.az }, lineOf({ ax: w.bx, az: w.bz, bx: w.ax, bz: w.az }), [], 1);
      }
    }
    const filled = fillRings(shape) ? { rings: shape, triangles: fillRings(shape) as number[] } : fillArea(shape, Infinity);
    rooms.mesh.brush = flat('stair-side', CUT.cap);
    if (filled) rooms.mesh.flat(filled.rings, filled.triangles, top);
    rooms.note();
    shell.note();
  }
  yield { done: 1, total: 1 };
  return { plan, rooms: rooms.done(), shell: shell.done(), walls, leaves };

  /** The face toward the street, in the city's own tiles. `way` is 1 when the street is left of the way from a to b. */
  function street(w: Pick<Wall, 'ax' | 'az' | 'bx' | 'bz'>, line: Line, openings: readonly Opening[], way: 1 | -1): void {
    for (const { piece, from, to, u } of outsideOn(pieces, w, base, top)) {
      // One that faces the other way belongs to a part that was joined onto this wall.
      if (((piece.bx - piece.ax) * line.dx + (piece.bz - piece.az) * line.dz) * way < 0) continue;
      shell.mesh.brush = piece.brush;
      for (const [a, b, low, high] of solidIn(from, to, Math.max(base, piece.low), Math.min(top, piece.high), openings)) {
        const p = (at: number): [number, number] => [w.ax + line.dx * at, w.az + line.dz * at];
        if (way > 0) shell.mesh.wall(...p(a), ...p(b), low, high, [u(a), u(b)]);
        else shell.mesh.wall(...p(b), ...p(a), low, high, [u(b), u(a)]);
      }
    }
  }

  function raise(w: Wall, line: Line, openings: readonly Opening[], n: number): void {
    const { mesh } = rooms;
    const { dx, dz, lx, lz, long } = line;
    // The faces: how far left of the line each is, and the room that sees it.
    const half = INNER / 2;
    const inLeft = w.rooms[0] >= 0;
    const faces: [off: number, room: number, way: 1 | -1][] = w.outer ? [[inLeft ? OUTER : -OUTER, inLeft ? w.rooms[0] : w.rooms[1], inLeft ? 1 : -1]] : [[half, w.rooms[0], 1], [-half, w.rooms[1], -1]];
    const p = (along: number, off: number): [number, number] => [w.ax + dx * along + lx * off, w.az + dz * along + lz * off];
    const [startFace, endFace] = joints[n] as [number, number];
    const [start, end] = [Math.max(startFace, w.outer ? -HAIR : startFace), Math.max(endFace, w.outer ? -HAIR : endFace)];
    const own = (room: number): InsideId => (plan.rooms[room]?.use === 'lift' ? 'lift-wall' : (looks[room]?.wall ?? 'wall-plaster'));
    const [thin, thick] = w.outer ? (inLeft ? [HAIR, OUTER] : [-OUTER, -HAIR]) : [-half, half];
    const holes = openings.map((o) => ({ ...o, from: Math.max(o.from, -start), to: Math.min(o.to, long + end) })).filter((o) => o.to > o.from);
    for (const [off, room, way] of faces) {
      const [from, to] = [-startFace, long + endFace];
      mesh.brush = wall(own(room), base, tall);
      for (const [a, b, low, high] of solidIn(from, to, base, top, holes)) {
        if (way > 0) mesh.wall(...p(a, off), ...p(b, off), low, high, [a, b]);
        else mesh.wall(...p(b, off), ...p(a, off), low, high, [-b, -a]);
      }
    }
    if (w.outer) street(w, line, holes, inLeft ? -1 : 1);

    for (const o of holes) {
      const lining = wall(o.kind === 'door' ? 'frame' : 'wall-plaster', base, tall);
      mesh.brush = lining;
      // Both sides of the opening, and over it. A door at the end of its wall goes on into the next one.
      const goesOn = (at: number): boolean => o.kind === 'door' && (at < 0.02 || at > long - 0.02) && w.outer;
      if (!goesOn(o.from)) mesh.wall(...p(o.from, thin), ...p(o.from, thick), o.low, o.high, [0, thick - thin]);
      if (!goesOn(o.to)) mesh.wall(...p(o.to, thick), ...p(o.to, thin), o.low, o.high, [0, thick - thin]);
      level(o, o.high, -1, CUT.gone, 'frame');
      if (o.kind === 'glass') {
        level(o, o.low, 1, o.low - base >= FOOT ? CUT.gone : CUT.follow, 'frame');
        glazed(o, inLeft ? GLASS : -GLASS);
      }
    }
    // The top of the wall is dark, as that of every wall that is cut. Over an opening there is nothing left when it comes down.
    const low = holes.filter((o) => o.low - base < FOOT);
    const ends = [...new Set([-start, long + end, ...low.flatMap((o) => [o.from, o.to])])].sort((a, b) => a - b);
    for (let i = 1; i < ends.length; i++) {
      const [a, b] = [ends[i - 1] as number, ends[i] as number];
      const over = low.some((o) => o.from < (a + b) / 2 && o.to > (a + b) / 2);
      mesh.brush = flat('stair-side', over ? CUT.gone : CUT.cap);
      quad([p(a, thin), p(b, thin), p(b, thick), p(a, thick)], top, 1);
    }

    function quad(points: [number, number][], y: number, way: 1 | -1): void {
      mesh.face(points.map(([x, z]) => [x, y, z] as const), [0, way, 0], ([x, , z]) => [x / 3, z / 3]);
    }

    function level(o: Opening, y: number, way: 1 | -1, cut: number, tile: InsideId): void {
      mesh.brush = flat(tile, cut);
      quad([p(o.from, thin), p(o.to, thin), p(o.to, thick), p(o.from, thick)], y, way);
    }

    function glazed(o: Opening, off: number): void {
      const bar = (a: number, b: number, y0: number, y1: number): void => mesh.wall(...p(a, off), ...p(b, off), y0, y1, [a, b]);
      mesh.brush = wall('frame', base, tall);
      bar(o.from, o.from + BAR, o.low, o.high);
      bar(o.to - BAR, o.to, o.low, o.high);
      bar(o.from + BAR, o.to - BAR, o.low, o.low + BAR);
      bar(o.from + BAR, o.to - BAR, o.high - BAR, o.high);
      const panes = Math.max(1, Math.round((o.to - o.from) / PANE));
      for (let k = 1; k < panes; k++) {
        const at = o.from + ((o.to - o.from) * k) / panes;
        bar(at - BAR / 2, at + BAR / 2, o.low + BAR, o.high - BAR);
      }
      mesh.brush = wall('pane', base, tall, CUT.follow, SURFACE.cutout);
      bar(o.from + BAR, o.to - BAR, o.low + BAR, o.high - BAR);
    }
  }

  function moving(door: InnerDoor, high: number, w: Wall): void {
    const lift = [door.a, door.b].find((r) => plan.rooms[r]?.use === 'lift');
    if (door.outer === null && lift === undefined) return;
    // A door in a round front lies over two stretches of wall but moves once.
    if (door.outer !== null && leaves.some((l) => l.outer === door.outer)) return;
    const y = base + FLOOR;
    if (door.outer === null) {
      const way = lift === door.a ? 1 : -1;
      leaves.push({ x: door.x, z: door.z, nx: door.nx * way, nz: door.nz * way, y, width: door.width, high: high - y, kind: 'slide', tile: null, box: { from: 4, to: 92, top: 29 }, tint: [255, 255, 255], luck: [0, 0], wall: walls.length, outer: null });
      return;
    }
    const { dx, dz } = lineOf(w);
    const along = (door.x - w.ax) * dx + (door.z - w.az) * dz;
    const seen = outsideOn(pieces, w, 0, 1).find((o) => o.from <= along + 0.05 && o.to >= along - 0.05 && o.piece.brush.door !== 255);
    const tile = seen ? (seen.piece.brush.more[0] as number) : tileIndex('door-single');
    leaves.push({ x: door.x, z: door.z, nx: door.nx, nz: door.nz, y: 0, width: door.width, high: high - base, kind: door.width > 2 ? 'roll' : 'swing', tile, box: leavesOf(SURFACES[tile] as (typeof SURFACES)[number], door.width), tint: seen?.piece.brush.tint ?? [255, 255, 255], luck: [seen?.piece.brush.walls[1] ?? 0, seen?.piece.brush.door ?? 0], wall: walls.length, outer: door.outer });
  }
}

/** A pane without the part where a door is. */
function without(o: Opening, doors: readonly Opening[]): Opening[] {
  let parts = [o];
  for (const d of doors) {
    parts = parts.flatMap((p) => (p.to <= d.from || p.from >= d.to ? [p] : [{ ...p, to: Math.min(p.to, d.from - 0.06) }, { ...p, from: Math.max(p.from, d.to + 0.06) }])).filter((p) => p.to - p.from >= LEAST);
  }
  return parts;
}

/** How much further than its own ends each wall goes, so that corners are closed: less than 0 where it stops short. */
function jointsOf(walls: readonly Wall[]): [start: number, end: number][] {
  const at = new Map<string, number[]>();
  const key = (x: number, z: number): string => `${x},${z}`;
  walls.forEach((w, i) => {
    for (const k of [key(w.ax, w.az), key(w.bx, w.bz)]) at.set(k, [...(at.get(k) ?? []), i]);
  });
  const one = (w: Wall, i: number, x: number, z: number): number => {
    const { dx, dz } = lineOf(w);
    const others = (at.get(key(x, z)) ?? []).filter((k) => k !== i).map((k) => walls[k] as Wall);
    const straight = others.some((o) => {
      const l = lineOf(o);
      return Math.abs(l.dx * dz - l.dz * dx) < 0.01;
    });
    if (!w.outer) {
      const outer = others.find((o) => o.outer);
      if (outer) {
        // It ends at the inner face of the outer wall.
        const l = lineOf(outer);
        return -Math.min(1, (OUTER - 0.01) / Math.max(0.3, Math.abs(l.dx * dz - l.dz * dx)));
      }
      return straight ? 0 : INNER / 2;
    }
    const next = others.find((o) => o.outer);
    if (!next || straight) return 0;
    // Where the inner faces of the two meet.
    const l = lineOf(next);
    const inward = (o: Wall, m: Line): [number, number] => (o.rooms[0] >= 0 ? [m.lx, m.lz] : [-m.lx, -m.lz]);
    const own = lineOf(w);
    const [p, q] = [inward(w, own), inward(next, l)];
    const across = own.dx * l.dz - own.dz * l.dx;
    if (Math.abs(across) < 0.05) return 0;
    const [ox, oz] = [(q[0] - p[0]) * OUTER, (q[1] - p[1]) * OUTER];
    const t = (ox * l.dz - oz * l.dx) / across;
    const out = x === w.bx && z === w.bz ? t : -t;
    return Math.max(-1, Math.min(1, out));
  };
  return walls.map((w, i) => [one(w, i, w.ax, w.az), one(w, i, w.bx, w.bz)]);
}

function floorOf(mesh: MeshBuilder, room: Room, look: RoomLook, plan: FloorPlan, frame: Frame, y: number): void {
  if (room.ring.length < 6) return;
  const rings = [room.ring, ...room.holes];
  // A stair that comes up from below comes up through a hole.
  for (const { core, down } of plan.stairs) {
    const c = frame.cores[core];
    if (!c || !down) continue;
    const hole = corners(c, [c.land, -c.lane, longOf(c), c.lane]);
    const [x, z] = [hole.reduce((s, p) => s + p[0], 0) / 4, hole.reduce((s, p) => s + p[1], 0) / 4];
    if (inside(room.ring, x, z) && !room.holes.some((h) => inside(h, x, z))) rings.push(hole.flat());
  }
  const triangles = fillRings(rings);
  const filled = triangles ? { rings, triangles } : fillArea(rings, Infinity);
  if (!filled) return;
  mesh.brush = flat(room.use === 'lift' ? 'lift-floor' : look.floor);
  mesh.flat(filled.rings, filled.triangles, y);
}

function inside(ring: readonly number[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [az, bz] = [ring[j + 1] as number, ring[i + 1] as number];
    if (az > z !== bz > z && x < (((ring[i] as number) - (ring[j] as number)) * (z - az)) / (bz - az) + (ring[j] as number)) odd = !odd;
  }
  return odd;
}
