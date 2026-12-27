import { type Piece, pieceOf, stops } from '../../content/furniture.ts';
import type { At, Part, Rows } from '../../content/patterns.ts';
import type { Rng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import { fill, type WalkMap } from '../city/walk.ts';
import { at as inCore, type Core, INNER, isStraight, longOf, OUTER, stepsBox } from './cores.ts';
import { SHOULDER } from './floorWalk.ts';
import { cornersOfPart, type HallPart, inPart, LANE, lanesOf, type Lead } from './halls.ts';
import type { FloorPlan, Room } from './plan.ts';
import { type Ground, groundOf } from './room.ts';
import { type Glass, lineOf } from './windows.ts';

/** Finding places for things along the walls of any room, without shutting off a way through it. */

/** One thing where it stands: its middle, how high over the floor its foot is, and the way its front looks, in radians. */
export interface Placed {
  piece: string;
  x: number;
  z: number;
  y: number;
  turn: number;
  finish: number;
  room: number;
}

/** A box on the floor. (`c`, `s`) is the way its front looks; `hw` is half its width and `hd` half its depth. */
export interface Quad {
  x: number;
  z: number;
  c: number;
  s: number;
  hw: number;
  hd: number;
  y0: number;
  y1: number;
}

/** Nothing comes nearer to the ceiling than this: the floor lies a little over the foot of its storey. */
const CEILING = 0.05;
/** Things may touch, give or take this. */
const TOUCH = 0.006;
/** Nothing stands this near before a door. */
export const BEFORE_DOOR = 0.9;
/** Somebody who opens a cupboard stands on a square this wide. */
export const SQUARE = 0.6;
/** What stands before glass is no higher than this, but for seats and beds. */
export const SILL = 0.9;
const BEFORE_GLASS = 0.6;
/** A person's half width between walls, in centimetres on the walk map. */
const BODY = 30;
const HAIR = 0.008;
/** Metres more to every side of the square before a thing in a rank. */
const WAY = 0.25;
/** Spots in the open that are tried for a set. */
const MIDDLES = 14;
/** Doors wider than this are for vehicles, in metres. */
const BAY = 2.5;
/** So many squares of free floor may be shut off behind things. */
const POCKET = 5;

export const quadOf = (p: Pick<Placed, 'x' | 'z' | 'y' | 'turn'>, { size: [w, d, h] }: Pick<Piece, 'size'>): Quad => ({ x: p.x, z: p.z, c: Math.cos(p.turn), s: Math.sin(p.turn), hw: w / 2, hd: d / 2, y0: p.y, y1: p.y + h });

/** Whether two boxes lie over each other, seen from above, by more than `slack`. */
export function meet(a: Quad, b: Quad, slack = TOUCH): boolean {
  // Asked millions of times in a hall, so no lists here.
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  // Most are nowhere near each other.
  const reach = a.hw + a.hd + b.hw + b.hd;
  if (dx > reach || dx < -reach || dz > reach || dz < -reach) return false;
  const cc = Math.abs(a.c * b.c + a.s * b.s);
  const cs = Math.abs(a.c * b.s - a.s * b.c);
  // Along the front of each, and across it.
  if (Math.abs(dx * a.c + dz * a.s) >= a.hd + b.hd * cc + b.hw * cs - slack) return false;
  if (Math.abs(dz * a.c - dx * a.s) >= a.hw + b.hw * cc + b.hd * cs - slack) return false;
  if (Math.abs(dx * b.c + dz * b.s) >= b.hd + a.hd * cc + a.hw * cs - slack) return false;
  return Math.abs(dz * b.c - dx * b.s) < b.hw + a.hw * cc + a.hd * cs - slack;
}
const over = (a: Quad, b: Quad): boolean => a.y0 < b.y1 - 0.005 && b.y0 < a.y1 - 0.005;

/** The square before a thing, where somebody stands to use it. */
export const squareBefore = (q: Quad): Quad => ({ ...q, x: q.x + q.c * (q.hd + SQUARE / 2), z: q.z + q.s * (q.hd + SQUARE / 2), hw: SQUARE / 2, hd: SQUARE / 2, y0: 0, y1: 2 });

/** A stretch of wall as the room sees it: where it begins, the way along it, and the way out into the room. */
export interface Face {
  x: number;
  z: number;
  ax: number;
  az: number;
  nx: number;
  nz: number;
  long: number;
  outer: boolean;
  glass: { from: number; to: number; low: number }[];
}

/** Where a set is put: a spot on a wall or on the floor, and the way out into the room. */
export interface Origin {
  x: number;
  z: number;
  nx: number;
  nz: number;
}

/** A stretch of a row: how far across the room it lies, where it begins and how many units it has. */
interface Run {
  t: number;
  from: number;
  count: number;
}
/** So many rows side by side that together have the most in them. */
function longest(runs: readonly Run[], most: number): { runs: Run[]; count: number } {
  const lines = [...Map.groupBy(runs, (r) => r.t).values()];
  const sum = (list: readonly Run[]): number => list.reduce((s, r) => s + r.count, 0);
  let best: Run[] = [];
  for (let i = 0; i < Math.max(1, lines.length - most + 1); i++) {
    const own = lines.slice(i, i + most).flat();
    if (sum(own) > sum(best)) best = own;
  }
  return { runs: best, count: sum(best) };
}

/** Boxes by where they are, for asking many times what lies near a spot. */
class Buckets {
  private static readonly CELL = 2;
  private readonly cells = new Map<number, Quad[]>();
  constructor(quads: readonly Quad[]) {
    for (const q of quads) this.each(q, (key) => {
      const list = this.cells.get(key);
      if (list) list.push(q);
      else this.cells.set(key, [q]);
      return false;
    });
  }
  private each(q: Quad, see: (key: number) => boolean): boolean {
    const ex = Math.abs(q.c) * q.hd + Math.abs(q.s) * q.hw;
    const ez = Math.abs(q.s) * q.hd + Math.abs(q.c) * q.hw;
    const c1 = Math.floor((q.x + ex) / Buckets.CELL);
    const r1 = Math.floor((q.z + ez) / Buckets.CELL);
    for (let c = Math.floor((q.x - ex) / Buckets.CELL); c <= c1; c++) for (let r = Math.floor((q.z - ez) / Buckets.CELL); r <= r1; r++) if (see(c * 100_003 + r)) return true;
    return false;
  }
  meets(q: Quad): boolean {
    return this.each(q, (key) => {
      const list = this.cells.get(key);
      if (list) for (const o of list) if (meet(o, q, 0)) return true;
      return false;
    });
  }
}

interface Standing {
  placed: Placed;
  piece: Piece;
  quad: Quad;
  /** It was laid out with the whole hall, and whoever did that knows that one gets to it. */
  laid?: true;
}

export interface Snapshot {
  standing: readonly Standing[];
  stands: readonly Quad[];
  clear: Int16Array;
}
/** Metres: nobody asks how much further away something is than this. */
const SEEN = 9;
/** Metres around a thing within which every square is asked whether it is the nearest. */
const SURE = 1;
/** Metres before a wall at least to whoever comes in at the door that it looks at. */
const ACROSS = 2.2;

export class Fit {
  readonly room: Room;
  /** From the floor to the ceiling, in metres. */
  private readonly tall: number;
  readonly faces: Face[] = [];
  readonly standing: Standing[] = [];
  readonly doorZones: Quad[] = [];
  /** The lanes around a part of a hall: nothing stands in them. */
  private readonly lanes: readonly Quad[];
  /** The door that rows lead away from. */
  private readonly lead: Lead | null;
  private readonly part: HallPart | null;
  /** Behind doors that vehicles come in by, on their middle. */
  private readonly bays: Origin[] = [];
  private readonly ground: Ground;
  private readonly walls: Quad[] = [];
  /** Some things stand no further than so many metres from glass. */
  private readonly light: { pieces: ReadonlySet<string>; metres: number; panes: readonly Glass[] } | null;
  private readonly glass: (Quad & { low: number })[] = [];
  private readonly stands: Quad[] = [];
  /** The floor's walk map around this room alone, with what stands in it. */
  private clear: Int16Array;
  private readonly region: Int16Array;
  private readonly queue: Int32Array;
  private readonly wide: number;
  private readonly high: number;
  private readonly x0: number;
  private readonly z0: number;
  private readonly cell: number;
  private readonly cells: number[] = [];
  /** 1 for each square of the room. */
  private readonly inside: Uint8Array;
  /** How many squares each piece of free floor has, by its number. */
  private readonly sizes: number[] = [0];
  /** Squares that nobody gets to even without furniture. */
  private lost = 0;
  /** Squares that must stay joined, in groups that hang together without furniture. */
  private groups: number[][] = [];

  /** With a `part` it knows only that much of a hall. With `leaves` no thing comes into the way of the leaf of any door. `near` are things that need daylight, and nothing stands in what is to be kept free. */
  constructor(plan: FloorPlan, room: Room, map: WalkMap, cores: readonly Core[], glass: readonly Glass[], tall = Infinity, { part = null, leaves = false, near, keep = [] }: { part?: HallPart | null; leaves?: boolean; keep?: readonly Quad[]; near?: { pieces: ReadonlySet<string>; metres: number } } = {}) {
    // By the windows of the room, or where it has none by those that the floor has.
    const own = near ? glass.filter((g) => g.room === room.id) : [];
    this.light = near && glass.length > 0 ? { ...near, panes: own.length > 0 ? own : glass } : null;
    this.room = room;
    this.tall = tall;
    this.part = part;
    this.lanes = part ? lanesOf(part) : [];
    const rings = [room.ring, ...room.holes];
    this.ground = groundOf(rings);
    this.cell = map.cell;
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    const around = part ? cornersOfPart(part).flat() : room.ring;
    for (let i = 0; i < around.length; i += 2) {
      [x0, z0, x1, z1] = [Math.min(x0, around[i] as number), Math.min(z0, around[i + 1] as number), Math.max(x1, around[i] as number), Math.max(z1, around[i + 1] as number)];
    }
    const [c0, r0] = [Math.max(0, Math.floor((x0 - map.originX) / map.cell) - 1), Math.max(0, Math.floor((z0 - map.originZ) / map.cell) - 1)];
    this.wide = Math.min(map.width, Math.ceil((x1 - map.originX) / map.cell) + 1) - c0;
    this.high = Math.min(map.height, Math.ceil((z1 - map.originZ) / map.cell) + 1) - r0;
    this.x0 = map.originX + c0 * map.cell;
    this.z0 = map.originZ + r0 * map.cell;
    const n = this.wide * this.high;
    this.clear = new Int16Array(n).fill(-100);
    this.region = new Int16Array(n);
    this.queue = new Int32Array(n);
    this.inside = new Uint8Array(n);
    const mark = (i: number): void => {
      const [c, r] = [(i % map.width) - c0, Math.floor(i / map.width) - r0];
      const k = r * this.wide + c;
      this.clear[k] = map.clear[i] as number;
      this.cells.push(k);
      this.inside[k] = 1;
    };
    if (part) {
      for (let r = 0; r < this.high; r++) for (let c = 0; c < this.wide; c++) {
        const [x, z] = [this.x0 + (c + 0.5) * map.cell, this.z0 + (r + 0.5) * map.cell];
        if (inPart(part, x, z) && this.ground.has(x, z)) mark((r + r0) * map.width + c + c0);
      }
    } else fill(map, rings, mark);
    this.layWalls(plan, cores, glass, leaves);
    this.lead = part ? part.lead : (this.doorZones[0] ?? null);
    this.layGoals(plan, cores);
  }

  private layWalls(plan: FloorPlan, cores: readonly Core[], glass: readonly Glass[], leaves: boolean): void {
    const { id } = this.room;
    const whole = this.wholePart();
    interface Raw extends Face {
      off: number;
    }
    const raw: Raw[] = [];
    for (const w of plan.walls) {
      if (w.rooms[0] !== id && w.rooms[1] !== id) continue;
      const { dx, dz, long, lx, lz } = lineOf(w);
      if (long < 0.02) continue;
      if (whole && !meet(whole, { x: (w.ax + w.bx) / 2, z: (w.az + w.bz) / 2, c: lx, s: lz, hw: long / 2 + OUTER, hd: OUTER, y0: 0, y1: 1 }, 0)) continue;
      const [thin, thick] = w.outer ? (w.rooms[0] >= 0 ? [0, OUTER] : [-OUTER, 0]) : [-INNER / 2, INNER / 2];
      const middle = (thin + thick) / 2;
      this.walls.push({ x: (w.ax + w.bx) / 2 + lx * middle, z: (w.az + w.bz) / 2 + lz * middle, c: lx, s: lz, hw: long / 2 + (w.outer ? 0 : INNER / 2), hd: (thick - thin) / 2, y0: -1, y1: 9 });
      for (const [side, way] of [[0, 1], [1, -1]] as const) {
        if (w.rooms[side] !== id) continue;
        const off = w.outer ? OUTER : INNER / 2;
        const [nx, nz] = [lx * way, lz * way];
        // Along it is always the same hand: with the front ahead, `u` grows to the right of who looks out from it.
        const [ax, az] = [-nz, nx];
        const from = ax * dx + az * dz > 0 ? [w.ax, w.az] : [w.bx, w.bz];
        raw.push({ x: (from[0] as number) + nx * off, z: (from[1] as number) + nz * off, ax, az, nx, nz, long, outer: w.outer, glass: [], off });
      }
    }
    // Stretches that go on in one line are one wall.
    raw.sort((a, b) => b.long - a.long);
    const taken = new Set<Raw>();
    for (const f of raw) {
      if (taken.has(f)) continue;
      taken.add(f);
      const face: Face = { ...f };
      for (let more = true; more; ) {
        more = false;
        for (const o of raw) {
          if (taken.has(o) || o.outer !== f.outer || o.nx * f.nx + o.nz * f.nz < 0.99995) continue;
          const [px, pz] = [o.x - face.x, o.z - face.z];
          // Both of its ends: a long one that bends by half a degree ends a hand's breadth beside the line.
          if (Math.abs(px * f.nx + pz * f.nz) > 0.02 || Math.abs((px + o.ax * o.long) * f.nx + (pz + o.az * o.long) * f.nz) > 0.02) continue;
          const t = px * f.ax + pz * f.az;
          if (Math.abs(t - face.long) < 0.03) face.long = t + o.long;
          else if (Math.abs(t + o.long) < 0.03) [face.x, face.z, face.long] = [face.x + f.ax * t, face.z + f.az * t, face.long - t];
          else continue;
          taken.add(o);
          more = true;
        }
      }
      const own = this.inOwn(face);
      if (own) this.faces.push(own);
    }
    for (const g of glass) {
      if (g.room !== id) continue;
      if (whole && !meet(whole, { x: (g.ax + g.bx) / 2, z: (g.az + g.bz) / 2, c: 1, s: 0, hw: 0.4, hd: 0.4, y0: 0, y1: 1 }, 0)) continue;
      const wall = plan.walls[g.wall];
      const way = wall && wall.rooms[0] === id ? 1 : -1;
      const line = wall && lineOf(wall);
      const face = this.faces.find((f) => {
        // Two walls may lie back to back where the map's outline doubles over.
        if (line && (f.nx * line.lx + f.nz * line.lz) * way < 0.9) return false;
        const [px, pz] = [(g.ax + g.bx) / 2 - f.x, (g.az + g.bz) / 2 - f.z];
        const t = px * f.ax + pz * f.az;
        // Only a piece of the pane may be before a part of a hall.
        const more = whole ? Math.hypot(g.bx - g.ax, g.bz - g.az) / 2 : 0;
        return Math.abs(px * f.nx + pz * f.nz + (f.outer ? OUTER : INNER / 2)) < 0.05 && t > -more && t < f.long + more;
      });
      if (!face) continue;
      const along = [(g.ax - face.x) * face.ax + (g.az - face.z) * face.az, (g.bx - face.x) * face.ax + (g.bz - face.z) * face.az];
      const [from, to] = [Math.min(...along), Math.max(...along)];
      face.glass.push({ from, to, low: g.low });
      const t = (from + to) / 2;
      this.glass.push({ x: face.x + face.ax * t + (face.nx * BEFORE_GLASS) / 2, z: face.z + face.az * t + (face.nz * BEFORE_GLASS) / 2, c: face.nx, s: face.nz, hw: (to - from) / 2, hd: BEFORE_GLASS / 2, y0: g.low, y1: g.high, low: g.low });
    }
    for (const d of plan.doors) {
      if (d.a !== id && d.b !== id) continue;
      const way = d.a === id ? -1 : 1;
      if (d.outer !== null && d.width > BAY) this.bays.push({ x: d.x, z: d.z, nx: d.nx * way, nz: d.nz * way });
      // A wide leaf sweeps further than that.
      const off = (d.outer !== null ? OUTER : INNER / 2) + (leaves && d.outer === null && d.width < BAY / 2 ? Math.max(BEFORE_DOOR, d.width + 0.06) : BEFORE_DOOR);
      const zone: Quad = { x: d.x + (d.nx * way * off) / 2, z: d.z + (d.nz * way * off) / 2, c: d.nx * way, s: d.nz * way, hw: d.width / 2 + 0.04, hd: off / 2, y0: 0, y1: 2.12 };
      if (!whole || meet(whole, zone, 0)) this.doorZones.push(zone);
    }
    for (const core of cores) {
      if (!this.ground.has(...inCore(core, core.land / 2, 0))) continue;
      const block = (u0: number, u1: number, over: number): Quad => {
        const [x, z] = inCore(core, (u0 + u1) / 2, 0);
        return { x, z, c: Math.cos(core.turn), s: Math.sin(core.turn), hw: core.lane + 0.06 + over, hd: (u1 - u0) / 2, y0: 0, y1: 2.6 };
      };
      this.walls.push(block(core.land - 0.02, stepsBox(core)[2] + 0.05, 0));
      // Whoever comes off a stair needs the floor before it.
      this.doorZones.push(block(-0.75, core.land, 0));
      if (isStraight(core)) this.doorZones.push(block(stepsBox(core)[2], longOf(core) + 0.75, 0));
    }
    this.doorZones.push(...keep);
    this.trimmed();
  }

  /** The part of a hall that this is about, with the walls right beside it. Null for a whole room. */
  private wholePart(): Quad | null {
    if (!this.part) return null;
    const { turn, box: [u0, v0, u1, v1] } = this.part;
    const [c, s, u, v] = [Math.cos(turn), Math.sin(turn), (u0 + u1) / 2, (v0 + v1) / 2];
    return { x: u * c - v * s, z: u * s + v * c, c, s, hd: (u1 - u0) / 2 + 0.4, hw: (v1 - v0) / 2 + 0.4, y0: 0, y1: 1 };
  }

  /** As much of a wall as lies in the part, between its lanes. */
  private inOwn(f: Face): Face | null {
    if (!this.part) return f;
    const { turn, box, lanes } = this.part;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const [low, high] = [[box[0] + (lanes[0] ? LANE : -1), box[1] + (lanes[1] ? LANE : -1)], [box[2] - (lanes[2] ? LANE : -1), box[3] - (lanes[3] ? LANE : -1)]] as const;
    const at = [f.x * c + f.z * s, f.z * c - f.x * s];
    const way = [f.ax * c + f.az * s, f.az * c - f.ax * s];
    let [from, to] = [0, f.long];
    for (const i of [0, 1] as const) {
      const [p, d] = [at[i] as number, way[i] as number];
      if (Math.abs(d) < 1e-9) {
        if (p < low[i] || p > high[i]) return null;
        continue;
      }
      const ends = [(low[i] - p) / d, (high[i] - p) / d];
      [from, to] = [Math.max(from, Math.min(...ends)), Math.min(to, Math.max(...ends))];
    }
    return to - from < 0.3 ? null : { ...f, x: f.x + f.ax * from, z: f.z + f.az * from, long: to - from };
  }

  /** Faces without what other walls take from their ends. */
  private trimmed(): void {
    for (const f of this.faces) {
      const shut = (t: number): boolean => {
        const probe: Quad = { x: f.x + f.ax * t + f.nx * 0.05, z: f.z + f.az * t + f.nz * 0.05, c: f.nx, s: f.nz, hw: 0.01, hd: 0.03, y0: 0, y1: 2 };
        return this.walls.some((w) => meet(w, probe, 0));
      };
      let [from, to] = [0, f.long];
      while (from < to && from < 1.2 && shut(from)) from += 0.015;
      while (to > from && f.long - to < 1.2 && shut(to)) to -= 0.015;
      f.x += f.ax * from;
      f.z += f.az * from;
      f.long = Math.max(0, to - from);
      for (const g of f.glass) [g.from, g.to] = [g.from - from, g.to - from];
    }
    this.faces.sort((a, b) => b.long - a.long);
  }

  private layGoals(plan: FloorPlan, cores: readonly Core[]): void {
    this.label();
    const goals: number[] = [];
    const add = (x: number, z: number): void => {
      const k = this.near(x, z, 0.55);
      if (k >= 0) goals.push(k);
    };
    for (const d of plan.doors) {
      if (d.a !== this.room.id && d.b !== this.room.id) continue;
      const way = d.a === this.room.id ? -1 : 1;
      const off = d.outer !== null ? OUTER + 0.35 : 0.42;
      if (this.part && !inPart(this.part, d.x + d.nx * way * off, d.z + d.nz * way * off)) continue;
      add(d.x + d.nx * way * off, d.z + d.nz * way * off);
    }
    for (const c of cores) if (this.ground.has(...inCore(c, c.land / 2, 0))) {
      add(...inCore(c, -0.2, 0));
      if (isStraight(c) && c.from < plan.floor) add(...inCore(c, longOf(c) + 0.2, 0));
    }
    // Whoever comes along a lane goes on along it, and gets from there to every door of this part.
    for (const k of this.lanes.length > 0 ? this.cells : []) {
      if ((this.region[k] as number) <= 0) continue;
      const [x, z] = [this.x0 + ((k % this.wide) + 0.5) * this.cell, this.z0 + (Math.floor(k / this.wide) + 0.5) * this.cell];
      if (this.lanes.some((q) => Math.abs((x - q.x) * q.c + (z - q.z) * q.s) < q.hd - 0.3 && Math.abs((z - q.z) * q.c - (x - q.x) * q.s) < q.hw)) goals.push(k);
    }
    this.groups = [...Map.groupBy(goals, (k) => this.region[k] as number).values()];
    if (this.groups.length === 0) {
      // Nobody gets in, or only through a gap the map does not show. Its largest piece of floor will do.
      const sizes = Map.groupBy(this.cells.filter((k) => (this.region[k] as number) > 0), (k) => this.region[k] as number);
      const [most] = [...sizes.values()].sort((a, b) => b.length - a.length);
      if (most) this.groups = [[most[0] as number]];
    }
    this.lost = this.unreached(new Set(this.groups.map((g) => this.region[g[0] as number] as number)));
  }

  /** Takes over what was laid out through the whole hall: `own` stands here, and `others` right beside this part. The walk map has it all already. */
  adopt(own: readonly Placed[], others: readonly Placed[]): void {
    for (const placed of own) {
      const piece = pieceOf(placed.piece);
      this.standing.push({ placed, piece, quad: quadOf(placed, piece), laid: true });
    }
    // Whoever uses them stands before them, so that stays free, with space to get there.
    for (const placed of [...own, ...others]) {
      const piece = pieceOf(placed.piece);
      if (!piece.stand || placed.y >= 1.2) continue;
      const before = squareBefore(quadOf(placed, piece));
      this.stands.push({ ...before, x: before.x + before.c * WAY, z: before.z + before.s * WAY, hw: before.hw + WAY, hd: before.hd + WAY });
    }
    for (const placed of others) if (!pieceOf(placed.piece).flat) this.walls.push(quadOf(placed, pieceOf(placed.piece)));
  }

  private squareOf(x: number, z: number): number {
    const [c, r] = [Math.floor((x - this.x0) / this.cell), Math.floor((z - this.z0) / this.cell)];
    return c < 0 || r < 0 || c >= this.wide || r >= this.high ? -1 : r * this.wide + c;
  }

  /** The free square nearest to a spot, or -1. With `reached` it has to be one that can be walked to. */
  private near(x: number, z: number, within: number): number {
    let [best, off] = [-1, within];
    const n = Math.ceil(within / this.cell);
    for (let dr = -n; dr <= n; dr++) {
      for (let dc = -n; dc <= n; dc++) {
        const k = this.squareOf(x + dc * this.cell, z + dr * this.cell);
        if (k < 0 || (this.region[k] as number) <= 0) continue;
        const [px, pz] = [this.x0 + ((k % this.wide) + 0.5) * this.cell, this.z0 + (Math.floor(k / this.wide) + 0.5) * this.cell];
        const far = Math.hypot(px - x, pz - z);
        if (far < off) [best, off] = [k, far];
      }
    }
    return best;
  }

  /** Numbers the pieces of free floor from 1. */
  private label(): void {
    const { region, clear, queue, wide, high } = this;
    region.fill(0);
    let name = 0;
    for (const seed of this.cells) {
      if (region[seed] !== 0 || (clear[seed] as number) < BODY) continue;
      name++;
      region[seed] = name;
      queue[0] = seed;
      let tail = 1;
      for (let head = 0; head < tail; head++) {
        const k = queue[head] as number;
        const c = k % wide;
        for (const next of [c > 0 ? k - 1 : -1, c < wide - 1 ? k + 1 : -1, k - wide, k + wide]) {
          if (next < 0 || next >= wide * high || region[next] !== 0 || (clear[next] as number) < BODY) continue;
          region[next] = name;
          queue[tail++] = next;
        }
      }
      this.sizes[name] = tail;
    }
    this.sizes.length = name + 1;
  }

  /** Whether everybody still gets everywhere, and to everything that is used. */
  private walks(): boolean {
    this.label();
    const reached = new Set<number>();
    for (const group of this.groups) {
      const name = this.region[group[0] as number] as number;
      if (name === 0 || group.some((k) => this.region[k] !== name)) return false;
      reached.add(name);
    }
    // No large corner is shut off.
    if (this.unreached(reached) > this.lost + POCKET) return false;
    return this.standing.every(({ piece, quad, laid }) => {
      if (laid || !piece.stand || quad.y0 > 1.2) return true;
      if (piece.stand === 'front') return this.standsIn(squareBefore(quad), reached);
      return this.sides(quad).some((q) => this.standsIn(q, reached) && !this.walls.some((w) => meet(w, q, 0.03)) && !this.standing.some((o) => stops(o.piece, o.quad.y0) && meet(o.quad, q, 0.02)));
    });
  }

  private unreached(reached: ReadonlySet<number>): number {
    return this.sizes.reduce((s, n, name) => s + (name > 0 && !reached.has(name) ? n : 0), 0);
  }

  /** Squares along all sides of a thing. */
  private sides(q: Quad): Quad[] {
    const out: Quad[] = [];
    for (const [c, s, hw, hd] of [[q.c, q.s, q.hw, q.hd], [-q.c, -q.s, q.hw, q.hd], [-q.s, q.c, q.hd, q.hw], [q.s, -q.c, q.hd, q.hw]] as const) {
      const n = Math.max(1, Math.ceil((hw * 2 - SQUARE) / 0.35) + 1);
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0 : -(hw - SQUARE / 2) + ((hw * 2 - SQUARE) * i) / (n - 1);
        out.push({ x: q.x + c * (hd + SQUARE / 2) - s * t, z: q.z + s * (hd + SQUARE / 2) + c * t, c, s, hw: SQUARE / 2, hd: SQUARE / 2, y0: 0, y1: 2 });
      }
    }
    return out;
  }

  private standsIn(q: Quad, reached: ReadonlySet<number>): boolean {
    const n = Math.ceil((SQUARE * 0.71) / this.cell);
    for (let dr = -n; dr <= n; dr++) {
      for (let dc = -n; dc <= n; dc++) {
        const k = this.squareOf(q.x + dc * this.cell, q.z + dr * this.cell);
        if (k < 0 || !reached.has(this.region[k] as number)) continue;
        const [px, pz] = [this.x0 + ((k % this.wide) + 0.5) * this.cell - q.x, this.z0 + (Math.floor(k / this.wide) + 0.5) * this.cell - q.z];
        // Well inside it, and not on its edge.
        if (Math.abs(px * q.c + pz * q.s) <= q.hd - 0.045 && Math.abs(pz * q.c - px * q.s) <= q.hw - 0.02) return true;
      }
    }
    return false;
  }

  /** A hair less than there is, so that no way is open here that the floor's own map has shut. */
  private write(q: Quad): void {
    const { clear, wide, high, cell } = this;
    const reach = 0.4;
    const [ex, ez] = [Math.abs(q.c) * q.hd + Math.abs(q.s) * q.hw + reach, Math.abs(q.s) * q.hd + Math.abs(q.c) * q.hw + reach];
    const [c0, c1] = [Math.max(0, Math.floor((q.x - ex - this.x0) / cell)), Math.min(wide - 1, Math.floor((q.x + ex - this.x0) / cell))];
    const [r0, r1] = [Math.max(0, Math.floor((q.z - ez - this.z0) / cell)), Math.min(high - 1, Math.floor((q.z + ez - this.z0) / cell))];
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const [px, pz] = [this.x0 + (c + 0.5) * cell - q.x, this.z0 + (r + 0.5) * cell - q.z];
        const [ou, ov] = [Math.abs(px * q.c + pz * q.s) - q.hd, Math.abs(pz * q.c - px * q.s) - q.hw];
        const cm = Math.floor(((ou > 0 && ov > 0 ? Math.hypot(ou, ov) : Math.max(ou, ov)) + SHOULDER) * 100 - HAIR);
        const k = r * wide + c;
        if (cm < (clear[k] as number)) clear[k] = cm;
      }
    }
  }

  snapshot(): Snapshot {
    return { standing: [...this.standing], stands: [...this.stands], clear: this.clear.slice() };
  }
  restore(s: Snapshot): void {
    this.standing.splice(0, Infinity, ...s.standing);
    this.stands.splice(0, Infinity, ...s.stands);
    this.clear.set(s.clear);
  }

  /** Whether one thing can be there, apart from whether people still get past. */
  private free(piece: Piece, q: Quad): boolean {
    const flat = piece.flat === true;
    if (q.y1 > this.tall - CEILING) return false;
    if (!this.ground.has(q.x, q.z) || this.walls.some((w) => meet(w, q))) return false;
    if (!flat && this.doorZones.some((d) => q.y0 < d.y1 && meet(d, q, 0.01))) return false;
    if (this.part && (!inPart(this.part, q.x, q.z) || (!flat && this.lanes.some((d) => q.y0 < d.y1 && meet(d, q, 0.01))))) return false;
    if (!flat && !piece.drape && !piece.show && !(piece.is === 'bed' || piece.is === 'seat') && this.glass.some((g) => q.y1 > Math.max(SILL, g.low) + 0.005 && q.y0 < g.y1 && meet(g, q))) return false;
    const { apart } = piece;
    if (apart && this.standing.some((o) => o.piece.apart && meet(o.quad, { ...q, hw: q.hw + apart }))) return false;
    for (const o of this.standing) {
      // Rugs lie under everything but each other.
      if (flat || o.piece.flat ? flat && o.piece.flat && q.y1 < 0.05 === o.quad.y1 < 0.05 && meet(o.quad, q) : over(o.quad, q) && meet(o.quad, q)) return false;
    }
    const blocks = stops(piece, q.y0);
    if (blocks && this.stands.some((s) => meet(s, q))) return false;
    if (piece.stand === 'front' && q.y0 < 1.2) {
      const before = squareBefore(q);
      if (this.walls.some((w) => meet(w, before, 0.03)) || this.standing.some((o) => stops(o.piece, o.quad.y0) && meet(o.quad, before))) return false;
    }
    return true;
  }

  /** Whether glass is near enough to work by. */
  private isLit(x: number, z: number): boolean {
    const { panes, metres } = this.light as NonNullable<typeof this.light>;
    for (const { ax, az, bx, bz } of panes) {
      const [dx, dz] = [bx - ax, bz - az];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) <= metres) return true;
    }
    return false;
  }

  /** Puts a set at a spot. Null when what it cannot do without does not fit, or shuts a way. `all` of it at first, then half of what it is as good without, then none of that. Else what was put there. */
  put(parts: readonly Part[], o: Origin, mirror: 1 | -1, finish: (piece: Piece) => number, all: 0 | 1 | 2 = 2, ask = true): Placed[] | null {
    const turn = Math.atan2(o.nz, o.nx);
    const before = this.snapshot();
    const out: Placed[] = [];
    let blocks = false;
    let nth = 0;
    for (const part of parts) {
      if (part.may && (all === 0 || (all === 1 && nth++ % 2 === 1))) continue;
      const piece = pieceOf(part.piece);
      const u = part.u * mirror;
      const v = part.v + HAIR;
      const quarter = part.turn % 2 === 1 ? part.turn * mirror : part.turn;
      const placed: Placed = {
        piece: part.piece,
        x: o.x + o.nx * v - o.nz * u,
        z: o.z + o.nz * v + o.nx * u,
        y: part.y ?? piece.hangs ?? 0,
        turn: turn + (quarter * Math.PI) / 2,
        finish: finish(piece),
        room: this.room.id,
      };
      const quad = quadOf(placed, piece);
      if (!this.free(piece, quad) || (this.light?.pieces.has(part.piece) && !this.isLit(quad.x, quad.z))) {
        if (part.may) continue;
        this.restore(before);
        return null;
      }
      this.standing.push({ placed, piece, quad });
      if (piece.stand === 'front' && quad.y0 < 1.2) this.stands.push(squareBefore(quad));
      if (stops(piece, quad.y0)) {
        this.write(quad);
        blocks = true;
      }
      out.push(placed);
    }
    if (out.length === 0) return null;
    if (!ask || (!blocks && !out.some((p) => pieceOf(p.piece).stand))) return out;
    if (this.walks()) return out;
    this.restore(before);
    // Around a table every other chair leaves space to get to it.
    const some = parts.filter((p) => p.may).length;
    return some === 0 || all === 0 ? null : this.put(parts, o, mirror, finish, all === 2 && some > 3 ? 1 : 0);
  }

  /** The spots worth trying for a set, the best first. `from` is where the set before it stands. `everywhere` leaves nothing out. */
  spots(place: At, parts: readonly Part[], mirror: 1 | -1, rng: Rng, from: Origin | null, everywhere = false): Origin[] {
    if (place === 'middle') {
      // The set's own middle comes to lie there.
      const ends = parts.filter((p) => !pieceOf(p.piece).flat).flatMap((p) => [p.v - pieceOf(p.piece).size[1] / 2, p.v + pieceOf(p.piece).size[1] / 2]);
      const back = ends.length > 0 ? (Math.min(...ends) + Math.max(...ends)) / 2 : 0;
      return this.middles(rng).map((o) => ({ ...o, x: o.x - o.nx * back, z: o.z - o.nz * back }));
    }
    // Straight behind the door, or a little aside or further in where something is in the way.
    if (place === 'bay') return [0, 0.35, 0.8].flatMap((far) => [0, 0.2, -0.2, 0.45, -0.45, 0.75, -0.75].flatMap((side) => this.bays.map((b): Origin => ({ x: b.x + b.nx * far - b.nz * side, z: b.z + b.nz * far + b.nx * side, nx: b.nx, nz: b.nz }))));
    const must = parts.filter((p) => !p.may);
    const reach = (list: readonly Part[]): [number, number] => {
      let [a, b] = [Infinity, -Infinity];
      for (const p of list) {
        const [w, d] = pieceOf(p.piece).size;
        const half = p.turn % 2 === 1 ? d / 2 : w / 2;
        [a, b] = [Math.min(a, p.u * mirror - half), Math.max(b, p.u * mirror + half)];
      }
      return [a, b];
    };
    const [least, whole] = [reach(must), reach(parts.filter((p) => !pieceOf(p.piece).flat))];
    const out: { o: Origin; cost: number }[] = [];
    const door = this.doorZones[0];
    for (const f of this.faces) {
      if (f.long < 0.3 || (place === 'end' && this.ahead(f) < this.longest * 0.75)) continue;
      const add = (t: number, cost: number): void => {
        if (t + least[0] < -0.02 || t + least[1] > f.long + 0.02) return;
        const o = { x: f.x + f.ax * t, z: f.z + f.az * t, nx: f.nx, nz: f.nz };
        let more = 0;
        const [a, b] = [t + whole[0], t + whole[1]];
        if (a < -0.02 || b > f.long + 0.02) more += 1.2;
        const seen = f.glass.some((g) => g.from < b - 0.1 && g.to > a + 0.1);
        if ((place === 'blank' || place === 'head' || place === 'end') && seen) more += 4;
        if (place === 'head') more += 7 * (1 - this.ahead(f) / this.longest);
        if (place === 'glass' && !seen) more += 4;
        if (place === 'facing' && from) {
          // Right across from it, at a good distance.
          const [dx, dz] = [o.x - from.x, o.z - from.z];
          const [ahead, aside] = [dx * from.nx + dz * from.nz, Math.abs(dz * from.nx - dx * from.nz)];
          more += (f.nx * from.nx + f.nz * from.nz < -0.7 ? 0 : 3) + aside * 1.5 + (ahead < 1.6 ? 4 : Math.max(0, ahead - 5) * 0.4);
        }
        if (place === 'across' && door) {
          const [dx, dz] = [door.x - o.x, door.z - o.z];
          more += (dx * f.nx + dz * f.nz > ACROSS ? 0 : 8) + Math.abs(dz * f.nx - dx * f.nz) * 0.4;
        }
        if (place === 'door' && door) more += Math.hypot(o.x - door.x, o.z - door.z);
        out.push({ o, cost: cost + more + rng.next() * 0.9 });
      };
      const free = f.long - (least[1] - least[0]);
      const corner = place === 'corner' ? 0 : place === 'blank' ? 0.6 : 0.5;
      for (const inset of [0, 0.17, 0.4, 0.66]) {
        const away = inset * (place === 'corner' ? 2.5 : 1);
        if (inset > free + 0.02) break;
        add(-whole[0] + inset, corner + away);
        add(f.long - whole[1] - inset, corner + away);
        if (whole[0] !== least[0]) add(-least[0] + inset, corner + 0.9 + away);
        if (whole[1] !== least[1]) add(f.long - least[1] - inset, corner + 0.9 + away);
      }
      const middle = place === 'corner' ? 2.5 : 0.3;
      add((f.long - least[0] - least[1]) / 2, middle);
      for (let i = 0; i < Math.min(4, Math.floor(free / 0.7)); i++) add(-least[0] + free * rng.next(), middle + 0.7);
      if (everywhere) for (let t = 0; t <= free; t += 0.12) add(-least[0] + t, 1);
      for (const g of f.glass) add((g.from + g.to) / 2, place === 'glass' ? 0 : middle + 1);
      // Right beside what stands there already.
      for (const { quad, piece } of this.standing) {
        if (piece.flat || quad.y0 > 0.3) continue;
        const [dx, dz] = [quad.x - f.x, quad.z - f.z];
        if (Math.abs(dx * f.nx + dz * f.nz) > 1.3) continue;
        const t = dx * f.ax + dz * f.az;
        const half = Math.abs(quad.c * f.nx + quad.s * f.nz) > 0.7 ? quad.hw : quad.hd;
        add(t + half - least[0] + 0.02, 0.8);
        add(t - half - least[1] - 0.02, 0.8);
      }
    }
    return out.sort((a, b) => a.cost - b.cost)
      .slice(0, everywhere ? 400 : 40).map((s) => s.o);
  }

  /**
   * Fills the open floor with rows. Every row lies along the walls of the room, whole aisles from the next and from
   * everything else, and one that shuts a way is taken out again. Gives back how many units stand.
   */
  *rows({ units, aisle, end = aisle, front = 0, gap = 11, most = Infinity, lie = 'in', sign, only = Infinity, face, between = 0.004 }: Rows, rng: Rng, finish: (piece: Piece) => number, before: Origin | null = null): Steps<number> {
    const { ground: g } = this;
    let [half, deep] = [0, 0];
    for (const p of units.flat()) {
      const [w, d] = pieceOf(p.piece).size;
      const [along, across] = p.turn % 2 === 1 ? [d / 2, w / 2] : [w / 2, d / 2];
      [half, deep] = [Math.max(half, Math.abs(p.u) + along), Math.max(deep, Math.abs(p.v) + across)];
    }
    const wide = half * 2 + between;
    const to = face ? before : null;
    const door = this.lead;
    const [u0, v0, u1, v1] = this.part?.box ?? g.box;
    // 0 is along the room's own first way, 1 across it.
    const inward = door && Math.abs(door.c * Math.cos(g.turn) + door.s * Math.sin(g.turn)) < 0.7 ? 1 : 0;
    // All parts of a hall lie one way.
    const wish = to ? (Math.abs(to.nx * Math.cos(g.turn) + to.nz * Math.sin(g.turn)) > 0.7 ? 1 : 0) : (lie === 'long' && !this.part) || !door ? (u1 - u0 >= v1 - v0 ? 0 : 1) : lie === 'in' || this.part ? inward : 1 - inward;
    const spot = (way: 0 | 1, s: number, t: number): [number, number] => g.fromOwn(...(way === 0 ? ([s, t] as const) : ([t, s] as const)));
    const turn = (way: 0 | 1): number => g.turn + (way === 0 ? 0 : Math.PI / 2);
    const inWay = new Buckets([...this.walls, ...this.standing.filter((o) => stops(o.piece, o.quad.y0)).map((o) => o.quad)]);
    /** For each way of lying: the way of the room's own line through it, and a slice of a row, with its aisles and with only a little before a door. */
    const slices = ([0, 1] as const).map((way) => {
      const [c, d] = [Math.cos(turn(way)), Math.sin(turn(way))];
      const slice: Quad = { x: 0, z: 0, c: -d, s: c, hw: 0.06, hd: deep + aisle - 0.06, y0: 0, y1: 2 };
      return { slice, short: { ...slice, hd: deep + 0.35 } };
    });
    const [gc, gs] = [Math.cos(g.turn), Math.sin(g.turn)];
    /** Whether a slice of a row could be here with its aisles on both sides. */
    const clear = (way: 0 | 1, s: number, t: number): boolean => {
      // As `spot` says it, without making a list of it.
      const u = way === 0 ? s : t;
      const v = way === 0 ? t : s;
      const x = u * gc - v * gs;
      const z = u * gs + v * gc;
      // By its squares: walls are asked about below.
      const k = this.squareOf(x, z);
      if (k < 0 || this.inside[k] === 0) return false;
      if (to && (x - to.x) * to.nx + (z - to.z) * to.nz < front + deep) return false;
      if (!to && front > 0 && door && (x - door.x) * door.c + (z - door.z) * door.s + door.hd < front) return false;
      const { slice, short } = slices[way] as (typeof slices)[number];
      slice.x = short.x = x;
      slice.z = short.z = z;
      if (inWay.meets(slice)) return false;
      for (const o of this.doorZones) if (meet(o, short, 0)) return false;
      for (const o of this.lanes) if (meet(o, short, 0)) return false;
      return true;
    };
    /** What a row leaves free at an end: hardly anything where a lane is. */
    const ends = (way: 0 | 1, s: number, t: number): number => {
      if (this.lanes.length === 0) return end;
      const [x, z] = spot(way, s, t);
      const here: Quad = { x, z, c: 1, s: 0, hw: 0.02, hd: 0.02, y0: 0, y1: 1 };
      return this.lanes.some((o) => meet(o, here, 0)) ? 0.12 : end;
    };
    const lay = (way: 0 | 1, phase: number): { runs: Run[]; count: number } => {
      const [s0, s1, t0, t1] = way === 0 ? [u0, u1, v0, v1] : [v0, v1, u0, u1];
      const runs: Run[] = [];
      let count = 0;
      for (let t = t0 + deep + 0.3 + phase; t < t1 - deep && runs.length < 60; t += deep * 2 + aisle) {
        let from: number | null = null;
        for (let s = s0 + 0.1; s <= s1 + 0.12; s += 0.12) {
          const ok = s < s1 && clear(way, s, t);
          if (ok && from === null) from = s;
          if (ok || from === null) continue;
          let [a, b] = [from + ends(way, from - 0.2, t), s - 0.12 - ends(way, s + 0.08, t)];
          from = null;
          // A long row is broken by a way through, once or more.
          const parts = Math.max(1, Math.ceil((b - a) / gap));
          const each = (b - a - (parts - 1) * aisle) / parts;
          for (let k = 0; k < parts; k++, a += each + aisle) {
            const n = Math.floor((each + between) / wide + 1e-6);
            if (n < 1) continue;
            // All rows end on the same lines, so that they stand in rank.
            b = a + each;
            runs.push({ t, from: a + (each + between - n * wide) / 2, count: n });
            count += n;
          }
        }
      }
      return { runs, count };
    };
    let best: { way: 0 | 1; runs: Run[]; worth: number } | null = null;
    for (const way of (to ? [wish] : [wish, 1 - wish]) as (0 | 1)[]) {
      for (let phase = 0; phase < deep * 2 + aisle; phase += 0.24) {
        yield { done: 0, total: 1 };
        const all = lay(way, phase);
        const { runs, count } = most === Infinity ? all : longest(all.runs, most);
        const worth = count * (way !== wish ? 1 : this.part ? 4 : 1.5) - runs.length * 0.05;
        if (count > 0 && (best === null || worth > best.worth + 1e-6)) best = { way, runs, worth };
      }
    }
    if (!best) return 0;
    const { way, runs } = best;
    // Whoever sits in a row looks against its front.
    const side = to && to.nx * -Math.sin(turn(way)) + to.nz * Math.cos(turn(way)) < 0 ? -1 : 1;
    const [nx, nz] = [-Math.sin(turn(way)) * side, Math.cos(turn(way)) * side];
    // All of them first, and one after the other only if together they shut a way.
    const bare = this.snapshot();
    for (const all of [true, false]) {
      let stand = 0;
      let row = 0;
      const luck = rng.fork('rows', Number(all));
      for (const { t, from, count: whole } of runs) {
        const count = Math.min(whole, only - stand);
        if (count < 1) break;
        const start = all ? bare : this.snapshot();
        let [put, kind, left] = [0, luck.int(0, units.length - 1), luck.int(2, 4)];
        for (let k = 0; k < count; k++) {
          // The same goods for a few metres, then the next.
          if (left-- <= 0) [kind, left] = [kind + 1, luck.int(1, 3)];
          const [x, z] = spot(way, from + (k + 0.5) * wide, t);
          if (this.put(units[kind % units.length] as readonly Part[], { x, z, nx, nz }, 1, finish, 2, false)) put++;
        }
        yield { done: 0, total: 1 };
        if (put === 0) continue;
        if (!all && !this.walks()) {
          this.restore(start);
          continue;
        }
        stand += put;
        row++;
        // One board over each end, across the row.
        if (sign) for (const [s, out] of [[from + 0.5, -1], [from + count * wide - 0.5, 1]] as const) {
          const [x, z] = spot(way, s, t);
          this.put([{ piece: sign, u: 0, v: 0, turn: 0 }], { x, z, nx: Math.cos(turn(way)) * out, nz: Math.sin(turn(way)) * out }, 1, () => (row - 1) % 9, 2, false);
        }
      }
      if (!all || this.walks()) return stand;
      this.restore(bare);
    }
    return 0;
  }

  /** Spots in the open, those with the most space around them first, lying as the walls do. */
  private middles(rng: Rng): Origin[] {
    const [c, s] = [Math.cos(this.ground.turn), Math.sin(this.ground.turn)];
    const quarter = rng.next() < 0.5;
    const off = this.farFrom();
    // The best so far, the best of all first: there are thousands of squares, and this is asked for every set.
    const best: { k: number; way: boolean; clear: number }[] = [];
    for (const k of this.cells) {
      if ((this.clear[k] as number) < 25 || (k % this.wide) % 2 !== Math.floor(k / this.wide) % 2) continue;
      const far = off[k] as number;
      for (let n = 0; n < 2; n++) {
        const clear = far + rng.next() * 0.25 - (n === 0 ? 0 : 0.1);
        if (best.length === MIDDLES && clear <= (best[MIDDLES - 1] as (typeof best)[number]).clear) continue;
        let i = best.length;
        while (i > 0 && (best[i - 1] as (typeof best)[number]).clear < clear) i--;
        best.splice(i, 0, { k, way: n === 0 ? quarter : !quarter, clear });
        if (best.length > MIDDLES) best.pop();
      }
    }
    return best.map(({ k, way }) => ({ x: this.x0 + ((k % this.wide) + 0.5) * this.cell, z: this.z0 + (Math.floor(k / this.wide) + 0.5) * this.cell, nx: way ? c : -s, nz: way ? s : c }));
  }

  /** Metres from squares to the nearest wall, door or thing, and which things that knows. */
  private off: { fixed: Float64Array; all: Float64Array; known: Standing[] } | null = null;
  /** For every second square of the room. What was put down since the last time is all that has to be looked at. */
  private farFrom(): Float64Array {
    const { standing } = this;
    const each = (see: (k: number, x: number, z: number) => void): void => {
      for (const k of this.cells) if ((k % this.wide) % 2 === Math.floor(k / this.wide) % 2) see(k, this.x0 + ((k % this.wide) + 0.5) * this.cell, this.z0 + (Math.floor(k / this.wide) + 0.5) * this.cell);
    };
    if (!this.off) {
      // Outside the room nothing is ever nearer: its walls are.
      const fixed = new Float64Array(this.wide * this.high).fill(-Infinity);
      // Of a long hall this is one part: most of its walls are nowhere near.
      const [x1, z1] = [this.x0 + this.wide * this.cell, this.z0 + this.high * this.cell];
      const near = [...this.walls, ...this.doorZones, ...this.lanes].filter((q) => {
        const reach = Math.hypot(q.hd, q.hw) + SEEN;
        return q.x > this.x0 - reach && q.x < x1 + reach && q.z > this.z0 - reach && q.z < z1 + reach;
      });
      each((k, x, z) => (fixed[k] = away(near, x, z, SEEN)));
      this.off = { fixed, all: fixed.slice(), known: [] };
    }
    const { fixed, all, known } = this.off;
    // Something was taken away again: from the beginning.
    if (known.length > standing.length || known.some((o, i) => o !== standing[i])) {
      all.set(fixed);
      known.length = 0;
    }
    const more = standing.slice(known.length).filter((o) => stops(o.piece, o.quad.y0)).map((o) => o.quad);
    for (const q of more) this.nearer(all, q);
    known.push(...standing.slice(known.length));
    return all;
  }

  /** Takes one more thing into account, in rings around it: where a whole ring is nearer to something else, so is all beyond it. */
  private nearer(all: Float64Array, q: Quad): void {
    const { wide, high, cell, x0, z0 } = this;
    const [mi, mj] = [Math.floor((q.x - x0) / cell), Math.floor((q.z - z0) / cell)];
    const own = Math.ceil((Math.hypot(q.hd, q.hw) + SURE) / cell);
    const last = own + Math.ceil(SEEN / cell);
    for (let r = 0; r <= last; r++) {
      let nearer = false;
      for (let j = Math.max(0, mj - r); j <= Math.min(high - 1, mj + r); j++) {
        const step = j === mj - r || j === mj + r ? 1 : Math.max(1, r * 2);
        for (let i = mi - r; i <= mi + r; i += step) {
          if (i < 0 || i >= wide || i % 2 !== j % 2) continue;
          const k = j * wide + i;
          const was = all[k] as number;
          const px = x0 + (i + 0.5) * cell - q.x;
          const pz = z0 + (j + 0.5) * cell - q.z;
          const ou = Math.abs(px * q.c + pz * q.s) - q.hd;
          const ov = Math.abs(pz * q.c - px * q.s) - q.hw;
          const off = ou > 0 && ov > 0 ? Math.hypot(ou, ov) : Math.max(ou, ov);
          if (off >= was) continue;
          all[k] = off;
          nearer = true;
        }
      }
      if (!nearer && r > own) return;
    }
  }

  atDoor(x: number, z: number): boolean {
    const here: Quad = { x, z, c: 1, s: 0, hw: 0.2, hd: 0.2, y0: 0, y1: 1 };
    return this.doorZones.some((d) => meet(d, here));
  }

  /** The spot on the wall right behind a thing, or beside it when its side stands to the wall. Null in the open. */
  behind(p: Placed): Origin | null {
    const q = quadOf(p, pieceOf(p.piece));
    for (const f of this.faces) {
      const [px, pz] = [p.x - f.x, p.z - f.z];
      const t = px * f.ax + pz * f.az;
      const half = Math.abs(q.c * f.nx + q.s * f.nz) * q.hd + Math.abs(q.s * f.nx - q.c * f.nz) * q.hw;
      if (t > 0 && t < f.long && px * f.nx + pz * f.nz - half < 0.06) return { x: f.x + f.ax * t, z: f.z + f.az * t, nx: f.nx, nz: f.nz };
    }
    return null;
  }

  /** Square metres of floor that this is about. */
  get area(): number {
    return this.part ? this.cells.length * this.cell * this.cell : this.room.area;
  }

  /** Metres of room before a wall, and before the one that has the most. */
  private ahead(f: Pick<Face, 'nx' | 'nz'>): number {
    const [u0, v0, u1, v1] = this.part?.box ?? this.ground.box;
    const along = Math.abs(f.nx * Math.cos(this.ground.turn) + f.nz * Math.sin(this.ground.turn));
    return along > 0.7 ? u1 - u0 : v1 - v0;
  }
  private get longest(): number {
    const [u0, v0, u1, v1] = this.part?.box ?? this.ground.box;
    return Math.max(u1 - u0, v1 - v0);
  }

  /** Any spot of the floor where one can stand. */
  somewhere(rng: Rng): Origin {
    const k = rng.pick(this.cells);
    const turn = rng.next() * Math.PI * 2;
    return { x: this.x0 + ((k % this.wide) + 0.5) * this.cell, z: this.z0 + (Math.floor(k / this.wide) + 0.5) * this.cell, nx: Math.cos(turn), nz: Math.sin(turn) };
  }
}

/** Metres to the nearest of these, or `least` when none is that near. */
function away(quads: readonly Quad[], x: number, z: number, least: number): number {
  let near = least;
  for (const q of quads) {
    const px = x - q.x;
    const pz = z - q.z;
    const ou = Math.abs(px * q.c + pz * q.s) - q.hd;
    const ov = Math.abs(pz * q.c - px * q.s) - q.hw;
    const off = ou > 0 && ov > 0 ? Math.hypot(ou, ov) : Math.max(ou, ov);
    if (off < near) near = off;
  }
  return near;
}
