import { LEADS } from '../../../content/homes.ts';
import { type Seg, sizeOf } from '../../../core/planar.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import { at, type Box, type Core, corners, longOf, offBox } from '../cores.ts';
import { coresOn, cutFloor, type Use } from '../cut.ts';
import type { Door } from '../doors.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import { type Measured, Plot, type Rect } from '../plot.ts';
import { groundOf } from '../room.ts';
import type { Storey } from '../storeys.ts';
import { bare } from './bare.ts';
import { cameOut, flats, panesFor } from './flats.ts';
import { roomy, type Search, search, share, type Wanted } from './freeCut.ts';
import { type Draft, judge, type Limits, type Verdict } from './judge.ts';

/** A house: rooms around the hall that its stair stands in, floor by floor. */
export const HOUSE = 2;

/** Square metres. A house no larger than this is one room. */
const HUT = 30;
/** Metres of floor before a stair, for whoever comes off it. */
const APRON = 1.2;
const FAR = 50;
const STEPS = 420;
const STOP = { done: 0, total: 1 };

/** What a floor is to have. The way it is cut is named by where one comes in and how it hangs together. */
interface Way {
  name: string;
  /** A hall from the front door to the stair, a small one behind the door, or none: then one comes into the living room. With `in` the stair itself stands in the large room of a small house. */
  hall: 'through' | 'porch' | 'none' | 'on' | 'in';
  kitchen: boolean;
}
const BELOW: readonly Way[] = [
  { name: 'hall and kitchen', hall: 'through', kitchen: true },
  { name: 'hall, all in one', hall: 'through', kitchen: false },
  { name: 'porch and kitchen', hall: 'porch', kitchen: true },
  { name: 'porch, all in one', hall: 'porch', kitchen: false },
  { name: 'through the living room', hall: 'none', kitchen: true },
  { name: 'one open floor', hall: 'none', kitchen: false },
  { name: 'long hall', hall: 'on', kitchen: true },
  { name: 'long hall, all in one', hall: 'on', kitchen: false },
];
const ABOVE: readonly Way[] = [
  { name: 'landing', hall: 'none', kitchen: false },
  { name: 'upper corridor', hall: 'on', kitchen: false },
];

const SMALL: Way = { name: 'the stair in the room', hall: 'in', kitchen: false };

const lanes = (c: Core): Box => [c.land, -c.lane, longOf(c), c.lane];

export function* house(frame: Frame, storey: Storey, rng: Rng, whole: Rng): Steps<FloorPlan> {
  return (yield* cutHouse(frame, storey, rng, whole)).plan;
}

/** The plan of one floor of a house and the name of the way it was cut. */
export function* cutHouse(frame: Frame, storey: Storey, rng: Rng, whole: Rng): Steps<{ plan: FloorPlan; way: string }> {
  const cores = coresOn(frame, storey.floor);
  // One that is a tower, or has a shop in it, is no house inside.
  if (frame.cores.some((c) => !c.open)) return { plan: yield* flats(frame, storey, rng, whole), way: 'tower' };
  if (storey.floor === 0 && frame.doors.some((d) => d.kind === 'shop')) return { plan: yield* bare(frame, storey, rng, whole), way: 'shop' };
  const luck = whole.fork('floor', storey.floor);
  const parts: { plot: Plot; ground: ReturnType<typeof groundOf>; drafts: Draft[]; at: number; own: Core[]; doors: Door[] }[] = [];
  for (const [i, shape] of storey.shapes.entries()) {
    const g = groundOf(shape);
    const own = cores.filter((c) => g.has(...at(c, c.land / 2, 0)));
    const plot = new Plot(shape, g.turn, null, panesFor(frame, storey), false, (x, z) => own.some((c) => offBox(c, lanes(c), x, z) === 0));
    const doors = storey.floor === 0 ? frame.doors.filter((d) => g.has(d.x - d.nx * 0.45, d.z - d.nz * 0.45)) : [];
    yield STOP;
    const drafts = yield* cutPart(plot, storey, frame.storeys.some((s) => s.floor > 0), own, doors, luck.fork(i));
    parts.push({ plot, ground: g, drafts, at: 0, own, doors });
  }
  const rectsOf = (p: (typeof parts)[number]): readonly Rect[] => (p.drafts[p.at] as Draft).rects;
  const useAt = (x: number, z: number): Use => {
    const i = parts.findIndex((p) => p.ground.has(x, z));
    const part = parts[Math.max(0, i)] as (typeof parts)[number];
    const rect = part.plot.rectAt(rectsOf(part), x, z);
    return { use: rect?.use ?? 'living', name: `${i} ${rect?.room}`, home: 0 };
  };
  const leads = (from: Use, to: Use): number | null => LEADS[from.use]?.[to.use] ?? null;
  // Walls can come out a little off from how they were drawn. The first whose rooms all came out is taken, or the one that lost the least.
  let best: { plan: FloorPlan; way: string; lost: number } | null = null;
  let rounds = 0;
  for (;;) {
    const lines: Seg[] = parts.flatMap((p) => p.plot.lines(rectsOf(p)));
    const plan = yield* cutFloor(frame, storey, { lines, useAt, order: ['landing'], leads }, 'house', HOUSE);
    const now = parts.map((p) => p.drafts[p.at] as Draft);
    const wanted = now.flatMap((d) => [...new Map(d.rects.map((r) => [r.room, r.use])).values()]);
    // One room instead of a home is the last thing to give in to.
    const lost = lostOf(wanted, plan.rooms.map(cameOut)) + (now.some((d) => d.way === ONE) ? 50 : 0);
    if (!best || lost < best.lost) best = { plan, way: now.map((d) => d.way).join(', '), lost };
    if (best.lost === 0) return best;
    if (parts.some((p) => p.at + 1 < p.drafts.length)) {
      for (const p of parts) p.at = Math.min(p.at + 1, p.drafts.length - 1);
      continue;
    }
    // None came out well: other ones, a few times. In a crooked outline that takes long, and where a score of searches found nothing at all that was it.
    if (best.lost < BAD || ++rounds > 2 || parts.every((p) => p.plot.wide * p.plot.deep > LONG && p.drafts.every((d) => d.way === ONE))) return best;
    for (const [i, p] of parts.entries()) [p.drafts, p.at] = [yield* cutPart(p.plot, storey, frame.storeys.some((s) => s.floor > 0), p.own, p.doors, luck.fork(i, rounds)), 0];
  }
}

const ONE = 'one room';
/** Square metres of the box around a floor. Searching one larger than this takes long, however little of it is the house. */
const LONG = 400;
/** From here on something a home needs is missing, or a strip of floor is left over. */
const BAD = 15;
const NEEDED: ReadonlySet<string> = new Set(['living', 'open', 'kitchen', 'bath', 'bedroom']);
/** How much a floor lacks of the rooms it was drawn with. */
function lostOf(wanted: readonly string[], found: readonly string[]): number {
  const count = (list: readonly string[], use: string): number => list.filter((u) => u === use).length;
  let lost = 0;
  for (const use of new Set([...wanted, ...found])) {
    const [a, b] = [count(wanted, use), count(found, use)];
    if (a === b) continue;
    // A strip cut off from its room comes out as one room more.
    lost += use === 'slit' || (b > a && use !== 'closet') ? (b - a) * 20 : b === 0 && NEEDED.has(use) ? 100 : use === 'closet' ? 1 : Math.abs(a - b) * 3;
  }
  return lost;
}

const whole = (use: string, room = use): Rect => ({ room, use, box: [-FAR, -FAR, 400, 400] });

/** Ways to cut one piece of a floor, the best first. The last one always holds. */
function* cutPart(plot: Plot, storey: Storey, stairs: boolean, cores: readonly Core[], doors: readonly Door[], rng: Rng): Steps<Draft[]> {
  if (storey.floor < 0) return [{ way: 'cellar', rects: [whole('cellar')] }];
  const free = plot.size - cores.reduce((s, c) => s + c.lane * 2 * (longOf(c) - c.land), 0);
  const ground = storey.floor === 0;
  const box = (points: readonly (readonly [number, number])[]): Rect['box'] => {
    const own = points.map((p) => plot.toOwn(...p));
    const [ps, qs] = [own.map((p) => p[0]), own.map((p) => p[1])];
    // Nothing is left between a stair and a wall that it all but touches.
    const near = (v: number, most: number): number => (v < 0.95 ? -FAR : v > most - 0.95 ? FAR : v);
    return [near(Math.min(...ps), plot.wide), near(Math.min(...qs), plot.deep), near(Math.max(...ps), plot.wide), near(Math.max(...qs), plot.deep)];
  };
  const landings = cores.map((c, i): Rect => ({ room: `landing${i}`, use: 'landing', box: box(corners(c, [-APRON, -c.lane - 0.05, longOf(c) + 0.05, c.lane + 0.05])) }));
  const main = doors.find((d) => d.kind === 'main') ?? doors[0];
  const back = doors.filter((d) => d.kind === 'back');
  // A part of the ground floor with no stair and no front door is one more room.
  const all = !stairs ? 'studio' : ground ? 'open' : 'bedsit';
  const one: Draft = { way: ONE, rects: [whole(all), ...(free > 14 ? landings : [])] };
  if (sizeOf(plot.shape) <= HUT && ground && !stairs) return [{ way: ONE, rects: [whole('studio')] }];
  const from = main ?? null;
  const starts: [number, number][] = [...(from ? [[from.x - from.nx * 0.75, from.z - from.nz * 0.75] as [number, number]] : []), ...(from ? [] : cores.map((c) => at(c, c.land * 0.4, 0)))];
  const found: (Draft & { cost: number })[] = [];
  const consider = function* (way: Way, light: boolean, strict: boolean, few: boolean, heat: number): Steps<void> {
    const rooms = way.hall === 'in' ? share(free, [ground ? 'open' : 'bedsit', ground && free < 24 ? 'wc' : 'bath']) : few ? fewRooms(ground, stairs, free) : roomsFor(ground, stairs, free, way.kitchen, rng);
    const path = from ? plot.toOwn(from.x - from.nx * 0.85, from.z - from.nz * 0.85) : null;
    const [core] = cores;
    const foot = core ? plot.toOwn(...at(core, -APRON / 2, 0)) : null;
    const fixed: Rect[] = way.hall === 'in' ? landings.map((l) => (ground ? { ...l, room: 'living', use: 'open' } : { ...l, room: 'bedsit0', use: 'bedsit' })) : [...landings];
    if (way.hall === 'porch' && path) fixed.push({ room: 'entry', use: 'entry', box: [path[0] - 0.95, path[1] - 0.95, path[0] + 0.95, path[1] + 0.95] });
    // The way from the front door to the stair is one hall with the floor before it.
    const [start, name] = path && ground ? [path, way.hall === 'through' ? 'landing0' : 'entry'] : [foot, 'landing0'];
    /** The same halls are always the same list, so that what was worked out for them once will do. */
    const lists = new Map<readonly Rect['box'][], readonly Rect[]>();
    const withLegs = (legs: readonly Rect['box'][]): readonly Rect[] => {
      const known = lists.get(legs) ?? [...fixed, ...legs.map((b): Rect => ({ room: name, use: name === 'entry' ? 'entry' : 'landing', box: b }))];
      lists.set(legs, known);
      return known;
    };
    const reach = (list: readonly Rect['box'][]): number => Math.max(...list.map((b) => Math.max(b[2] - b[0], b[3] - b[1])));
    let straight: readonly Rect[] | null = null;
    let ends: readonly number[] | null = null;
    const halls = (): readonly Rect[] => {
      if (way.hall === 'through' && start && foot) {
        if (straight) return straight;
        const tree = plot.halls(...start);
        const [near] = tree.ends.map((e) => ({ e, off: tree.off(e.i, ...foot) })).sort((a, b) => a.off - b.off || a.e.long - b.e.long);
        return (straight = near ? withLegs(tree.legs(near.e.i)) : fixed);
      }
      if ((way.hall !== 'through' && way.hall !== 'on') || !start) return fixed;
      const tree = plot.halls(...start);
      ends ??= tree.ends.filter((e) => e.long > 8 && e.long < 16 + free * 0.4).map((e) => e.i);
      if (ends.length === 0) return fixed;
      // The longer it goes straight on, the more rooms can lie on it.
      let [best, far] = [null as readonly Rect['box'][] | null, -Infinity];
      for (let n = 0; n < 5; n++) {
        const legs = tree.legs(rng.pick(ends));
        const long = reach(legs);
        if (long > far) [best, far] = [legs, long];
      }
      return best ? withLegs(best) : fixed;
    };
    const verdict = (m: Measured, limits: Limits): Verdict => {
      const begins = starts.map((s) => plot.roomAt(m, ...s)).filter((i) => i >= 0);
      const needs: string[][] = ground ? [way.kitchen ? ['kitchen'] : ['open'], ...(stairs ? [] : [['bath'], ['bedroom']])] : [[way.hall === 'in' ? 'bedsit' : 'bedroom']];
      const out = judge(m, { dark: !light, begins, needs, suite: !ground, snug: few ? (heat > 20 ? 0.45 : 0.2) : 0.12, wide: few ? 3 : free > 90 ? 1.5 : 1.15, limits });
      if (out.part) return out;
      const wrong = (flaw: string, cost: number): void => {
        out.flaw ??= flaw;
        out.cost += cost;
      };
      const useOf = (i: number): string => m.rooms[i]?.use ?? '';
      if (from && !['entry', 'landing', 'living', 'open'].includes(useOf(begins[0] ?? -1))) wrong('the front door is in the wrong room', 14);
      for (const d of back) {
        const use = useOf(plot.roomAt(m, d.x - d.nx * 0.75, d.z - d.nz * 0.75));
        if (['kitchen', 'utility', 'open', 'living', 'dining', 'entry', 'landing'].includes(use)) continue;
        if (strict || use === 'bedroom' || use === 'bath' || use === 'wc') wrong('the back door is in the wrong room', 12);
        else out.cost += 2;
      }
      return out;
    };
    const luck = rng.next() * 1.6;
    for (const { rects, cost } of yield* search(plot, rng, { rooms: () => rooms, halls, rows: way.hall === 'none' ? 0 : 0.75, heat, judge: verdict } satisfies Search, STEPS)) found.push({ way: way.name, rects, cost: cost + luck });
  };
  const ways = (ground ? BELOW : ABOVE).filter((w) => (free > 34 || !w.kitchen || w.hall === 'none') && (w.hall !== 'on' || free > 48) && (w.hall !== 'through' || cores.length > 0));
  for (const [light, strict, few] of [[true, true, false], [true, false, false], [false, false, true]] as const) {
    // Some of the ways, by luck: which ones a house is given is a good part of what makes it different.
    const order = few ? (free < 55 && cores.length > 0 ? [SMALL, SMALL, SMALL, SMALL] : ways.filter((w) => !w.kitchen).flatMap((w) => [w, w, w])) : [...ways, ...(ways.length < 4 ? [...ways, ...ways] : [])];
    for (let tries = 0; order.length > 0 && new Set(found.map((f) => f.way)).size < (tries < 3 ? 2 : 1) && tries < (few ? 9 : 6); tries++) {
      const [way] = order.splice(rng.int(0, order.length - 1), 1) as [Way];
      yield* consider(way, light, strict, few, tries > 5 ? 21 : tries % 2 === 0 ? 2 : 14);
      yield STOP;
    }
    if (found.length > 0) break;
  }
  return [...found.sort((a, b) => a.cost - b.cost).map(({ way, rects }) => ({ way, rects })), one, { way: ONE, rects: [whole(all)] }];
}

/** The few large rooms of a floor that no other cut came right for. */
function fewRooms(ground: boolean, stairs: boolean, free: number): readonly Wanted[] {
  const beds = (from: number): string[] => Array.from({ length: Math.max(1, Math.round((free - from) / 32)) }, () => 'bedroom');
  return share(free * 0.9, !ground ? ['bath', ...beds(8)] : stairs ? ['open', 'wc', ...(free > 60 ? ['dining'] : []), ...(free > 110 ? ['study'] : [])] : ['open', 'bath', ...beds(50)]);
}

/** What the rooms of a floor are, by how much of it there is. */
function roomsFor(ground: boolean, stairs: boolean, free: number, kitchen: boolean, rng: Rng): readonly Wanted[] {
  const uses: string[] = !ground ? ['bath', 'bedroom'] : [...(kitchen ? ['living', 'kitchen'] : ['open']), ...(stairs ? (free > 34 ? ['wc'] : []) : ['bath', 'bedroom'])];
  // What else there may be, the likeliest first, with some of it left out by luck.
  const more = !ground
    ? ['bedroom', 'closet', 'bedroom', 'bath', 'study', 'bedroom', 'closet', 'bedroom', 'study', 'bedroom']
    : stairs
      ? ['dining', 'utility', 'study', 'closet', 'bedroom', 'bath', 'closet', 'bedroom', 'study', 'bedroom']
      : ['bedroom', 'closet', 'bedroom', 'utility', 'dining', 'bath', 'bedroom', 'study', 'closet', 'bedroom', 'bath', 'study', 'utility'];
  // Halls and walls take their part, and rooms in houses are wide.
  const goal = free * (0.7 + 0.12 * rng.next());
  for (const use of more) {
    if (roomy(uses) >= goal) break;
    if (rng.next() < 0.75) uses.push(use);
  }
  return share(free * 0.88, uses);
}
