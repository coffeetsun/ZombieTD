import { contains } from '../../core/poly.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import { type Door, outsideOf } from '../building/doors.ts';
import type { PlaceFile } from '../place/shape.ts';
import { BLOCK, type Chart, chartOf, chartSteps } from './chart.ts';
import { joins, type Spot } from './levels.ts';
import { solidsOf } from './solids.ts';
import { isFree, ring, type WalkMap } from './walk.ts';

export interface Path {
  /** Straight lines from one to the next, all of them free. Where the level changes two are at one place. */
  points: Spot[];
  /** Whether it ends where it was meant to, or only as near as one can get. */
  reached: boolean;
  /** Metres. */
  length: number;
  /** The door it ends at, when it leads to a building. */
  door: Door | null;
}

/** The main door of the building at a spot, or null where there is none. */
export type DoorAt = (x: number, z: number) => Door | null;

const PERSON = 0.3;
/** Lines keep this much more room, in metres, so that they are free between the spots that were looked at too: these are 0.1 m apart, and beside a thin thing the room grows by 0.4 m a metre. */
const SPARE = 0.02;
/** Pieces and squares looked at between two stops. */
const EACH_STEP = 2000;
/** The cheapest metre there is costs 1. */
const TENTHS = 10;
/** What a bit of a rough way that is shut counts for: somebody must go around it. */
const AROUND = 30;
/** A straight line may cost this much more than the way it takes the place of. */
const STRAIGHTER = 1.1;
/** Metres that a spot on another level than the one that was meant counts as further off. */
const OTHER_LEVEL = 4;
const ROOT = Math.SQRT2;

/** Finds the main door of whatever building is at a spot. */
export function doorFinder(place: PlaceFile, doors: readonly Door[]): DoorAt {
  // The first of them: a building in pieces has one for each.
  const mains = new Map(doors.filter((d) => d.kind === 'main').reverse().map((d) => [d.building, d]));
  const CELL = 32;
  const cells = new Map<string, number[]>();
  place.buildings.forEach((b, n) => {
    const [xs, zs] = [0, 1].map((k) => solidsOf(b).flatMap((s) => (s.rings[0] ?? []).filter((_, i) => i % 2 === k))) as [number[], number[]];
    const reach = (list: number[], pick: (...v: number[]) => number): number => Math.floor(list.reduce((a, v) => pick(a, v)) / CELL);
    if (xs.length === 0) return;
    for (let cx = reach(xs, Math.min); cx <= reach(xs, Math.max); cx++) {
      for (let cz = reach(zs, Math.min); cz <= reach(zs, Math.max); cz++) cells.set(`${cx},${cz}`, [...(cells.get(`${cx},${cz}`) ?? []), n]);
    }
  });
  return (x, z) => {
    const here = cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)?.find((n) => solidsOf(place.buildings[n] as PlaceFile['buildings'][number]).some((s) => contains(s.rings, x, z)));
    return here === undefined ? null : (mains.get(here) ?? null);
  };
}

const colOf = (map: WalkMap, x: number): number => Math.max(0, Math.min(map.width - 1, Math.floor((x - map.originX) / map.cell)));
const rowOf = (map: WalkMap, z: number): number => Math.max(0, Math.min(map.height - 1, Math.floor((z - map.originZ) / map.cell)));
const middle = (map: WalkMap, i: number, level: 0 | 1): Spot => ({ x: map.originX + ((i % map.width) + 0.5) * map.cell, z: map.originZ + (Math.floor(i / map.width) + 0.5) * map.cell, level });

/** In the open, where nothing is within this many centimetres of the middle of a square, longer steps will do: 95 less half a square and a step is still room enough. */
const [OPEN, NEAR_STEP, OPEN_STEP] = [95, 0.1, 0.28];

/** What a straight line costs, or null where it is not free. */
function lineCost(map: WalkMap, a: Spot, b: Spot, radius: number, most = Infinity): number | null {
  const { level } = b;
  const { cost, clear } = level === 1 && map.decks ? map.decks : map;
  const { cell, originX, originZ, width, height } = map;
  const [ax, az, dx, dz] = [a.x, a.z, b.x - a.x, b.z - a.z];
  const long = Math.hypot(dx, dz);
  let sum = 0;
  for (let far = 0; ; ) {
    const t = long === 0 ? 0 : far / long;
    const [x, z] = [ax + dx * t, az + dz * t];
    const [col, row] = [Math.floor((x - originX) / cell), Math.floor((z - originZ) / cell)];
    if (col < 0 || row < 0 || col >= width || row >= height) return null;
    const i = row * width + col;
    const open = (clear[i] as number) >= OPEN;
    if (!open && !isFree(map, x, z, radius, level)) return null;
    if (far >= long) return sum;
    const step = Math.min(long - far, open ? OPEN_STEP : NEAR_STEP);
    sum += ((cost[i] as number) * step) / TENTHS;
    if (sum > most) return null;
    far = long - far - step < 1e-9 ? long : far + step;
  }
}

/** The square to begin or end a search at: the one a spot is in, or one beside it that can be stepped to. */
function squareAt(map: WalkMap, chart: Chart, s: Spot): number {
  const [col, row] = [colOf(map, s.x), rowOf(map, s.z)];
  let [best, near] = [-1, Infinity];
  for (let k = 0; k <= 3 && best < 0; k++) {
    for (const free of [true, false]) {
      if (best >= 0) break;
      ring(map, col, row, k, (i) => {
        if (!chart.label[s.level][i]) return;
        const to = middle(map, i, s.level);
        const off = Math.hypot(to.x - s.x, to.z - s.z);
        if (off < near && (!free || lineCost(map, s, to, PERSON - 1e-6) !== null)) [best, near] = [i, off];
      });
    }
  }
  return best;
}

/** The spot nearest to there that somebody at `from` can walk to. */
export const nearestReachable = (map: WalkMap, from: Spot, x: number, z: number, level: 0 | 1 = 0): Spot => runAll(nearestSteps(map, from, x, z, level));

function* nearestSteps(map: WalkMap, from: Spot, x: number, z: number, level: 0 | 1): Steps<Spot> {
  const chart = chartOf(map);
  const home = chart.regionAt(squareAt(map, chart, from), from.level);
  if (home < 0) return from;
  for (const on of level === 1 ? ([1, 0] as const) : ([0] as const)) {
    if (!isFree(map, x, z, PERSON, on)) continue;
    const i = squareAt(map, chart, { x, z, level: on });
    if (i >= 0 && chart.regionAt(i, on) === home) return { x, z, level: on };
  }
  // First by blocks: none whose nearest side is further than the nearest square known can hold a nearer one.
  const { width, cell } = map;
  const away = (piece: number): number => (chart.levelOf(piece) === level ? 0 : OTHER_LEVEL);
  let most = Infinity;
  for (let piece = 0; piece < chart.count; piece++) {
    if (piece % 20_000 === 0) yield { done: 0, total: 1 };
    if (chart.regionOf(piece) !== home) continue;
    const heart = chart.heart[piece] as number;
    const col = heart % width;
    const off = Math.hypot(map.originX + (col + 0.5) * cell - x, map.originZ + ((heart - col) / width + 0.5) * cell - z) + away(piece);
    if (off < most) most = off;
  }
  let best: Spot = from;
  most += 1e-6;
  const side = BLOCK * cell;
  for (let piece = 0; piece < chart.count; piece++) {
    if (piece % 10_000 === 0) yield { done: 0, total: 1 };
    if (chart.regionOf(piece) !== home) continue;
    const on = chart.levelOf(piece);
    const flat = (chart.blockOf[piece] as number) - on * chart.blocks;
    const [c0, r0] = [(flat % chart.across) * BLOCK, Math.floor(flat / chart.across) * BLOCK];
    const [bx, bz] = [map.originX + c0 * cell, map.originZ + r0 * cell];
    if (Math.hypot(Math.max(bx - x, 0, x - bx - side), Math.max(bz - z, 0, z - bz - side)) + away(piece) >= most) continue;
    for (let r = r0; r < Math.min(map.height, r0 + BLOCK); r++) {
      for (let i = r * width + c0; i < r * width + Math.min(width, c0 + BLOCK); i++) {
        if (chart.pieceAt(i, on) !== piece) continue;
        const spot = middle(map, i, on);
        // The deck overhead is further than the ground beside.
        const off = Math.hypot(spot.x - x, spot.z - z) + away(piece);
        if (off < most) [best, most] = [spot, off];
      }
    }
  }
  return best;
}

/** The cheapest first. */
class Heap {
  private keys = new Float64Array(1024);
  private items = new Int32Array(1024);
  size = 0;

  push(item: number, key: number): void {
    if (this.size === this.items.length) {
      const [keys, items] = [new Float64Array(this.size * 2), new Int32Array(this.size * 2)];
      keys.set(this.keys);
      items.set(this.items);
      [this.keys, this.items] = [keys, items];
    }
    const { keys, items } = this;
    let at = this.size++;
    while (at > 0) {
      const up = (at - 1) >> 1;
      if ((keys[up] as number) <= key) break;
      keys[at] = keys[up] as number;
      items[at] = items[up] as number;
      at = up;
    }
    keys[at] = key;
    items[at] = item;
  }

  /** The cheapest key there is. */
  key(): number {
    return this.keys[0] as number;
  }

  pop(): number {
    const { keys, items } = this;
    const top = items[0] as number;
    const size = --this.size;
    const [key, item] = [keys[size] as number, items[size] as number];
    let at = 0;
    for (;;) {
      let next = at * 2 + 1;
      if (next >= size) break;
      if (next + 1 < size && (keys[next + 1] as number) < (keys[next] as number)) next++;
      if ((keys[next] as number) >= key) break;
      keys[at] = keys[next] as number;
      items[at] = items[next] as number;
      at = next;
    }
    keys[at] = key;
    items[at] = item;
    return top;
  }
}

/** The chart as a net of ways with what each costs, and how far everything is from a few spots at its edge. */
interface Net {
  /** Where the ways out of each piece begin in the two lists. */
  start: Int32Array;
  to: Int32Array;
  price: Float32Array;
  marks: Float32Array[];
}

/** So many spots are measured from. Nobody can be nearer to a target than the difference of their distances to one of them. */
const MARKS = 6;
const nets = new WeakMap<Chart, Net>();

/** Made once for a map, while the place is opened: every search after it is quick. */
export function* netSteps(map: WalkMap): Steps<Net> {
  const chart = yield* chartSteps(map);
  const known = nets.get(chart);
  if (known) return known;
  const { count } = chart;
  const start = new Int32Array(count + 1);
  let to = new Int32Array(count * 8 + 64);
  let price = new Float32Array(to.length);
  let n = 0;
  for (let piece = 0; piece < count; piece++) {
    if (piece % 500 === 0) yield { done: piece, total: count };
    start[piece] = n;
    if (n + 256 > to.length) {
      const [more, prices] = [new Int32Array(to.length * 2), new Float32Array(to.length * 2)];
      more.set(to);
      prices.set(price);
      [to, price] = [more, prices];
    }
    const first = n;
    chart.links(piece, true, (next) => {
      for (let k = first; k < n; k++) if (to[k] === next) return;
      to[n] = next;
      price[n++] = roughPrice(map, chart, Math.min(piece, next), Math.max(piece, next));
    });
  }
  start[count] = n;
  const net: Net = { start, to: to.slice(0, n), price: price.slice(0, n), marks: [] };
  const home = chart.first[chart.largest];
  for (let k = 0; k < MARKS && home !== undefined; k++) {
    // Each as far as can be from those before it.
    let [far, most] = [home, -1];
    for (let piece = 0; piece < count; piece++) {
      if (piece % 20_000 === 0) yield { done: count, total: count };
      let near = net.marks.length === 0 ? 0 : Infinity;
      for (const m of net.marks) near = Math.min(near, m[piece] as number);
      if (near < Infinity && near > most) [far, most] = [piece, near];
    }
    if (k === 0) far = furthest(yield* spreadFrom(net, count, home));
    net.marks.push(yield* spreadFrom(net, count, far));
  }
  nets.set(chart, net);
  return net;
}

const furthest = (list: Float32Array): number => {
  let far = 0;
  list.forEach((v, i) => {
    if (v < Infinity && (v > (list[far] as number) || list[far] === Infinity)) far = i;
  });
  return far;
};

/** What it costs to get from one piece to every other. */
function* spreadFrom({ start, to, price }: Net, count: number, from: number): Steps<Float32Array> {
  const spent = new Float32Array(count).fill(Infinity);
  const heap = new Heap();
  spent[from] = 0;
  heap.push(from, 0);
  for (let n = 1; heap.size > 0; n++) {
    if (n % 4000 === 0) yield { done: 1, total: 1 };
    const key = heap.key();
    const piece = heap.pop();
    if (key > (spent[piece] as number)) continue;
    for (let k = start[piece] as number; k < (start[piece + 1] as number); k++) {
      const next = to[k] as number;
      const sum = Math.fround((spent[piece] as number) + (price[k] as number));
      if (sum >= (spent[next] as number)) continue;
      spent[next] = sum;
      heap.push(next, sum);
    }
  }
  return spent;
}

/** What it costs, about, to go from the middle of one piece to the middle of the next. */
function roughPrice(map: WalkMap, chart: Chart, a: number, b: number): number {
  const { width, cell } = map;
  const [ai, bi] = [chart.heart[a] as number, chart.heart[b] as number];
  const [ac, bc] = [ai % width, bi % width];
  const [ar, br] = [(ai - ac) / width, (bi - bc) / width];
  const level = chart.levelOf(b);
  const label = chart.label[level];
  const cost = level === 1 && map.decks ? map.decks.cost : map.cost;
  let sum = 0;
  for (let k = 0; k <= 4; k++) {
    const i = Math.round(ar + ((br - ar) * k) / 4) * width + Math.round(ac + ((bc - ac) * k) / 4);
    sum += label[i] ? (cost[i] as number) : AROUND;
  }
  return (Math.hypot(ac - bc, ar - br) * cell * sum) / 5 / TENTHS;
}

/** A way from piece to piece of the chart: rough, but it always leads there. */
function* roughWay(map: WalkMap, chart: Chart, from: number, to: number): Steps<number[]> {
  const net = yield* netSteps(map);
  const spent = new Float32Array(chart.count).fill(Infinity);
  const before = new Int32Array(chart.count).fill(-1);
  const done = new Uint8Array(chart.count);
  const heap = new Heap();
  const marks = net.marks.filter((m) => (m[to] as number) < Infinity);
  const left = (piece: number): number => {
    let most = 0;
    for (const m of marks) most = Math.max(most, Math.abs((m[piece] as number) - (m[to] as number)));
    return most;
  };
  spent[from] = 0;
  heap.push(from, left(from));
  for (let n = 1; heap.size > 0; n++) {
    if (n % EACH_STEP === 0) yield { done: 0, total: 1 };
    const piece = heap.pop();
    if (done[piece]) continue;
    done[piece] = 1;
    if (piece === to) break;
    for (let k = net.start[piece] as number; k < (net.start[piece + 1] as number); k++) {
      const next = net.to[k] as number;
      const sum = (spent[piece] as number) + (net.price[k] as number);
      if (done[next] || sum >= (spent[next] as number)) continue;
      spent[next] = sum;
      before[next] = piece;
      heap.push(next, sum + left(next));
    }
  }
  const way: number[] = [];
  for (let at = to; at !== -1; at = before[at] as number) way.push(at);
  return way.reverse();
}

/** The cheapest way from square to square through and around the blocks of some pieces: around whatever is there. */
function fineWay(map: WalkMap, chart: Chart, rough: readonly number[], from: Square, to: Square): Square[] {
  const { width, height, decks } = map;
  const SQUARES = BLOCK * BLOCK;
  /** The blocks along the way and around it, each with a place of its own in the lists below. */
  const slot = new Map<number, number>();
  const open: number[] = [];
  for (const piece of rough) {
    const b = chart.blockOf[piece] as number;
    const level = b >= chart.blocks ? 1 : 0;
    const flat = b - level * chart.blocks;
    const col = flat % chart.across;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const near = flat + dr * chart.across + dc;
        if (col + dc < 0 || col + dc >= chart.across || near < 0 || near >= chart.blocks) continue;
        for (const l of decks ? [0, 1] : [0]) if (!slot.has(l * chart.blocks + near)) slot.set(l * chart.blocks + near, open.push(l * chart.blocks + near) - 1);
      }
    }
  }
  const nodeOf = (i: number, level: number): number => {
    const col = i % width;
    const row = (i - col) / width;
    const at = slot.get(level * chart.blocks + (row >> 3) * chart.across + (col >> 3)) ?? -1;
    return at < 0 ? -1 : at * SQUARES + (row & 7) * BLOCK + (col & 7);
  };
  const squareOf = (node: number): [i: number, level: 0 | 1] => {
    const b = open[Math.floor(node / SQUARES)] as number;
    const level = b >= chart.blocks ? 1 : 0;
    const flat = b - level * chart.blocks;
    const inner = node % SQUARES;
    return [(Math.floor(flat / chart.across) * BLOCK + (inner >> 3)) * width + (flat % chart.across) * BLOCK + (inner & 7), level];
  };
  const spent = new Float32Array(open.length * SQUARES).fill(Infinity);
  const before = new Int32Array(open.length * SQUARES).fill(-1);
  const done = new Uint8Array(open.length * SQUARES);
  const goal = nodeOf(to.i, to.level);
  const [tc, tr] = [to.i % width, Math.floor(to.i / width)];
  const left = (i: number): number => {
    const col = i % width;
    const [dx, dy] = [Math.abs(col - tc), Math.abs((i - col) / width - tr)];
    return (Math.max(dx, dy) + (ROOT - 1) * Math.min(dx, dy)) * map.cell;
  };
  const heap = new Heap();
  const first = nodeOf(from.i, from.level);
  spent[first] = 0;
  heap.push(first, left(from.i));
  while (heap.size > 0) {
    const node = heap.pop();
    if (done[node]) continue;
    done[node] = 1;
    if (node === goal) break;
    const [i, level] = squareOf(node);
    const label = chart.label[level];
    const cost = level === 1 && decks ? decks.cost : map.cost;
    const [col, row] = [i % width, Math.floor(i / width)];
    const mine = spent[node] as number;
    const reach = (next: number, j: number, price: number): void => {
      if (next < 0 || done[next]) return;
      const sum = mine + price;
      if (sum >= (spent[next] as number)) return;
      spent[next] = sum;
      before[next] = node;
      heap.push(next, sum + left(j));
    };
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((dr === 0 && dc === 0) || col + dc < 0 || row + dr < 0 || col + dc >= width || row + dr >= height) continue;
        const j = i + dr * width + dc;
        if (!label[j]) continue;
        const slant = dr !== 0 && dc !== 0;
        if (slant && (!label[i + dc] || !label[i + dr * width])) continue;
        if (level === 1 && !(chart.level(i, j) && (!slant || (chart.level(i, i + dc) && chart.level(i, i + dr * width))))) continue;
        reach(nodeOf(j, level), j, (((cost[i] as number) + (cost[j] as number)) / 2 / TENTHS) * map.cell * (slant ? ROOT : 1));
      }
    }
    if (decks && joins(map, i) && chart.label[level === 1 ? 0 : 1][i]) reach(nodeOf(i, 1 - level), i, 0);
  }
  const way: Square[] = [];
  for (let node = goal; node !== -1; node = before[node] as number) {
    const [i, level] = squareOf(node);
    way.push({ i, level });
  }
  return way.reverse();
}

interface Square {
  i: number;
  level: 0 | 1;
}

/** From the middle of each piece to the next: straight where that is free, else around what is there. */
function* stitch(map: WalkMap, chart: Chart, rough: readonly number[], from: Square, to: Square, radius: number): Steps<Spot[]> {
  const stops: Square[] = [from, ...rough.slice(1, -1).map((piece): Square => ({ i: chart.heart[piece] as number, level: chart.levelOf(piece) })), to];
  const out: Spot[] = [middle(map, from.i, from.level)];
  for (let n = 1; n < stops.length; n++) {
    if (n % 20 === 0) yield { done: 0, total: 1 };
    const [a, b] = [stops[n - 1] as Square, stops[n] as Square];
    const [p, q] = [middle(map, a.i, a.level), middle(map, b.i, b.level)];
    if (a.level === b.level && lineCost(map, p, q, radius + SPARE) !== null) out.push(q);
    else out.push(...fineWay(map, chart, [chart.pieceAt(a.i, a.level), chart.pieceAt(b.i, b.level)], a, b).slice(1).map((s) => middle(map, s.i, s.level)));
  }
  return out;
}

/** The same way with a spot at least every metre. */
function closer(points: readonly Spot[]): Spot[] {
  return points.flatMap((b, k): Spot[] => {
    const a = points[k - 1];
    if (!a) return [b];
    const n = a.level === b.level ? Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z))) : 1;
    return Array.from({ length: n }, (_, i) => (i === n - 1 ? b : { x: a.x + ((b.x - a.x) * (i + 1)) / n, z: a.z + ((b.z - a.z) * (i + 1)) / n, level: b.level }));
  });
}

/** Straight lines wherever one is free and costs hardly more than the way it takes the place of. */
function* pull(map: WalkMap, points: readonly Spot[], radius: number): Steps<Spot[]> {
  const out = [points[0] as Spot];
  const last = points.length - 1;
  const spent = [0];
  for (let k = 1; k <= last; k++) {
    if (k % 250 === 0) yield { done: 0, total: 1 };
    spent.push((spent[k - 1] as number) + (lineCost(map, points[k - 1] as Spot, points[k] as Spot, 0) ?? 0));
  }
  yield { done: 0, total: 1 };
  const fits = (a: number, b: number): boolean => lineCost(map, points[a] as Spot, points[b] as Spot, radius + SPARE, ((spent[b] as number) - (spent[a] as number)) * STRAIGHTER + 0.1) !== null;
  for (let at = 0; at < last; ) {
    yield { done: 0, total: 1 };
    // As far as the level stays the same.
    let end = at + 1;
    while (end < last && (points[end + 1] as Spot).level === (points[at] as Spot).level) end++;
    let [good, bad] = [at + 1, end + 1];
    for (let far = 2; good < end; far *= 2) {
      const to = Math.min(end, at + far);
      if (!fits(at, to)) {
        bad = to;
        break;
      }
      good = to;
      if (far > 32) yield { done: 0, total: 1 };
    }
    while (bad <= end && bad - good > 1) {
      const half = (good + bad) >> 1;
      if (fits(at, half)) good = half;
      else bad = half;
      if (half - at > 32) yield { done: 0, total: 1 };
    }
    out.push(points[good] as Spot);
    at = good;
  }
  return out;
}

/**
 * The way from one spot to another that a person would take: on pavements, over crossings, up a bridge and down again.
 * First roughly over the chart, then square by square near that, then pulled straight. Where the target cannot be
 * reached it ends as near as one can get; a building is walked to by its main door.
 */
export function* findPath(map: WalkMap, from: Spot, to: Spot, opts: { radius?: number; doorAt?: DoorAt } = {}): Steps<Path> {
  const { radius = PERSON, doorAt } = opts;
  // It is there, but for a moment after a car was put down somewhere.
  const chart = yield* chartSteps(map);
  const door = to.level === 0 && !isFree(map, to.x, to.z, 0) ? (doorAt?.(to.x, to.z) ?? null) : null;
  const wish: Spot = door ? { ...outsideOf(door), level: 0 } : to;
  const end = yield* nearestSteps(map, from, wish.x, wish.z, wish.level);
  const reached = end.x === wish.x && end.z === wish.z && end.level === wish.level;
  const [a, b] = [squareAt(map, chart, from), squareAt(map, chart, end)];
  const start: Spot = { x: from.x, z: from.z, level: from.level };
  if (a < 0 || b < 0) return { points: [start, start], reached: false, length: 0, door: null };
  const rough = yield* roughWay(map, chart, chart.pieceAt(a, from.level), chart.pieceAt(b, end.level));
  const points = yield* stitch(map, chart, rough, { i: a, level: from.level }, { i: b, level: end.level }, radius);
  let pulled = [start, ...points, end];
  // A second time from spots in between and from the other end, so that the way lies close around corners.
  for (let turn = 0; turn < 2; turn++) pulled = (yield* pull(map, turn === 0 ? pulled : closer(pulled), radius)).reverse();
  const length = pulled.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - (pulled[i] as Spot).x, p.z - (pulled[i] as Spot).z), 0);
  return { points: pulled, reached, length, door: reached ? door : null };
}

