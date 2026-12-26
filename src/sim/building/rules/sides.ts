import { isTrade } from '../../../content/units.ts';
import { wingRoom } from '../../../content/wings.ts';
import { type Seg, type Shape, sizeOf } from '../../../core/planar.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import { at, type Box, type Core, INNER, liftBox, longOf, offBox } from '../cores.ts';
import { coresOn, clipLine, cutFloor, type Use } from '../cut.ts';
import type { Door } from '../doors.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import { alongRamp, cornersOf, isOnRamp, type Ramp, RAMP, spotOfRamp } from '../ramp.ts';
import { type Ground, groundOf } from '../room.ts';
import type { Storey } from '../storeys.ts';
import { unitSteps } from './bare.ts';
import { inBox } from './blocks.ts';
import { fitUnits, unitLeads } from './units.ts';

/**
 * Floors that are one hall with a few rooms along its sides, each with a door into it: works, places of worship,
 * libraries, small stations and whatever is no larger than a shed. The rooms lie in groups side by side, right at the
 * outline, and never where a door or a stair needs its floor.
 */

const STOP = { done: 0, total: 1 };
const CELL = 0.5;
/** Metres of floor that stay free behind a door, and to each side of it. */
const KEEP: Readonly<Record<Door['kind'], readonly [deep: number, side: number]>> = { main: [2.6, 0.7], shop: [2.4, 0.5], back: [2, 0.4], bay: [6, 0.8], open: [1.2, 0], ramp: [1.2, 0] };
/** The same before a stair. */
const LANDING = 1.9;
/** Metres: a gap beside rooms that is narrower than this is theirs. */
const NOOK = 2.4;
/** Metres of wall towards the hall that a room has at least. */
const FRONT = 1.5;
/** Of a floor all rooms together take no more than this share. */
const MOST = 0.46;
/** Rooms of a floor are counted from here on, so that none is taken for a home or a shop. */
const CELLS = 5000;
const FAR = 500;
/** Squares that are looked at in one step. */
const MANY = 2000;

export interface Side {
  /** What the rooms are and how large each is meant to be, the most important first: the last are left out where not all fit. */
  rooms: readonly (readonly [use: string, size: number])[];
  /** Where they want to be. */
  near?: 'main' | 'bay' | 'far' | 'stairs';
  /** Metres from the wall into the hall. */
  deep?: readonly [least: number, most: number];
}

export interface HallFloor {
  rule: readonly [name: string, version: number];
  /** What the hall is, and what pieces of the floor are that do not touch it. */
  hall: string;
  other?: string;
  sides: readonly Side[];
  /** A wall across the hall, so much of the way in from the main door, with one wide way through it: what lies beyond is this. */
  split?: { use: string; at: number };
  /** The hall is cut into rooms of about so many square metres that a visit goes round. */
  ring?: number;
  /** The room before every stair, if it is one of its own. */
  landing?: string;
  /** Shop doors that somebody else is behind. */
  let?: ReadonlySet<number>;
  /** The way down for cars, which is a room of its own. */
  ramp?: Ramp | null | undefined;
  /** The share of the floor that rooms may take. */
  most?: number;
}

/** How many squares of a floor lie in a box, asked in one go. */
class Sums {
  private readonly sums: Int32Array;
  private readonly cols: number;
  private readonly rows: number;
  constructor(cols: number, rows: number, has: (c: number, r: number) => boolean) {
    [this.cols, this.rows] = [cols, rows];
    this.sums = new Int32Array((cols + 1) * (rows + 1));
    for (let r = 0; r < rows; r++) {
      let line = 0;
      for (let c = 0; c < cols; c++) {
        if (has(c, r)) line++;
        this.sums[(r + 1) * (cols + 1) + c + 1] = (this.sums[r * (cols + 1) + c + 1] as number) + line;
      }
    }
  }
  in(c0: number, r0: number, c1: number, r1: number): number {
    const [a, b, c, d] = [Math.max(0, c0), Math.max(0, r0), Math.min(this.cols, c1), Math.min(this.rows, r1)];
    if (a >= c || b >= d) return 0;
    const w = this.cols + 1;
    return (this.sums[d * w + c] as number) - (this.sums[b * w + c] as number) - (this.sums[d * w + a] as number) + (this.sums[b * w + a] as number);
  }
}

interface Room {
  use: string;
  /** In the ground's own way of counting. */
  box: Box;
}

/** A floor in squares: what is there, and what nobody may build on. */
class Squares {
  readonly g: Ground;
  readonly cols: number;
  readonly rows: number;
  readonly floor: Uint8Array;
  readonly solid: Uint8Array;
  /** Where people come in, as squares: these must hang together. */
  readonly goals: number[] = [];

  constructor(g: Ground) {
    this.g = g;
    const [u0, v0, u1, v1] = g.box;
    [this.cols, this.rows] = [Math.ceil((u1 - u0) / CELL), Math.ceil((v1 - v0) / CELL)];
    this.floor = new Uint8Array(this.cols * this.rows);
    this.solid = new Uint8Array(this.cols * this.rows);
  }

  /** Looks at every square, some rows at a time. */
  *mark(cores: readonly Core[], doors: readonly Door[], taken: readonly (readonly (readonly [number, number])[])[]): Steps<this> {
    const { g } = this;
    let asked = 0;
    const lifts = cores.map((c) => liftBox(c));
    const kept = doors.map((d) => ({ d, keep: KEEP[d.kind] }));
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      if (++asked % (MANY / 2) === 0) yield STOP;
      const i = r * this.cols + c;
      const [x, z] = this.spot(c, r);
      if (!g.has(x, z)) continue;
      this.floor[i] = 1;
      // 2 can be walked on, 1 cannot.
      if (cores.some((k, n) => offBox(k, [0, -k.lane, longOf(k), k.lane], x, z) < INNER || (lifts[n] && offBox(k, lifts[n] as Box, x, z) < INNER)) || taken.some((b) => inBox(b, x, z))) this.solid[i] = 1;
      else if (cores.some((k, n) => {
        const lift = lifts[n];
        return offBox(k, [-LANDING, Math.min(-k.lane, lift?.[1] ?? 0) - 0.3, 0, Math.max(k.lane, lift?.[3] ?? 0) + 0.3], x, z) <= 0;
      }) || kept.some(({ d, keep: [deep, side] }) => {
        const far = (d.x - x) * d.nx + (d.z - z) * d.nz;
        return far < Math.min(deep, g.size / 14) && far > -1 && Math.abs((z - d.z) * d.nx - (x - d.x) * d.nz) < d.width / 2 + side;
      })) this.solid[i] = 2;
    }
    for (const d of doors) this.goal(d.x - d.nx * 0.9, d.z - d.nz * 0.9);
    for (const c of cores) this.goal(...at(c, -0.7, 0));
    return this;
  }
  /** A room takes its squares, and the floor before its door stays free. Gives back how many square metres it has. */
  taken(b: Box): number {
    const [u0, v0] = this.g.box;
    const col = (u: number): number => Math.min(this.cols, Math.max(0, Math.round((u - u0) / CELL)));
    const row = (v: number): number => Math.min(this.rows, Math.max(0, Math.round((v - v0) / CELL)));
    const out = Math.round(1.3 / CELL);
    const [c0, r0, c1, r1] = [col(b[0]), row(b[1]), col(b[2]), row(b[3])];
    let size = 0;
    for (let r = Math.max(0, r0 - out); r < Math.min(this.rows, r1 + out); r++) for (let c = Math.max(0, c0 - out); c < Math.min(this.cols, c1 + out); c++) {
      const i = r * this.cols + c;
      if (this.floor[i] !== 1) continue;
      if (r >= r0 && r < r1 && c >= c0 && c < c1) {
        this.solid[i] = 1;
        size += CELL * CELL;
      } else if (this.solid[i] === 0) this.solid[i] = 2;
    }
    return size;
  }
  /** Nothing is built there. */
  hold([a, b, c, d]: Box): void {
    const [u0, v0] = this.g.box;
    for (let r = Math.max(0, Math.floor((b - v0) / CELL)); r < Math.min(this.rows, (d - v0) / CELL); r++) for (let k = Math.max(0, Math.floor((a - u0) / CELL)); k < Math.min(this.cols, (c - u0) / CELL); k++) {
      const i = r * this.cols + k;
      if (this.solid[i] === 0) this.solid[i] = 2;
    }
  }
  /** The same for whatever is not a box: it has to stay in one piece with the rest. */
  leave(is: (x: number, z: number) => boolean): void {
    let first = true;
    for (let i = 0; i < this.floor.length; i++) {
      if (this.floor[i] !== 1 || this.solid[i] !== 0 || !is(...this.spot(i % this.cols, Math.floor(i / this.cols)))) continue;
      this.solid[i] = 2;
      if (first) this.goals.push(i);
      first = false;
    }
  }
  /** Whether so much of a box is floor that nobody has yet. */
  isFree(b: Box, share: number): boolean {
    const [u0, v0] = this.g.box;
    let [all, free] = [0, 0];
    for (let u = b[0] + CELL / 2; u < b[2]; u += CELL) for (let v = b[1] + CELL / 2; v < b[3]; v += CELL) {
      const [c, r] = [Math.floor((u - u0) / CELL), Math.floor((v - v0) / CELL)];
      all++;
      if (c >= 0 && r >= 0 && c < this.cols && r < this.rows && this.floor[r * this.cols + c] === 1 && this.solid[r * this.cols + c] !== 1) free++;
    }
    return free >= all * share;
  }
  spot(c: number, r: number): [x: number, z: number] {
    return this.g.fromOwn(this.g.box[0] + (c + 0.5) * CELL, this.g.box[1] + (r + 0.5) * CELL);
  }
  private goal(x: number, z: number): void {
    const [u, v] = this.g.toOwn(x, z);
    const [c, r] = [Math.floor((u - this.g.box[0]) / CELL), Math.floor((v - this.g.box[1]) / CELL)];
    if (c >= 0 && r >= 0 && c < this.cols && r < this.rows && this.floor[r * this.cols + c] === 1) this.goals.push(r * this.cols + c);
  }
}

/** A way to look at a floor from one of its four sides: `t` goes along the side and `q` in from it. */
interface Seen {
  long: number;
  deep: number;
  /** Squares of a kind in a box of `t` and `q`. */
  count(sums: Sums, t0: number, q0: number, t1: number, q1: number): number;
  box(t0: number, t1: number, q: number): Box;
}
function seenFrom(side: 0 | 1 | 2 | 3, s: Squares): Seen {
  const { cols, rows, g: { box: [u0, v0] } } = s;
  const flip = side >= 2;
  const across = side % 2 === 0;
  const [long, deep] = across ? [rows, cols] : [cols, rows];
  return {
    long,
    deep,
    count: (sums, t0, q0, t1, q1) => {
      const [a, b] = flip ? [deep - q1, deep - q0] : [q0, q1];
      return across ? sums.in(a, t0, b, t1) : sums.in(t0, a, t1, b);
    },
    box: (t0, t1, q) => {
      const [a, b] = flip ? [deep - q, FAR * 9] : [-FAR * 9, q];
      const [c0, r0, c1, r1] = across ? [a, t0, b, t1] : [t0, a, t1, b];
      return [u0 + c0 * CELL, v0 + r0 * CELL, u0 + c1 * CELL, v0 + r1 * CELL];
    },
  };
}

interface Found {
  rooms: Room[];
  cost: number;
}

/** Every place for a group of rooms along the sides, each with what is wrong with it. */
function* places(s: Squares, group: Side, uses: Side['rooms'], anchors: Record<NonNullable<Side['near']>, readonly [number, number][]>, share: number, rng: Rng): Steps<Found[]> {
  const { cols, rows, floor, solid, g } = s;
  const free = new Sums(cols, rows, (c, r) => floor[r * cols + c] === 1);
  yield STOP;
  const shut = new Sums(cols, rows, (c, r) => (solid[r * cols + c] as number) > 0);
  yield STOP;
  const walls = new Sums(cols, rows, (c, r) => solid[r * cols + c] === 1);
  yield STOP;
  const out: Found[] = [];
  const total = uses.reduce((n, [, size]) => n + size, 0);
  const [least, most] = group.deep ?? [2.4, Math.max(3.4, Math.min(7, Math.sqrt(total) * 0.8))];
  const extent = Math.hypot(cols, rows) * CELL;
  const near = anchors[group.near ?? 'main'];
  const away = group.near === 'far';
  for (const side of [0, 1, 2, 3] as const) {
    const seen = seenFrom(side, s);
    // Where the outline begins may be a good way in from the box around it.
    for (let q = 4; q < Math.min(seen.deep * 0.7, (most + 12) / CELL); q++) {
      yield STOP;
      const [first, last] = ends(seen, free, q);
      if (last - first < FRONT / CELL) continue;
      const starts = new Set([first, ...Array.from({ length: Math.max(0, Math.floor((last - first) / 3)) }, (_, i) => first + i * 3)]);
      for (const start of [...starts, -1]) {
        // The last one ends where the side does.
        const got = start >= 0 ? line(start) : line(Math.max(first, last - widthOf(first)));
        if (got) out.push(got);
      }

      function widthOf(from: number): number {
        return line(from, true)?.cost ?? 0;
      }
      /** Rooms side by side from `t` on, or, when only `measured`, how long they are in place of what they cost. */
      function line(from: number, measured = false): Found | null {
        let t = from;
        const rooms: { use: string; t0: number; t1: number; size: number }[] = [];
        let cost = 0;
        for (const [use, size] of uses) {
          const facts = wingRoom(use);
          const across = (facts?.across ?? 1.6) + 0.15;
          let t1 = t + Math.ceil(across / CELL);
          while (seen.count(free, t, 0, t1, q) * CELL * CELL < size && t1 - t < 60 && t1 < last) t1++;
          if (t1 > last) return null;
          const area = seen.count(free, t, 0, t1, q) * CELL * CELL;
          const deep = area / ((t1 - t) * CELL);
          if (!measured) {
            if (area < Math.min(size, facts?.size[0] ?? 3) * 0.86 || deep < across - 0.45) return null;
            if (seen.count(shut, t, 0, t1, q) > 0) return null;
            // A way out of it: floor before it that nothing stands on.
            const before = seen.count(free, t, q, t1, q + 2) - seen.count(walls, t, q, t1, q + 2);
            if (before < Math.max(FRONT / CELL, (t1 - t) * 0.6) * 2) return null;
            if (deep < least) cost += (least - deep) * 2;
            if (deep > most) cost += (deep - most) * 2;
            const ratio = Math.max(deep / ((t1 - t) * CELL), ((t1 - t) * CELL) / deep);
            cost += Math.max(0, ratio - 1.8) * 1.5 + (Math.abs(area - size) / size) * 1.5;
          }
          rooms.push({ use, t0: t, t1, size: area });
          t = t1;
        }
        if (measured) return { rooms: [], cost: t - from };
        // What is left at an end is either wide enough to stand in or part of the room there.
        const [head, tail] = [rooms[0] as (typeof rooms)[number], rooms.at(-1) as (typeof rooms)[number]];
        let anchored = 0;
        const [left, right] = [head.t0 - first, last - tail.t1];
        if (left > 0 && left < NOOK / CELL) {
          if (seen.count(shut, first, 0, head.t0, q) > 0) return null;
          head.t0 = first;
        }
        if (right > 0 && right < NOOK / CELL) {
          if (seen.count(shut, tail.t1, 0, last, q) > 0) return null;
          tail.t1 = last;
        }
        if (head.t0 === first) anchored++;
        if (tail.t1 === last) anchored++;
        if (rooms.reduce((n, r) => n + seen.count(free, r.t0, 0, r.t1, q), 0) * CELL * CELL > g.size * share) return null;
        cost += anchored === 2 ? 0 : anchored === 1 ? 0.8 : 3;
        const middle = seen.box(head.t0, tail.t1, q);
        const [mu, mv] = [clamp((middle[0] + middle[2]) / 2, g.box[0], g.box[2]), clamp((middle[1] + middle[3]) / 2, g.box[1], g.box[3])];
        const [x, z] = g.fromOwn(middle[2] - middle[0] > FAR ? (middle[0] < g.box[0] ? middle[2] : middle[0]) : mu, middle[3] - middle[1] > FAR ? (middle[1] < g.box[1] ? middle[3] : middle[1]) : mv);
        if (near.length > 0) cost += (Math.min(...near.map(([a, b]) => Math.hypot(a - x, b - z))) / extent) * (away ? -9 : 9);
        // Beyond the ends of the box around the floor there is nothing: a wall there may lie at a slant.
        const boxes = rooms.map((r): Room => ({ use: r.use, box: seen.box(r.t0 === first && r === head ? -FAR * 9 : r.t0, r.t1 === last && r === tail ? FAR * 9 : r.t1, q) }));
        return { rooms: boxes, cost: cost + rng.next() * 0.6 };
      }
    }
  }
  return out.sort((a, b) => a.cost - b.cost);
}
const clamp = (v: number, least: number, most: number): number => Math.min(most, Math.max(least, v));

/** The first and the last square along a side with floor behind a line. */
function ends(seen: Seen, free: Sums, q: number): [number, number] {
  let [a, b] = [0, seen.long];
  while (a < b && seen.count(free, a, 0, a + 1, q) < 2) a++;
  while (b > a && seen.count(free, b - 1, 0, b, q) < 2) b--;
  return [a, b];
}

/** Whether what is left of the hall hangs together, with all that is needed from it. */
function* whole(s: Squares, rooms: readonly Room[]): Steps<boolean> {
  const { cols, rows, floor, solid, g, goals } = s;
  const open = new Uint8Array(cols * rows);
  let [count, asked] = [0, 0];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (++asked % (MANY * 8) === 0) yield STOP;
    const i = r * cols + c;
    if (floor[i] !== 1 || solid[i] === 1) continue;
    const [u, v] = [g.box[0] + (c + 0.5) * CELL, g.box[1] + (r + 0.5) * CELL];
    if (rooms.some(({ box: b }) => u > b[0] && u < b[2] && v > b[1] && v < b[3])) continue;
    open[i] = 1;
    count++;
  }
  const from = goals.find((i) => open[i] === 1) ?? open.indexOf(1);
  if (from < 0) return false;
  // Two squares side by side are as narrow as somebody goes through.
  const wide = (i: number): boolean => open[i] === 1 && ((open[i + 1] === 1 && open[i + cols] === 1) || (open[i - 1] === 1 && open[i - cols] === 1) || (open[i + 1] === 1 && open[i - cols] === 1) || (open[i - 1] === 1 && open[i + cols] === 1));
  const seen = new Uint8Array(cols * rows);
  const queue = [from];
  seen[from] = 1;
  for (const i of queue) {
    if (++asked % (MANY * 8) === 0) yield STOP;
    const c = i % cols;
    for (const o of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, i - cols, i + cols]) if (o >= 0 && o < open.length && !seen[o] && wide(o)) {
      seen[o] = 1;
      queue.push(o);
    }
  }
  return queue.length > count * 0.94 && goals.every((i) => open[i] === 0 ? solid[i] === 1 : seen[i] === 1);
}

/** Cuts a floor into its hall and the rooms along its sides. */
export function* hallFloor(frame: Frame, storey: Storey, { rule, hall, other = 'stock', sides, split, ring, landing, let: rented = new Set(), ramp, most = MOST }: HallFloor, rng: Rng): Steps<FloorPlan> {
  const cores = coresOn(frame, storey.floor);
  const outside = storey.floor === 0 ? frame.doors : [];
  const boxes = rented.size > 0 && storey.floor === 0 ? yield* unitSteps(frame, storey, cores, { only: (i) => rented.has(i) }) : [];
  const units = yield* fitUnits(frame, storey, boxes, rng.fork('units'));
  const lines: Seg[] = [...units.lines];
  const shapes = [...storey.shapes].sort((a, b) => sizeOf(b) - sizeOf(a));
  const cut: { ground: Ground; rooms: Room[]; use: string; beyond: ((u: number, v: number) => boolean) | null; before: Box[]; round: Round | null }[] = [];
  let left = [...sides];
  for (const [n, shape] of shapes.entries()) {
    const g = groundOf(shape);
    const own = cores.filter((c) => g.has(...at(c, c.land / 2, 0)));
    const doors = outside.filter((d, i) => !rented.has(i) && g.has(d.x - d.nx * 0.45, d.z - d.nz * 0.45));
    const rooms: Room[] = [];
    // Another piece as large as half of the first is a hall like that.
    const isHall = n === 0 || g.size > groundOf(shapes[0] as Shape).size * 0.5;
    const piece: (typeof cut)[number] = { ground: g, rooms, use: isHall ? hall : g.size > 14 && other === 'stock' ? hall : other, beyond: null, before: [], round: null };
    cut.push(piece);
    yield STOP;
    if ((left.length === 0 && !split && !landing && !ring && !ramp) || (n > 0 && !landing)) continue;
    const lane = ramp && g.has(...spotOfRamp(ramp, 1, 0)) ? ramp : null;
    const s = yield* new Squares(g).mark(own, doors, [...boxes.map((u) => u.corner), ...(lane ? [cornersOf(lane)] : [])]);
    if (lane) {
      s.leave((x, z) => { const [u, v] = alongRamp(lane, x, z); return u > RAMP.run - 1 && u < RAMP.run + 6.2 && Math.abs(v) < 3.4; });
      const [a, b, c, d] = cornersOf(lane) as [[number, number], [number, number], [number, number], [number, number]];
      lines.push(...clipLine(shape, ...a, ...b), ...clipLine(shape, ...b, ...c), ...clipLine(shape, ...c, ...d));
    }
    yield STOP;
    const of = (kind: Door['kind']): [number, number][] => doors.filter((d) => d.kind === kind).map((d) => [d.x, d.z]);
    const stairs = own.map((c): [number, number] => at(c, 0, 0));
    if (landing) for (const c of own) {
      const box = landingOf(c, g);
      if (!s.isFree(box, 0.94)) continue;
      piece.before.push(box);
      s.taken(box);
      lines.push(...edgesOf(shape, g, box));
    }
    const main = of('main').length > 0 ? of('main') : [...stairs, ...of('bay'), ...of('shop')].slice(0, 1);
    const anchors = { main, bay: of('bay').length > 0 ? of('bay') : of('back').length > 0 ? of('back') : main, far: main, stairs: stairs.length > 0 ? stairs : main };
    if (ring && n === 0) {
      piece.round = roundOf(g, ring, own, doors);
      for (const [a, b] of piece.round.lines) lines.push(...clipLine(shape, ...g.fromOwn(...a), ...g.fromOwn(...b)));
      for (const [u, v] of piece.round.ways) s.hold([u - 1.3, v - 1.3, u + 1.3, v + 1.3]);
    }
    const line = split && (yield* lineAcross(s, main[0] ?? null, split.at));
    if (line) {
      piece.beyond = line.beyond;
      lines.push(...clipLine(shape, ...g.fromOwn(...line.a), ...g.fromOwn(...line.b)));
    }
    let spent = 0;
    for (const [k, group] of left.entries()) {
      for (let count = group.rooms.length; count > 0; count--) {
        const found = yield* places(s, group, group.rooms.slice(0, count), anchors, most - spent, rng.fork('side', k, count));
        let good: Found | undefined;
        for (const f of found.slice(0, 10)) if (yield* whole(s, [...rooms, ...f.rooms])) {
          good = f;
          break;
        }
        yield STOP;
        if (!good) continue;
        rooms.push(...good.rooms);
        for (const { box: b } of good.rooms) spent += s.taken(b) / g.size;
        yield STOP;
        break;
      }
    }
    left = [];
    for (const { box } of rooms) lines.push(...edgesOf(shape, g, box));
  }
  yield STOP;
  const useAt = (x: number, z: number): Use => {
    const unit = units.at(x, z);
    if (unit) return unit;
    if (ramp && isOnRamp(ramp, x, z)) return { use: 'ramp', name: 'ramp', keep: true };
    for (const [n, { ground: g, rooms, use, beyond, before, round }] of cut.entries()) {
      if (!g.has(x, z)) continue;
      const [u, v] = g.toOwn(x, z);
      const own = rooms.findIndex(({ box: b }) => u > b[0] && u < b[2] && v > b[1] && v < b[3]);
      const at_ = before.findIndex((b) => u > b[0] && u < b[2] && v > b[1] && v < b[3]);
      if (at_ >= 0) return { use: landing as string, name: `landing ${n} ${at_}`, keep: true };
      if (own < 0 && round) return { use, name: `gallery ${round.at(u, v)}`, keep: true };
      return own < 0 ? (split && beyond?.(u, v) ? { use: split.use, name: `beyond ${n}`, keep: true } : { use, name: `hall ${n}`, keep: true }) : { use: (rooms[own] as Room).use, name: `room ${n} ${own}`, home: CELLS + own, entry: true, keep: true };
    }
    return { use: hall, name: 'hall 0', keep: true };
  };
  return yield* cutFloor(frame, storey, { lines, useAt, order: [], leads, widths, ...(ring ? { also: goesRound } : {}) }, ...rule);
}
/** A hall in rooms: where one is, by its place on the way round, and the lines between them. */
interface Round {
  lines: [[number, number], [number, number]][];
  /** Where one goes over into the next. */
  ways: [u: number, v: number][];
  at(u: number, v: number): string;
}
/** Metres across that a floor has at least for rooms on both sides of a wall along its middle, and of every room. */
const [TWICE, ROOM_WIDE] = [13, 5.5];
/** No room of a round is longer than so many times its width, where that can be helped. */
const SLIM = 1.7;
function roundOf(g: Ground, each: number, cores: readonly Core[], doors: readonly Door[]): Round {
  const { box: [u0, v0, u1, v1], size } = g;
  const along = u1 - u0 >= v1 - v0;
  const [long, wide] = along ? [u1 - u0, v1 - v0] : [v1 - v0, u1 - u0];
  const rows = wide >= TWICE && size > each * 1.6 ? 2 : 1;
  const cols = Math.max(rows, Math.min(Math.floor(long / ROOM_WIDE), Math.round(size / each / rows), Math.ceil((long / (wide / rows)) * SLIM)));
  const spot = (t: number, d: number): [number, number] => (along ? [u0 + t, v0 + d] : [u0 + d, v0 + t]);
  // No wall ends at a door, or goes through a stair and the floor before it.
  const kept = [
    ...cores.map((c) => landingOf(c, g, LANDING + 0.5, longOf(c) + 0.3)),
    ...doors.map(({ x, z }): Box => { const [u, v] = g.toOwn(x, z); return [u - 1.4, v - 1.4, u + 1.4, v + 1.4]; }),
  ].map(([a, b, c, d]): Box => (along ? [a - u0, b - v0, c - u0, d - v0] : [b - v0, a - u0, d - v0, c - u0]));
  const clear = (at_: number, k: 0 | 1, reach: number): number => {
    for (let off = 0; off < reach; off += 0.25) for (const o of [at_ + off, at_ - off]) if (!kept.some((b) => o > b[k] && o < b[k + 2 as 2 | 3])) return o;
    return at_;
  };
  const turns = Array.from({ length: cols - 1 }, (_, i) => clear(((i + 1) * long) / cols, 0, (long / cols) * 0.36));
  const middle = clear(wide / 2, 1, wide * 0.2);
  const lines: Round['lines'] = turns.map((t): Round['lines'][number] => [spot(t, -1), spot(t, wide + 1)]);
  if (rows === 2) lines.push([spot(-1, middle), spot(long + 1, middle)]);
  // Beside the middle wall, not at the outer ones, where rooms stand.
  const ways = turns.map((t) => (rows === 2 ? [middle * 0.64, wide - (wide - middle) * 0.64] : [wide / 2]).map((d) => spot(t, d))).flat();
  if (rows === 2) ways.push(spot((turns[0] ?? long) * 0.62, middle), spot(long - (long - (turns.at(-1) ?? 0)) * 0.62, middle));
  return {
    lines,
    ways,
    at: (u, v) => {
      const [t, d] = along ? [u - u0, v - v0] : [v - v0, u - u0];
      const col = turns.filter((o) => t > o).length;
      // There along one side and back along the other.
      return `${rows === 2 && d > middle ? cols * 2 - 1 - col : col} of ${cols * rows}`;
    },
  };
}
/** Whether two rooms follow each other on the way round. */
function goesRound(a: Use, b: Use): boolean {
  const [p, q] = [a, b].map((u) => /^gallery (\d+) of (\d+)$/.exec(u.name ?? ''));
  if (!p || !q) return false;
  const [i, k, n] = [Number(p[1]), Number(q[1]), Number(p[2])];
  return Math.abs(i - k) === 1 || (n > 2 && Math.abs(i - k) === n - 1);
}

/** The walls of a box, as far as the floor goes. */
const edgesOf = (shape: Shape, g: Ground, [a, b, c, d]: Box): Seg[] => ([[[a, b], [c, b]], [[c, b], [c, d]], [[c, d], [a, d]], [[a, d], [a, b]]] as const).flatMap(([p, q]) => {
  const [e, f] = [clampTo(g, p), clampTo(g, q)];
  return Math.hypot(e[0] - f[0], e[1] - f[1]) > 0.1 ? clipLine(shape, ...g.fromOwn(...e), ...g.fromOwn(...f)) : [];
});

/** Metres of a landing that is a room of its own. */
const DEEP = 2.3;
/** The floor before a stair and its lift, in the ground's own way of counting. Stairs lie along one of its ways nearly always. */
function landingOf(c: Core, g: Ground, before = DEEP, into = -INNER / 2): Box {
  const lift = liftBox(c);
  const [v0, v1] = [Math.min(-c.lane, lift?.[1] ?? 0) - INNER / 2, Math.max(c.lane, lift?.[3] ?? 0) + INNER / 2];
  const all = ([[-before, v0], [-before, v1], [into, v0], [into, v1]] as const).map(([u, v]) => g.toOwn(...at(c, u, v)));
  return [Math.min(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[0])), Math.max(...all.map((p) => p[1]))];
}

/** Metres: how deep both parts of a hall want to be, half of the widest way through, and the floor on both sides of that. */
const [SHALLOW, WAY_THROUGH, BEFORE_GATES] = [9, 12.5, 4.6];
/** Square metres. */
const TINY = 60;
/** Where a hall is parted: straight across the way in from the main door, clear of stairs and of everybody's door. */
function* lineAcross(s: Squares, door: readonly [number, number] | null, wish: number): Steps<{ a: [number, number]; b: [number, number]; beyond(u: number, v: number): boolean } | null> {
  const { g, cols, rows, floor, solid } = s;
  const [u0, v0, u1, v1] = g.box;
  const [du, dv] = door ? g.toOwn(...door) : [u0, (v0 + v1) / 2];
  // The door is in a side of the box, or near one: the way in goes from there to the side across.
  const off = [du - u0, dv - v0, u1 - du, v1 - dv];
  let best: { side: 0 | 1 | 2 | 3; k: number; worth: number } | null = null;
  const walls = new Sums(cols, rows, (c, r) => solid[r * cols + c] === 1);
  yield STOP;
  const kept = new Sums(cols, rows, (c, r) => (solid[r * cols + c] as number) > 0);
  yield STOP;
  const free = new Sums(cols, rows, (c, r) => floor[r * cols + c] === 1);
  const whole = free.in(0, 0, cols, rows);
  yield STOP;
  for (const side of [0, 1, 2, 3] as const) {
    const seen = seenFrom(side, s);
    // A long station that one comes into by its side is parted across, but only if there is no better way.
    const aside = (off[side] as number) > Math.min(...off) + 0.5 ? 5 : 0;
    // Both parts of a small house are small.
    const least = g.size < TINY ? 3 : 6;
    for (let k = least; k < seen.deep - least + 1; k++) {
      const before = seen.count(free, 0, 0, seen.long, k) / whole;
      if (before < Math.min(0.25, wish * 0.7) || before > 0.75 || k * CELL < (off[side] as number) + least / 2) continue;
      // Nothing in the band but a wall now and then, and somewhere in it a long clear stretch.
      const band = seen.count(walls, 0, k - 2, seen.long, k + 2);
      const near = seen.count(kept, 0, k - 1, seen.long, k + 1);
      const across = seen.count(free, 0, k - 1, seen.long, k + 1) / 2;
      if (across * CELL < 2.6) continue;
      // How deep the floor is on both sides of it, on the whole.
      const deep = (Math.min(before, 1 - before) * whole * CELL) / across;
      const worth = -Math.abs(before - wish) * 30 - (band / across) * 14 - (near / across) * 3 - aside - Math.max(0, SHALLOW - deep) * 2;
      if (best === null || worth > best.worth) best = { side, k, worth };
    }
    yield STOP;
  }
  if (!best) return null;
  const { side, k } = best;
  const seen = seenFrom(side, s);
  const box = seen.box(0, 0, k);
  const across = side % 2 === 0;
  const line = across ? (side === 0 ? box[2] : box[0]) : side === 1 ? box[3] : box[1];
  // The way through it is in the middle of its longest stretch.
  let [run, end, now] = [0, 0, 0];
  for (let t = 0; t < seen.long; t++) {
    now = seen.count(free, t, k - 1, t + 1, k + 1) === 2 && seen.count(walls, t, k - 1, t + 1, k + 1) === 0 ? now + 1 : 0;
    if (now > run) [run, end] = [now, t + 1];
  }
  const [middle, half] = [(end - run / 2) * CELL, Math.min((run * CELL) / 2, WAY_THROUGH)];
  // Rooms keep clear of it, and of the floor before the way through.
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [at_, along] = across ? [u0 + (c + 0.5) * CELL, (r + 0.5) * CELL] : [v0 + (r + 0.5) * CELL, (c + 0.5) * CELL];
    if (Math.abs(at_ - line) < (Math.abs(along - middle) < half ? BEFORE_GATES : 1.4) && solid[r * cols + c] === 0) solid[r * cols + c] = 2;
  }
  return {
    a: across ? [line, v0 - 1] : [u0 - 1, line],
    b: across ? [line, v1 + 1] : [u1 + 1, line],
    beyond: (u, v) => { const at_ = across ? u : v; return side < 2 ? at_ > line : at_ < line; },
  };
}

/** Not further than a little beyond the box around a floor. */
const clampTo = (g: Ground, [u, v]: readonly [number, number]): [number, number] => [clamp(u, g.box[0] - 1, g.box[2] + 1), clamp(v, g.box[1] - 1, g.box[3] + 1)];

const isRoom = (u: Use): boolean => u.home !== undefined;
const isLanding = (u: Use): boolean => u.name?.startsWith('landing ') ?? false;
/** Every room has its door to the hall; one leads into the next only where there is no other way. */
function leads(from: Use, to: Use): number | null {
  const units = unitLeads(cellFree(from), cellFree(to), 5);
  if (units !== undefined) return units;
  if (from.name?.startsWith('gallery ') && to.name?.startsWith('gallery ')) return goesRound(from, to) ? 1 : 70;
  if (from.use === 'lift') return null;
  if (to.use === 'lift') return from.use === 'core' ? 6 : isRoom(from) ? 45 : 1;
  if (to.use === 'core' || from.use === 'core') {
    const other = to.use === 'core' ? from : to;
    return isRoom(other) ? 40 : isLanding(other) ? 1 : 12;
  }
  return isRoom(from) ? (isRoom(to) ? 60 : 30) : isRoom(to) ? 2 : 1;
}
const cellFree = (u: Use): Use => ((u.home ?? 0) >= CELLS ? { use: u.use, name: u.name } : u);

const WAYS = [2.4, 1.8, 1.2, 0.9] as const;
const PLAIN = [0.9] as const;
const SHOPFRONT = [3.9, 3, 2.4, 1.8, 1.2, 0.9] as const;
const GATES = [24, 18, 12, 9.6, 7.2, 4.8, 3.6, 2.4, 1.2, 0.9] as const;
export function widths(a: Use, b: Use): readonly number[] {
  if ([a, b].some((u) => u.use === 'core' || u.use === 'lift')) return PLAIN;
  // The way through the gates, in whole lanes of 1.2 m.
  if ([a, b].some((u) => u.name?.startsWith('beyond ')) && [a, b].some((u) => u.name?.startsWith('hall '))) return [a, b].some((u) => u.use === 'paid-hall') ? GATES : a.use === b.use ? PLAIN : WAYS;
  if ([a, b].every((u) => u.name?.startsWith('gallery '))) return WAYS;
  // A shop along the hall of a station stands open to it.
  if ([a, b].some((u) => isTrade(u.use)) && [a, b].some((u) => u.name?.startsWith('hall ') || u.name?.startsWith('beyond '))) return SHOPFRONT;
  const [p, q] = [wingRoom(a.use), wingRoom(b.use)];
  if (p?.open || q?.open) return WAYS;
  const wide = Math.max(p?.door ?? 0, q?.door ?? 0);
  return wide > 0 ? [wide, 1.2, 0.9] : PLAIN;
}
