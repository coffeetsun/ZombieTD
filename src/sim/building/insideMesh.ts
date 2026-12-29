import { SHARED } from '../../content/homes.ts';
import type { Kind } from '../../content/kinds.ts';
import type { RoomLook } from '../../content/insides.ts';
import { insideIndex, type InsideId, leavesOf, SURFACES, tileIndex } from '../../content/surfaces.ts';
import type { Steps } from '../../core/steps.ts';
import { BEAM, cityColumn, column, COLUMN_LONGEST, columnTint } from '../city/columns.ts';
import { type Brush, CUT, fillArea, fillRings, FLOOR, MeshBuilder, type MeshData, type Point, SURFACE, TILE_METRES } from '../city/mesh.ts';
import { corners, INNER, OUTER, stepsBox } from './cores.ts';
import type { Frame } from './frame.ts';
import type { Placed } from './furnish.ts';
import { looksOf } from './household.ts';
import { isEntrance } from './doors.ts';
import { frontsOf, type Leaf, leafSteps, type ShopFront, shopFronts } from './leaves.ts';
import { drawPits, platformRing } from './metroMesh.ts';
import type { FloorPlan, InnerDoor, Room, Wall } from './plan.ts';
import { type Ramp, RAMP, RAMP_DOOR, riseAt, spotOfRamp } from './ramp.ts';
import type { Storey } from './storeys.ts';
import { balconyGlass, LEAST, type Line, lineOf, type Opening, outsideOn, windowsOn } from './windows.ts';

export { type Opening, windowsOn } from './windows.ts';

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
  /** How many panes slide: two when it is left out. */
  panes?: 1 | 2 | 3;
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
  /** The door of a flat: its picture is one of the inside's. */
  own?: true;
  /** For the door of a lift which core it is. */
  core?: number;
  /** Its place in the plan's doors. */
  door: number;
}

/** The leaf of a door between two rooms. It wears a picture of the furniture's. */
export interface InnerLeaf extends Pick<Leaf, 'look' | 'hinge' | 'rest' | 'into'> {
  x: number;
  z: number;
  /** From its first room into its second. */
  nx: number;
  nz: number;
  y: number;
  width: number;
  high: number;
  /** Number of the wall it is in. */
  wall: number;
  /** Its place in the plan's doors. */
  door: number;
  /** A pane that slides: how far along x and z when it is open, and the middle and the width of the whole front. */
  slides?: { dx: number; dz: number; x: number; z: number; width: number };
}

export interface InsideMesh {
  plan: FloorPlan;
  /** Floors, the inner faces of walls, frames of glass: in tiles of the inside's stack. */
  rooms: Part;
  /** The faces toward the street, worn as the city's own walls are. */
  shell: Part;
  walls: Standing[];
  leaves: Leaves[];
  inner: InnerLeaf[];
  /** How the leaves between the rooms hang, by the plan's doors. */
  hung: readonly Leaf[];
  /** For each room how worn it is, from 0 to 1. */
  wear: number[];
}

/** A door inside is this high, and one for lorries. */
const DOOR_HIGH = 2.1;
/** Metres: a way between two halls that is wider than this has no wall over it. */
const OPEN = 6;
const BAY_HIGH = 2.78;
/** Glass that slides is so high, and there is wall over it. */
const GLASS_HIGH = 2.45;
/** How far a rolled shutter comes down from the top of its opening, and out of the wall on both sides, in metres. */
const [ROLL, ROLL_OUT] = [0.3, 0.1];
/** Floors lie this much over the one that a cut building shows from outside, and nothing but the outer face comes so near to the outline. */
export const HAIR = 0.012;
/** What is left standing of a wall that is cut, in metres. */
export const FOOT = 1;
/** How far in from the face of an outer wall its glass is. */
const GLASS = 0.12;
const BAR = 0.05;
/** So far the lit sides of a column stand before those that the city draws of it. */
const SKIN = 0.015;
/** One bar in the glass for so many metres. */
const PANE = 1.3;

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

/** The same with the marks of its years: `more.x` says how many of them show, and `facts.z` which wall it is, so that no two have the same. */
const worn = (brush: Brush, look: RoomLook | undefined, n: number): Brush => ({ ...brush, more: [Math.round((look?.wear ?? 0) * 255), 0, brush.more[2], brush.more[3]], facts: [brush.facts[0], brush.facts[1], n, 0] });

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

/** The doors of a plan that are in this wall. */
export function doorsOn(plan: FloorPlan, w: Wall, base: number, tall: number, shops?: ReadonlyMap<InnerDoor, ShopFront>, frame?: Pick<Frame, 'doors'>): Opening[] {
  const { dx, dz, long } = lineOf(w);
  return plan.doors.flatMap((door): Opening[] => {
    if ((door.outer !== null) !== w.outer) return [];
    const [px, pz] = [door.x - w.ax, door.z - w.az];
    const along = px * dx + pz * dz;
    if (Math.abs(px * dz - pz * dx) > (w.outer ? 0.3 : 0.05) || Math.abs(door.nx * dx + door.nz * dz) > 0.5) return [];
    const [from, to] = [Math.max(0, along - door.width / 2), Math.min(long, along + door.width / 2)];
    return to - from < 0.05 ? [] : [{ from, to, low: base, high: base + Math.min(isGap(door, frame) ? tall - BEAM : shops?.get(door)?.panes || (door.outer !== null && frame?.doors[door.outer] && isEntrance(frame.doors[door.outer] as Frame['doors'][number])) ? GLASS_HIGH : door.width > OPEN && door.outer === null ? tall : door.width > 1.7 && shops?.has(door) ? BAY_HIGH : door.width > 2 ? BAY_HIGH : DOOR_HIGH, tall - 0.1), kind: 'door', door }];
  });
}

/** Whether it is no door but the space between two columns of a block that stands open. */
const isGap = ({ outer }: Pick<InnerDoor, 'outer'>, frame: Pick<Frame, 'doors'> | undefined): boolean => outer !== null && frame?.doors[outer]?.kind === 'open';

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

/** A floor of a building ready to draw. */
export function* insideSteps(plan: FloorPlan, frame: Frame, storey: Storey, kind: Kind, seed = 1, things: readonly Placed[] = []): Steps<InsideMesh> {
  const { pieces } = frame;
  const { base, height: tall } = storey;
  const top = base + tall;
  const [rooms, shell] = [new Builder(), new Builder()];
  const walls: Standing[] = [];
  const leaves: Leaves[] = [];
  const inner: InnerLeaf[] = [];
  const hung = yield* leafSteps(plan, frame, seed, things);
  const between = new Map(hung.map((l) => [plan.doors[l.door], l]));
  const placeOf = new Map(plan.doors.map((d, i) => [d, i]));
  const shops = new Map(shopFronts(plan, frame, seed).map((f) => [plan.doors[f.door] as InnerDoor, f]));
  yield { done: 0, total: 1 };
  const looks = looksOf(plan, frame, seed, kind);
  // Every home has a door to the corridor or the landing, and it is shut.
  const fronts = frontsOf(plan, frame);
  /** Its outline is columns where it has gaps. */
  const under = plan.floor === 0 && frame.doors.some((d) => d.kind === 'open');
  const paint = pieces[0]?.brush.tint ?? [220, 215, 205];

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
    const doors = doorsOn(plan, w, base, tall, shops, frame);
    const windows = plan.floor < 0 ? [] : w.outer ? (onBalcony(w) ? openAir(line, base, top) : windowsOn(pieces, w, base, top).flatMap((o) => without(o, doors))) : balconyGlass(plan, w).map(({ from, to, low, high }): Opening => ({ from, to, low: base + low, high: base + high, kind: 'glass' }));
    raise(w, line, [...doors, ...windows], n);
    for (const o of doors) if (o.door) {
      if (shops.has(o.door)) front(o, o.door, line, w);
      else moving(o.door, o.high, w);
    }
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
  return { plan, rooms: rooms.done(), shell: shell.done(), walls, leaves, inner, hung, wear: looks.map((l) => l.wear ?? 0) };

  function onBalcony(w: Wall): boolean {
    return w.rooms.some((r) => plan.rooms[r]?.use === 'balcony');
  }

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
      mesh.brush = worn(wall(own(room), base, tall), looks[room], n);
      for (const [a, b, low, high] of solidIn(from, to, base, top, holes)) {
        if (under && w.outer && low === base && b - a <= COLUMN_LONGEST + OUTER) continue;
        if (way > 0) mesh.wall(...p(a, off), ...p(b, off), low, high, [a, b]);
        else mesh.wall(...p(b, off), ...p(a, off), low, high, [-b, -a]);
      }
    }
    if (w.outer) street(w, line, holes, inLeft ? -1 : 1);
    if (under && w.outer) {
      const out = inLeft ? [-lx, -lz] as const : [lx, lz] as const;
      const { street: face } = cityColumn(paint, [0, pieces[0]?.brush.walls[1] ?? 0, 0, base]);
      const inner: Brush = { ...flat('wall-plaster'), tint: columnTint(paint) };
      for (const [a, b, low] of solidIn(0, long, base, top, holes)) {
        if (low !== base || b - a > COLUMN_LONGEST) continue;
        // The street sees one side of it, and the lamps under the block shine on the others.
        column(shell.mesh, p(a, 0), p(b, 0), out, base, top, face ? { street: face } : {});
        column(mesh, p(a, 0), p(b, 0), out, base, top, { inner, top: flat('stair-side', CUT.cap) }, SKIN);
      }
    }

    for (const o of holes) {
      const lining = wall(o.kind === 'door' ? 'frame' : 'wall-plaster', base, tall);
      mesh.brush = lining;
      // Both sides of the opening, and over it. A door at the end of its wall goes on into the next one.
      const goesOn = (at: number): boolean => o.kind === 'door' && (at < 0.02 || at > long - 0.02) && w.outer;
      const gap = o.door !== undefined && isGap(o.door, frame);
      if (!goesOn(o.from) && !gap) mesh.wall(...p(o.from, thin), ...p(o.from, thick), o.low, o.high, [0, thick - thin]);
      if (!goesOn(o.to) && !gap) mesh.wall(...p(o.to, thick), ...p(o.to, thin), o.low, o.high, [0, thick - thin]);
      level(o, o.high, -1, CUT.gone, 'frame');
      if (o.kind === 'air') level(o, o.low, 1, CUT.follow, 'frame');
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

  /** The front of a shop: panes of glass that slide past each other, or a shutter rolled up over it. */
  function front(o: Opening, door: InnerDoor, { dx, dz, lx, lz }: Line, w: Wall): void {
    const { panes } = shops.get(door) as ShopFront;
    const y = base + FLOOR;
    if (panes === 0) {
      const { mesh } = rooms;
      const p = (along: number, off: number): [number, number] => [w.ax + dx * along + lx * off, w.az + dz * along + lz * off];
      const [out, low] = [INNER / 2 + ROLL_OUT, o.high - ROLL];
      mesh.brush = { ...wall('wall-steel', base, tall), more: [0, 0, SURFACE.wall, CUT.gone] };
      mesh.wall(...p(o.from - 0.08, out), ...p(o.to + 0.08, out), low, o.high + 0.12, [0, o.to - o.from]);
      mesh.wall(...p(o.to + 0.08, -out), ...p(o.from - 0.08, -out), low, o.high + 0.12, [0, o.to - o.from]);
      for (const [y1, way] of [[low, -1], [o.high + 0.12, 1]] as const) {
        mesh.brush = flat('frame', CUT.gone);
        mesh.face([p(o.from - 0.08, -out), p(o.to + 0.08, -out), p(o.to + 0.08, out), p(o.from - 0.08, out)].map(([x, z]) => [x, y1, z] as const), [0, way, 0], ([x, , z]) => [x / 3, z / 3]);
      }
      return;
    }
    const wide = door.width / panes;
    for (let k = 0; k < panes; k++) {
      // The outer ones go to their side, and the middle one behind the last.
      const by = panes === 1 ? 0.96 : panes === 2 ? (k === 0 ? -0.96 : 0.96) : k === 0 ? -0.96 : k === 1 ? 1.94 : 0.98;
      const at = (k + 0.5) * wide - door.width / 2;
      const off = (k % 2 === 0 ? 0.03 : -0.03) + (panes === 1 ? INNER / 2 : 0);
      inner.push({
        look: 'pane', hinge: 1, rest: 0, into: [true, true], x: door.x + dx * at + lx * off, z: door.z + dz * at + lz * off, nx: lx, nz: lz, y, width: wide + 0.04, high: o.high - y, wall: walls.length, door: placeOf.get(door) ?? -1,
        slides: { dx: dx * by * wide, dz: dz * by * wide, x: door.x, z: door.z, width: door.width },
      });
    }
  }

  function moving(door: InnerDoor, high: number, w: Wall): void {
    if (isGap(door, frame)) return;
    const own = between.get(door);
    if (own) {
      const { look, hinge, rest, into } = own;
      between.delete(door);
      inner.push({ look, hinge, rest, into, x: door.x, z: door.z, nx: door.nx, nz: door.nz, y: base + FLOOR, width: door.width, high: high - base - FLOOR, wall: walls.length, door: own.door });
      return;
    }
    const lift = [door.a, door.b].find((r) => plan.rooms[r]?.use === 'lift');
    if (door.outer === null && lift === undefined && !fronts.has(door)) return;
    // A door in a round front lies over two stretches of wall but moves once.
    if (door.outer !== null && leaves.some((l) => l.outer === door.outer)) return;
    // What a ramp comes in by stands open.
    if (door.outer === RAMP_DOOR) return;
    const y = base + FLOOR;
    if (door.outer === null && lift === undefined) {
      // It opens into the flat.
      const way = SHARED.has(plan.rooms[door.a]?.use ?? '') ? -1 : 1;
      leaves.push({ x: door.x, z: door.z, nx: door.nx * way, nz: door.nz * way, y, width: door.width, high: high - y, kind: 'swing', tile: insideIndex('door-leaf'), box: { from: 0, to: 29, top: 29 }, tint: [255, 255, 255], luck: [0, 0], wall: walls.length, outer: null, own: true, door: placeOf.get(door) ?? -1 });
      return;
    }
    if (door.outer === null) {
      const way = lift === door.a ? 1 : -1;
      leaves.push({ x: door.x, z: door.z, nx: door.nx * way, nz: door.nz * way, y, width: door.width, high: high - y, kind: 'slide', tile: null, box: { from: 4, to: 92, top: 29 }, tint: [255, 255, 255], luck: [0, 0], wall: walls.length, outer: null, core: plan.rooms[lift as number]?.core ?? -1, door: placeOf.get(door) ?? -1 });
      return;
    }
    const { dx, dz } = lineOf(w);
    const along = (door.x - w.ax) * dx + (door.z - w.az) * dz;
    const seen = outsideOn(pieces, w, 0, 1).find((o) => o.from <= along + 0.05 && o.to >= along - 0.05 && o.piece.brush.door !== 255);
    const tile = seen ? (seen.piece.brush.more[0] as number) : tileIndex('door-single');
    leaves.push({ x: door.x, z: door.z, nx: door.nx, nz: door.nz, y: 0, width: door.width, high: high - base, kind: slidesOut(door, frame) ? 'slide' : door.width > 2 ? 'roll' : 'swing', tile, box: leavesOf(SURFACES[tile] as (typeof SURFACES)[number], door.width), tint: seen?.piece.brush.tint ?? [255, 255, 255], luck: [seen?.piece.brush.walls[1] ?? 0, seen?.piece.brush.door ?? 0], wall: walls.length, outer: door.outer, panes: SURFACES[tile] === 'door-slide-three' ? 3 : door.width > 1 ? 2 : 1, door: placeOf.get(door) ?? -1 });
  }
}

/** Whether a door to the street is glass that slides: every wide way in, and the main doors of houses that many people go into. Those for lorries roll up. */
const slidesOut = (d: Pick<InnerDoor, 'outer' | 'width'>, frame: Pick<Frame, 'doors' | 'kind'>): boolean => {
  const door = d.outer === null ? undefined : frame.doors[d.outer];
  return door !== undefined && (isEntrance(door) || (SLIDES.has(frame.kind) && d.width > 1 && door.kind !== 'bay') || (GLAZED.has(frame.kind) && door.kind === 'shop'));
};
const SLIDES: ReadonlySet<Kind> = new Set<Kind>(['mall', 'station', 'supermarket', 'hospital']);
/** In saves from before the wide ways in these have a door for each shop, which is a pane of their front. */
const GLAZED: ReadonlySet<Kind> = new Set<Kind>(['mall', 'station']);

/** The side of a balcony that is open to the air, over its rail. */
const openAir = ({ long }: Line, base: number, top: number): Opening[] =>
  long < 0.9 ? [] : [{ from: Math.min(0.32, long * 0.2), to: long - Math.min(0.32, long * 0.2), low: base + RAIL, high: Math.min(base + 2.35, top - 0.15), kind: 'air' }];
const RAIL = 1;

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
      // Where it meets a wall that goes on, it ends short of that wall's far face, or its edge would show through there.
      const through = others.some((o, k) => others.some((q, j) => j > k && Math.abs(lineOf(o).dx * lineOf(q).dz - lineOf(o).dz * lineOf(q).dx) < 0.01));
      return straight ? 0 : through ? INNER / 2 - 0.02 : INNER / 2;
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
  if (room.use === 'ramp' && frame.ramp) return slopeOf(mesh, frame.ramp, worn(flat(look.floor), look, 0), y);
  const own = frame.metro && plan.floor === frame.metro.floor && room.use === 'platform-hall' ? frame.metro : null;
  if (own) drawPits(mesh, own, y);
  const rings = own ? [platformRing(own)] : [room.ring, ...room.holes];
  // A stair that comes up from below comes up through a hole.
  for (const { core, down } of plan.stairs) {
    const c = frame.cores[core];
    if (!c || !down) continue;
    const hole = corners(c, stepsBox(c));
    const [x, z] = [hole.reduce((s, p) => s + p[0], 0) / 4, hole.reduce((s, p) => s + p[1], 0) / 4];
    if (inside(room.ring, x, z) && !room.holes.some((h) => inside(h, x, z))) rings.push(hole.flat());
  }
  const triangles = fillRings(rings);
  const filled = triangles ? { rings, triangles } : fillArea(rings, Infinity);
  if (!filled) return;
  mesh.brush = room.use === 'lift' ? flat('lift-floor') : worn(flat(look.floor), look, 0);
  mesh.flat(filled.rings, filled.triangles, y);
}

/** The floor of a ramp: level at the street, down, and level at the deck, with what it stands on. */
function slopeOf(mesh: MeshBuilder, r: Ramp, brush: Brush, y: number): void {
  const half = RAMP.wide / 2;
  // The deck lies as far below the street as the floor of the ramp's room does.
  const highAt = (u: number): number => y * (1 - riseAt(u)) + (FLOOR + HAIR) * riseAt(u);
  const at = (u: number, v: number, high: number): Point => {
    const [x, z] = spotOfRamp(r, u, v);
    return [x, high, z];
  };
  const lift = 0.012;
  /** A strip on it, from one place along it and across it to another. */
  const strip = (u0: number, v0: number, u1: number, v1: number): void => {
    const [p, q] = [highAt(u0) + lift, highAt(u1) + lift];
    mesh.face([at(u0, v0, p), at(u1, v0, q), at(u1, v1, q), at(u0, v1, p)], [0, 1, 0], () => [0.5, 0.5]);
  };
  const stations = [-RAMP_YARD, 0, RAMP.head, RAMP.run - RAMP.foot, RAMP.run];
  for (let i = 1; i < stations.length; i++) {
    const [a, b] = [stations[i - 1] as number, stations[i] as number];
    const [p, q] = [highAt(a), highAt(b)];
    // A piece of the street before it, for who comes up from below.
    mesh.brush = brush;
    mesh.face([at(a, -half, p), at(b, -half, q), at(b, half, q), at(a, half, p)], [0, 1, 0], (_, k) => [(k === 1 || k === 2 ? b : a) / TILE_METRES, (k < 2 ? 0 : RAMP.wide) / TILE_METRES]);
    if (a < 0 || Math.max(p, q) <= y + 1e-6) continue;
    mesh.brush = flat('wall-block');
    for (const way of [1, -1]) {
      const v = (half - 0.09) * way;
      const [nx, nz] = [-r.dz * way, r.dx * way];
      mesh.face([at(a, v, y), at(b, v, y), at(b, v, q), at(a, v, p)], [nx, 0, nz], (c, k) => [(k === 1 || k === 2 ? b : a) / TILE_METRES, -c[1] / TILE_METRES]);
    }
  }
  // Grooves that wheels hold on to, yellow along the walls, and arrows the way down.
  const [from, to] = [RAMP.head, RAMP.run - RAMP.foot];
  mesh.brush = flat('wall-dark');
  for (let u = from + 0.3; u < to - 0.2; u += 0.5) strip(u, -half + 0.45, u + 0.1, half - 0.45);
  mesh.brush = flat('wall-yellow');
  for (const way of [1, -1]) strip(from, way * (half - 0.4), to, way * (half - 0.26));
  for (const u of [from + 3, to - 4.4]) {
    strip(u, -0.09, u + 1.2, 0.09);
    const [p, q] = [highAt(u + 1.2) + lift, highAt(u + 2.1) + lift];
    mesh.face([at(u + 1.2, -0.34, p), at(u + 2.1, 0, q), at(u + 1.2, 0.34, p)], [0, 1, 0], () => [0.5, 0.5]);
  }
}
/** Metres of street that are seen before a ramp from below. */
const RAMP_YARD = 3;

function inside(ring: readonly number[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [az, bz] = [ring[j + 1] as number, ring[i + 1] as number];
    if (az > z !== bz > z && x < (((ring[i] as number) - (ring[j] as number)) * (z - az)) / (bz - az) + (ring[j] as number)) odd = !odd;
  }
  return odd;
}
