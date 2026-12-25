import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import { DOOR_RUN, type Plot, type Rect } from '../plot.ts';
import { programme, type Search, search } from './freeCut.ts';
import { type Draft, FLAT_NEEDS, judge, type Verdict } from './judge.ts';

/**
 * The ways of cutting one flat. Each is drawn with its measures left to chance and may well not fit: many are tried,
 * and one of the good ones is taken. Along `p` lies the corridor, along `q` one goes in.
 */
export interface Site {
  plot: Plot;
  rng: Rng;
  /** Width, and the depth from the front door's wall. */
  w: number;
  d: number;
  /** Where the front lies in q. */
  q: number;
  size: number;
  /** What is drawn now is turned around afterwards, as in a mirror. */
  flip?: boolean;
}

const FAR = 50;
type Box = Rect['box'];
const of = (room: string, use: string, box: Box, entry = false): Rect => ({ room, use, box, ...(entry ? { entry } : {}) });

/** A spot along p where no wall ends in glass at the back. */
const freeAt = ({ plot, w, flip }: Site, p: number): number => (flip ? w - plot.free(w - p, 'p', plot.deep) : plot.free(p, 'p', plot.deep));

const between = (rng: Rng, from: number, to: number): number => from + (to - from) * rng.next();
const shuffled = <T>(rng: Rng, list: readonly T[]): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const k = rng.int(0, i);
    [out[i], out[k]] = [out[k] as T, out[i] as T];
  }
  return out;
};

/** Where the front door may be: near one end of the front as often as anywhere else. */
function entryAt({ plot, rng }: Site, half: number): number | null {
  // The front is known only to a square of the plot.
  const [a, b] = [plot.from + half + 0.2, plot.to - half - 0.2];
  if (b < a) return b > a - 0.7 ? (a + b) / 2 : null;
  const luck = rng.next();
  return luck < 0.35 ? a : luck < 0.7 ? b : between(rng, a, b);
}

/** Splits a stretch into parts that are so wide by turns, the lines between them clear of windows on the side `near`. */
function split(site: Site, way: 'p' | 'q', from: number, to: number, wants: readonly number[], near: number | null): number[] {
  const sum = wants.reduce((s, v) => s + v, 0);
  const out = [from];
  let at = from;
  for (const v of wants.slice(0, -1)) {
    at += ((to - from) * v * between(site.rng, 0.9, 1.1)) / sum;
    out.push(way === 'p' && near === site.plot.deep ? freeAt(site, Math.round(at * 20) / 20) : site.plot.free(Math.round(at * 20) / 20, way, near));
  }
  return [...out, to];
}

/** Rooms that need no light. */
type Wet = 'bath' | 'kitchen' | 'closet' | 'bath2' | 'utility';
const USE: Record<Wet, string> = { bath: 'bath', kitchen: 'kitchen', closet: 'closet', bath2: 'bath', utility: 'utility' };
const FLOOR_OF: Record<Wet, readonly [least: number, want: number]> = { bath: [3.7, 4.6], kitchen: [4.6, 6.8], closet: [1.6, 2.6], bath2: [3.7, 4.4], utility: [3.7, 5] };

/**
 * Lays rooms without windows beside each other in a strip that is `deep`, taking them from the front of the queue. What
 * is too narrow for any of them stays with whatever lies under it.
 */
function lay(queue: Wet[], from: number, to: number, deep: number, box: (a: number, b: number) => Box, toward: 'from' | 'to' = 'from'): Rect[] {
  const wide = to - from;
  const least = (w: Wet): number => Math.max(w === 'closet' ? 0.95 : 2.02, FLOOR_OF[w][0] / deep);
  const taken: Wet[] = [];
  let used = 0;
  while (queue.length > 0 && taken.length < 4) {
    const next = queue.findIndex((w) => used + least(w) <= wide + 1e-6);
    if (next < 0) break;
    const [w] = queue.splice(next, 1) as [Wet];
    taken.push(w);
    used += least(w);
    // Enough, unless what is there would be far larger than it should.
    if (taken.reduce((s, t) => s + Math.max(least(t), FLOOR_OF[t][1] / deep), 0) * 1.25 >= wide) break;
  }
  if (taken.length === 0) return [];
  // Never far larger than they should be: what is over goes to the room behind, at the end away from the hall.
  const enough = taken.reduce((s, t) => s + Math.max(least(t), FLOOR_OF[t][1] / deep), 0) * 1.35;
  if (wide > enough + 0.9) {
    if (toward === 'from') to = from + enough;
    else from = to - enough;
  }
  const spare = to - from - used;
  const want = taken.map((t) => Math.max(0.05, FLOOR_OF[t][1] / deep - least(t) + 0.3));
  const all = want.reduce((s, v) => s + v, 0);
  let at = from;
  return taken.map((t, i) => {
    const a = at;
    at = i === taken.length - 1 ? to : Math.round((at + least(t) + (spare * (want[i] as number)) / all) * 20) / 20;
    return of(t, USE[t], box(a, at));
  });
}

/** Any rooms anywhere, around a hall that begins at the front door: for flats bent around a stair or with a corner cut off. */
function free({ plot, rng, size, q }: Site, dark: boolean): Steps<{ rects: Rect[]; cost: number }[]> {
  const kitchen = size > 44 && rng.next() < 0.45;
  const beds = size < 38 ? 0 : Math.max(1, Math.min(4, Math.round((size - (kitchen ? 34 : 28)) / between(rng, 16, 30))));
  const more = size > 82 ? shuffled(rng, ['bath', 'utility', 'closet', 'dining']).slice(0, rng.int(1, 2)) : [];
  const rooms = beds === 0 ? [{ room: 'studio', use: 'studio', size: size - 8 }, { room: 'bath', use: 'bath', size: 5 }] : programme(size * 0.9, kitchen, beds, more);
  const open = rng.next() < 0.3;
  let last = { e: 0, end: 0 };
  const halls = (before: readonly Rect[] | null): readonly Rect[] => {
    const [from, to] = [plot.from + 1, plot.to - 1];
    const e = before ? last.e : to <= from ? (from + to) / 2 : between(rng, from, to);
    const tree = plot.halls(e);
    const most = Math.min(48, 8 + size * 0.45);
    const near = tree.ends.filter((o) => o.long <= most && (!before || Math.abs(o.long - last.end) < 9));
    const end = near.length > 0 ? rng.pick(near) : null;
    last = { e, end: end?.long ?? 0 };
    return [...(end ? tree.legs(end.i) : []).map((box) => of('entry', 'entry', box)), of('entry', 'entry', [e - 0.85, q - 0.6, e + 0.85, q + 1.5], true)];
  };
  return search(plot, rng, {
    rooms: () => rooms,
    // Without a hall one comes in through the living room.
    halls: open ? () => [] : halls,
    finish: open ? (rects) => rects.map((r) => (r.room === 'living' || r.room === 'studio' ? { ...r, entry: true } : r)) : undefined,
    rows: size > 60 && !open ? 0.4 : 0,
    judge: (m, limits) => judge(m, { dark, needs: FLAT_NEEDS, limits }),
  } as Search, 340);
}

/** What lies along the windows: a living room and so many bedrooms, in any order. */
function backs(site: Site, beds: number, main: 'living' | 'open', from: number, to: number, q: number): Rect[] {
  const { rng, plot } = site;
  const names = [main, ...Array.from({ length: beds }, (_, i) => `bedroom${i}`)];
  // The living room stands at an end more often than between bedrooms.
  const order = rng.next() < 0.65 ? (rng.next() < 0.5 ? names : names.toReversed()) : shuffled(rng, names);
  const ends = split(site, 'p', from, to, order.map((n) => (n === main ? between(rng, 1.25, 1.75) : between(rng, 0.85, 1.15))), plot.deep);
  return order.map((n, i): Rect => of(n === main ? 'living' : n, n === main ? main : 'bedroom', [i === 0 ? -FAR : (ends[i] as number), q, i === order.length - 1 ? FAR : (ends[i + 1] as number), FAR]));
}

const wets = (rng: Rng, kitchen: boolean, more: readonly Wet[] = []): Wet[] => [...shuffled(rng, kitchen ? (['bath', 'kitchen'] as const) : (['bath'] as const)), ...more];

type Way = (site: Site) => Rect[] | null;

export const WAYS: Readonly<Record<string, { from: number; to: number; make: Way }>> = {
  /** One room, and a bathroom in a corner of it. */
  studio: {
    from: 0,
    to: 50,
    make: ({ plot, rng }) => {
      const [bw, bd] = [between(rng, 2, 2.6), between(rng, 2, 2.5)];
      // In a corner of the walls, whichever.
      const [p, q] = rng.next() < 0.7 ? rng.pick(plot.corners) : rng.next() < 0.5 ? [between(rng, 0, plot.wide), rng.next() < 0.5 ? 0 : plot.deep] : [rng.next() < 0.5 ? 0 : plot.wide, between(rng, 0, plot.deep)];
      const box = (at: number, long: number, most: number, way: boolean): [number, number] => (way ? [at < 0.6 ? -FAR : at, at + long] : [at - long, at > most - 0.6 ? FAR : at]);
      const [[p0, p1], [q0, q1]] = [box(p, bw, plot.wide, p < 1 || (p < plot.wide - 1 && rng.next() < 0.5)), box(q, bd, plot.deep, q < 1 || (q < plot.deep - 1 && rng.next() < 0.5))];
      return [of('studio', 'studio', [-FAR, -FAR, FAR, FAR], true), of('bath', 'bath', [p0, q0, p1, q1])];
    },
  },
  /** A hall with the bathroom beside it, and one room behind them. */
  'studio-hall': {
    from: 22,
    to: 58,
    make: (site) => {
      const { rng, q } = site;
      const e = entryAt(site, 0.95);
      if (e === null) return null;
      const f = between(rng, 2.02, 2.3);
      const queue: Wet[] = rng.next() < 0.5 ? ['bath', 'closet'] : ['bath'];
      return [of('studio', 'studio', [-FAR, -FAR, FAR, FAR]), of('entry', 'entry', [e - 0.95, -FAR, e + 0.95, q + f], true), ...sides(site, queue, e - 0.95, e + 0.95, f)];
    },
  },
  /** One comes in through the kitchen. */
  'through-kitchen': {
    from: 20,
    to: 52,
    make: (site) => {
      const { rng, w, q } = site;
      const e = entryAt(site, 1);
      if (e === null) return null;
      const f = between(rng, 2, 2.7);
      const bw = between(rng, 2.02, 2.4);
      const left = e > w / 2;
      const kitchen: Box = left ? [bw, -FAR, FAR, q + f] : [-FAR, -FAR, w - bw, q + f];
      const bath: Box = left ? [-FAR, -FAR, bw, q + f] : [w - bw, -FAR, FAR, q + f];
      return [of('bedsit', 'bedsit', [-FAR, -FAR, FAR, FAR]), of('kitchen', 'kitchen', kitchen, true), of('bath', 'bath', bath)];
    },
  },
  /** A hall in front, a living room with the kitchen in it, and bedrooms beside it. */
  open: { from: 34, to: 82, make: (site) => front(site, 1, 'open') },
  /** The same with a kitchen of its own. */
  closed: { from: 38, to: 92, make: (site) => front(site, 1, 'living') },
  /** An inner corridor with the bedrooms and the living room along it. */
  two: { from: 48, to: 112, make: (site) => spine(site, 2, site.rng.next() < 0.45 ? 'open' : 'living') },
  three: { from: 64, to: 145, make: (site) => spine(site, 3, site.rng.next() < 0.35 ? 'open' : 'living') },
  four: { from: 95, to: 145, make: (site) => spine(site, 4, 'living') },
  /** The living room goes through from the corridor to the windows. */
  through: {
    from: 40,
    to: 130,
    make: (given) => {
      const { rng, w, plot, q } = given;
      // The front door is in the living room.
      const site = { ...given, flip: plot.from > 1.7 ? true : w - plot.to > 1.7 ? false : rng.next() < 0.5 };
      const main = rng.next() < 0.6 ? 'open' : 'living';
      const lw = freeAt(site, between(rng, 3.1, Math.min(5.2, w * 0.55)));
      const beds = w - lw > 9.5 ? 3 : w - lw > 5.8 ? 2 : 1;
      const f = between(rng, 2.02, 2.5);
      const g = 1.3;
      const more: Wet[] = beds > 1 ? shuffled(rng, ['closet', 'utility', 'bath2'] as const) : ['closet'];
      const queue = wets(rng, main === 'living', more);
      const out = [of('living', main, [-FAR, -FAR, lw, FAR], true)];
      const ends = split(site, 'p', lw, w, Array.from({ length: beds }, () => between(rng, 0.85, 1.15)), plot.deep);
      for (let i = 0; i < beds; i++) out.push(of(`bedroom${i}`, 'bedroom', [ends[i] as number, -FAR, i === beds - 1 ? FAR : (ends[i + 1] as number), FAR]));
      const far = beds === 1 ? lw + 1.85 : (ends[beds - 1] as number) + between(rng, 1.85, 2);
      out.push(of('entry', 'entry', [lw, -FAR, lw + 1.3, q + f + g]), of('entry', 'entry', [lw, q + f, w - far < 0.7 ? FAR : far, q + f + g]));
      out.push(...lay(queue, lw + 1.3, w, f, (a, b) => [a, -FAR, b >= w - 0.01 ? FAR : b, q + f]));
      return site.flip ? out.map((r) => ({ ...r, box: [w - r.box[2], r.box[1], w - r.box[0], r.box[3]] })) : out;
    },
  },
  /** For deep flats: a passage along kitchen and bathroom to the rooms at the windows. */
  passage: {
    from: 32,
    to: 120,
    make: (site) => {
      const { rng, w, d, q, plot } = site;
      const e = entryAt(site, 0.8);
      if (e === null) return null;
      const h = 0.8;
      const back = between(rng, Math.max(3, d * 0.34), Math.max(3.6, d * 0.52));
      const deep = d - back;
      if (deep < 2.2) return null;
      const main = rng.next() < 0.55 ? 'open' : 'living';
      const beds = w > 11 ? 2 : w > 5.4 ? 1 : 0;
      const queue = wets(rng, main === 'living', shuffled(rng, ['closet', 'bath2', 'utility'] as const));
      const out = backs(site, beds, main, 0, w, q + deep);
      // What is left beside the passage goes to the rooms behind.
      const beside: Rect[] = [];
      const [left, right] = [e - h, w - e - h];
      for (const [a, b, wide] of [[-FAR, e - h, left], [e + h, FAR, right]] as const) {
        if (wide < 0.9) continue;
        if (wide > 3.4 && !plot.panesQ.some(([, , side]) => (a < 0 ? side < 1 : side > w - 1))) return null;
        // A side with windows of its own is good for a bedroom.
        const sunny = plot.panesQ.some(([, , side]) => (a < 0 ? side < 1 : side > w - 1));
        if (sunny && wide > 2.5 && deep > 2.9 && rng.next() < 0.8) {
          const cut = deep > 6.2 ? plot.free(q + between(rng, 2, 2.4), 'q', a < 0 ? 0 : w) : null;
          beside.push(of('bedroomS', 'bedroom', [a, cut ?? -FAR, b, q + deep]));
          if (cut !== null) beside.push(...lay(queue, Math.max(0, a), Math.min(w, b), cut - q, (x, y) => [x <= 0.01 ? -FAR : x, -FAR, y >= w - 0.01 ? FAR : y, cut]));
        } else beside.push(...lay(queue, q, q + deep, wide, (x, y) => [a, x <= q + 0.01 ? -FAR : x, b, y]));
      }
      const narrow = (wide: number): number => (wide < 0.9 ? FAR : h);
      return [...out, of('entry', 'entry', [e - narrow(left), -FAR, e + narrow(right), q + deep], true), ...beside];
    },
  },
  /** For shallow flats: a corridor at the front wall and every room at the windows. */
  row: {
    from: 34,
    to: 145,
    make: (site) => {
      const { rng, w, q, plot } = site;
      const e = entryAt(site, 0.8);
      if (e === null) return null;
      const g = between(rng, 1.3, 1.45);
      const main = rng.next() < 0.5 ? 'open' : 'living';
      const beds = Math.max(1, Math.min(4, Math.floor((w - (main === 'living' ? 8.4 : 6.4)) / between(rng, 2.7, 3.6))));
      const wet = wets(rng, main === 'living', beds > 2 ? ['bath2'] : []);
      const rooms = [main, ...Array.from({ length: beds }, (_, i) => `bedroom${i}`)];
      const order: string[] = rng.next() < 0.5 ? [...rooms.slice(0, 1), ...wet, ...rooms.slice(1)] : [...rooms.slice(0, 2), ...wet, ...rooms.slice(2)];
      if (rng.next() < 0.5) order.reverse();
      const wants = order.map((n) => (n === main ? between(rng, 4, 5.2) : n.startsWith('bedroom') ? between(rng, 2.7, 3.3) : n === 'kitchen' ? 2.2 : 2));
      const ends = split(site, 'p', 0, w, wants, plot.deep);
      const out = order.map((n, i): Rect => of(n === main ? 'living' : n, n === main ? main : n.startsWith('bedroom') ? 'bedroom' : USE[n as Wet], [i === 0 ? -FAR : (ends[i] as number), -FAR, i === order.length - 1 ? FAR : (ends[i + 1] as number), FAR]));
      // The corridor ends where the last door is.
      const [a, b] = [Math.min(e - 0.8, (ends[1] as number) - between(rng, 1.85, 2)), Math.max(e + 0.8, (ends.at(-2) as number) + between(rng, 1.85, 2))];
      return [...out, of('entry', 'entry', [Math.max(-1, a), -FAR, Math.min(w + 1, b), q + g], true)];
    },
  },
  /** For corners: bedrooms along the side wall. */
  corner: {
    from: 55,
    to: 145,
    make: (site) => {
      const { rng, w, d, q, plot } = site;
      const e = entryAt(site, 0.8);
      if (e === null) return null;
      const right = plot.panesQ.some(([, , side]) => side > w - 1) && (rng.next() < 0.5 || !plot.panesQ.some(([, , side]) => side < 1));
      const side = right ? w : 0;
      const cw = between(rng, 2.9, 3.9);
      const x = (from: number, to: number): [number, number] => (right ? [w - to, w - from] : [from, to]);
      const main = rng.next() < 0.5 ? 'open' : 'living';
      const count = d > 9.5 ? 3 : 2;
      const ends = split(site, 'q', q, plot.deep, Array.from({ length: count }, () => between(rng, 0.85, 1.15)), side);
      const f = between(rng, 2.02, 2.4);
      const out = [of('living', main, [-FAR, -FAR, FAR, FAR])];
      const [c0, c1] = x(0, cw);
      for (let i = 0; i < count; i++) out.push(of(`bedroom${i}`, 'bedroom', [right ? c0 : -FAR, i === 0 ? -FAR : (ends[i] as number), right ? FAR : c1, i === count - 1 ? FAR : (ends[i + 1] as number)]));
      const queue = wets(rng, main === 'living', ['closet', 'bath2']);
      const [h0, h1] = x(cw, cw + 1.35);
      out.push(of('entry', 'entry', [h0, q + f, h1, (ends[count - 1] as number) + 1.7]));
      const [a, b] = right ? [Math.min(e - 0.8, h0), h1] : [h0, Math.max(e + 0.8, h1)];
      out.push(of('entry', 'entry', [a, q + f, b, q + f + 1.3]), of('entry', 'entry', [e - 0.8, -FAR, e + 0.8, q + f + 0.1], true));
      const [r0, r1] = right ? [0, c0] : [c1, w];
      for (const [p, t] of [[r0, e - 0.8], [e + 0.8, r1]] as const) out.push(...lay(queue, p, t, f, (m, n) => [m <= 0.01 ? -FAR : m, -FAR, n >= w - 0.01 ? FAR : n, q + f], t < e ? 'to' : 'from'));
      return out;
    },
  },
};
export const FLAT_WAYS = Object.keys(WAYS);

/** Rooms without windows to both sides of a hall. */
function sides(site: Site, queue: Wet[], a: number, b: number, f: number): Rect[] {
  const { w, q, rng } = site;
  const parts = [[0, a], [b, w]] as const;
  return (rng.next() < 0.5 ? parts : parts.toReversed()).flatMap(([p, t]) => (t - p < 0.9 ? (t - p > 0.02 ? [of('entry', 'entry', [p <= 0.01 ? -FAR : p, -FAR, t >= w - 0.01 ? FAR : t, q + f])] : []) : lay(queue, p, t, f, (m, n) => [m <= 0.01 ? -FAR : m, -FAR, n >= w - 0.01 ? FAR : n, q + f], p === 0 ? 'to' : 'from')));
}

/** Hall and rooms without windows in front, the others behind them. */
function front(site: Site, beds: number, main: 'living' | 'open'): Rect[] | null {
  const { rng, w, q } = site;
  const e = entryAt(site, 0.95);
  if (e === null) return null;
  const f = between(rng, 2.02, 2.6);
  const queue = wets(rng, main === 'living', rng.next() < 0.6 ? ['closet'] : []);
  const out = backs(site, beds, main, 0, w, q + f);
  // The hall is wide enough to lead to both rooms behind it, if the line between them is near.
  const cut = out.map((r) => r.box[2]).filter((p) => p < FAR && Math.abs(p - e) < 2.6)[0];
  const [a, b] = cut === undefined ? [e - 0.95, e + 0.95] : [Math.min(e - 0.8, cut - 1.85), Math.max(e + 0.8, cut + 1.85)];
  const [h0, h1] = [Math.max(0, a), Math.min(w, b)];
  return [...out.map((r) => ({ ...r, box: [r.box[0], -FAR, r.box[2], FAR] as const })), of('entry', 'entry', [h0, -FAR, h1, q + f], true), ...sides(site, queue, h0, h1, f)];
}

function spine(site: Site, beds: number, main: 'living' | 'open'): Rect[] | null {
  const { rng, w, q } = site;
  const e = entryAt(site, 0.8);
  if (e === null) return null;
  const f = between(rng, 2.02, 2.5);
  const g = 1.3;
  const queue = wets(rng, main === 'living', shuffled(rng, beds > 2 ? (['bath2', 'closet', 'utility'] as const) : (['closet', 'utility'] as const)));
  const out = backs(site, beds, main, 0, w, q + f).map((r): Rect => ({ ...r, box: [r.box[0], -FAR, r.box[2], FAR] }));
  const wet = sides(site, queue, e - 0.8, e + 0.8, f);
  // As long as it takes to reach every room on either side.
  const inner = [...out, ...wet].filter((r) => r.use !== 'entry').flatMap((r) => [r.box[0] <= -FAR ? r.box[2] - 1.85 : null, r.box[2] >= FAR ? r.box[0] + 1.85 : null]).filter((v) => v !== null);
  const [a, b] = [Math.min(e - 0.8, ...inner), Math.max(e + 0.8, ...inner)];
  return [...out, of('entry', 'entry', [a < 0.7 ? -FAR : a, q + f, b > w - 0.7 ? FAR : b, q + f + g]), of('entry', 'entry', [e - 0.8, -FAR, e + 0.8, q + f + 0.05], true), ...wet];
}

/** A balcony cut out of the room behind it: metres deep, and the least that must be left of the room. */
const [DEEP, LEFT] = [1.25, 2.9];

/** Puts a balcony behind the wall where the outside shows one. `at` are its ends along p, at the back. */
export function withBalcony(plot: Plot, rects: readonly Rect[], at: readonly [number, number]): Rect[] | null {
  const living = rects.find((r) => (r.use === 'living' || r.use === 'open' || r.use === 'studio' || r.use === 'bedsit') && Math.min(r.box[2], at[1]) - Math.max(r.box[0], at[0]) > 2.2);
  if (!living) return null;
  const [a, b] = [Math.max(living.box[0], at[0]), Math.min(living.box[2], at[1])];
  // Never a nook beside it that is too narrow to stand in.
  const [p0, p1] = [a - Math.max(0, living.box[0]) < 1.2 ? living.box[0] : a, Math.min(plot.wide, living.box[2]) - b < 1.2 ? living.box[2] : b];
  if (plot.deep - DEEP - Math.max(living.box[1], plot.step) < LEFT) return null;
  return [...rects, of('balcony', 'balcony', [p0, plot.deep - DEEP, p1, FAR])];
}

/** The ways of cutting that suit a flat, the best first. `used` are ways its neighbours have. There is always one. */
export function* cutFlat(plot: Plot, rng: Rng, balcony: readonly [number, number] | null, used: ReadonlyMap<string, number> = new Map()): Steps<Draft[]> {
  const site: Site = { plot, rng, w: plot.wide, d: plot.deep - plot.step, q: plot.step, size: plot.size };
  let dark = plot.light < 0.6;
  const found: (Draft & { cost: number })[] = [];
  const attempt = (way: string, make: Way, most: number): void => {
    for (let [tries, judged, good] = [0, 0, 0]; judged < most && tries < most * 6 && good < 3; tries++) {
      const rects = make(site);
      if (!rects) continue;
      judged++;
      const { cost, flaw } = judge(plot.measure(rects), { dark, needs: FLAT_NEEDS });
      if (flaw !== null) continue;
      good++;
      keep(way, rects, cost);
    }
  };
  const keep = (way: string, rects: Rect[], cost: number): void => {
    const out = balcony && withBalcony(plot, rects, balcony);
    const open = out ? judgeWith(plot, out, dark) : null;
    found.push(out && open?.flaw === null ? { way, rects: out, cost: open.cost } : { way, rects, cost: cost + (balcony ? 0.3 : 0) });
  };
  for (const [way, { from, to, make }] of Object.entries(WAYS)) if (plot.size >= from * 0.92 && plot.size <= to * 1.05) {
    attempt(way, make, 12);
    yield { done: 0, total: 1 };
  }
  // An awkward one: whatever will do, at last with rooms that have no light.
  for (let tries = 0; found.length < 2 && tries < 5 && plot.size > 18; tries++) {
    dark ||= tries >= 3 && found.length === 0;
    for (const some of yield* free(site, dark)) keep(`free ${tries}`, some.rects, some.cost + 0.4);
  }
  // Those that are about as good take turns by luck, so that not all flats of a size are alike.
  const drafts = found
    .map((f) => ({ ...f, cost: f.cost + (used.get(f.way) ?? 0) * 0.35 + rng.next() * 0.9 }))
    .sort((a, b) => a.cost - b.cost)
    // Should the first not come out as drawn, another way is tried before more of the same.
    .map((f, i, all) => ({ ...f, turn: all.slice(0, i).filter((o) => o.way === f.way).length }))
    .sort((a, b) => a.turn - b.turn)
    .slice(0, 8)
    .map(({ way, rects }) => ({ way, rects }));
  // One large room, with a bathroom where there is space for it.
  for (let tries = 0; tries < 150; tries++) {
    const rects = (WAYS.studio as { make: Way }).make(site) as Rect[];
    const m = plot.measure(rects);
    if ((m.loose[0] as number) > 0.4 || (m.loose[1] ?? 1) > 0.4 || (m.size[1] ?? 0) > 9 || (m.square[1] ?? 0) < 1.7 || (m.shared[1] as number) < DOOR_RUN || (m.front[0] as number) < 1.5) continue;
    drafts.push({ way: 'studio', rects });
    break;
  }
  return [...drafts, { way: 'whole', rects: [of('studio', 'studio', [-FAR, -FAR, FAR, FAR], true)] }];
}

/** Light comes to a room through the balcony before it. */
function judgeWith(plot: Plot, rects: readonly Rect[], dark: boolean): Verdict {
  const m = plot.measure(rects);
  const out = m.rooms.findIndex((r) => r.use === 'balcony');
  const living = m.rooms.findIndex((r) => r.room === 'living' || r.room === 'studio' || r.room === 'bedsit');
  if (out >= 0 && living >= 0) m.glass[living] = (m.glass[living] as number) + (m.glass[out] as number);
  return judge(m, { dark, needs: FLAT_NEEDS });
}
