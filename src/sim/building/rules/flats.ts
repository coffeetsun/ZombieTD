import { HOME_ROOMS, LEADS, SHARED } from '../../../content/homes.ts';
import { layOut, type Seg, type Shape, segsOf, sizeOf, spotIn } from '../../../core/planar.ts';
import { contains } from '../../../core/poly.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import { at, type Box, type Core, corners, INNER, liftBox, longOf, offBox, stairBox, within } from '../cores.ts';
import { Corridors } from '../corridors.ts';
import { clipLine, coreLines, coresOn, coreUse, cutFloor, type Use } from '../cut.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan, Room } from '../plan.ts';
import { type Pane, Plot, type Rect } from '../plot.ts';
import { Ground, groundOf } from '../room.ts';
import type { Storey } from '../storeys.ts';
import { windowsOn } from '../windows.ts';
import { bare, boxAt, linesOf, type Unit, unitSteps } from './bare.ts';
import { cutFlat } from './flatCuts.ts';
import type { Draft } from './judge.ts';

export const FLATS = 1;

/** Square metres. Below the first a floor is one flat; up to the second it is, when two would be too small. */
const [ONE, MAYBE_ONE] = [90, 150];
/** The least and the most of a flat, a little inside what is allowed: blocks are measured coarsely. */
const [LEAST, MOST] = [29, 138];
/** What the flats of a building are like: about so large. */
const SIZES = [36, 48, 60, 74, 92] as const;
/** A flat has this much glass at least, in metres, and this much wall for its front door. */
const [GLASS, FRONT] = [1.1, 1.6];
const PASSAGE = 1.6;
/** Metres of floor before a stair. */
const APRON = 1.35;
/** Only blocks smaller than this are looked at for a stair that all but cuts them in two. */
const NECKS = 260;
const STOP = { done: 0, total: 1 };

/** A piece of floor with a purpose. */
interface Part {
  shape: Shape;
  use: 'flat' | 'store';
}
interface Flat {
  plot: Plot;
  ground: Ground;
  /** Ways to cut it, the best first, and which of them is used. */
  drafts: Draft[];
  at: number;
}
/** What a floor of flats looks like, before it is made into rooms. */
interface Scheme {
  lines: Seg[];
  flats: Flat[];
  shared: (x: number, z: number) => string | null;
}

/** The outline of a floor by its coordinates: floors with the same one are cut alike, whichever is asked for first. */
const outlineOf = (storey: Storey): string => storey.shapes.map((s) => s.map((r) => r.join()).join('/')).join(' ');

/** Floors with one outline have one plan: it is made once for them. */
const made = new WeakMap<Frame, Map<string, FloorPlan>>();
/** A flat whose rooms did not all come out is cut another way, so often. */
const TRIES = 7;

/** Corridors past the stairs, flats along them, each with windows and cut into rooms, and a lobby on the ground floor. */
export function* flats(frame: Frame, storey: Storey, rng: Rng, whole: Rng): Steps<FloorPlan> {
  if (storey.floor < 0) return yield* bare(frame, storey, rng);
  const cores = coresOn(frame, storey.floor);
  const name = `${storey.floor === 0} ${cores.map((c) => c.id)} ${storey.shapes.map((s) => `${s[0]?.length} ${Math.round(sizeOf(s) * 100)}`)}`;
  const known = made.get(frame) ?? new Map<string, FloorPlan>();
  made.set(frame, known);
  // The same frame may be planned with another seed.
  const luck = whole.fork(name);
  const own = `${name} ${outlineOf(storey)} ${luck.fork('own').next()}`;
  const had = known.get(own);
  const plan = had ?? (yield* fromScheme(frame, storey, yield* schemeOf(frame, storey, cores, luck)));
  known.set(own, plan);
  return { ...plan, floor: storey.floor, stairs: cores.map((c) => ({ core: c.id, up: c.to > storey.floor, down: c.from < storey.floor })) };
}

/** Square metres. A floor no larger than this may be one room around its stair. */
const PLAIN = 110;

/** A small floor that cannot be cut up: a lobby on the ground floor, and above it one room to live in. */
export function* plainFlat(frame: Frame, storey: Storey): Steps<FloorPlan | null> {
  if (storey.area > PLAIN || storey.floor < 0) return null;
  const units = storey.floor === 0 && frame.doors.some((d) => d.kind === 'shop') ? yield* unitSteps(frame, storey, coresOn(frame, 0)) : [];
  const use = storey.floor === 0 ? 'lobby' : 'studio';
  const useAt = (x: number, z: number): Use => {
    const unit = units.find((u) => contains([u.corner.flat()], x, z));
    return unit ? { use: 'unit', name: unit.name } : { use, name: use, ...(use === 'studio' ? { home: 0, entry: true } : {}) };
  };
  return yield* cutFloor(frame, storey, { lines: units.flatMap(linesOf), useAt, order: [use, 'core', 'unit', 'lift'] }, 'flats', FLATS);
}

const rectsOf = (f: Flat): readonly Rect[] => (f.drafts[f.at] as Draft).rects;

function* fromScheme(frame: Frame, storey: Storey, { lines, flats: homes, shared }: Scheme): Steps<FloorPlan> {
  const useAt = (x: number, z: number): Use => {
    const home = homes.findIndex((f) => f.ground.has(x, z));
    const own = homes[home];
    const rect = own?.plot.rectAt(rectsOf(own), x, z);
    if (own && rect) return { use: rect.use, name: `${home} ${rect.room}`, home, entry: rectsOf(own).some((r) => r.entry && r.room === rect.room) };
    const use = shared(x, z);
    return use === null ? { use: 'store', name: null } : use.startsWith('unit') ? { use: 'unit', name: use } : { use, name: use };
  };
  for (let tries = 0; ; tries++) {
    const plan = yield* cutFloor(frame, storey, { lines: [...lines, ...homes.flatMap((f) => f.plot.lines(rectsOf(f)))], useAt, order: ['corridor', 'lobby', 'core', 'store', 'lift'], leads }, 'flats', FLATS);
    if (tries === TRIES) return plan;
    const found = homes.map(() => [] as string[]);
    for (const r of plan.rooms) {
      const spot = SHARED.has(r.use) ? null : spotIn([r.ring, ...r.holes]);
      if (!spot) continue;
      found[homes.findIndex((f) => f.ground.has(spot.x, spot.z))]?.push(cameOut(r));
    }
    let again = false;
    homes.forEach((f, i) => {
      const wanted = [...new Map(rectsOf(f).map((r) => [r.room, r.use])).values()].sort().join();
      if ((found[i] as string[]).sort().join() === wanted || f.at + 1 >= f.drafts.length) return;
      f.at++;
      again = true;
    });
    if (!again) return plan;
  }
}

/** What a room is for as it came out. One that is a slit counts as something else. */
export function cameOut(r: Room): string {
  const [u0, v0, u1, v1] = groundOf([r.ring, ...r.holes]).box;
  return Math.min(u1 - u0, v1 - v0) < (HOME_ROOMS[r.use]?.across ?? 0) - 0.35 ? 'slit' : r.use;
}

/** Which doors there are on a floor of flats: one from what is shared into each, and none from one into another. */
export function leads(from: Use, to: Use): number | null {
  const [out, into] = [SHARED.has(from.use), SHARED.has(to.use)];
  if (out && into) {
    // A lift opens to where people wait for it, and a unit is no way through.
    if (from.use === 'lift' || from.use === 'unit' || from.use === 'store') return null;
    if (to.use === 'lift') return from.use === 'core' ? 6 : from.use === 'store' ? null : 1;
    if (to.use === 'unit') return 8;
    return to.use === 'store' ? 4 : 1;
  }
  if (out) return to.entry && from.use !== 'lift' && from.use !== 'unit' && from.use !== 'store' ? 5 : null;
  if (into) return to.use === 'lift' || to.use === 'core' ? 40 : null;
  return from.home === to.home ? (LEADS[from.use]?.[to.use] ?? null) : null;
}

/** The windows of a floor by the highest floor with its outline, where the least stands against them. */
export function panesFor(frame: Frame, storey: Storey): Pane[] {
  const outline = outlineOf(storey);
  const top = frame.storeys.findLast((s) => s.floor > 0 && (s.shapes === storey.shapes || outlineOf(s) === outline)) ?? storey;
  const from = storey.floor === 0 ? storey : top;
  return storey.shapes.flatMap((shape) =>
    segsOf(shape).flatMap(([ax, az, bx, bz]): Pane[] => {
      const long = Math.hypot(bx - ax, bz - az) || 1;
      const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
      return windowsOn(frame.pieces, { ax, az, bx, bz }, from.base, from.base + from.height).map((o) => [ax + dx * o.from, az + dz * o.from, ax + dx * o.to, az + dz * o.to]);
    }),
  );
}

/** The box around an open stair with the landing before it, which a floor of flats closes off. */
const WELL = 1.15;
const wellOf = (c: Core): Box => {
  const lift = liftBox(c);
  const [, v0, , v1] = stairBox(c);
  return [-WELL, lift ? Math.min(v0, lift[1]) : v0, longOf(c), lift ? Math.max(v1, lift[3]) : v1];
};

function* schemeOf(frame: Frame, storey: Storey, cores: readonly Core[], rng: Rng): Steps<Scheme> {
  const panes = panesFor(frame, storey);
  const units = storey.floor === 0 && frame.doors.some((d) => d.kind === 'shop') ? yield* unitSteps(frame, storey, cores) : [];
  const like = rng.pick(SIZES);
  const out: Scheme = { lines: units.flatMap(linesOf), flats: [], shared: () => null };
  const tests: ((x: number, z: number) => string | null)[] = [];
  out.shared = (x, z) => {
    const unit = units.find((u) => contains([u.corner.flat()], x, z));
    if (unit) return unit.name;
    for (const test of tests) {
      const use = test(x, z);
      if (use) return use;
    }
    return null;
  };
  for (const shape of withoutUnits(storey, units)) {
    const g = groundOf(shape);
    const own = cores.filter((c) => g.has(...at(c, c.land / 2, 0)));
    const wells = own.filter((c) => c.open);
    const well = (x: number, z: number): boolean => wells.some((c) => offBox(c, wellOf(c), x, z) < INNER / 2);
    const shut = [...coreLines(own), ...wells.flatMap((c) => around(corners(c, wellOf(c), INNER / 2)))];
    const free = own.reduce((sum, c) => sum - (longOf(c) + 0.15) * (2 * c.lane + 0.15) - (c.lift ? 3 : 0), g.size);
    let best: { turn: number; score: number; parts: Part[]; shared: (x: number, z: number) => string | null; lines: Seg[] } | null = null;
    // On a small floor one flat may be better than two that are too small.
    for (const single of g.size < ONE || own.length === 0 ? [true] : g.size < MAYBE_ONE ? [false, true] : [false]) {
      let ways: Corridors | null = null;
      if (!single) {
        ways = new Corridors(shape, own);
        yield* ways.grow(true);
      }
      const halls = storey.floor === 0 ? entrances(frame, g, own, ways) : [];
      // Where the main door opens right into the corridor, all of that is the lobby.
      const through = storey.floor === 0 && frame.doors.some((d) => d.kind === 'main' && (ways?.has(d.x - d.nx * 0.5, d.z - d.nz * 0.5) ?? false));
      const shared = (x: number, z: number): string | null => {
        if (well(x, z) || ways?.has(x, z)) return through ? 'lobby' : 'corridor';
        const hall = halls.find((h) => inBox(h.box, x, z));
        return hall ? (through ? 'lobby' : hall.use) : null;
      };
      const lines = (): Seg[] => [...shut, ...(ways?.boxesOf() ?? []).flatMap(around), ...halls.flatMap((h) => around(h.box))];
      const isWay = (x: number, z: number): boolean => {
        if (coreUse(own, x, z) === null) return shared(x, z) !== null;
        // Behind the wall of a stair there is a way in only at its landing.
        return own.some((c) => {
          const [u, v] = within(c, x, z);
          return !c.open && u < c.land + 0.1 && u > -INNER && Math.abs(v) < c.lane + INNER;
        });
      };
      const turn = ways?.ground.turn ?? g.turn;
      yield STOP;
      let blocks = blocksOf(shape, own, lines(), shared);
      // Every part of the floor that is worth it lies on a corridor.
      for (let more = 0; ways && more < 3; more++) {
        const apart = blocks.find((b) => {
          const plot = new Plot(b, turn, isWay, panes, true);
          return plot.size > 12 && plot.to - plot.from < FRONT;
        });
        const ground = apart && groundOf(apart);
        if (!ground || !ways.extend((x, z) => ground.has(x, z))) break;
        blocks = blocksOf(shape, own, lines(), shared);
        yield STOP;
      }
      const parts: Part[] = [];
      for (const block of blocks) parts.push(...(yield* chop(block, turn, isWay, panes, like, g.size < ONE ? 14 : LEAST - 1, rng.fork('chop', Math.round((block[0]?.[0] ?? 0) * 100), Math.round((block[0]?.[1] ?? 0) * 100)))));
      const homes = parts.filter((p) => p.use === 'flat').map((p) => sizeOf(p.shape));
      const score = homes.length === 0 ? -1 : homes.filter((s) => s >= LEAST).reduce((s, v) => s + v, 0) / free - (homes.some((s) => s < LEAST) ? 0.3 : 0);
      if (best === null || score > best.score) best = { turn, score, parts, shared, lines: lines() };
      if (!single && homes.length > 1 && homes.every((s) => s >= LEAST)) break;
    }
    if (!best) continue;
    const { turn, parts, shared, lines } = best;
    out.lines.push(...lines);
    tests.push((x, z) => (g.has(x, z) ? shared(x, z) : null));
    const isWay = (x: number, z: number): boolean => shared(x, z) !== null || own.some((c) => {
      const [u, v] = within(c, x, z);
      return !c.open && u < c.land + 0.1 && u > -INNER && Math.abs(v) < c.lane + INNER;
    });
    const used = new Map<string, number>();
    for (const [i, { shape: s, use }] of parts.entries()) {
      out.lines.push(...segsOf(s));
      if (use === 'store') continue;
      yield STOP;
      const plot = new Plot(s, turn, isWay, panes);
      const drafts = yield* cutFlat(plot, rng.fork('flat', i), storey.floor > 0 ? balconyOf(frame, plot) : null, used);
      const [first] = drafts as [Draft];
      used.set(first.way, (used.get(first.way) ?? 0) + 1);
      out.flats.push({ plot, ground: groundOf(s), drafts, at: 0 });
    }
  }
  return out;
}

const around = (corner: readonly (readonly [number, number])[]): Seg[] => corner.map((p, i): Seg => [...p, ...(corner[(i + 1) % corner.length] as readonly [number, number])]);
const inBox = (box: readonly (readonly [number, number])[], x: number, z: number): boolean => contains([box.flat()], x, z);

/** The floor without its shops, as shapes that do not touch. */
function withoutUnits(storey: Storey, units: readonly Unit[]): Shape[] {
  if (units.length === 0) return storey.shapes;
  return storey.shapes.flatMap((shape) => pieces(shape, units.flatMap(linesOf), (x, z) => (units.some((u) => contains([u.corner.flat()], x, z)) ? 1 : 0)).filter((p) => p.name === 0 && sizeOf(p.shape) > 3).map((p) => p.shape));
}

/** A shape cut by lines, with pieces of one name that touch made one. */
function pieces(shape: Shape, lines: readonly Seg[], nameAt: (x: number, z: number) => number): { shape: Shape; name: number }[] {
  const laid = layOut([...segsOf(shape), ...lines]);
  const g = groundOf(shape);
  const names = laid.faces.map((f) => {
    const spot = spotIn(f);
    return spot && g.has(spot.x, spot.z) ? nameAt(spot.x, spot.z) : -1;
  });
  const group = names.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : find(group[i] as number));
  for (const e of laid.edges) if (e.left >= 0 && e.right >= 0 && names[e.left] === names[e.right]) group[find(e.left)] = find(e.right);
  const roots = names.flatMap((n, i) => (n >= 0 && group[i] === i ? [i] : []));
  const net = laid.join(names.map((n, i) => (n < 0 ? -1 : roots.indexOf(find(i)))));
  return roots.map((r, i) => ({ shape: net.faces[i] ?? [], name: names[r] as number })).filter((p) => (p.shape[0]?.length ?? 0) >= 6);
}

/** What is left of a floor between corridors, stairs and halls. */
const blocksOf = (shape: Shape, cores: readonly Core[], lines: readonly Seg[], shared: (x: number, z: number) => string | null): Shape[] =>
  pieces(shape, lines, (x, z) => (coreUse(cores, x, z) !== null || shared(x, z) !== null ? 1 : 0)).filter((p) => p.name === 0 && sizeOf(p.shape) > 2).map((p) => p.shape);

/** Cuts a block into flats, half by half, as long as both halves can be homes. */
function* chop(block: Shape, turn: number, isWay: (x: number, z: number) => boolean, panes: readonly Pane[], like: number, least: number, rng: Rng): Steps<Part[]> {
  const out: Part[] = [];
  const queue = [block];
  while (queue.length > 0) {
    yield STOP;
    const shape = queue.shift() as Shape;
    const plot = new Plot(shape, turn, isWay, panes, true);
    const size = plot.size;
    // Where a stair all but cuts it in two, it is cut there: each side has its own way in, or is a store.
    const fine = plot.size < NECKS ? new Plot(shape, turn, isWay, panes) : null;
    const neck = fine?.apart([ALL])[0];
    if (fine && neck && neck.size > 5) {
      const line = necked(fine);
      const parts = line ? cutBy(shape, plot, line) : [];
      if (parts.length > 1) {
        queue.push(...parts);
        continue;
      }
    }
    const good = plot.light >= GLASS && plot.to - plot.from >= FRONT;
    if (!good || size < least) {
      out.push({ shape, use: 'store' });
      continue;
    }
    const goal = like * (0.72 + 0.62 * rng.next());
    if (size < LEAST * 2 || size < Math.min(goal * 1.45, MOST)) {
      out.push({ shape, use: 'flat' });
      continue;
    }
    const cut = halve(plot, goal, rng);
    if (!cut) out.push({ shape, use: 'flat' });
    else {
      const halves = cutBy(shape, plot, cut);
      if (halves.length < 2) out.push({ shape, use: 'flat' });
      else queue.push(...halves);
    }
  }
  return out;
}

type Line = [p0: number, q0: number, p1: number, q1: number];
const ALL: Rect = { room: 'all', use: 'flat', box: [-50, -50, 400, 400] };

function cutBy(shape: Shape, plot: Plot, [p0, q0, p1, q1]: Line): Shape[] {
  const line = clipLine(shape, ...plot.fromOwn(p0, q0), ...plot.fromOwn(p1, q1));
  return pieces(shape, line, (x, z) => {
    const [p, q] = plot.toOwn(x, z);
    return p0 === p1 ? Number(p > p0) : Number(q > q0);
  }).map((h) => h.shape);
}

const sidesOf = (way: 'p' | 'q', line: number): Rect[] =>
  way === 'p' ? [{ room: 'a', use: '', box: [-50, -50, line, 400] }, { room: 'b', use: '', box: [line, -50, 400, 400] }] : [{ room: 'a', use: '', box: [-50, -50, 400, line] }, { room: 'b', use: '', box: [-50, line, 400, 400] }];

/** The line along a side of a stair that leaves two sound pieces, the larger as large as can be. */
function necked(plot: Plot): Line | null {
  let best: { line: Line; most: number } | null = null;
  for (const way of ['p', 'q'] as const) {
    for (const at of way === 'p' ? plot.turnsP : plot.turnsQ) {
      const m = plot.measure(sidesOf(way, at));
      if ((m.loose[0] as number) > 3 || (m.loose[1] as number) > 3) continue;
      // Whoever gets no way in is of no use.
      const most = Math.max(...[0, 1].map((i) => ((m.front[i] as number) >= FRONT ? (m.size[i] as number) : 0)));
      if (best === null || most > best.most + 0.5) best = { line: way === 'p' ? [at, -1, at, plot.deep + 1] : [-1, at, plot.wide + 1, at], most };
    }
  }
  return best && best.most > 0 ? best.line : null;
}

/** The line that best cuts a flat of about this size off a block: from end to end of it. */
function halve(plot: Plot, goal: number, rng: Rng): Line | null {
  let best: { line: Line; cost: number } | null = null;
  const parts = Math.max(2, Math.round(plot.size / goal));
  for (const way of ['p', 'q'] as const) {
    const long = way === 'p' ? plot.wide : plot.deep;
    if (long < 6.4) continue;
    for (let at = 3.2 + rng.next() * 0.4; at < long - 3.1; at += Math.max(0.5, long / 60)) {
      const line = plot.free(Math.round(at * 20) / 20, way);
      const m = plot.measure(sidesOf(way, line));
      let cost = way === 'q' ? 0.5 : 0;
      let ok = true;
      for (const i of [0, 1]) {
        const size = m.size[i] as number;
        // From a block far too large its dark part may go to waste.
        const dark = (m.glass[i] as number) < GLASS;
        if (dark && plot.size > MOST && size > 15) cost += 1.2 + size / plot.size;
        else if (dark || size < LEAST) ok = false;
        if ((m.front[i] as number) < FRONT + 0.2 || (m.loose[i] as number) > 0.5 || (m.square[i] as number) < 3) ok = false;
        cost += Math.max(0, 0.62 - (m.square[i] as number) / Math.sqrt(size)) * (size < goal * 1.5 ? 2.5 : 0.4);
      }
      if (!ok || [0, 1].every((i) => (m.glass[i] as number) < GLASS)) continue;
      // Both halves make whole flats of the size that is wanted.
      const share = ((m.size[0] as number) / plot.size) * parts;
      cost += Math.abs(share - Math.max(1, Math.min(parts - 1, Math.round(share)))) * 1.6 + rng.next() * 0.25;
      if (best === null || cost < best.cost) best = { line: way === 'p' ? [line, -1, line, plot.deep + 1] : [-1, line, plot.wide + 1, line], cost };
    }
  }
  if (best && (best.cost < 2.2 || plot.size > MOST)) return best.line;
  return null;
}

interface Hall {
  use: 'lobby' | 'corridor';
  box: [x: number, z: number][];
}

/** From each door of the ground floor to the nearest corridor or stair: a lobby behind the main one, passages behind others. */
function entrances(frame: Frame, g: Ground, cores: readonly Core[], ways: Corridors | null): Hall[] {
  const out: Hall[] = [];
  const before = cores.filter((c) => !c.open).map((c) => ({ c, goal: at(c, -APRON / 2, 0) }));
  const goals: [number, number][] = [
    ...cores.filter((c) => c.open).map((c) => at(c, -WELL / 2, 0)),
    ...before.map((b) => b.goal),
    ...(ways?.strips ?? []).flatMap(({ way, line, from, to }) => Array.from({ length: Math.max(2, Math.ceil((to - from) / 1.5)) }, (_, i, n = Math.max(2, Math.ceil((to - from) / 1.5))) => {
      const v = from + 0.8 + ((to - from - 1.6) * i) / (n - 1);
      return g.fromOwn(...(way === 'u' ? ([v, line] as const) : ([line, v] as const)));
    })),
  ];
  for (const d of frame.doors) {
    if (d.kind === 'shop' || !g.has(d.x - d.nx * 0.45, d.z - d.nz * 0.45)) continue;
    const main = d.kind === 'main';
    let best: { boxes: [number, number][][]; cost: number; goal: readonly [number, number] } | null = null;
    const half = main ? (g.size < ONE ? 0.85 : 1.7) : Math.max(PASSAGE / 2, d.width / 2 + 0.35);
    for (const [gx, gz] of goals.length > 0 ? goals : [[d.x - d.nx * 3, d.z - d.nz * 3] as [number, number]]) {
      const [deep, side] = [(d.x - gx) * d.nx + (d.z - gz) * d.nz, (gz - d.z) * d.nx - (gx - d.x) * d.nz];
      if (deep < 0.3) continue;
      const first = boxAt(d, -half, half, -0.5, Math.max(main ? (g.size < ONE ? 1.5 : 2.6) : 1.2, deep + 0.75));
      const turn = Math.abs(side) > half - 0.5;
      const second = boxAt(d, Math.min(0, side) - (side < 0 ? 0.1 : 0), Math.max(0, side) + (side > 0 ? 0.1 : 0), deep - 0.75, deep + 0.75);
      const cost = deep + Math.abs(side) * 1.1 + (turn ? 1.5 : 0);
      if (best === null || cost < best.cost - 1e-6) best = { boxes: turn ? [first, second] : [first], cost, goal: [gx, gz] };
    }
    // The floor before a stair is part of the way to it, as wide as the stair and its lift.
    const stair = before.find((b) => best !== null && Math.hypot(b.goal[0] - best.goal[0], b.goal[1] - best.goal[1]) < 1e-9)?.c;
    if (stair && best) {
      const lift = liftBox(stair);
      best.boxes.push(corners(stair, [-APRON, Math.min(-stair.lane, lift?.[1] ?? 0), -INNER / 2, Math.max(stair.lane, lift?.[3] ?? 0)]));
    }
    for (const box of best?.boxes ?? []) out.push({ use: main ? 'lobby' : 'corridor', box });
  }
  return out;
}

/** The ends of a balcony along the back of a flat, if the outside shows one there. */
function balconyOf(frame: Frame, plot: Plot): [number, number] | null {
  for (const { ax, az, bx, bz } of frame.balconies) {
    const [a, b] = [plot.toOwn(ax, az), plot.toOwn(bx, bz)];
    if (Math.abs(a[1] - plot.deep) > 0.6 || Math.abs(b[1] - plot.deep) > 0.6) continue;
    const [from, to] = [Math.max(0, Math.min(a[0], b[0])), Math.min(plot.wide, Math.max(a[0], b[0]))];
    if (to - from > 2.4) return [from, to];
  }
  return null;
}
