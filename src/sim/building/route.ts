import type { Steps } from '../../core/steps.ts';
import { AROUND, DETOUR } from '../../content/climbing.ts';
import { airHeight, alongClimb, type Climb, longOf as climbLong, onRoof, type Roof, secondsOn } from '../climb/climb.ts';
import type { Spot } from '../city/levels.ts';
import { findPath, type Path } from '../city/path.ts';
import { chartOf } from '../city/chart.ts';
import { indexAt, type WalkMap } from '../city/walk.ts';
import { at, type Core, isStraight, isWell, longOf, within } from './cores.ts';
import { turnHeight } from './floorWalk.ts';
import { RAMP_FLOOR } from './ramp.ts';
import { footOf, headOf, type House, offOf, type Ways } from './house.ts';
import type { Storey } from './storeys.ts';

/** Ways are longer than a straight line by about this much inside. */
const WINDING = 1.3;
/** Metres that a floor of stairs counts for. */
const CLIMB = 14;
/** A way out of doors that is so many times as long as a straight line, and so many metres more, is worth trying another door, and how many ways are tried. */
const [FAR_AROUND, NEAR_ENOUGH, DOORS_TRIED] = [1.6, 25, 4];
/** Metres in front of a door to the street where its two sides are one. */
const OUT = 0.6;

/** A place where one map goes over into another: a door to the street, or a stair on one floor. The ends of the way are such places too. */
interface Gate {
  /** The street, or a floor of a house. */
  sides: Side[];
  core: Core | null;
  floor: number;
  /** Of a stair that goes straight on which end: 0 its foot, 1 its head. The head of one out of a station is on the platform. */
  end?: 0 | 1;
  /** For one end of a climb. */
  climb?: Climb;
  /** Whether one may go to its other end from this one. */
  goes?: boolean;
}
interface Side {
  house: House | null;
  floor: number;
  x: number;
  z: number;
  level: 0 | 1;
  roof?: Roof;
}
/** The place that a spot is on, for one that may be on a roof. */
const roofOn = (s: Spot): { roof?: Roof } => (s.air?.roof ? { roof: s.air.roof } : {});
const isSameRoof = (a: Side, b: Side): boolean => a.roof?.building === b.roof?.building && a.roof?.solid === b.roof?.solid;
/** Metres of walking that a climb counts for. */
const costOf = (c: Climb, up: boolean, share = 1): number => secondsOn(c, up) * 1.4 * share + DETOUR[c.kind][up ? 0 : 1];

const regionAt = (map: WalkMap, x: number, z: number, level: 0 | 1): number => {
  const chart = chartOf(map);
  for (let k = 0; k <= 3; k++) {
    for (let r = -k; r <= k; r++) {
      for (let c = -k; c <= k; c++) {
        if (Math.max(Math.abs(r), Math.abs(c)) !== k) continue;
        const i = indexAt(map, x + c * map.cell, z + r * map.cell);
        const region = i < 0 ? -1 : chart.regionAt(i, level);
        if (region >= 0) return region;
      }
    }
  }
  return -1;
};

/** Metres between two looks for a block over a way, and how far apart the two spots of its edge may stay. */
const [LOOK, EDGE] = [0.25, 0.01];

/** How many pairs of gaps are tried where something shuts the straight way under a block, and metres between two looks for the block between a gap and whoever goes to it. */
const [TRIES, STRIDE] = [6, 0.8];

/** Where a way may go in under a block, or come out. Without a gap it is where the way went anyway. */
interface Opening {
  x: number;
  z: number;
  region: number;
  gap: boolean;
}

/**
 * The same way over the ground, in the blocks that it goes under: those stand open, and the map of the ground knows
 * their columns but not their stairs, tables and cars. Each stretch below one is looked for again on the floor it has
 * there, and where a car stands behind a gap, by others. With `last` it is not.
 */
export function* underBlocks(ways: Ways, path: Path, last = false): Steps<Path> {
  const points: Spot[] = [];
  const put = (s: Spot): void => {
    const last = points.at(-1);
    if (!last || Math.hypot(last.x - s.x, last.z - s.z) > 1e-6 || !sameInside(last, s)) points.push(s);
  };
  const over = (s: Spot): number | null => (s.inside || s.level === 1 ? null : ways.under(s.x, s.z));
  let [block, since, changed] = [null as number | null, null as Spot | null, false];
  /** From where the way came under a block up to here. False where it does not go through. */
  const through = function* (building: number, to: Spot): Steps<boolean> {
    const from = since as Spot;
    const house = yield* ways.houseSteps(building);
    if (!house) return true;
    yield* house.floorSteps(0, from);
    const inside = { building, floor: 0, stair: null };
    const map = house.mapOf(inside);
    if (!map) return true;
    const stretch = yield* findPath(map, { x: from.x, z: from.z, level: 0 }, { x: to.x, z: to.z, level: 0 });
    for (const { x, z } of stretch.points) put({ x, z, level: 0, inside });
    return stretch.reached;
  };
  /**
   * The same by other gaps: in by one, out by another, the shortest that hangs together. `to` is where the way leaves
   * the block, or where it ends when `ends`. The first `kept` points are of the way up to the block.
   */
  const besides = function* (building: number, to: Spot, kept: number, ends: boolean): Steps<boolean> {
    const house = ways.house(building);
    const map = house?.mapOf({ building, floor: 0, stair: null });
    if (last || !house || !map) return false;
    const from = since as Spot;
    points.length = kept;
    // The way came to the edge of the block from here. One that begins under it can only go out by another gap.
    const before = kept > 1 ? points[kept - 2] : undefined;
    const spot = (x: number, z: number, gap: boolean): Opening => ({ x, z, region: regionAt(map, x, z, 0), gap });
    const gaps = house.frame.doors.filter((d) => d.kind === 'open').map((d) => spot(d.x + d.nx * OUT, d.z + d.nz * OUT, true));
    const [here, there] = [spot(from.x, from.z, false), spot(to.x, to.z, false)];
    // Only by those on the side that one comes from, or goes on from: the block itself lies before the others.
    const beside = (s: { x: number; z: number }) => (g: Opening): boolean => {
      const n = Math.ceil(Math.hypot(g.x - s.x, g.z - s.z) / STRIDE);
      for (let k = 1; k < n; k++) if (ways.under(s.x + ((g.x - s.x) * k) / n, s.z + ((g.z - s.z) * k) / n) === building) return false;
      return true;
    };
    const pairs: { a: Opening; b: Opening; cost: number }[] = [];
    const outs = ends ? [there] : [there, ...gaps.filter(beside(to))];
    for (const a of before ? [here, ...gaps.filter(beside(before))] : [here]) {
      for (const b of outs) {
        if (a.region < 0 || a.region !== b.region || a === b || !(a.gap || b.gap)) continue;
        pairs.push({ a, b, cost: Math.hypot(a.x - from.x, a.z - from.z) + Math.hypot(a.x - b.x, a.z - b.z) * WINDING + Math.hypot(b.x - to.x, b.z - to.z) });
      }
    }
    pairs.sort((p, q) => p.cost - q.cost);
    const inside = { building, floor: 0, stair: null };
    for (const { a, b } of pairs.slice(0, TRIES)) {
      const [p, q]: [Spot, Spot] = [{ x: a.x, z: a.z, level: 0 }, { x: b.x, z: b.z, level: 0 }];
      const lead = a.gap ? yield* underBlocks(ways, yield* findPath(ways.outside, before as Spot, p), true) : null;
      if (lead && !lead.reached) continue;
      const middle = yield* findPath(map, p, q);
      if (!middle.reached) continue;
      const trail = b.gap ? yield* underBlocks(ways, yield* findPath(ways.outside, q, to), true) : null;
      if (trail && !trail.reached) continue;
      if (lead) points.length = kept - 1;
      for (const s of lead?.points ?? []) put(s);
      for (const { x, z } of middle.points) put({ x, z, level: 0, inside });
      for (const s of trail?.points ?? []) put(s);
      return true;
    }
    return false;
  };
  /** How many points there were when it went under the block. */
  let kept = 0;
  for (const [i, b] of path.points.entries()) {
    const a = path.points[i - 1];
    if (!a) {
      [block, since] = [over(b), b];
      if (block === null) put(b);
      kept = points.length;
      continue;
    }
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    const n = b.inside || a.inside || b.level === 1 ? 1 : Math.max(1, Math.ceil(long / LOOK));
    const spot = (t: number): Spot => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, level: b.level });
    for (let k = 1; k <= n; k++) {
      const here = k === n ? b : spot(k / n);
      const now = over(here);
      if (now === block) continue;
      changed = true;
      // Where it goes over the edge.
      let [low, high] = [(k - 1) / n, k / n];
      while ((high - low) * long > EDGE) {
        const middle = (low + high) / 2;
        if (over(spot(middle)) === block) low = middle;
        else high = middle;
      }
      const edge = spot(block === null ? low : high);
      if (block !== null) {
        if (!(yield* through(block, edge)) && !(yield* besides(block, edge, kept, false))) return { ...path, points, reached: false, length: lengthOf(points) };
      }
      put(edge);
      [block, since, kept] = [now, edge, points.length];
    }
    if (block === null) put(b);
  }
  if (block !== null) {
    changed = true;
    const end = path.points.at(-1) as Spot;
    if (!(yield* through(block, end)) && !(yield* besides(block, end, kept, true))) return { ...path, points, reached: false, length: lengthOf(points) };
  }
  return changed ? { ...path, points: points.length > 1 ? points : path.points, length: lengthOf(points) } : path;
}

const lengthOf = (points: readonly Spot[]): number => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - (points[i] as Spot).x, p.z - (points[i] as Spot).z, (airHeight(p) ?? 0) - (airHeight(points[i] as Spot) ?? 0)), 0);

/**
 * The way from anywhere to anywhere: through doors, over floors, up stairs and down them. First which doors and stairs,
 * then each stretch between them on its own map.
 */
export function* findRoute(ways: Ways, from: Spot, to: Spot): Steps<Path> {
  const path = yield* routeBy(ways, from, to, ways.tried);
  // Without the doors that they found locked there is no way: then one of those will have to do.
  return path.reached || !ways.tried || ways.tried.size === 0 ? path : yield* routeBy(ways, from, to, undefined);
}

function* routeBy(ways: Ways, from: Spot, to: Spot, tried: ReadonlySet<string> | undefined): Steps<Path> {
  const stations = yield* stationsAt(ways, from.level === 1 || to.level === 1 ? [from, to] : []);
  if (!from.inside && !to.inside && !from.air && !to.air) {
    const direct = yield* underBlocks(ways, yield* findPath(ways.outside, from, to));
    // To a platform it may go through the hall below it.
    if (direct.reached || stations.length === 0) return direct;
  }
  const houses: House[] = [...stations];
  // Whoever is on a wall belongs to the house that it leads into.
  const ends = from.air?.climb ? from.air.climb.ends.flatMap((e) => (e?.inside ? [e] : [])) : [];
  for (const s of [from, to, ...ends]) {
    if (!s.inside) continue;
    const house = yield* ways.houseSteps(s.inside.building);
    if (!house) return NOWHERE(from);
    if (!houses.includes(house)) houses.push(house);
    // On a stair both of its ends will do to begin with.
    for (const f of s.inside.stair ? [s.inside.floor, s.inside.floor + 1] : [s.inside.floor]) yield* house.floorSteps(f, s);
    yield* house.floorSteps(0, s);
  }
  const houseOf = (s: Spot): House | null => (s.inside ? (houses.find((h) => h.frame.building === s.inside?.building) ?? null) : null);
  // Somebody on a stair first goes to one end of it.
  const begin = leave(from, houseOf(ends[0] ?? from));
  const end: Side = { house: houseOf(to), floor: to.inside?.floor ?? 0, x: to.x, z: to.z, level: to.level, ...roofOn(to) };
  const gates: Gate[] = [
    { sides: begin.map((b) => b.side), core: null, floor: 0 },
    { sides: [end], core: null, floor: 0 },
  ];
  for (const house of houses) {
    const isTried = (nth: number): boolean => tried?.has(`${house.frame.id}:out:${nth}`) ?? false;
    // From inside a lock is turned by hand. When all are locked one of them will have to do.
    const some = tried && tried.size > 0 && from.inside?.building !== house.frame.building && !house.frame.doors.every((_, nth) => isTried(nth));
    for (const [nth, d] of house.frame.doors.entries()) {
      if (some && isTried(nth)) continue;
      const [x, z] = [d.x + d.nx * OUT, d.z + d.nz * OUT];
      gates.push({ sides: [{ house: null, floor: 0, x, z, level: 0 }, { house, floor: 0, x, z, level: 0 }], core: null, floor: 0 });
    }
    const { ramp } = house.frame;
    if (ramp) {
      const { door: d } = ramp;
      const [x, z] = [d.x + d.nx * OUT, d.z + d.nz * OUT];
      gates.push({ sides: [{ house: null, floor: 0, x, z, level: 0 }, { house, floor: RAMP_FLOOR, x, z, level: 0 }], core: null, floor: RAMP_FLOOR });
    }
    for (const core of house.frame.cores) {
      for (let floor = core.from; isStraight(core) && floor <= core.to; floor++) {
        const [foot, head] = [at(core, core.land * 0.42, 0), at(core, longOf(core) - core.land * 0.42, 0)];
        if (floor < core.to) gates.push({ sides: [{ house, floor, x: foot[0], z: foot[1], level: 0 }], core, floor, end: 0 });
        if (floor > core.from) gates.push({ sides: [isWell(core) ? { house: null, floor: 0, x: head[0], z: head[1], level: 1 } : { house, floor, x: head[0], z: head[1], level: 0 }], core, floor, end: 1 });
      }
      for (let floor = core.from; !isStraight(core) && floor <= core.to; floor++) {
        const [x, z] = at(core, core.land * 0.42, 0);
        gates.push({ sides: [{ house, floor, x, z, level: 0 }], core, floor });
      }
    }
  }
  for (const { climb, up, down } of ways.climbs?.(houses) ?? []) {
    const sides = climb.ends.map((e): Side | null => (e && (!e.inside || houseOf(e)) ? { house: houseOf(e), floor: e.inside?.floor ?? 0, x: e.x, z: e.z, level: e.level, ...roofOn(e) } : null));
    if (sides.includes(null)) continue;
    for (const nth of [0, 1] as const) gates.push({ sides: [sides[nth] as Side], core: null, floor: 0, climb, goes: nth === 0 ? up : down, end: nth });
  }
  const regions = new Map<Side, number>();
  const mapOf = (s: Side): WalkMap | null => (s.roof ? (ways.roof?.(s.roof) ?? null) : s.house ? s.house.mapOf({ building: s.house.frame.building, floor: s.floor, stair: null }) : ways.outside);
  const region = (s: Side): number => {
    const known = regions.get(s);
    if (known !== undefined) return known;
    const map = mapOf(s);
    // A floor nobody has planned yet hangs together as far as one can know.
    const found = map ? regionAt(map, s.x, s.z, s.level) : -2;
    regions.set(s, found);
    return found;
  };
  /** What a way out of doors between two gates turned out to be, in metres, where it is much longer than the straight line. */
  const learned = new Map<Gate, Map<Gate, number>>();
  const link = (a: Gate, b: Gate): { cost: number; a: Side | null; b: Side | null } | null => {
    if (a.climb && a.climb === b.climb) return !a.goes ? null : { cost: costOf(a.climb, b.end === 1), a: null, b: null };
    if (a.core && a.core === b.core && a.end !== undefined) {
      const [low, high] = a.floor < b.floor ? [a, b] : [b, a];
      if (high.floor - low.floor === 1 && low.end === 0 && high.end === 1) return { cost: CLIMB, a: null, b: null };
    } else if (a.core && a.core === b.core && a.sides[0]?.house === b.sides[0]?.house) return Math.abs(a.floor - b.floor) === 1 ? { cost: CLIMB, a: null, b: null } : null;
    let best: { cost: number; a: Side; b: Side } | null = null;
    for (const p of a.sides) {
      for (const q of b.sides) {
        if (p.house !== q.house || (p.house && p.floor !== q.floor) || !isSameRoof(p, q)) continue;
        if (b !== gates[1] && region(p) !== region(q)) continue;
        const cost = (p.house ? Math.hypot(p.x - q.x, p.z - q.z) * WINDING : (learned.get(a)?.get(b) ?? Math.hypot(p.x - q.x, p.z - q.z))) + (a === gates[0] ? (begin.find((o) => o.side === p)?.cost ?? 0) : 0);
        // The end may be a spot that nobody can stand on: from another region it is only come near to.
        const off = b === gates[1] && region(p) !== region(q) ? 1000 : 0;
        if (best === null || cost + off < best.cost) best = { cost: cost + off, a: p, b: q };
      }
    }
    return best;
  };
  /** The gates of the shortest way as far as one knows, or null. */
  const chosen = function* (): Steps<number[] | null> {
    const spent = gates.map((_, i) => (i === 0 ? 0 : Infinity));
    const before = gates.map(() => -1);
    const done = gates.map(() => false);
    for (;;) {
      let now = -1;
      for (let i = 0; i < gates.length; i++) if (!done[i] && (spent[i] as number) < Infinity && (now < 0 || (spent[i] as number) < (spent[now] as number))) now = i;
      if (now < 0 || now === 1) break;
      done[now] = true;
      if (now % 8 === 7) yield STOP;
      for (let i = 1; i < gates.length; i++) {
        if (done[i]) continue;
        const way = link(gates[now] as Gate, gates[i] as Gate);
        if (!way || (spent[now] as number) + way.cost >= (spent[i] as number)) continue;
        spent[i] = (spent[now] as number) + way.cost;
        before[i] = now;
      }
    }
    if (spent[1] === Infinity) return null;
    const order: number[] = [];
    for (let i = 1; i !== -1; i = before[i] as number) order.push(i);
    return order.reverse();
  };
  /** The way by these gates, and whether it is as long as it was thought to be. */
  const walked = function* (order: readonly number[]): Steps<{ path: Path; asThought: boolean }> {
    const points: Spot[] = [];
    let [reached, asThought] = [true, true];
    const push = (list: readonly Spot[]): void => {
      for (const s of list) {
        const last = points.at(-1);
        if (last && Math.hypot(last.x - s.x, last.z - s.z) < 1e-6 && last.level === s.level && sameInside(last, s)) continue;
        points.push(s);
      }
    };
    for (let k = 1; k < order.length; k++) {
      const [a, b] = [gates[order[k - 1] as number] as Gate, gates[order[k] as number] as Gate];
      const way = link(a, b);
      if (!way) return { path: NOWHERE(from), asThought: true };
      if (!way.a || !way.b) {
        if (a.climb) push(alongClimb(a.climb, b.end === 1));
        else push(climb((a.sides[0]?.house ?? b.sides[0]?.house) as House, a.core as Core, a.floor, b.floor));
        continue;
      }
      if (k === 1) push(begin.find((o) => o.side === way.a)?.points ?? [from]);
      // On a stair's landing one walks to whichever lane goes on, and comes from the one that was climbed.
      const spotOf = (g: Gate, s: Side, next: Gate | undefined, arriving: boolean): Spot => {
        if (s.roof) return onRoof(s.roof, s.x, s.z);
        const inside = s.house ? { building: s.house.frame.building, floor: s.floor, stair: null } : null;
        const core = g.core;
        if (!core || !next?.core || next.core !== core) return { x: s.x, z: s.z, level: s.level, ...(inside ? { inside } : {}) };
        if (isStraight(core)) {
          const [x, z] = arriving ? (next.floor > g.floor ? footOf(core) : headOf(core)) : offOf(core, next.floor < g.floor);
          return { x, z, level: s.level, ...(inside ? { inside } : {}) };
        }
        // Up begins at the first lane and ends at the second. Down is the other way round.
        const [x, z] = arriving === next.floor > g.floor ? footOf(core) : headOf(core);
        return { x, z, level: 0, ...(inside ? { inside } : {}) };
      };
      const p = k === 1 ? { x: way.a.x, z: way.a.z, level: way.a.level, ...(way.a.house ? { inside: { building: way.a.house.frame.building, floor: way.a.floor, stair: null } } : {}) } : spotOf(a, way.a, gates[order[k - 2] as number], false);
      const q = spotOf(b, way.b, order[k + 1] === undefined ? undefined : gates[order[k + 1] as number], true);
      if (way.a.house) yield* way.a.house.floorSteps(way.a.floor, p);
      const map = mapOf(way.a);
      const { roof } = way.a;
      if (!map) return { path: NOWHERE(from), asThought: true };
      const found = yield* findPath(map, { x: p.x, z: p.z, level: p.level }, { x: q.x, z: q.z, level: q.level });
      const stretch = way.a.house || roof ? found : yield* underBlocks(ways, found);
      push(stretch.points.map((s): Spot => (roof ? onRoof(roof, s.x, s.z) : way.a?.house ? { x: s.x, z: s.z, level: 0, inside: { building: way.a.house.frame.building, floor: way.a.floor, stair: null } } : s)));
      if (!way.a.house && !roof && !learned.get(a)?.has(b) && stretch.reached && stretch.length > Math.hypot(p.x - q.x, p.z - q.z) * FAR_AROUND + NEAR_ENOUGH) {
        learned.set(a, (learned.get(a) ?? new Map<Gate, number>()).set(b, stretch.length));
        asThought = false;
      }
      if (!stretch.reached) {
        reached = false;
        break;
      }
    }
    return { path: { points: points.length > 1 ? points : [from, from], reached, length: lengthOf(points), door: null }, asThought };
  };
  // Another door may be nearer by the ways there are than the one that is nearer as the crow flies.
  let best: { path: Path; order: string } | null = null;
  for (let n = 0; n < DOORS_TRIED; n++) {
    const order = yield* chosen();
    if (!order || best?.order === order.join()) break;
    const { path, asThought } = yield* walked(order);
    if (!best || (path.reached && (!best.path.reached || path.length < best.path.length))) best = { path, order: order.join() };
    if (asThought) break;
  }
  return best?.path ?? NOWHERE(from);
}

/**
 * The same way over the ground, but over what stands low on the straight line where the way around it is much longer:
 * a railing, a hedge, a garden wall.
 */
export function* overLow(ways: Ways, from: Spot, to: Spot, path: Path): Steps<Path> {
  if (!ways.low || from.level !== 0 || to.level !== 0 || from.inside || to.inside || from.air || to.air) return path;
  const straight = Math.hypot(to.x - from.x, to.z - from.z);
  if (straight < 1 || (path.reached && path.length < straight * AROUND + DETOUR.over[0])) return path;
  let best = path;
  for (const climb of ways.low(from, to).slice(0, LOW_TRIED)) {
    const [a, b] = climb.ends;
    if (!a || !b) continue;
    const before = yield* findPath(ways.outside, from, a);
    if (!before.reached || (best.reached && before.length >= best.length)) continue;
    const after = yield* findPath(ways.outside, b, to);
    const length = before.length + after.length + costOf(climb, true);
    if (!after.reached || (best.reached && length >= best.length)) continue;
    best = { points: [...before.points, ...alongClimb(climb, true), ...after.points.slice(1)], reached: true, length, door: null };
  }
  return best;
}
/** How many of what stands on the straight line are tried. */
const LOW_TRIED = 3;

const STOP = { done: 0, total: 1 };
const NOWHERE = (from: Spot): Path => ({ points: [from, from], reached: false, length: 0, door: null });
const sameAir = (a: Spot, b: Spot): boolean => (a.air ?? null) === null ? (b.air ?? null) === null : a.air?.roof ? b.air?.roof?.building === a.air.roof.building && b.air.roof.solid === a.air.roof.solid : a.air?.climb?.name === b.air?.climb?.name && a.air?.gone === (b.air?.climb ? b.air.gone : undefined);
const sameInside = (a: Spot, b: Spot): boolean => sameAir(a, b) && (a.inside?.floor === b.inside?.floor && a.inside?.building === b.inside?.building && a.inside?.stair?.turn === b.inside?.stair?.turn && a.inside?.stair?.landing === b.inside?.stair?.landing && (a.inside?.stair === null) === (b.inside?.stair === null));

/** Where a way may begin: here, or for somebody on a stair at both of its ends. */
function leave(from: Spot, house: House | null): { side: Side; points: Spot[]; cost: number }[] {
  if (from.air?.roof) return [{ side: { house: null, floor: 0, x: from.x, z: from.z, level: 0, roof: from.air.roof }, points: [from], cost: 0 }];
  if (from.air?.climb) {
    // Up or down, whichever end is the better one to go on from.
    const { climb, gone } = from.air;
    const long = climbLong(climb) || 1;
    return ([1, 0] as const).flatMap((nth) => {
      const e = climb.ends[nth];
      return !e || (e.inside && house?.frame.building !== e.inside.building) ? [] : [{ side: { house: e.inside ? house : null, floor: e.inside?.floor ?? 0, x: e.x, z: e.z, level: e.level, ...roofOn(e) }, points: [from, ...alongClimb(climb, nth === 1, gone).slice(1)], cost: costOf(climb, nth === 1, nth === 1 ? 1 - gone / long : gone / long) }];
    });
  }
  if (!from.inside || !from.inside.stair || !house) return [{ side: { house, floor: from.inside?.floor ?? 0, x: from.x, z: from.z, level: from.level }, points: [from], cost: 0 }];
  const { floor, building, stair } = from.inside;
  const core = house.frame.cores[stair.core] as Core;
  if (isStraight(core)) return leaveStraight(from, house, core);
  const { turns } = turnHeight(core, (house.storey(floor) as Storey).height);
  const whole = climb(house, core, floor, floor + 1);
  // The stretch of the stair's own line that is nearest to here, and from there both ways.
  let best = { i: 1, off: Infinity };
  for (let i = 1; i < whole.length; i++) {
    const [a, b] = [whole[i - 1] as Spot, whole[i] as Spot];
    const [sa, sb] = [a.inside?.stair, b.inside?.stair];
    if (![sa, sb].some((s) => s && s.turn === stair.turn && s.landing === stair.landing)) continue;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((from.x - a.x) * dx + (from.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const off = Math.hypot(a.x + dx * t - from.x, a.z + dz * t - from.z);
    if (off < best.off - 1e-6) best = { i, off };
  }
  const [up, down] = [[from, ...whole.slice(best.i)], [from, ...whole.slice(0, best.i).reverse()]];
  const [head, foot] = [headOf(core), footOf(core)];
  const share = (best.i / whole.length + stair.turn) / turns;
  return [
    { side: { house, floor: floor + 1, x: head[0], z: head[1], level: 0 as const }, points: up, cost: CLIMB * (1 - Math.min(1, share)) },
    { side: { house, floor, x: foot[0], z: foot[1], level: 0 as const }, points: down, cost: CLIMB * Math.min(1, share) },
  ].map((o) => ({ ...o, points: o.points.map((p) => (p === from ? { ...p, inside: { building, floor, stair } } : p)) }));
}

/** The same on a stair that goes straight on: along the lane that they are on. */
function leaveStraight(from: Spot, house: House, core: Core): { side: Side; points: Spot[]; cost: number }[] {
  const { building, floor, stair } = from.inside as NonNullable<Spot['inside']>;
  const [u, v] = within(core, from.x, from.z);
  const [low, high] = [core.land * 0.42, longOf(core) - core.land * 0.42];
  const end = (to: number, up: boolean): { side: Side; points: Spot[]; cost: number } => {
    const [x, z] = at(core, to, v);
    const out = up && isWell(core);
    const on: Spot = out ? { x, z, level: 1 } : { x, z, level: 0, inside: { building, floor: up ? floor + 1 : floor, stair: null } };
    return { side: { house: out ? null : house, floor: out ? 0 : up ? floor + 1 : floor, x, z, level: on.level }, points: [from, { x, z, level: 0, inside: { building, floor, stair } }, on], cost: (CLIMB * Math.abs(to - u)) / (high - low) };
  };
  return [end(high, true), end(low, false)];
}

/** The stations whose stairs lead up to the platforms that some spots are on. */
function* stationsAt(ways: Ways, spots: readonly Spot[]): Steps<House[]> {
  const out: House[] = [];
  for (const s of spots) {
    if (s.inside || s.level !== 1) continue;
    const region = regionAt(ways.outside, s.x, s.z, 1);
    for (const { building, x, z } of ways.wellsNear?.(s.x, s.z, PLATFORM) ?? []) {
      if (out.some((h) => h.frame.building === building) || regionAt(ways.outside, x, z, 1) !== region) continue;
      const house = yield* ways.houseSteps(building);
      if (!house) continue;
      yield* house.floorSteps(0);
      out.push(house);
    }
  }
  return out;
}
/** Metres along a platform within which its stairs are looked for. */
const PLATFORM = 260;

/** Along a stair from one floor to the next, up or down. */
export function climb(house: House, core: Core, from: number, to: number): Spot[] {
  const low = Math.min(from, to);
  const { building } = house.frame;
  const { turns } = turnHeight(core, (house.storey(low) as Storey).height);
  const [near, back] = [core.land * 0.42, core.land + core.run + core.land * 0.5];
  const half = core.lane / 2;
  const out: Spot[] = [];
  const put = (u: number, v: number, inside: Spot['inside']): void => {
    const [x, z] = at(core, u, v);
    out.push({ x, z, level: 0, inside: inside ?? null });
  };
  if (isStraight(core)) {
    // Whoever goes down an escalator takes the lane that goes down.
    const [[fx, fz], [hx, hz]] = to > from ? [footOf(core), offOf(core, true)] : [offOf(core, false), headOf(core)];
    const stair = { core: core.id, turn: 0, landing: false };
    for (const inside of [{ building, floor: low, stair: null }, { building, floor: low, stair }]) out.push({ x: fx, z: fz, level: 0, inside });
    out.push({ x: hx, z: hz, level: 0, inside: { building, floor: low, stair } }, isWell(core) ? { x: hx, z: hz, level: 1 } : { x: hx, z: hz, level: 0, inside: { building, floor: low + 1, stair: null } });
    return to > from ? out : out.reverse();
  }
  put(near, -half, { building, floor: low, stair: null });
  for (let turn = 0; turn < turns; turn++) {
    const stair = { core: core.id, turn, landing: false };
    if (turn > 0) for (const v of [half, -half]) put(near, v, { building, floor: low, stair: { core: core.id, turn, landing: true } });
    for (const [u, v] of [[near, -half], [back, -half], [back, half], [near, half]] as const) put(u, v, { building, floor: low, stair });
  }
  put(near, half, { building, floor: low + 1, stair: null });
  return to > from ? out : out.reverse();
}
