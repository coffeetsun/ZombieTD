import { DESK_LIGHT, FIRMS, type FirmType } from '../../../content/firms.ts';
import { wingRoom, type WingUse } from '../../../content/wings.ts';
import { type Shape, sizeOf } from '../../../core/planar.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import { DOOR_RUN, type Measured, type Pane, Plot, type Rect } from '../plot.ts';
import { groundOf } from '../room.ts';
import { shuffled } from './units.ts';

/**
 * A piece of an office floor cut for the firm that rents it: one large room with others at its dark edges and at its
 * corners, or small rooms on both sides of a corridor of its own. Many ways are tried and judged.
 */
export interface Suite {
  type: FirmType;
  plot: Plot;
  rects: Rect[];
}

const STOP = { done: 0, total: 1 };
const FAR = 60;
const MAIN = 'main';
/** Ways that are tried, and what is as good as it gets. */
const [TRIES, GOOD] = [70, 4];
/** A room that is none costs this much. */
const WRONG = 40;
/** Square metres from which on a plot is measured coarsely. */
const COARSE_FROM = 200;
/** Metres across the corridor of a firm, by the middles of its walls. */
const AISLE = 1.6;

type Box = [number, number, number, number];

/** How dark each spot of a floor is: metres to the nearest glass. */
function darkness(shape: Shape, panes: readonly Pane[]): { x: number; z: number; off: number }[] {
  return groundOf(shape).spots(Math.min(160, Math.max(24, sizeOf(shape) / 2.5))).map(([x, z]) => {
    let off = Infinity;
    for (const [ax, az, bx, bz] of panes) {
      const dx = bx - ax;
      const dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      off = Math.min(off, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return { x, z, off };
  });
}

/** What is wrong with a room, by its size, its shape and its light. */
function flaw(m: Measured, i: number, use: WingUse): number {
  const room = wingRoom(use);
  if (!room) return WRONG;
  const [least, most] = room.size;
  const [size, square, glass] = [m.size[i] as number, m.square[i] as number, m.glass[i] as number];
  let cost = size < least ? 8 + (20 * (least - size)) / least : size > most ? ((size - most) / most) * 8 : 0;
  cost += Math.max(0, room.across - 0.15 - square) * 12 + Math.max(0, (m.loose[i] as number) - 0.6) * 4;
  if (room.light === 'glass' && glass < 1.2) cost += 16;
  if (room.light === 'dark') cost += Math.min(6, glass) * 0.8;
  return cost + Math.max(0, 0.7 - (m.filled[i] as number)) * 6;
}

/** `own` are rooms that it needs besides, because nobody shares them with it. */
export function* cutSuite(shape: Shape, type: FirmType, turn: number, isWay: (x: number, z: number) => boolean, panes: readonly Pane[], rng: Rng, own: readonly WingUse[] = []): Steps<Suite> {
  const size = sizeOf(shape);
  const plot = new Plot(shape, turn, isWay, panes, size > COARSE_FROM);
  const { main, plan, beside = [], must = [] } = FIRMS[type];
  const whole: Rect = { room: MAIN, use: main, box: [-FAR, -FAR, FAR * 5, FAR * 5], entry: true };
  if (plan === 'rows') {
    const rows = yield* inRows(plot, type, own, rng);
    if (rows) return { type, plot, rects: rows };
  }
  const seen = panes.filter(([ax, az, bx, bz]) => groundOf(shape).off((ax + bx) / 2, (az + bz) / 2) < 0.4);
  const dark = plan === 'rows' || seen.length === 0 ? [] : darkness(shape, seen);
  // Where no corridor fits, rooms at the edges of one floor are what is left of it.
  const list = plan === 'rows' ? must.slice(0, size >= 240 ? 5 : size >= 140 ? 3 : size >= 80 ? 2 : 1) : beside.find(([from]) => size >= from)?.[1] ?? [];
  const wanted = [...own, ...list];
  let kept: Rect[] = [whole];
  // With fewer rooms where not all of them fit.
  for (let n = wanted.length; n > 0; n--) {
    // What needs daylight is not asked for where there is none.
    const uses = wanted.slice(0, n).filter((u) => wingRoom(u)?.light !== 'glass' || plot.light > 1.5);
    let best: { rects: Rect[]; cost: number } | null = null;
    for (let i = 0; i < TRIES; i++) {
      if (i % 6 === 5) yield STOP;
      const rects = [whole, ...edges(plot, uses, rng)];
      const cost = judge(plot, rects, dark) + rng.next() * 0.5;
      if (best === null || cost < best.cost) best = { rects, cost };
      if (best.cost < GOOD && i > 20) break;
    }
    if (best && best.cost < WRONG * 0.5) {
      kept = best.rects;
      break;
    }
  }
  return { type, plot, rects: kept };
}

/** Rooms in strips along some of the edges, each strip beginning at a corner. */
function edges(plot: Plot, uses: readonly WingUse[], rng: Rng): Rect[] {
  const { wide, deep, step } = plot;
  const list = shuffled(rng, uses);
  const out: Rect[] = [];
  const sides = shuffled(rng, ['front', 'front', 'left', 'right', 'back'] as const);
  const strips = Math.min(list.length, uses.length > 4 ? rng.int(2, 3) : uses.length > 1 ? rng.int(1, 2) : 1);
  const taken = new Set<string>();
  for (let k = 0, first = 0; k < strips; k++) {
    const count = k === strips - 1 ? list.length - first : Math.max(1, Math.round((list.length - first) / (strips - k)));
    const own = list.slice(first, first + count);
    first += count;
    const side = sides[k] as (typeof sides)[number];
    // Two strips on one side begin at its two ends.
    const other = taken.has(side);
    taken.add(side);
    const across = side === 'front' || side === 'back';
    const long = across ? wide : deep;
    const d = Math.max(2.3, Math.min((across ? deep - step : wide) * 0.46, 2.4 + rng.next() * 2.2));
    const end = other ? 1 : rng.next() < 0.5 ? 0 : 1;
    let t = 0;
    for (const [i, use] of own.entries()) {
      const { size: [least, most], across: thin } = wingRoom(use) as NonNullable<ReturnType<typeof wingRoom>>;
      const w = Math.max(thin + 0.2, Math.min(most, least * (1.15 + rng.next() * 1.3)) / d);
      const [a, b] = [i === 0 ? -FAR : t, t + w];
      t = b;
      // The last one takes what is left when that is no room.
      const until = i === own.length - 1 && long - b < 1.5 ? FAR * 5 : b;
      const [lo, hi] = end === 0 ? [a, until] : [long - until, i === 0 ? FAR * 5 : long - a];
      const box: Box = side === 'front' ? [lo, -FAR, hi, step + d] : side === 'back' ? [lo, deep - d, hi, FAR * 5] : side === 'left' ? [-FAR, lo, d, hi] : [wide - d, lo, FAR * 5, hi];
      out.push({ room: `${use} ${out.length}`, use, box });
    }
  }
  return out;
}

function judge(plot: Plot, rects: readonly Rect[], dark: readonly { x: number; z: number; off: number }[]): number {
  const m = plot.measure(rects);
  const n = m.rooms.length;
  if (m.rooms[0]?.room !== MAIN || n < rects.length) return WRONG * 3;
  const whole = m.size.reduce((s, v) => s + v, 0);
  let cost = (m.front[0] as number) < DOOR_RUN ? WRONG : 0;
  cost += (m.loose[0] as number) * 2 + Math.max(0, 0.5 - (m.size[0] as number) / whole) * 80;
  for (let i = 1; i < n; i++) {
    cost += flaw(m, i, m.rooms[i]?.use as WingUse);
    if ((m.shared[i] as number) < DOOR_RUN) cost += WRONG;
  }
  // Nobody works far from daylight: that is where the other rooms belong.
  const gloom = dark.filter((s) => s.off > DESK_LIGHT && plot.roomAt(m, s.x, s.z) === 0).length;
  return cost + (dark.length > 0 ? (gloom / dark.length) * 30 : 0) + plot.cutOff(m, 0) * 4;
}

/** A corridor of its own with rooms on both sides, or on one where the floor is shallow. */
function* inRows(plot: Plot, type: FirmType, needs: readonly WingUse[], rng: Rng): Steps<Rect[] | null> {
  const { main, must: all = [], lit = {}, dark = {}, wide: [least, most] = [2.6, 4] } = FIRMS[type];
  const must = [...needs, ...all];
  let best: { rects: Rect[]; cost: number } | null = null;
  for (let i = 0; i < TRIES; i++) {
    if (i % 5 === 4) yield STOP;
    // Along the front, or straight in from it.
    const way = i % 4 === 3 ? 'q' : 'p';
    const [long, across, step] = way === 'p' ? [plot.wide, plot.deep, plot.step] : [plot.deep, plot.wide, 0];
    const box = (t0: number, s0: number, t1: number, s1: number): Box => (way === 'p' ? [t0, s0, t1, s1] : [s0, t0, s1, t1]);
    const deep = across - step;
    if (deep < 4.4 || long < 5) continue;
    const two = deep > 7.6 || (way === 'q' && deep > 6.4);
    const near = two ? step + Math.max(2.4, Math.min(deep - AISLE - 2.8, way === 'q' ? deep * (0.3 + 0.3 * rng.next()) : 2.6 + rng.next() * (deep - AISLE - 5.4))) : way === 'q' && rng.next() < 0.5 ? across - AISLE : step;
    const rects: Rect[] = [];
    const row = (from: number, to: number, wider: number): void => {
      if (to - from < 2) return;
      for (let t = 0; t < long - 1; ) {
        let next = t + (least + (most - least) * rng.next()) * wider;
        if (long - next < least * 0.75) next = long;
        else next = plot.free(next, way);
        if (next <= t + 1.2) next = t + least;
        const last = next > long - 1.2;
        rects.push({ room: `r${rects.length}`, use: 'cell', box: box(t === 0 ? -FAR : t, from <= step + 0.01 ? -FAR : from, last ? FAR * 5 : next, to >= across - 0.01 ? FAR * 5 : to) });
        t = last ? long : next;
      }
    };
    if (near > step + 0.1) row(step, near, 1.1);
    row(near + AISLE, across, 1);
    rects.push({ room: MAIN, use: main, box: box(-FAR, near <= step + 0.01 ? -FAR : near, FAR * 5, near >= across - AISLE - 0.01 ? FAR * 5 : near + AISLE), entry: true });
    // People come in to a desk with some space around it.
    if (way === 'p' && two) {
      const w = 2.6 + rng.next() * 2;
      const at = plot.from + (plot.to - plot.from - w) * rng.next();
      rects.push({ room: MAIN, use: main, box: [at, -FAR, at + w, near + 0.2], entry: true });
    } else if (way === 'q') {
      const w = 2.4 + rng.next() * 1.2;
      rects.push({ room: MAIN, use: main, box: [-FAR, -FAR, FAR * 5, plot.step + w], entry: true });
    }
    const m = plot.measure(rects);
    const own = m.rooms.findIndex((r) => r.room === MAIN);
    if (own < 0) continue;
    const whole = m.size.reduce((s, v) => s + v, 0);
    let cost = (m.front[own] as number) < DOOR_RUN ? WRONG * 2 : 0;
    cost += (m.loose[own] as number) * 3 + Math.max(0, (m.size[own] as number) / whole - 0.24) * 60 + plot.cutOff(m, own) * 6;
    // The most important rooms take whatever suits them best, and the others are what there is most of.
    const uses = new Map<string, WingUse>();
    const free = new Set(m.rooms.flatMap((_, k) => (k === own ? [] : [k])));
    for (const use of must) {
      let found: { k: number; v: number } | null = null;
      for (const k of free) {
        const v = flaw(m, k, use);
        if (found === null || v < found.v) found = { k, v };
      }
      if (!found || found.v > 9) {
        cost += 5;
        continue;
      }
      uses.set(m.rooms[found.k]?.room as string, use);
      free.delete(found.k);
      cost += found.v * 0.4;
    }
    const count = new Map<WingUse, number>();
    for (const k of free) {
      let found: { use: WingUse; v: number } | null = null;
      for (const [use, share] of Object.entries((m.glass[k] as number) >= 1.2 ? lit : dark) as [WingUse, number][]) {
        const v = flaw(m, k, use) + (1 + (count.get(use) ?? 0)) * (2.4 / share) + rng.next();
        if (found === null || v < found.v) found = { use, v };
      }
      const use = found?.use ?? 'archive';
      uses.set(m.rooms[k]?.room as string, use);
      count.set(use, (count.get(use) ?? 0) + 1);
      cost += flaw(m, k, use) * 0.5;
    }
    for (let k = 0; k < m.rooms.length; k++) if (k !== own && (m.shared[own * m.rooms.length + k] as number) < DOOR_RUN) cost += WRONG;
    cost += rng.next() * 0.5;
    if (best === null || cost < best.cost) best = { cost, rects: rects.map((r) => (r.room === MAIN ? r : { ...r, use: uses.get(r.room) ?? 'archive', room: `${uses.get(r.room) ?? 'archive'} ${r.room}` })) };
    if (best.cost < GOOD && i > 24) break;
  }
  return best && best.cost < WRONG ? best.rects : null;
}
