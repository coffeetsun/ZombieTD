import { AGAIN, BEHIND_OF, CARVED, HALL_USES, type HallUse, type Programme, wingRoom, type WingUse } from '../../../content/wings.ts';
import { type Seg, segsOf, sizeOf } from '../../../core/planar.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import { at, corners, type Core, INNER, liftBox, longOf, offBox } from '../cores.ts';
import { Corridors } from '../corridors.ts';
import { coreLines, coresOn, coreUse, cutFloor, type Use } from '../cut.ts';
import type { Door } from '../doors.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan, Room } from '../plan.ts';
import { Plot, type Rect } from '../plot.ts';
import { type Ground, groundOf } from '../room.ts';
import type { Storey } from '../storeys.ts';
import { windowsOf } from '../windows.ts';
import { unitSteps } from './bare.ts';
import { around, entrances, inBox, pieces, wellOf } from './blocks.ts';
import { boxAt, linesOf } from './boxes.ts';
import { panesFor } from './flats.ts';
import { type LargeWish, largeRoom } from './large.ts';
import { linked } from './link.ts';
import { fitUnits, unitLeads } from './units.ts';

/**
 * Floors of large buildings with a purpose. First come halls behind the main door and behind a bay, then corridors,
 * and the blocks that these leave are cut into rooms side by side. Only then does each room get its use: whichever of
 * those that the floor needs suits it best by its size, its light and where it is.
 */

const STOP = { done: 0, total: 1 };
/** Rooms of a floor are counted from here on, so that none is taken for a home or a shop. */
const CELLS = 5000;
/** A room deeper than this may be cut in two, one behind the other. */
const DEEP = 8.6;
/** Rooms larger than this are for nothing in particular, in square metres. */
const VAST = 58;
/** Metres of corridor that a room with a door of its own has. */
const FRONT = 1.5;
/** Whole floors that are tried. */
const [TRIES, FEW] = [5, 14];
const MISSED = 26;

export interface HallWish {
  use: HallUse;
  door: Door;
  wide: readonly [least: number, most: number];
  deep: readonly [least: number, most: number];
  /** Square metres that are enough. */
  size: number;
  /** It is there even where a corridor runs right behind the door: that begins at its other side then. */
  always?: true;
}

export interface Wing {
  rule: readonly [name: string, version: number];
  programme: Programme;
  /** Metres across its corridors, by the middles of their walls, and how far rooms lie from one. */
  wide: number;
  reach: number;
  halls: readonly HallWish[];
  /** Halls that are cut out of the floor before its corridors, the largest first. */
  large?: readonly LargeWish[];
  /** Shop doors that somebody else is behind. */
  let: ReadonlySet<number>;
}

/** A room before it has a use. */
interface Cell {
  block: number;
  rect: Rect;
  size: number;
  glass: number;
  front: number;
  square: number;
  x: number;
  z: number;
  /** A door to the street opens into it. */
  street: boolean;
  /** The one that it can only be reached through. */
  behind: number | null;
  use: WingUse;
}

interface Block {
  plot: Plot;
  ground: Ground;
}

export function* wing(frame: Frame, storey: Storey, { rule, programme, wide, reach, halls: wishes, large = [], let: rented }: Wing, rng: Rng): Steps<FloorPlan> {
  const cores = coresOn(frame, storey.floor);
  const ground = storey.floor === 0;
  const boxes = ground && rented.size > 0 ? yield* unitSteps(frame, storey, cores, { only: (i) => rented.has(i) }) : [];
  const units = yield* fitUnits(frame, storey, boxes, rng.fork('units'));
  /** `over`: it lies over a corridor. */
  const halls: { use: HallUse | WingUse; box: [number, number][]; over?: boolean; behind?: LargeWish['behind'] & { box: [number, number][] } }[] = [];
  for (const wish of ground ? wishes.filter(behindBay) : []) {
    const box = yield* hallOf(wish, frame, storey, cores, boxes.map((u) => u.corner), () => false);
    if (box) halls.push({ use: wish.use, box });
  }
  yield STOP;
  for (const wish of large) {
    const found = yield* largeRoom(wish, storey, cores, ground ? frame.doors : [], [...boxes.map((u) => u.corner), ...halls.map((h) => h.box)]);
    if (found) halls.push({ use: wish.use, box: found.box, ...(wish.behind && found.behind ? { behind: { ...wish.behind, box: found.behind } } : {}) });
  }
  const lines: Seg[] = [...units.lines, ...halls.flatMap((h) => [...around(h.box), ...(h.behind ? around(h.behind.box) : [])]), ...coreLines(cores), ...cores.filter((c) => c.open).flatMap((c) => around(corners(c, wellOf(c), INNER / 2)))];
  const cut = halls.slice();
  const taken = (x: number, z: number): boolean => boxes.some((u) => inBox(u.corner, x, z)) || halls.some((h) => inBox(h.box, x, z));
  const kept = [...boxes.flatMap(linesOf), ...halls.flatMap((h) => around(h.box))];
  const ways: { ground: Ground; at(x: number, z: number): boolean }[] = [];
  const walked: Corridors[] = [];
  const lacking: WingUse[] = [];
  const blocks: Block[] = [];
  // Each floor is cut by itself, so only its own windows count.
  const panes = panesFor({ ...frame, storeys: [storey] }, storey);
  const rests = kept.length === 0 ? storey.shapes : storey.shapes.flatMap((s) => pieces(s, kept, (x, z) => (taken(x, z) ? 1 : 0)).filter((p) => p.name === 0).map((p) => p.shape));
  for (const rest of rests) {
    const g = groundOf(rest);
    const own = cores.filter((c) => g.has(...at(c, c.land / 2, 0)));
    const walks = new Corridors(rest, own, { reach, most: 22, wide });
    // A small piece of floor beside a hall opens into the hall.
    if (own.length > 0 || g.size > 70) yield* walks.grow(true);
    for (const h of cut) if (large.some((w) => w.use === h.use)) walks.touch(h.box);
    const paths = ground ? yield* entrances(frame, g, own, walks) : [];
    const [wells, others] = [own.filter((c) => c.open), own.filter((c) => !c.open)];
    const links = walks.strips.length > 0 ? yield* linked(others, g, own, (x, z) => walks.has(x, z) || paths.some((h) => inBox(h.box, x, z)) || halls.some((h) => inBox(h.box, x, z))) : [];
    const wish = ground ? wishes.find((w) => !behindBay(w) && g.has(w.door.x - w.door.nx * 0.45, w.door.z - w.door.nz * 0.45)) : undefined;
    const beside = wish && (yield* hallOf(wish, frame, { ...storey, shapes: [rest] }, own, [], (x, z) => walks.has(x, z) || links.some((b) => inBox(b, x, z))));
    const across = wish?.always && (!beside || boxSize(beside) < wish.wide[0] * wish.deep[0]) ? yield* hallOf(wish, frame, { ...storey, shapes: [rest] }, own, [], () => false) : null;
    const box = across ?? beside;
    walked.push(walks);
    if (wish && box) halls.push({ use: wish.use, box, ...(across ? { over: true } : {}) });
    // Where nothing larger fits, the way in is what there is of it.
    else if (wish?.always) halls.push(...paths.filter((h) => h.use === 'lobby').map((h) => ({ use: wish.use, box: h.box, over: true })));
    // With a corridor right behind the door it is one of the rooms beside it.
    else if (wish) lacking.push(wish.use as WingUse);
    const isWay = (x: number, z: number): boolean => walks.has(x, z) || paths.some((h) => inBox(h.box, x, z)) || links.some((b) => inBox(b, x, z)) || wells.some((c) => offBox(c, wellOf(c), x, z) < INNER / 2);
    ways.push({ ground: g, at: isWay });
    const drawn = [...[...walks.boxesOf(), ...links].flatMap(around), ...paths.flatMap((h) => around(h.box)), ...(box ? around(box) : [])];
    lines.push(...drawn);
    yield STOP;
    const open = (x: number, z: number): boolean => coreUse(own, x, z) !== null || isWay(x, z) || (box ? inBox(box, x, z) : false);
    const shut = [...coreLines(own), ...wells.flatMap((c) => around(corners(c, wellOf(c), INNER / 2)))];
    const front = (x: number, z: number): boolean => coreUse(own, x, z) === null && (isWay(x, z) || halls.some((h) => inBox(h.box, x, z)));
    for (const { shape, name } of pieces(rest, [...shut, ...drawn], (x, z) => (open(x, z) ? 1 : 0))) {
      if (name !== 0 || sizeOf(shape) < 2) continue;
      lines.push(...segsOf(shape));
      blocks.push({ plot: new Plot(shape, walks.ground.turn, front, panes, sizeOf(shape) > 220), ground: groundOf(shape) });
      yield STOP;
    }
  }

  const whole = blocks.reduce((s, b) => s + b.plot.size, 0);
  const must = [...lacking, ...programme.must, ...Array.from({ length: Math.round(whole / AGAIN - 0.75) }, () => programme.again).flat()];
  const spots = spotsOf(frame, cores, ground);
  const doors = ground ? frame.doors.filter((_, i) => !rented.has(i)) : [];
  let best: { cells: Cell[]; cost: number } | null = null;
  for (let i = 0; i < (whole < 600 ? FEW : TRIES); i++) {
    const cells: Cell[] = [];
    for (const [n, block] of blocks.entries()) cells.push(...(yield* cellsOf(block, n, cells.length, programme, doors, rng.fork('block', i, n))));
    const cost = yield* assign(blocks, cells, must, programme, spots, Math.sqrt(storey.area), rng.fork('uses', i), storey.floor < 0);
    if (best === null || cost < best.cost) best = { cells, cost };
    if (best.cost < MISSED && i > 3) break;
    yield STOP;
  }
  const cells = best?.cells ?? [];
  const rects: Rect[][] = [];
  for (const [n, b] of blocks.entries()) rects.push(yield* carved(b.plot, cells.flatMap((c, i) => (c.block === n ? [{ c, i }] : []))));
  yield STOP;
  lines.push(...blocks.flatMap((b, n) => b.plot.lines(rects[n] as Rect[])));

  const useAt = (x: number, z: number): Use => {
    const unit = units.at(x, z);
    if (unit) return unit;
    const over = halls.find((h) => h.over && inBox(h.box, x, z));
    if (over) return { use: over.use, name: over.use, keep: true };
    if (walked.some((w) => w.has(x, z))) return { use: 'corridor', name: 'corridor', keep: true };
    const hall = halls.find((h) => inBox(h.box, x, z));
    if (hall?.behind && inBox(hall.behind.box, x, z)) return { use: hall.behind.use, name: `behind ${hall.use}`, keep: true };
    if (hall) return { use: hall.use, name: hall.use, keep: true };
    if (ways.some((w) => w.ground.has(x, z) && w.at(x, z))) return { use: 'corridor', name: 'corridor', keep: true };
    const n = blocks.findIndex((b) => b.ground.has(x, z));
    const rect = blocks[n]?.plot.rectAt(rects[n] as Rect[], x, z);
    if (!rect) return { use: 'stock', name: `rest ${n}` };
    const [cell, part] = rect.room.split(' ');
    return { use: rect.use, name: rect.room, home: CELLS + Number(cell), ...(part === undefined ? { entry: true } : {}), ...(rect.use === 'hotel-bath' ? { aside: true } : {}), keep: true };
  };
  const plan = yield* cutFloor(frame, storey, { lines, useAt, order: [], leads, widths }, ...rule);
  // A corner that a stair cut off from its room is a closet.
  const closets = { ...plan, rooms: plan.rooms.map((r) => (r.area < (wingRoom(r.use)?.size[0] ?? 0) * 0.6 ? { ...r, use: 'stock' } : r)) };
  return storey.floor < 0 ? closets : fewStores(closets, frame, programme);
}

/** Above ground no store is as large as a hall, none lies behind another, and what needs daylight has it: what is one all the same is used for something else. */
function fewStores(plan: FloorPlan, frame: Frame, programme: Programme): FloorPlan {
  const glass = new Set(windowsOf(frame, plan).map((g) => g.room));
  const rooms = plan.rooms.map((r) => ({ ...r }));
  const beside = (id: number): number[] => plan.doors.flatMap((d) => (d.a === id ? [d.b] : d.b === id ? [d.a] : [])).filter((o) => o >= 0);
  const instead = (r: Room, turn: number): string => {
    const all = [...programme.vast, ...(Object.keys(programme.more) as WingUse[])].filter((u) => {
      const room = wingRoom(u);
      return u !== 'stock' && room && room.size[0] <= r.area && room.size[1] * 1.6 >= r.area && !room.open && !room.door && (room.light !== 'glass' || glass.has(r.id));
    });
    return all[turn % Math.max(1, all.length)] ?? programme.vast[0];
  };
  for (const r of rooms) {
    if (glass.has(r.id)) continue;
    // A stair may cut a room in two, and one half of it has no daylight.
    const lacks = wingRoom(r.use)?.light === 'glass' && r.area > 4;
    if (lacks || (r.use === 'stock' && r.area > STORE)) r.use = lacks && r.area <= STORE ? 'stock' : instead(r, r.id);
  }
  // A stair may also come between somebody's room and its bathroom, or its door.
  for (const r of rooms) {
    if (!NEVER_ALONE.has(r.use as WingUse)) continue;
    const near = beside(r.id).map((o) => rooms[o]?.use ?? '');
    if (!near.includes(CARVED[r.use as WingUse]?.use ?? '') || !near.some((u) => u === 'corridor' || u === 'core' || HALLS.has(u))) r.use = r.area < 12 ? 'stock' : 'lounge';
  }
  for (const r of rooms) if (r.use === 'hotel-bath' && !beside(r.id).some((o) => NEVER_ALONE.has(rooms[o]?.use as WingUse))) r.use = 'toilet';
  for (const r of rooms) {
    const near = beside(r.id);
    if (r.use !== 'stock' || near.length === 0 || !near.every((o) => rooms[o]?.use === 'stock')) continue;
    // The one in front is no store.
    for (const o of near) (rooms[o] as Room).use = instead(rooms[o] as Room, r.id);
  }
  return { ...plan, rooms };
}
/** Square metres of a store without windows, at most. */
const STORE = 36;

const HALLS: ReadonlySet<string> = new Set(HALL_USES);
const isWay = ({ use }: Use): boolean => use === 'corridor' || HALLS.has(use);

/** Every room has a door to a corridor or a hall, and what lies behind a room one to that. */
function leads(from: Use, to: Use): number | null {
  const units = unitLeads(cellFree(from), cellFree(to), 6);
  if (units !== undefined) return units;
  if (from.use === 'lift') return null;
  if (to.use === 'lift') return from.use === 'core' ? 6 : isWay(from) ? 1 : 45;
  if (isBehind(from) || isBehind(to)) return to.name === `behind ${from.use}` ? 1 : 45;
  if (isWay(from)) return isWay(to) || to.use === 'core' ? 1 : to.entry ? (from.use === 'corridor' ? 2 : 3) : 40;
  if (from.use === 'core') return isWay(to) ? 1 : 30;
  if (from.home !== undefined && from.home === to.home) return from.entry ? 2 : 4;
  // Only where there is no other way: a room on the street, or one that touches no corridor.
  return isWay(to) ? 8 : to.use === 'core' ? 30 : to.entry ? 50 : 60;
}
const isBehind = ({ name }: Use): boolean => name?.startsWith('behind ') ?? false;
/** Our rooms are no shops. */
const cellFree = (u: Use): Use => ((u.home ?? 0) >= CELLS ? { use: u.use, name: u.name } : u);

const PLAIN = [0.9] as const;
const OPEN = [2.4, 1.8, 1.2, 0.9] as const;
function widths(a: Use, b: Use): readonly number[] {
  if (coreLike(a) || coreLike(b)) return PLAIN;
  if (isWay(a) && isWay(b)) return OPEN;
  const [p, q] = [wingRoom(a.use), wingRoom(b.use)];
  if ((p?.open && isWay(b)) || (q?.open && isWay(a))) return OPEN;
  const wide = isWay(a) ? q?.door : isWay(b) ? p?.door : undefined;
  return wide ? [wide, 0.9] : PLAIN;
}
const coreLike = ({ use }: Use): boolean => use === 'core' || use === 'lift';

interface Spots {
  door: [number, number][];
  stairs: [number, number][];
  bay: [number, number][];
}
function spotsOf(frame: Frame, cores: readonly Core[], ground: boolean): Spots {
  const of = (kind: Door['kind']): [number, number][] => (ground ? frame.doors.filter((d) => d.kind === kind).map((d): [number, number] => [d.x, d.z]) : []);
  const stairs = cores.map((c) => at(c, 0, 0));
  const back = of('back');
  return { door: of('main').length > 0 ? of('main') : stairs, stairs, bay: of('bay').length > 0 ? of('bay') : back.length > 0 ? back : [] };
}

/** The largest box behind a door that is wanted and that nothing stands in. */
function* hallOf({ door: d, wide, deep, size }: HallWish, frame: Frame, storey: Storey, cores: readonly Core[], taken: readonly (readonly [number, number][])[], isWay: (x: number, z: number) => boolean): Steps<[number, number][] | null> {
  const g = storey.shapes.map(groundOf).find((o) => o.has(d.x - d.nx * 0.45, d.z - d.nz * 0.45));
  if (!g) return null;
  const solids = cores.flatMap((c) => [[-1.5, -c.lane - 0.1, longOf(c) + 0.2, c.lane + 0.1] as const, liftBox(c)].flatMap((b) => (b ? [{ c, b: b as [number, number, number, number] }] : [])));
  const others = frame.doors.filter((o) => o !== d).map((o) => boxAt(o, -o.width / 2 - 0.5, o.width / 2 + 0.5, 0, 1.9));
  const CELL = 0.2;
  const [cols, rows] = [Math.ceil(wide[1] / CELL), Math.ceil(deep[1] / CELL)];
  // Which squares are free, seen from the door: to both sides of it and into the building.
  const free: boolean[][] = [];
  for (let r = 0; r < rows; r++) {
    if (r % 12 === 11) yield STOP;
    free.push(Array.from({ length: cols * 2 }, (_, k): boolean => {
      const [side, q] = [(k + 0.5 - cols) * CELL, (r + 0.5) * CELL + 0.15];
      const [x, z] = [d.x - d.nz * side - d.nx * q, d.z + d.nx * side - d.nz * q];
      return g.has(x, z) && !isWay(x, z) && !solids.some(({ c, b }) => offBox(c, b, x, z) < 0.05) && !others.some((b) => inBox(b, x, z)) && !taken.some((b) => inBox(b, x, z));
    }));
  }
  let best: { l: number; r: number; q: number; worth: number } | null = null;
  const half = Math.ceil((d.width / 2 + 0.1) / CELL - 1e-6);
  let [least, most] = [cols, cols];
  for (let q = 1; q <= rows; q++) {
    const row = free[q - 1] as boolean[];
    let [a, b] = [0, 0];
    while (a < least && row[cols - 1 - a]) a++;
    while (b < most && row[cols + b]) b++;
    [least, most] = [a, b];
    if (least < half || most < half) break;
    if (q * CELL < deep[0]) continue;
    // About the same to both sides of the door.
    const all = Math.min(least + most, Math.floor(wide[1] / CELL), Math.max(Math.ceil(wide[0] / CELL), Math.floor(size / (q * CELL) / CELL)));
    const l = Math.max(half, all - most, Math.min(least, Math.round(all / 2)));
    const r = Math.min(most, all - l);
    const area = Math.min(size, (l + r) * q * CELL * CELL);
    const short = Math.max(0, wide[0] - (l + r) * CELL);
    const worth = area - short * 14 - Math.abs((l + r) - q) * 0.4;
    if ((l + r) * CELL >= Math.min(wide[0], 3) && (best === null || worth > best.worth)) best = { l, r, q, worth };
  }
  if (!best) return null;
  // Right up to a wall or a corridor that is near, so that nothing narrow is left between.
  const { l, r, q } = best;
  const spot = (side: number, deep_: number): [number, number] => [d.x - d.nz * side - d.nx * deep_, d.z + d.nx * side - d.nz * deep_];
  const ends = ([x, z]: [number, number]): boolean => !g.has(x, z) || isWay(x, z);
  const beside = (at_: (t: number, more: number) => [number, number]): number => {
    for (let more = 0.2; more <= NEAR; more += 0.2) if ([0.15, 0.4, 0.65, 0.9].filter((t) => ends(at_(t, more))).length >= 3) return more + 0.3;
    return 0;
  };
  const [left, right, far] = [-l * CELL, r * CELL, q * CELL + 0.15];
  const [a, b, c] = [beside((t, more) => spot(left - more, far * t)), beside((t, more) => spot(right + more, far * t)), beside((t, more) => spot(left + (right - left) * t, far + more))];
  return boxAt(d, left - a, right + b, -1, far + c);
}
/** What lies behind a bay comes first, and the corridors go round it. */
const behindBay = (w: HallWish): boolean => w.use === 'engines' || w.use === 'gear-hall';
const boxSize = ([a, b, c]: readonly [number, number][]): number => (a && b && c ? Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) : 0);
/** Metres. */
const NEAR = 2.2;

/** Ways to cut a block that are tried. */
const CUTS = 10;

/** Cuts a block into rooms side by side along its corridor. */
function* cellsOf({ plot }: Block, block: number, first: number, { lit, dark, area, mixed = 0, least: thin, deep: tooDeep = DEEP, large: tooLarge = VAST }: Programme, doors: readonly Door[], rng: Rng): Steps<Cell[]> {
  const { wide, deep } = plot;
  const own = doors.map((d) => ({ d, spot: plot.toOwn(d.x - d.nx * 0.5, d.z - d.nz * 0.5) })).filter(({ spot: [p, q] }) => plot.holds(p, q));
  let best: { cells: Cell[]; cost: number } | null = null;
  const bright = plot.light > 1.2;
  for (let i = 0; i < CUTS; i++) {
    if (i % 3 === 2) yield STOP;
    // Now and then the other way round, for a block with corridors on two sides.
    const way = (i % 5 === 4 && plot.size > 25) || plot.way === 0 && i % 2 === 1 ? 'q' : 'p';
    const [long, across] = way === 'p' ? [wide, deep] : [deep, wide];
    // Rooms that are asked for by their size are the wider the less deep they are.
    const [least, most] = !bright ? dark : area ? [Math.max(thin ?? (area[0] > 40 ? 5.2 : 3.6), area[0] / across), Math.max(thin !== undefined ? thin + 0.6 : area[0] > 40 ? 6 : 4.6, Math.min(12, area[1] / across))] : lit;
    // A shallow block has wider rooms.
    const wider = across < 4 ? 1.25 : 1;
    const ends: number[] = [];
    for (let t = 0; ;) {
      const slim = mixed > 0 && !(bright && thin !== undefined) && rng.next() < mixed;
      const next = t + (slim ? 2.9 + 1.2 * rng.next() : least + (most - least) * rng.next()) * wider;
      if (next > long - (mixed > 0 ? 2.8 : least * 0.8)) break;
      let v = plot.free(next, way);
      const turn = (way === 'p' ? plot.turnsP : plot.turnsQ).find((o) => Math.abs(o - v) < 0.9 && o - t > least * 0.8);
      if (turn !== undefined) v = turn;
      // No wall ends in a door to the street.
      for (const { d, spot } of own) {
        const at = spot[way === 'p' ? 0 : 1];
        const near = d.width / 2 + 0.55;
        if (Math.abs(v - at) < near) v = v < at && at - near > t + least * 0.6 ? at - near : at + near;
      }
      if (v <= t + 1.2 || v > long - 1.2) break;
      ends.push(v);
      t = v;
    }
    const all = [-60, ...ends, 500];
    const rects: Rect[] = [];
    for (let n = 0; n + 1 < all.length; n++) {
      const [from, to] = [all[n] as number, all[n + 1] as number];
      const box = (q0: number, q1: number): Rect['box'] => (way === 'p' ? [from, q0, to, q1] : [q0, from, q1, to]);
      if (across > tooDeep && rng.next() < 0.75) {
        const middle = plot.free(across * (0.4 + 0.2 * rng.next()), way === 'p' ? 'q' : 'p');
        rects.push({ room: `${rects.length}`, use: 'stock', box: box(-60, middle) }, { room: `${rects.length + 1}`, use: 'stock', box: box(middle, 500) });
      } else rects.push({ room: `${rects.length}`, use: 'stock', box: box(-60, 500) });
    }
    const { rooms, size, square, glass, loose, front, shared } = plot.measure(rects);
    let cost = rng.next() * 0.3;
    const cells = rooms.map((r, n): Cell => {
      const rect = rects.find((o) => o.room === r.room) as Rect;
      const [s, sq, f] = [size[n] as number, square[n] as number, front[n] as number];
      let behind: number | null = null;
      if (f < FRONT) {
        // It lies behind another.
        let [near, run] = [-1, 0];
        rooms.forEach((_, k) => k !== n && (front[k] as number) >= FRONT && (shared[n * rooms.length + k] as number) > run && ([near, run] = [k, shared[n * rooms.length + k] as number]));
        behind = run >= FRONT ? near : null;
        cost += behind === null ? 60 : s > 34 ? 6 : 1;
      }
      if (sq < 2) cost += 9 * (2 - sq);
      if (s < 5) cost += (5 - s) * 1.5;
      if (s > tooLarge) cost += (s - tooLarge) * (area ? 0.5 : 0.2);
      cost += (loose[n] as number) * 1.5 + Math.max(0, s / (sq * sq || 1) - 2.6) * 1.2;
      return { block, rect: { ...rect, room: `${first + n}` }, size: s, glass: glass[n] as number, front: f, square: sq, x: 0, z: 0, street: false, behind: behind === null ? null : first + behind, use: 'stock' };
    });
    if (best === null || cost < best.cost) best = { cells, cost };
  }
  const { cells } = best as NonNullable<typeof best>;
  // Where each is: the middle of what the block has of its box.
  for (const c of cells) {
    let [x, z, n] = [0, 0, 0];
    const { box } = c.rect;
    for (let p = Math.max(0, box[0]) + 0.5; p < Math.min(wide, box[2]); p += 0.9) for (let q = Math.max(0, box[1]) + 0.5; q < Math.min(deep, box[3]); q += 0.9) if (plot.holds(p, q)) {
      const spot = plot.fromOwn(p, q);
      [x, z, n] = [x + spot[0], z + spot[1], n + 1];
    }
    [c.x, c.z] = n > 0 ? [x / n, z / n] : plot.fromOwn(wide / 2, deep / 2);
    c.street = own.some(({ d, spot: [p, q] }) => d.kind === 'shop' && p > box[0] && p < box[2] && q > box[1] && q < box[3]);
  }
  return cells;
}

const NEEDS_BOTH: ReadonlySet<WingUse> = new Set<WingUse>(['dispensary', 'theatre']);
/** These are nothing at all without it. */
const NEVER_ALONE: ReadonlySet<WingUse> = new Set<WingUse>(['room-single', 'room-double', 'room-twin', 'room-family', 'suite']);
const LACKING = 9;
const PUBLIC: ReadonlySet<WingUse> = new Set<WingUse>(['waiting', 'emergency', 'dispensary', 'consult', 'bureau']);
/** What suits a room least is worth this much. */
const HOPELESS = 15;

/** Gives every room a use, and says how much is wrong with it all. */
function* assign(blocks: readonly Block[], cells: readonly Cell[], must: readonly WingUse[], { more, vast }: Programme, spots: Spots, extent: number, rng: Rng, below: boolean): Steps<number> {
  /** Those with another behind them. */
  const leadsOn = new Set(cells.flatMap((c) => (c.behind === null ? [] : [cells[c.behind] as Cell])));
  /** What a room is that is good for nothing else. */
  const rest = (c: Cell): WingUse => (below || (c.size <= STORE && !leadsOn.has(c)) ? 'stock' : [...vast].sort((a, b) => cost(c, a) - cost(c, b))[0] ?? 'stock');
  const near = (c: Cell, where: keyof Spots): number => (spots[where].length === 0 ? 0 : Math.min(...spots[where].map(([x, z]) => Math.hypot(c.x - x, c.z - z))) / extent);
  const cost = (c: Cell, use: WingUse): number => {
    const room = wingRoom(use);
    if (!room) return HOPELESS * 9;
    const [least, most] = room.size;
    let v = c.size < least ? 5 + (14 * (least - c.size)) / least : c.size > most ? (5 * (c.size - most)) / most : 0;
    v += Math.max(0, room.across - 0.2 - c.square) * 14;
    if (room.door && c.front < room.door + 0.9) v += HOPELESS * 2;
    if (room.light === 'glass' && c.glass < 1.5) v += HOPELESS * 4;
    if (room.light === 'dark' && c.glass > 1) v += 2.6;
    if (room.near) v += near(c, room.near) * 7;
    if (c.street && !PUBLIC.has(use)) v += HOPELESS * 2;
    if (use === 'stock' && !below && ((c.size > STORE && c.glass < 1.5) || leadsOn.has(c))) v += HOPELESS * 3;
    return v;
  };
  const free = new Set(cells.filter((c) => c.behind === null));
  const known = new Map<Cell, Map<WingUse, boolean>>();
  /** How often a block was measured since the last step. */
  let asked = 0;
  const whole = (c: Cell, use: WingUse): boolean => {
    const own = known.get(c) ?? new Map<WingUse, boolean>();
    known.set(c, own);
    const had = own.get(use);
    if (had !== undefined) return had;
    asked++;
    const now = isWhole(c, use);
    own.set(use, now);
    return now;
  };
  const isWhole = (c: Cell, use: WingUse): boolean => {
    const i = cells.indexOf(c);
    return (!NEVER_ALONE.has(use) && cells.some((o) => o.behind === i)) || corner((blocks[c.block] as Block).plot, cells.filter((o) => o.block === c.block).map((o) => o.rect), c, i, use) !== null;
  };
  let all = 0;
  for (const use of must) {
    let best: { c: Cell; v: number } | null = null;
    for (const c of free) {
      let v = cost(c, use);
      // Some rooms are only half of what they are without the one behind them.
      if (NEVER_ALONE.has(use) && v < HOPELESS && !whole(c, use)) v += HOPELESS * 4;
      if (NEEDS_BOTH.has(use) && v < (best?.v ?? HOPELESS) && !whole(c, use)) v += LACKING;
      if (best === null || v < best.v) best = { c, v };
      if (asked > 1) {
        asked = 0;
        yield STOP;
      }
    }
    if (!best || best.v >= HOPELESS) {
      all += MISSED;
      continue;
    }
    best.c.use = use;
    free.delete(best.c);
    all += best.v * 0.5;
  }
  const count = new Map<WingUse, number>();
  for (const c of [...free].sort((a, b) => b.size - a.size)) {
    let best: { use: WingUse; v: number } | null = null;
    for (const [use, share] of Object.entries(more) as [WingUse, number][]) {
      let v = cost(c, use) + (1 + (count.get(use) ?? 0)) * (3 / share) + rng.next();
      if (NEVER_ALONE.has(use) && v < HOPELESS * 3 && !whole(c, use)) v += HOPELESS * 4;
      if (best === null || v < best.v) best = { use, v };
    }
    if (asked > 1) {
      asked = 0;
      yield STOP;
    }
    c.use = best && best.v < HOPELESS * 3 ? best.use : rest(c);
    count.set(c.use, (count.get(c.use) ?? 0) + 1);
    all += Math.min(best?.v ?? 0, HOPELESS) * 0.2;
  }
  for (const c of cells) {
    if (c.behind === null) continue;
    const before = cells[c.behind]?.use;
    const use = (before && BEHIND_OF[before]) ?? 'stock';
    // Too large for what usually is there: what is in front goes on behind it.
    c.use = cost(c, use) < HOPELESS ? use : before !== 'stock' && cost(c, 'stock') < HOPELESS ? 'stock' : before && cost(c, before) < HOPELESS ? before : rest(c);
  }
  return all;
}

/** Where a small room can be cut off a corner of a large one so that both are good rooms, or null. */
function corner(plot: Plot, rects: readonly Rect[], c: Cell, i: number, use: WingUse): Rect['box'] | null {
  const small = CARVED[use];
  if (!small || c.size < small.from) return null;
  const { box } = c.rect;
  const [p0, q0, p1, q1] = [Math.max(0, box[0]), Math.max(0, box[1]), Math.min(plot.wide, box[2]), Math.min(plot.deep, box[3])];
  const [w, d] = small.box;
  const tries: Rect['box'][] = small.end ? [[box[0], box[1], p0 + w, box[3]], [p1 - w, box[1], box[2], box[3]]] : small.far
    ? [0, -0.5, 0.6].flatMap((more): Rect['box'][] => [[box[0], q1 - d - more, box[2], box[3]], [p1 - d - 0.3 - more, box[1], box[2], box[3]], [box[0], box[1], p0 + d + 0.3 + more, box[3]], [box[0], box[1], box[2], q0 + d + more]])
    : small.keeps ? [plot.step, 0].flatMap((s): Rect['box'][] => [w, w - 0.15, w + 0.3].flatMap((wide): Rect['box'][] => [[box[0], box[1], p0 + wide, Math.max(q0, s) + d], [p1 - wide, box[1], box[2], Math.max(q0, s) + d]]))
    : [...[plot.step, 0].flatMap((s): Rect['box'][] => [[box[0], box[1], p0 + w, Math.max(q0, s) + d], [p1 - w, box[1], box[2], Math.max(q0, s) + d]]), [box[0], q1 - d, p0 + w, box[3]], [p1 - w, q1 - d, box[2], box[3]]];
  if (i % 2 === 1 && !small.far) tries.reverse();
  const [own, cut] = [wingRoom(use), wingRoom(small.use)];
  if (!own || !cut) return null;
  for (const b of tries) {
    const m = plot.measure([...rects, { room: 'carved', use: small.use, box: b }]);
    const [k, n] = [m.rooms.findIndex((r) => r.room === c.rect.room), m.rooms.findIndex((r) => r.room === 'carved')];
    if (k < 0 || n < 0) continue;
    const [size, square] = [m.size[n] as number, m.square[n] as number];
    if (size < cut.size[0] || size > cut.size[1] * 1.3 || square < cut.across - 0.3 || (m.shared[k * m.rooms.length + n] as number) < FRONT) continue;
    if ((m.front[k] as number) < (small.keeps ?? 2.1) || (m.loose[k] as number) > 1.5 || (m.square[k] as number) < own.across - 0.1 || (own.light === 'glass' && (m.glass[k] as number) < 1.5)) continue;
    return b;
  }
  return null;
}

/** The boxes of a block, with small rooms cut off the corners of large ones where that leaves a good room. */
function* carved(plot: Plot, list: readonly { c: Cell; i: number }[]): Steps<Rect[]> {
  const plain = list.map(({ c }) => c.rect);
  const out = list.map(({ c, i }): Rect => ({ ...c.rect, use: c.use, room: c.behind === null ? `${i}` : `${c.behind} behind${i}` }));
  for (const { c, i } of list) {
    const small = CARVED[c.use];
    if (!small || c.behind !== null || list.some((o) => o.c.behind === i)) continue;
    const box = corner(plot, plain, c, i, c.use);
    yield STOP;
    if (box) out.push({ room: `${i} carved`, use: small.use, box });
  }
  return out;
}
