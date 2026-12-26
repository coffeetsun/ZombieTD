import { pieceOf } from '../../content/furniture.ts';
import type { Rng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import type { WalkMap } from '../city/walk.ts';
import { at as inCore, type Core } from './cores.ts';
import { meet, type Placed, type Quad, quadOf } from './fit.ts';
import type { FloorPlan, Room } from './plan.ts';
import { wallsAs, zonesOf } from './ranks.ts';
import { groundOf } from './room.ts';

/**
 * A parking deck: lanes with bays at right angles on both sides of them, joined at their ends into one way round. A
 * bay is there only where a car can get to it from the way in, and nothing else stands in it.
 */

const STOP = { done: 0, total: 1 };
/** Metres: a bay, and a lane that a car turns out of one into. */
export const BAY = { wide: 2.5, deep: 5 } as const;
export const LANE = 6;
const MODULE = BAY.deep * 2 + LANE;
/** Lanes are joined after so many metres. */
const BLOCK = 45;
/** Columns stand between bays, one after so many of them, in a gap so wide that it takes nothing from the bays beside it, and so far behind the lane. */
const [COLUMN_EACH, COLUMN_GAP, COLUMN_IN] = [3, 0.6, 0.95];
/** Decks of the first version of their rule have bay beside bay: whoever stood on one finds it as it was. */
const GAPS_SINCE = 2;
/** Centimetres on the walk map: the floor right at a wall, and where a car drives. */
const [AT_WALL, DRIVES] = [7, 85];
/** Bays that the ramp to the next deck takes, and how many a deck has at least before it gets one. */
const [RAMP, RAMP_FROM] = [5, 14];
/** The share of bays with a car on the ground, and how much fewer there are on every deck further off. */
const [FULL, LESS, FEWEST] = [0.7, 0.1, 0.12];
const CARS = ['car-saloon', 'car-saloon', 'car-hatch', 'car-hatch', 'car-boxy', 'car-tall', 'car-tall', 'car-van'] as const;

interface Bay {
  /** The middle of it, and the way out of it into its lane. */
  x: number;
  z: number;
  c: number;
  s: number;
  row: number;
  nth: number;
}
interface Lay {
  bays: Bay[];
  /** Middles of the lanes, for arrows and lamps: a spot, the way along it, and its length. */
  lanes: { x: number; z: number; c: number; s: number; long: number }[];
  worth: number;
}

export function* deckOf(plan: FloorPlan, room: Room, map: WalkMap, cores: readonly Core[], rng: Rng, { last }: { last: boolean }): Steps<Placed[]> {
  const g = groundOf([room.ring, ...room.holes]);
  const zones = zonesOf(plan, room, cores, { front: 2.2, bay: 6.6, inner: 1.5 });
  const clearAt = (x: number, z: number): number => {
    const [c, r] = [Math.floor((x - map.originX) / map.cell), Math.floor((z - map.originZ) / map.cell)];
    return c < 0 || r < 0 || c >= map.width || r >= map.height ? -100 : (map.clear[r * map.width + c] as number);
  };
  /** Whether a box is free floor from one end to the other. */
  const free = (q: Quad): boolean => {
    const [nw, nd] = [Math.ceil((q.hw * 2) / 0.6), Math.ceil((q.hd * 2) / 0.6)];
    for (let i = 0; i <= nw; i++) for (let j = 0; j <= nd; j++) {
      const [a, b] = [-q.hw + (q.hw * 2 * i) / nw, -q.hd + (q.hd * 2 * j) / nd];
      const x = q.x + q.c * b - q.s * a;
      const z = q.z + q.s * b + q.c * a;
      if (clearAt(x, z) < AT_WALL || !g.has(x, z)) return false;
    }
    return true;
  };
  const gap = plan.version >= GAPS_SINCE ? COLUMN_GAP : 0;
  // Cars come in from the street, or off the ramp.
  const isRamp = (id: number): boolean => plan.rooms[id]?.use === 'ramp';
  const wayIn = plan.doors.find((d) => (d.outer !== null || isRamp(d.a) || isRamp(d.b)) && d.width > BAY.wide && (d.a === room.id || d.b === room.id));
  const [u0, v0, u1, v1] = g.box;
  let best: Lay = { bays: [], lanes: [], worth: 0 };
  for (const along of [true, false]) {
    const [t0, t1, d0, d1] = along ? [u0, u1, v0, v1] : [v0, v1, u0, u1];
    const spot = (t: number, d: number): [number, number] => (along ? g.fromOwn(t, d) : g.fromOwn(d, t));
    // Which way `d` and `t` grow.
    const [ox, oz] = spot(0, 0);
    const [dx, dz] = spot(0, 1).map((v, i) => v - (i === 0 ? ox : oz)) as [number, number];
    const [tx, tz] = spot(1, 0).map((v, i) => v - (i === 0 ? ox : oz)) as [number, number];
    const gate = wayIn && g.toOwn(wayIn.x, wayIn.z);
    const door = gate && { t: along ? gate[0] : gate[1], d: along ? gate[1] : gate[0], ahead: Math.abs(wayIn.nx * tx + wayIn.nz * tz) > 0.7 };
    const step = Math.max(0.5, (d1 - d0) / 90);
    const phases = Math.ceil(MODULE / step);
    for (let phase = 0; phase < phases; phase++) {
      yield STOP;
      const lay: Lay = { bays: [], lanes: [], worth: 0 };
      const middles: number[] = [];
      for (let m = d0 - MODULE + phase * step + MODULE / 2; m < d1 + BAY.deep; m += MODULE) middles.push(m);
      // One lane alone needs no way round.
      const inside = middles.filter((m) => m > d0 + LANE / 2 && m < d1 - LANE / 2);
      if (inside.length === 0) continue;
      const joined = inside.length > 1;
      const middle = (t0 + t1) / 2;
      const ends = joined ? LANE + 0.35 : 0.32;
      const [from, to] = [t0 + ends, t1 - ends];
      const isCross = (t: number): boolean => joined && to - from > BLOCK * 1.4 && Math.abs((((t - middle) % BLOCK) + BLOCK) % BLOCK - BLOCK / 2) > BLOCK / 2 - LANE / 2;
      // Three bays, a column, three bays: `offOf` is where the nth begins.
      const offOf = (k: number): number => k * BAY.wide + Math.floor(k / COLUMN_EACH) * gap;
      let count = Math.floor((to - from) / BAY.wide);
      while (count > 0 && offOf(count - 1) + BAY.wide > to - from) count--;
      const start = from + (to - from - (count > 0 ? offOf(count - 1) + BAY.wide : 0)) / 2;
      let row = 0;
      for (const lane of inside) {
        let any = 0;
        for (const side of [-1, 1]) {
          row++;
          for (let k = 0; k < count; k++) {
            const t = start + offOf(k) + BAY.wide / 2;
            if (isCross(t - BAY.wide / 2 + 0.1) || isCross(t + BAY.wide / 2 - 0.1)) continue;
            const [x, z] = spot(t, lane + side * (LANE / 2 + BAY.deep / 2));
            const [c, s] = [-dx * side, -dz * side];
            const q: Quad = { x, z, c, s, hw: BAY.wide / 2 - 0.04, hd: BAY.deep / 2 - 0.04, y0: 0, y1: 2 };
            if (zones.some((o) => meet(o, q, 0)) || !free(q)) continue;
            // All of the lane before it.
            const out = (BAY.deep + LANE) / 2;
            if (!free({ ...q, x: x + c * out, z: z + s * out, hd: LANE / 2 - 0.35 })) continue;
            lay.bays.push({ x, z, c, s, row, nth: k });
            any++;
          }
        }
        if (any > 0) {
          const [x, z] = spot(middle, lane);
          lay.lanes.push({ x, z, c: tx, s: tz, long: t1 - t0 });
        }
      }
      lay.worth = lay.bays.length;
      // Whoever drives in is on a lane at once.
      if (door?.ahead && inside.some((m) => Math.abs(m - door.d) < 1.4)) lay.worth *= 1.12;
      if (lay.worth > best.worth) best = lay;
    }
  }
  if (best.bays.length === 0) return [];
  // The corner of a wall may reach in between two of the spots that were asked for.
  const walls = wallsAs(plan, room);
  const whole = best.bays.filter((b) => !walls.some((w) => meet(w.q, { x: b.x, z: b.z, c: b.c, s: b.s, hw: BAY.wide / 2, hd: BAY.deep / 2, y0: 0, y1: 2 }, -0.02)));
  yield STOP;
  const bays = yield* reached(whole, map, wayIn ? { x: wayIn.x - wayIn.nx * 3, z: wayIn.z - wayIn.nz * 3 } : null, clearAt);
  yield STOP;
  const out: Placed[] = [];
  const put = (piece: string, x: number, z: number, c: number, s: number, finish = 0, y = 0): void => void out.push({ piece, x, z, y, turn: Math.atan2(s, c), finish, room: room.id });
  const taken = new Set<Bay>();
  // The way up lies in a row of bays, as near to a stair as there are so many side by side.
  const first = cores[0];
  // Where a real one comes down from the street there is no other.
  if (bays.length >= RAMP_FROM && !plan.rooms.some((r) => r.use === 'ramp')) {
    const runs = bays.flatMap((b): Bay[][] => {
      const run = Array.from({ length: RAMP }, (_, i) => bays.find((o) => o.row === b.row && o.nth === b.nth + i));
      return run.every((o) => o !== undefined) ? [run as Bay[]] : [];
    });
    const far = (run: readonly Bay[]): number => {
      const m = run[RAMP >> 1] as Bay;
      const [x, z] = first ? inCore(first, 0, 0) : [bays[0]?.x ?? 0, bays[0]?.z ?? 0];
      return Math.hypot(m.x - x, m.z - z);
    };
    const run = runs.sort((a, b) => far(a) - far(b))[0];
    if (run) {
      const m = run[RAMP >> 1] as Bay;
      for (const b of run) taken.add(b);
      put(last ? 'ramp-end' : 'ramp-car', m.x, m.z, m.c, m.s);
    }
    yield STOP;
  }
  const share = Math.max(FEWEST, FULL - LESS * Math.abs(plan.floor));
  let number = plan.floor * 100;
  if (number < 0) number = -number;
  for (const b of bays) {
    if (taken.has(b)) continue;
    number++;
    put('bay-lines', b.x, b.z, b.c, b.s);
    // Its number lies at the mouth of it, to be read from the lane.
    const text = String(number);
    [...text].forEach((figure, i) => {
      const off = (i - (text.length - 1) / 2) * 0.3;
      put('figure-floor', b.x + b.c * 2.15 - b.s * off, b.z + b.s * 2.15 + b.c * off, b.c, b.s, Number(figure));
    });
    const luck = rng.fork('bay', b.row, b.nth);
    if (luck.next() < share) {
      const car = luck.pick(CARS);
      const nose = luck.next() < 0.62 ? -1 : 1;
      const [aside, ahead] = [(luck.next() - 0.5) * 0.22, (luck.next() - 0.5) * 0.3 - 0.12];
      put(car, b.x + b.c * ahead - b.s * aside, b.z + b.s * ahead + b.c * aside, b.c * nose, b.s * nose, luck.int(0, pieceOf(car).finishes.length - 1));
    }
  }
  yield STOP;
  // Columns between bays, in the gap after every third: never in one, and none in a lane.
  const has = new Set(bays.filter((b) => !taken.has(b)).map((b) => `${b.row} ${b.nth}`));
  for (const b of bays) {
    if (taken.has(b) || b.nth % COLUMN_EACH !== 0 || !has.has(`${b.row} ${b.nth - 1}`)) continue;
    const before = bays.find((o) => o.row === b.row && o.nth === b.nth - 1) as Bay;
    const [x, z] = [(b.x + before.x) / 2, (b.z + before.z) / 2];
    const off = BAY.deep / 2 - COLUMN_IN;
    put('column-deck', x + b.c * off, z + b.s * off, b.c, b.s);
  }
  // Arrows and lamps along the lanes.
  for (const [n, lane] of best.lanes.entries()) {
    const way = n % 2 === 0 ? 1 : -1;
    for (let t = -lane.long / 2 + 5; t < lane.long / 2 - 4; t += 7.5) {
      const [x, z] = [lane.x + lane.c * t, lane.z + lane.s * t];
      if (clearAt(x, z) < DRIVES || !g.has(x, z)) continue;
      const nth = Math.round((t + lane.long / 2 - 5) / 7.5);
      put('lamp-tube', x, z, -lane.s, lane.c, 0, pieceOf('lamp-tube').hangs ?? 2.6);
      if (nth % 2 === 1 && [0.5, 1.8, 3.1].every((a) => clearAt(x + lane.c * a, z + lane.s * a) >= 60 && g.has(x + lane.c * a, z + lane.s * a)) && !zones.some((o) => meet(o, { x, z, c: lane.c, s: lane.s, hw: 0.3, hd: 1, y0: 0, y1: 1 }, 0))) put('arrow-lane', x + lane.c * 1.8, z + lane.s * 1.8, lane.c * way, lane.s * way);
    }
  }
  // Whoever comes in stops at a booth, with its arm up.
  if (wayIn) {
    const side = (off: number, deep: number): [number, number] => [wayIn.x - wayIn.nx * deep - wayIn.nz * off, wayIn.z - wayIn.nz * deep + wayIn.nx * off];
    for (const way of [1, -1]) {
      const [x, z] = side(way * (wayIn.width / 2 + 0.95), 2.2);
      const q: Quad = { x, z, c: -wayIn.nx, s: -wayIn.nz, hw: 0.8, hd: 1, y0: 0, y1: 2.2 };
      const outside = zones.filter((o) => Math.hypot(o.x - wayIn.x, o.z - wayIn.z) > 3.4);
      if (!free(q) || outside.some((o) => meet(o, q, 0)) || bays.some((b) => meet(q, { x: b.x, z: b.z, c: b.c, s: b.s, hw: BAY.wide / 2, hd: BAY.deep / 2, y0: 0, y1: 2 }, 0))) continue;
      put('booth-park', x, z, wayIn.nz * way, -wayIn.nx * way);
      const [ax, az] = side(way * (wayIn.width / 2 + 0.35), 3.55);
      if (free({ x: ax, z: az, c: 1, s: 0, hw: 0.2, hd: 0.2, y0: 0, y1: 1 })) {
        put('barrier-up', ax, az, wayIn.nz * way, -wayIn.nx * way);
        // No lamp hangs where its arm goes up.
        const arm = quadOf(out.at(-1) as Placed, pieceOf('barrier-up'));
        const over = out.findIndex((p) => p.piece === 'lamp-tube' && meet(quadOf(p, pieceOf(p.piece)), arm, 0));
        if (over >= 0) out.splice(over, 1);
      }
      break;
    }
  }
  return out;
}

/** Under a block of flats: metres from the outline to the mouth of a bay, the floor that stays free before a stair, and between two bays that lie across from each other. */
const [MOUTH, BEFORE_STAIR, ACROSS] = [0.35, 2.4, 1.3];
/** Every so many gaps one stays free for those who walk, and the share of bays with a car. */
const [WALKS_EACH, PARKED] = [5, 0.62];

/** Parking between the columns of a block: a car comes in by its own gap and stands with its nose to the stairs. */
export function* stiltsOf(plan: FloorPlan, room: Room, map: WalkMap, cores: readonly Core[], rng: Rng): Steps<Placed[]> {
  const g = groundOf([room.ring, ...room.holes]);
  const clearAt = (x: number, z: number): number => {
    const [c, r] = [Math.floor((x - map.originX) / map.cell), Math.floor((z - map.originZ) / map.cell)];
    return c < 0 || r < 0 || c >= map.width || r >= map.height ? -100 : (map.clear[r * map.width + c] as number);
  };
  const out: Placed[] = [];
  const taken: Quad[] = [];
  const gaps = plan.doors.filter((d) => d.outer !== null && d.width > 2 && (d.a === room.id || d.b === room.id));
  let [n, number] = [rng.int(0, WALKS_EACH - 1), 0];
  for (const d of gaps) {
    yield STOP;
    // The plan's doors point into the room or out of it.
    const inward = g.has(d.x + d.nx * 0.6, d.z + d.nz * 0.6) ? 1 : -1;
    const [c, s] = [d.nx * inward, d.nz * inward];
    const deep = MOUTH + BAY.deep / 2;
    const q: Quad = { x: d.x + c * deep, z: d.z + s * deep, c, s, hw: BAY.wide / 2 - 0.15, hd: BAY.deep / 2 - 0.05, y0: 0, y1: 2 };
    if (n++ % WALKS_EACH === 0) continue;
    if (cores.some((k) => { const [x, z] = inCore(k, 0, 0); return Math.abs((x - q.x) * q.c + (z - q.z) * q.s) < q.hd + BEFORE_STAIR && Math.abs((z - q.z) * q.c - (x - q.x) * q.s) < q.hw + BEFORE_STAIR; })) continue;
    if (taken.some((o) => meet(o, { ...q, hd: q.hd + ACROSS }, 0))) continue;
    let free = true;
    for (let i = 0; i <= 4 && free; i++) for (let j = 0; j <= 8 && free; j++) {
      const [a, b] = [-q.hw + (q.hw * i) / 2, -q.hd + 0.3 + ((q.hd * 2 - 0.3) * j) / 8];
      const [x, z] = [q.x + q.c * b - q.s * a, q.z + q.s * b + q.c * a];
      free = g.has(x, z) && clearAt(x, z) > AT_WALL;
    }
    if (!free) continue;
    taken.push(q);
    number++;
    const put = (piece: string, x: number, z: number, turn: number, finish = 0): void => void out.push({ piece, x, z, y: 0, turn, finish, room: room.id });
    const turn = Math.atan2(s, c);
    put('bay-lines', q.x, q.z, turn + Math.PI);
    [...String(number)].forEach((figure, i, all) => {
      const off = (i - (all.length - 1) / 2) * 0.3;
      put('figure-floor', q.x - q.c * 2.15 + q.s * off, q.z - q.s * 2.15 - q.c * off, turn + Math.PI, Number(figure));
    });
    const luck = rng.fork('stilt', number);
    if (luck.next() > PARKED) continue;
    const car = luck.pick(CARS);
    put(car, q.x - q.s * (luck.next() - 0.5) * 0.2, q.z + q.c * (luck.next() - 0.5) * 0.2, luck.next() < 0.7 ? turn : turn + Math.PI, luck.int(0, pieceOf(car).finishes.length - 1));
  }
  return out;
}

/** The bays that a car gets to from the way in: it is as wide as a car, and does not drive through other bays. */
function* reached(bays: readonly Bay[], map: WalkMap, from: { x: number; z: number } | null, clearAt: (x: number, z: number) => number): Steps<Bay[]> {
  const { width, height, cell, originX, originZ, clear } = map;
  const shut = new Uint8Array(width * height);
  for (const [n, b] of bays.entries()) {
    if (n % 20 === 19) yield STOP;
    const [ex, ez] = [Math.abs(b.c) * 2.5 + Math.abs(b.s) * 1.25, Math.abs(b.s) * 2.5 + Math.abs(b.c) * 1.25];
    for (let r = Math.floor((b.z - ez - originZ) / cell); r <= (b.z + ez - originZ) / cell; r++) for (let c = Math.floor((b.x - ex - originX) / cell); c <= (b.x + ex - originX) / cell; c++) {
      const [px, pz] = [originX + (c + 0.5) * cell - b.x, originZ + (r + 0.5) * cell - b.z];
      if (Math.abs(px * b.c + pz * b.s) < 2.4 && Math.abs(pz * b.c - px * b.s) < 1.2) shut[r * width + c] = 1;
    }
  }
  const name = new Int32Array(width * height);
  const indexAt = (x: number, z: number): number => Math.floor((z - originZ) / cell) * width + Math.floor((x - originX) / cell);
  const drives = (i: number): boolean => shut[i] === 0 && (clear[i] as number) >= DRIVES;
  /** The square in the middle of the lane before a bay. */
  const before = (b: Bay): number => indexAt(b.x + b.c * (BAY.deep / 2 + LANE / 2), b.z + b.s * (BAY.deep / 2 + LANE / 2));
  let [names, asked] = [0, 0];
  const count: number[] = [0];
  for (const b of bays) {
    const seed = before(b);
    if (name[seed] !== 0 || !drives(seed)) continue;
    names++;
    count[names] = 0;
    name[seed] = names;
    const queue = [seed];
    for (const i of queue) {
      if (++asked % 6000 === 0) yield STOP;
      const c = i % width;
      for (const o of [c > 0 ? i - 1 : -1, c < width - 1 ? i + 1 : -1, i - width, i + width]) if (o >= 0 && o < name.length && name[o] === 0 && drives(o)) {
        name[o] = names;
        queue.push(o);
      }
    }
  }
  for (const b of bays) (count[name[before(b)] as number] as number)++;
  let main = count.indexOf(Math.max(...count.slice(1)));
  if (from && clearAt(from.x, from.z) >= DRIVES) {
    const i = indexAt(from.x, from.z);
    if ((name[i] as number) > 0 && (count[name[i] as number] as number) > 0) main = name[i] as number;
  }
  return bays.filter((b) => name[before(b)] === main && main > 0);
}
