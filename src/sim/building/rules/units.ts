import { TRADE_FACTS, type Trade } from '../../../content/trades.ts';
import { BACK_ROOMS, type BackRoom, backsOf, type BackUse, BEHIND, SMALL_TOILET, UNIT_LEADS } from '../../../content/units.ts';
import { type Seg, type Shape, sizeOf } from '../../../core/planar.ts';
import { contains } from '../../../core/poly.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Use } from '../cut.ts';
import type { Frame } from '../frame.ts';
import { DOOR_RUN, type Measured, Plot, type Rect } from '../plot.ts';
import { type Ground, groundOf } from '../room.ts';
import type { Storey } from '../storeys.ts';
import { pieces } from './blocks.ts';
import { boxAt, linesOf, type Unit } from './boxes.ts';

/** Shops, places to eat and practices: a piece of floor with a way in, cut into the room for customers and what lies behind it. */

const STOP = { done: 0, total: 1 };
const FAR = 60;
const FRONT = 'front';
/** Units of a floor are counted from here on, apart from its homes. */
export const UNITS = 1000;
/** Ways to cut a unit that are tried for each list of back rooms. */
const TRIES = 36;
/** From this many square metres on a unit is measured coarsely. */
const COARSE_FROM = 130;

/** A unit with its rooms, ready to be asked about. */
export interface Fitted {
  trade: Trade;
  ground: Ground;
  plot: Plot;
  rects: Rect[];
}

/** What a unit has of its own where the house has the rest: which rooms lie behind it, and how large its stock is at most. */
export interface Own {
  backs?: readonly BackUse[];
  stock?: number;
  /** Ways to cut it that are tried, where the usual number is not enough. */
  tries?: number;
}

/** Cuts one unit. `isWay` says from where people come in. What stands at one of the `open` spots is in the room for customers: they pass there. */
export function* fitOut(shape: Shape, trade: Trade, turn: number, isWay: (x: number, z: number) => boolean, rng: Rng, open: readonly (readonly [number, number])[] = [], own: Own = {}): Steps<Fitted> {
  const size = sizeOf(shape);
  const plot = new Plot(shape, turn, isWay, [], size > COARSE_FROM);
  const whole: Rect[] = [{ room: FRONT, use: trade, box: [-FAR, -FAR, FAR * 5, FAR * 5], entry: true }];
  const out: Fitted = { trade, ground: groundOf(shape), plot, rects: whole };
  const wanted = own.backs ?? backsOf(trade, size);
  // One that lies round a stair hangs together no better than it does with nothing in it.
  const bends = own.tries ? (plot.measure(whole).loose[0] as number) + 2 : 0;
  // With fewer rooms where not all of them fit.
  for (let n = wanted.length; n > 0; n--) {
    const uses = wanted.slice(0, n);
    let best: { rects: Rect[]; cost: number } | null = null;
    const tries = own.tries ?? (manyRooms(trade) ? TRIES * 3 : TRIES);
    for (let i = 0; i < tries; i++) {
      if (i % 6 === 5) yield STOP;
      const rects = [...(whole as Rect[]), ...behind(plot, trade, uses, 1 + (i / tries) * 0.8, rng, own.stock)];
      const m = plot.measure(rects);
      const cost = judge(m, trade, uses, own.stock, bends) + rng.next() * 0.5;
      if (cost < WRONG && plot.cutOff(m, 0) < 1 && open.every((o) => plot.roomAt(m, ...o) <= 0) && (best === null || cost < best.cost)) best = { rects, cost };
    }
    if (best) return { ...out, rects: best.rects };
  }
  return out;
}

const WRONG = 100;

type Box = [number, number, number, number];
/** A clinic and a police post are mostly the rooms behind their first one, and a department store has them at more than one of its sides. */
const manyRooms = (trade: Trade): boolean => trade === 'hospital' || trade === 'police' || trade === 'department';
const roomFor = (use: BackUse, many: boolean): BackRoom => (many && use === 'toilet' ? SMALL_TOILET : BACK_ROOMS[use]);
/** So many rooms are not all along one side. */
const MANY = 4;
/** Boxes for the rooms behind, in a strip along the back, down one side, or in a corner. */
function behind(plot: Plot, trade: Trade, uses: readonly BackUse[], more: number, rng: Rng, stock = Infinity): Rect[] {
  const { wide, deep, step } = plot;
  const many = manyRooms(trade);
  const least = uses.reduce((s, u) => s + roomFor(u, many).size[0] * 1.15, 0);
  const most = uses.reduce((s, u) => s + (u === 'stock' ? Math.min(stock * 0.9, BACK_ROOMS[u].size[1]) : BACK_ROOMS[u].size[1]), 0);
  const area = Math.min(most, Math.max(least, plot.size * BEHIND[TRADE_FACTS[trade].does] * (0.8 + 0.45 * rng.next())) * more);
  const luck = rng.next();
  const left = rng.next() < 0.5;
  if (many && uses.length >= MANY && rng.next() < 0.65) {
    // Too many for one side: some along the back, the others before them down one side.
    const n = Math.ceil(uses.length / 2) + rng.int(0, 1);
    const [d, w] = [2.6 + rng.next() * 1.6, 2.6 + rng.next() * 1.4];
    const from = step + (rng.next() < 0.5 ? -FAR : Math.max(0, (deep - step - d) * 0.45 * rng.next()));
    const side: Box = left ? [-FAR, from, w, deep - d] : [wide - w, from, FAR * 5, deep - d];
    return [...along(plot, [-FAR, deep - d, FAR * 5, FAR * 5], uses.slice(0, n), rng, 0.4, many), ...along(plot, side, uses.slice(n), rng, 0.4, many).map((r): Rect => ({ ...r, room: `${r.room} beside` }))];
  }
  // As deep as it takes: a wall at a slant leaves less of a box than it looks.
  const grown = (of: (v: number) => Box, to: number): Box => {
    let v = 2;
    while (v < to && plot.within(of(v)) < area) v += 0.1;
    return of(Math.min(v, Math.max(2, to)));
  };
  let box: Box;
  if (luck < 0.45) {
    // Along the back.
    box = grown((v) => [-FAR, deep - v, FAR * 5, FAR * 5], (deep - step) * 0.6);
  } else if (luck < 0.62) {
    // All down one side.
    box = grown((v) => (left ? [-FAR, -FAR, v, FAR * 5] : [wide - v, -FAR, FAR * 5, FAR * 5]), Math.min(wide * 0.5, wide - 1.9));
  } else if (luck < 0.88) {
    // In a stretch of one side.
    const from = step + (deep - step) * (0.12 + 0.4 * rng.next());
    const to = Math.min(deep, from + (deep - step) * (0.3 + 0.35 * rng.next()));
    box = grown((v) => (left ? [-FAR, from, v, to] : [wide - v, from, FAR * 5, to]), Math.min(wide * 0.6, wide - 1.6));
  } else {
    // What is left beside it is a way to walk, or nothing.
    const some = Math.max(2.1, wide * (0.4 + 0.45 * rng.next()));
    const w = wide - some < 1.7 ? FAR * 5 : some;
    box = grown((v) => (left ? [-FAR, deep - v, w, FAR * 5] : [Math.max(-FAR, wide - w), deep - v, FAR * 5, FAR * 5]), (deep - step) * 0.8);
  }
  return along(plot, box, uses, rng, 0.9, many);
}

/** Lays rooms side by side in a box, along its longer side, each as wide as it wants to be, or up to `spread` more. */
export function along(plot: Plot, box: readonly [number, number, number, number], uses: readonly BackUse[], rng: Rng, spread = 0.9, many = false): Rect[] {
  const seen = [Math.max(0, box[0]), Math.max(0, box[1]), Math.min(plot.wide, box[2]), Math.min(plot.deep, box[3])] as const;
  const [w, d] = [seen[2] - seen[0], seen[3] - seen[1]];
  const way = w >= d ? 0 : 1;
  const [long, short] = way === 0 ? [w, d] : [d, w];
  // The first is what the unit needs most: it takes what the others leave. Toilets are at an end.
  const [main, ...others] = uses as [BackUse, ...BackUse[]];
  const toilets = others.filter((u) => u === 'toilet');
  const rest = shuffled(rng, others.filter((u) => u !== 'toilet'));
  const middle = [main, ...rest];
  if (rng.next() < 0.5) middle.reverse();
  const order = rng.next() < 0.5 ? [...middle, ...toilets] : [...toilets, ...middle];
  const first = order.indexOf(main);
  const wants = order.map((u, i): number => {
    const { size: [from, to], across } = roomFor(u, many);
    if (i === first) return 0;
    return Math.max(across + 0.15, Math.min(to, from * (1.15 + rng.next() * spread)) / short);
  });
  const spare = long - wants.reduce((s, v) => s + v, 0);
  let at = seen[way] as number;
  return order.map((use, i): Rect => {
    const from = i === 0 ? (box[way] as number) : at;
    at = Math.round((at + (i === first ? spare : (wants[i] as number))) * 20) / 20;
    const to = i === order.length - 1 ? (box[way + 2] as number) : at;
    return { room: `${use} ${i}`, use, box: way === 0 ? [from, box[1], to, box[3]] : [box[0], from, box[2], to] };
  });
}

/** What is wrong with a way of cutting a unit, or how far it is from a good one. */
export function judge(m: Measured, trade: Trade, uses: readonly BackUse[], stock = Infinity, bends = 0): number {
  const { rooms, size, square, loose, front, filled, shared } = m;
  const n = rooms.length;
  if (n !== uses.length + 1) return WRONG;
  const whole = size.reduce((s, v) => s + v, 0);
  const own = size[0] as number;
  if (own < whole * (manyRooms(trade) ? 0.36 : 0.5) || (front[0] as number) < DOOR_RUN - 0.4 || (loose[0] as number) > Math.max(1.5, whole * 0.02, bends)) return WRONG;
  let cost = Math.max(0, 0.75 - (filled[0] as number)) * 4 + Math.max(0, 0.55 - (square[0] as number) / Math.sqrt(own)) * 6;
  for (let i = 1; i < n; i++) {
    const use = rooms[i]?.use as BackUse;
    const { size: [least, most], across } = roomFor(use, manyRooms(trade));
    const s = size[i] as number;
    if (s < least || (square[i] as number) < across - 0.12 || (loose[i] as number) > 1.2 || (use === 'stock' && s > stock)) return WRONG;
    if (s > most) cost += ((s - most) / most) * 3;
    cost += Math.max(0, 0.6 - (square[i] as number) / Math.sqrt(s)) * 3;
  }
  // From the shop on, everything behind has to be reached.
  const reached = new Set([0]);
  for (const i of reached) {
    const on = UNIT_LEADS[i === 0 ? FRONT : (rooms[i]?.use ?? '')] ?? {};
    for (let k = 1; k < n; k++) if (!reached.has(k) && on[rooms[k]?.use as BackUse] !== undefined && (shared[i * n + k] as number) >= DOOR_RUN) reached.add(k);
  }
  if (reached.size < n) return WRONG;
  // Whoever eats there does not go through the kitchen to wash their hands.
  if (TRADE_FACTS[trade].does === 'cooks') for (let k = 1; k < n; k++) if (rooms[k]?.use === 'toilet' && (shared[k] as number) < DOOR_RUN) cost += 2;
  return cost;
}

/** What a spot of a unit is for. `index` tells the units of a floor apart. */
export function useIn({ plot, rects }: Fitted, index: number, x: number, z: number): Use {
  const rect = plot.rectAt(rects, x, z) ?? (rects[0] as Rect);
  return { use: rect.use, name: `unit ${index} ${rect.room}`, home: UNITS + index, entry: rect.room === FRONT };
}

export const linesIn = ({ plot, rects }: Fitted): Seg[] => plot.lines(rects);

/** Doors within a unit, and into it from what is not one. Null where there is none; undefined when neither side is a unit. */
export function unitLeads(from: Use, to: Use, into: number | null): number | null | undefined {
  const [a, b] = [(from.home ?? 0) >= UNITS, (to.home ?? 0) >= UNITS];
  if (!a && !b) return undefined;
  if (a && b) return from.home === to.home ? (UNIT_LEADS[from.entry ? FRONT : from.use]?.[to.use as BackUse] ?? null) : null;
  if (b) return to.entry && from.use !== 'lift' && from.use !== 'store' ? into : null;
  // Only through a shop to a stair or a lift when there is no other way.
  return to.use === 'core' && from.entry ? 30 : to.use === 'lift' ? 45 : null;
}

/** The units that lie behind shop doors in a building of another kind: each a box from its door in, with its rooms. */
export function* fitUnits(frame: Frame, storey: Storey, units: readonly Unit[], rng: Rng): Steps<{ lines: Seg[]; at(x: number, z: number): Use | null }> {
  const fitted: { corner: number[]; f: Fitted; index: number }[] = [];
  for (const unit of units) {
    const index = Number(unit.name.split(' ')[1]);
    const d = frame.doors[index];
    const trade = frame.tenants.doors.get(index)?.trade;
    const shape = storey.shapes.flatMap((s) => pieces(s, linesOf(unit), (x, z) => (contains([unit.corner.flat()], x, z) ? 1 : 0))).filter((p) => p.name === 1).sort((a, b) => sizeOf(b.shape) - sizeOf(a.shape))[0]?.shape;
    if (!d || !trade || !shape) continue;
    yield STOP;
    const before = [boxAt(d, -0.8, 0.8, -1, 0.02).flat()];
    fitted.push({ corner: unit.corner.flat(), index, f: yield* fitOut(shape, trade, Math.atan2(d.nz, d.nx) + Math.PI / 2, (x, z) => contains(before, x, z), rng.fork('unit', index)) });
  }
  return {
    lines: [...units.flatMap(linesOf), ...fitted.flatMap(({ f }) => linesIn(f))],
    at: (x, z) => {
      const own = fitted.find((u) => contains([u.corner], x, z));
      return own ? useIn(own.f, own.index, x, z) : null;
    },
  };
}

export function shuffled<T>(rng: Rng, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const k = rng.int(0, i);
    [out[i], out[k]] = [out[k] as T, out[i] as T];
  }
  return out;
}
