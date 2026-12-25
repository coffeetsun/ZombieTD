import { backsInMall, BEHIND_DOORS, FOR_LARGE, LAY_OUTS, LIKES, MALL_FLOORS, type MallFloor, SHOPS_TO, USUAL } from '../../../content/mall.ts';
import type { Trade } from '../../../content/trades.ts';
import { isTrade } from '../../../content/units.ts';
import { type Seg, type Shape, segsOf, sizeOf } from '../../../core/planar.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import { at, type Box, type Core, corners, INNER, liftBox } from '../cores.ts';
import { Corridors } from '../corridors.ts';
import { coreLines, coresOn, coreUse, cutFloor, type Use } from '../cut.ts';
import type { Door } from '../doors.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import { type Pane, Plot, type Rect } from '../plot.ts';
import { type Ground, groundOf } from '../room.ts';
import type { Storey } from '../storeys.ts';
import type { Tenant } from '../tenants.ts';
import { bare } from './bare.ts';
import { around, cutBy, entrances, inBox, wellOf } from './blocks.ts';
import { carveOff, ONE_TOILET, type Part, TWO_TOILETS, type Wanted } from './carve.ts';
import { boxAt } from './boxes.ts';
import { panesFor } from './flats.ts';
import { offices } from './offices.ts';
import { type Block, drawnOn, hasWay, letFloor, regions } from './shops.ts';
import { type Fitted, fitOut, linesIn, shuffled, unitLeads, UNITS, useIn } from './units.ts';

/** Malls: concourses, and shops along both sides of them that stand open to whoever walks by. */

export const MALL = 1;
const RULE = ['mall', MALL] as const;
const STOP = { done: 0, total: 1 };
/** Square metres. A floor smaller than this is let like any house of shops. */
const SMALL = 150;
/** Metres of floor between two concourses that run side by side, at least. */
const APART = 9;
/** So much of a floor lies near its concourses, or they are laid another way. */
const COVERED = 0.72;
/** Metres: a way from a concourse to a stair, the floor before the stair, and as far as one goes. */
const [LINK, LANDING, FAR] = [2.6, 2.4, 110];
/** From so many metres on shops stand back to back. */
const BACK_TO_BACK = 20;
/** A shop is no deeper than so many times its front. */
const SLIM = 3.6;
/** Metres that a wall between two shops keeps from the middle of a door to the street. */
const FROM_DOOR = 1.15;
/** Floors larger than this have one large shop, of so many square metres. */
const [ANCHOR_FROM, ANCHOR, ANCHOR_MOST] = [3000, 620, 1500];
/** The food court: a floor that has one, its own size, and how deep and wide its stalls are. */
const [COURT_FROM, COURT, COURT_MOST, STALL_DEEP, STALL_WIDE] = [700, 95, 420, 4.1, 4.6];
/** Square metres of floor for each pair of toilets. */
const TOILETS_FOR = 2600;
/** Square metres: what is no shop, and what is a store at most. */
const [LEAST, STORE] = [13, 36];
/** A shop larger than this is cut again if it can be. */
const LARGE = 230;
/** Two shops of one trade are further from each other than this, in metres. */
const ALIKE = 15;
/** No store of a shop is larger, in square metres. */
const STOCK = 35;
/** Whoever looks after the house. */
const HOUSE: Wanted = { uses: ['guard', 'bureau'], wide: [6.4, 2], deep: [3.2, 1.4], want: 26, most: 42, floor: 80 };
const HOUSE_SMALL: Wanted = { uses: ['guard'], wide: [2.6, 0.6], deep: [2.8, 0.8], want: 8.5, most: 15, floor: 40 };

export function* mall(frame: Frame, storey: Storey, rng: Rng, whole: Rng): Steps<FloorPlan> {
  if (storey.floor > SHOPS_TO) return yield* offices(frame, storey, rng, whole);
  if (storey.area < SMALL) return yield* storey.floor < 0 ? bare(frame, storey, rng, whole) : letFloor(frame, storey, whole, RULE);
  return yield* floorOf(frame, storey, whole);
}

/** Which floor the food court is on: near the top, where one goes past everything else. Null where a mall is too small for one. */
export function courtOf(frame: Pick<Frame, 'storeys'>, whole: Rng): number | null {
  const over = frame.storeys.filter((s) => s.floor <= SHOPS_TO && s.area >= SMALL);
  const good = over.filter((s) => s.floor > 0 && s.area >= COURT_FROM);
  if (over.length < 3 || good.length === 0) return null;
  const top = good.length - 1;
  return (good[Math.max(0, top - whole.fork('court').pick([0, 0, 1, 1, 2] as const))] as Storey).floor;
}

/** What a floor is about. */
function themeOf(frame: Frame, floor: number, whole: Rng): MallFloor {
  if (floor < 0) return 'below';
  if (floor === 0) return 'street';
  if (floor === courtOf(frame, whole)) return 'eat';
  return (['dress', 'live', 'care'] as const)[(floor - 1 + whole.fork('theme').int(0, 1)) % 3] as MallFloor;
}

/** A shop before anybody is in it. */
interface Unit {
  shape: Shape;
  size: number;
  /** Its middle. */
  x: number;
  z: number;
  /** Doors to the street that open into it, by their place in the frame's doors. */
  doors: number[];
  turn: number;
  isWay(x: number, z: number): boolean;
  large?: true;
}

function* floorOf(frame: Frame, storey: Storey, whole: Rng): Steps<FloorPlan> {
  const { floor } = storey;
  const rng = whole.fork('floor', floor);
  const cores = coresOn(frame, floor);
  const panes = panesFor({ ...frame, storeys: [storey] }, storey);
  const lines: Seg[] = [];
  const parts: Part[] = [];
  const units: Unit[] = [];
  const ways: { ground: Ground; at(x: number, z: number): 'corridor' | 'service' | null }[] = [];
  let court = courtOf(frame, whole) === floor;
  let anchor = storey.area > ANCHOR_FROM;
  const shapes = [...storey.shapes].sort((a, b) => sizeOf(b) - sizeOf(a));
  for (const [n, shape] of shapes.entries()) {
    const g = groundOf(shape);
    const luck = rng.fork('shape', n);
    const plan = LAY_OUTS.find((l) => g.size >= l.from) as (typeof LAY_OUTS)[number];
    const laid = yield* concourses(frame, g, shape, cores.filter((c) => g.has(...at(c, c.land / 2, 0))), plan, floor === 0);
    ways.push({ ground: g, at: laid.at });
    lines.push(...laid.lines);
    const { turn } = laid;
    const isWay = (x: number, z: number): boolean => laid.at(x, z) === 'corridor';
    const blockOf = (s: Shape): Block => ({ shape: s, plot: new Plot(s, turn, isWay, [], true) });
    let blocks: Block[] = [];
    for (const s of laid.blocks) {
      blocks.push(blockOf(s));
      yield STOP;
    }
    const plots = new Map<Block, Plot>();
    const carve = function* (wanted: readonly Wanted[], own: Rng): Steps<void> {
      for (const w of wanted) {
        const found = yield* carveOff(blocks, w, turn, isWay, panes, own.fork(w.uses.length), plots);
        if (!found) continue;
        blocks = found.blocks;
        parts.push(found.part);
        lines.push(...found.part.lines);
        return;
      }
    };
    for (let k = 0; k < Math.max(1, Math.min(5, Math.round(g.size / TOILETS_FOR))); k++) {
      yield* carve(g.size > 450 ? [TWO_TOILETS, ONE_TOILET] : [ONE_TOILET], luck.fork('toilets', k));
      yield STOP;
    }
    if (floor === 0 && n === 0 && g.size > 700) yield* carve([HOUSE, HOUSE_SMALL], luck.fork('house'));
    yield STOP;
    const doors = floor === 0 ? [...frame.tenants.doors.keys()].map((i) => ({ i, d: frame.doors[i] as Door })).filter(({ d }) => g.has(d.x - d.nx * 0.45, d.z - d.nz * 0.45)) : [];
    const doorsIn = (s: Shape): number[] => doors.filter(({ d }) => groundOf(s).has(d.x - d.nx * 0.5, d.z - d.nz * 0.5)).map(({ i }) => i);
    const unitOf = (b: Block, large?: true): Unit => {
      const own = groundOf(b.shape);
      const [u0, v0, u1, v1] = own.box;
      const [x, z] = own.fromOwn((u0 + u1) / 2, (v0 + v1) / 2);
      return { shape: b.shape, size: b.plot.size, x, z, doors: doorsIn(b.shape), turn, isWay, ...(large ? { large } : {}) };
    };
    if (anchor) {
      const found = yield* largest(blocks, blockOf, (s) => doorsIn(s).length, Math.min(ANCHOR_MOST, Math.max(ANCHOR * 1.15, g.size * 0.13)), g);
      yield STOP;
      if (found) {
        units.push(unitOf(found.own, true));
        lines.push(...segsOf(found.own.shape));
        blocks = found.blocks;
        anchor = false;
      }
    }
    // Shops with a concourse before them and one behind share the depth.
    const halves: Block[] = [];
    for (const b of blocks) {
      halves.push(...(yield* backToBack(b, isWay, blockOf, luck)));
      yield STOP;
    }
    blocks = halves;
    if (court) {
      const found = yield* eatIn(blocks, blockOf, panes, turn, isWay, Math.min(COURT_MOST, Math.max(COURT, g.size * 0.11)), parts.length, luck.fork('eat'));
      yield STOP;
      if (found) {
        blocks = found.blocks;
        parts.push(found.part);
        lines.push(...found.part.lines);
        court = false;
      }
    }
    for (const [k, b] of blocks.entries()) {
      for (const own of yield* sliced(b, plan.front, doors.map(({ d }) => d), blockOf, luck.fork('slice', k))) {
        lines.push(...segsOf(own.shape));
        if (own.plot.size >= LEAST && hasWay(own)) units.push(unitOf(own));
        else {
          const index = parts.length;
          const use = own.plot.size > STORE ? 'staffroom' : 'stock';
          parts.push({ ground: groundOf(own.shape), lines: [], use: () => ({ use, name: `rest ${index}` }) });
        }
      }
    }
  }
  const trades = letTo(units, frame, storey, themeOf(frame, floor, whole), rng.fork('let'));
  const fitted: Fitted[] = [];
  for (const [i, u] of units.entries()) {
    // Whoever comes in from the street stands among the goods.
    const open = u.doors.map((k): [number, number] => {
      const d = frame.doors[k] as Door;
      return [d.x - d.nx * 0.6, d.z - d.nz * 0.6];
    });
    const trade = trades[i] as Trade;
    const backs = backsInMall(trade, u.size);
    let shop = yield* fitOut(u.shape, trade, u.turn, u.isWay, rng.fork('unit', i), open, { backs, stock: STOCK });
    // Round a stair it takes longer to find a place for the one room that a shop cannot be without.
    if (shop.rects.length === 1 && backs.length > 0) shop = yield* fitOut(u.shape, trade, u.turn, u.isWay, rng.fork('again', i), open, { backs: backs.slice(0, 1), stock: STOCK, tries: 260 });
    fitted.push(shop);
  }
  const useAt = (x: number, z: number): Use => {
    const own = fitted.findIndex((f) => f.ground.has(x, z));
    if (own >= 0) return useIn(fitted[own] as Fitted, own, x, z);
    const part = parts.find((p) => p.ground.has(x, z));
    if (part) return part.use(x, z);
    const way = ways.find((w) => w.ground.has(x, z))?.at(x, z);
    return way ? { use: way, name: way, keep: true } : { use: 'stock', name: 'rest' };
  };
  const plan = yield* cutFloor(frame, storey, { lines: [...lines, ...parts.flatMap((p) => p.lines), ...fitted.flatMap(linesIn)], useAt, order: [], leads, widths }, ...RULE);
  // Where a stair or a slanting wall left a shop no front it is no shop.
  const fronts = new Set(plan.doors.flatMap((d) => (d.outer !== null ? [d.a] : isOpenTo(plan.rooms[d.a]?.use ?? '') ? [d.b] : isOpenTo(plan.rooms[d.b]?.use ?? '') ? [d.a] : [])));
  // Nor is a store larger than a store: whoever works there has it.
  return { ...plan, rooms: plan.rooms.map((r) => ((isTrade(r.use) && !fronts.has(r.id)) || (r.use === 'stock' && r.area > STORE) ? { ...r, use: r.area > STORE ? 'staffroom' : 'stock' } : r)) };
}

interface Laid {
  lines: Seg[];
  blocks: Shape[];
  turn: number;
  /** The concourses with the ways to the stairs, or the way that goods come. */
  at(x: number, z: number): 'corridor' | 'service' | null;
}

/** Concourses through a floor, with a way to every stair and every door that is nobody's own. */
function* concourses(frame: Frame, g: Ground, shape: Shape, own: readonly Core[], { wide, deep }: (typeof LAY_OUTS)[number], ground: boolean): Steps<Laid> {
  let walks: Corridors | null = null;
  let most = 0;
  // In a floor that bends they are narrower, and in the end as they are anywhere, before the stairs.
  for (const how of [{ wide, apart: APART, past: false }, { wide: Math.max(2.8, wide * 0.7), apart: 6, past: false }, { wide: Math.min(wide, 3), apart: 4, past: true }]) {
    const next = new Corridors(shape, own, { reach: how.wide / 2 + deep, most: 16, ...how });
    yield* next.grow(true);
    const share = next.share();
    if (walks === null || share > most * 1.15) [walks, most] = [next, share];
    if (most > COVERED) break;
  }
  if (!walks) throw new Error('no way through a mall');
  const wells = own.filter((c) => c.open);
  const open: [x: number, z: number][][] = wells.map((c) => corners(c, wellOf(c), INNER / 2));
  const isOpen = (x: number, z: number): boolean => walks.has(x, z) || open.some((b) => isIn(b, x, z));
  const turn = walks.ground.turn;
  const mains = ground ? frame.doors.filter((d, i) => d.kind === 'main' && !frame.tenants.doors.has(i)) : [];
  for (const d of mains) {
    // As wide as the concourse, if it can be.
    for (const half of [wide / 2, 1.7, null]) {
      const halls = yield* entrances(frame, g, own, walks, { half, only: (o) => o === d, stairs: walks.strips.length === 0 });
      if (halls.length === 0) continue;
      open.push(...halls.map((h) => h.box));
      break;
    }
  }
  // Stairs that no concourse goes past, the nearest first: one may lead on to the next.
  let left = own.filter((c) => !c.open);
  while (left.length > 0) {
    let best: { c: Core; boxes: [number, number][][]; long: number } | null = null;
    for (const c of left) {
      const link = linkTo(c, g, own, isOpen);
      yield STOP;
      if (link && (best === null || link.long < best.long)) best = { c, ...link };
    }
    if (!best) break;
    const { c, boxes } = best;
    open.push(...boxes);
    left = left.filter((o) => o !== c);
  }
  const service = ground ? (yield* entrances(frame, g, own, walks, { only: (d) => d.kind !== 'main', stairs: walks.strips.length === 0 })).map((h) => h.box) : [];
  // No wall ends in the middle of a door: where a concourse passes a part of one it has all of it.
  if (ground) for (const d of frame.doors) {
    const before = boxAt(d, -d.width / 2 - 0.35, d.width / 2 + 0.35, 0.12, 1.1);
    const on = [...before, [d.x - d.nx * 0.45, d.z - d.nz * 0.45] as const].filter(([x, z]) => isOpen(x, z)).length;
    if (on > 0 && on < 5) open.push(boxAt(d, -d.width / 2 - 0.35, d.width / 2 + 0.35, -0.5, 1.1));
  }
  const at_ = (x: number, z: number): 'corridor' | 'service' | null => (isOpen(x, z) ? 'corridor' : service.some((b) => isIn(b, x, z)) ? 'service' : null);
  const lines = [...coreLines(own), ...[...walks.boxesOf(), ...open, ...service].flatMap(around)];
  yield STOP;
  const blocks = regions(shape, drawnOn(lines), (x, z) => (coreUse(own, x, z) !== null || at_(x, z) !== null ? -1 : 0), []).left;
  return { lines, blocks, turn, at: at_ };
}

/** The same as `inBox`, for boxes that are asked about by thousands of spots, most of which are nowhere near. */
const near = new WeakMap<readonly (readonly [number, number])[], [x: number, z: number, reach: number]>();
function isIn(box: readonly (readonly [number, number])[], x: number, z: number): boolean {
  let at_ = near.get(box);
  if (!at_) {
    const [mx, mz] = [box.reduce((s, p) => s + p[0], 0) / box.length, box.reduce((s, p) => s + p[1], 0) / box.length];
    at_ = [mx, mz, Math.max(...box.map((p) => Math.hypot(p[0] - mx, p[1] - mz))) + 0.01];
    near.set(box, at_);
  }
  return Math.abs(x - at_[0]) <= at_[2] && Math.abs(z - at_[1]) <= at_[2] && inBox(box, x, z);
}

/** From before a stair straight ahead or to one side, until a concourse is reached. Nothing at all where the stair stands at one. */
function linkTo(c: Core, g: Ground, cores: readonly Core[], isOpen: (x: number, z: number) => boolean): { boxes: [number, number][][]; long: number } | null {
  const lift = liftBox(c);
  const [v0, v1] = [Math.min(-c.lane, lift?.[1] ?? 0) - INNER / 2, Math.max(c.lane, lift?.[3] ?? 0) + INNER / 2];
  const front = -INNER / 2;
  const before = corners(c, [-LANDING, v0, front, v1]);
  const clear = ([u0, w0, u1, w1]: Box): boolean => {
    for (let u = u0 + 0.05; u < u1; u += 0.3) for (let w = w0 + 0.05; w < w1; w += 0.3) {
      const [x, z] = at(c, u, w);
      if (!g.has(x, z) || coreUse(cores, x, z) !== null) return false;
    }
    return true;
  };
  const reached = (u: number, ...w: number[]): boolean => w.every((v) => isOpen(...at(c, u, v)));
  if (reached(front - 0.4, -c.lane * 0.6, c.lane * 0.6)) return { boxes: [before], long: 0 };
  let best: { boxes: [number, number][][]; long: number } | null = null;
  // Only what comes new with every step is looked at.
  const NEW = 0.35;
  const [w0, w1] = [Math.min(-LINK / 2, v0), Math.max(LINK / 2, v1)];
  for (let t = 0.3; t < FAR; t += 0.3) {
    if (!clear([-t, w0, Math.min(front, -t + NEW), w1]) && !(t < 1.2)) break;
    if (!reached(-t - 0.1, w0 + 0.3, w1 - 0.3)) continue;
    best = { boxes: [corners(c, [-t - 0.2, w0, front, w1])], long: t };
    break;
  }
  for (const side of [-1, 1]) for (let t = 0.3; t < FAR; t += 0.3) {
    const [a, b] = side < 0 ? [v0 - t, v0] : [v1, v1 + t];
    if (best && t + 1 >= best.long) break;
    if (!clear([-LANDING, side < 0 ? a : Math.max(a, b - NEW), front, side < 0 ? Math.min(b, a + NEW) : b])) break;
    if (!reached(-0.5, side < 0 ? a - 0.1 : b + 0.1) || !reached(-LANDING + 0.4, side < 0 ? a - 0.1 : b + 0.1)) continue;
    best = { boxes: [before, corners(c, [-LANDING, side < 0 ? a - 0.2 : a, front, side < 0 ? b : b + 0.2])], long: t + 1 };
    break;
  }
  // A stair with its back to the concourse: out before it, and back along its side.
  if (!best) for (const wide of [LINK, 1.6]) for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [v0 - wide, v0] : [v1, v1 + wide];
    for (const deep of [LANDING, 1.5]) {
      if (best || !clear([-deep, a, front, b]) || !clear([-deep, v0, front, v1])) continue;
      for (let t = 0.3; t < FAR && clear([Math.max(-deep, t - NEW), a, t, b]); t += 0.3) {
        if (!reached(t + 0.1, a + 0.3, b - 0.3)) continue;
        best = { boxes: [corners(c, [-deep, v0, front, v1]), corners(c, [-deep, a, t + 0.2, b])], long: t + deep + wide };
        break;
      }
    }
  }
  return best;
}

/** Metres of a block's edge at a concourse: before it, behind it, and to both sides. */
function frontsOf({ shape, plot }: Block, isWay: (x: number, z: number) => boolean): { front: number; back: number } {
  const out = { front: 0, back: 0 };
  for (const [ax, az, bx, bz] of segsOf(shape)) {
    const long = Math.hypot(bx - ax, bz - az);
    const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
    for (let t = 0.25; t < long; t += 0.5) {
      const [x, z] = [ax + ((bx - ax) * t) / long, az + ((bz - az) * t) / long];
      for (const s of [0.2, -0.2]) {
        if (!isWay(x + nx * s, z + nz * s)) continue;
        const dq = plot.toOwn(x + nx * s, z + nz * s)[1] - plot.toOwn(x, z)[1];
        if (dq < -0.14) out.front += 0.5;
        else if (dq > 0.14) out.back += 0.5;
      }
    }
  }
  return out;
}

function* backToBack(b: Block, isWay: (x: number, z: number) => boolean, blockOf: (s: Shape) => Block, rng: Rng): Steps<Block[]> {
  const { plot } = b;
  if (plot.deep - plot.step < BACK_TO_BACK) return [b];
  const { back } = frontsOf(b, isWay);
  if (back < Math.max(5, plot.wide * 0.5)) return [b];
  for (const share of [0.44 + rng.fork('half').next() * 0.12, 0.5]) {
    const line = plot.step + (plot.deep - plot.step) * share;
    const parts = cutBy(b.shape, plot, [-1, line, plot.wide + 1, line]).map(blockOf);
    yield STOP;
    if (parts.length === 2 && parts.every(hasWay)) return parts;
  }
  return [b];
}

/** One large shop, a whole block or an end of one, as far from the middle and with as few doors of others as can be, and the blocks without it. */
function* largest(blocks: readonly Block[], blockOf: (s: Shape) => Block, doorsIn: (s: Shape) => number, wish: number, g: Ground): Steps<{ own: Block; blocks: Block[] } | null> {
  let best: { own: Block; rest: Block[]; of: Block; cost: number } | null = null;
  const [u0, v0, u1, v1] = g.box;
  const middle = g.fromOwn((u0 + u1) / 2, (v0 + v1) / 2);
  for (const of of blocks) {
    const { plot } = of;
    if (plot.size < ANCHOR || !hasWay(of)) continue;
    const tries: { own: Block; rest: Block[] }[] = [];
    if (plot.size < wish * 1.5) tries.push({ own: of, rest: [] });
    else for (const end of [0, 1]) {
      yield STOP;
      const long = plot.wide * (wish / plot.size);
      const line = end === 0 ? long : plot.wide - long;
      const parts = cutBy(of.shape, plot, [line, -1, line, plot.deep + 1]).map(blockOf).sort((p, q) => Math.abs(p.plot.size - wish) - Math.abs(q.plot.size - wish));
      const [own, ...rest] = parts;
      if (own && own.plot.size >= ANCHOR && rest.every(hasWay) && hasWay(own)) tries.push({ own, rest });
    }
    for (const t of tries) {
      const [bu0, bv0, bu1, bv1] = groundOf(t.own.shape).box;
      const [x, z] = groundOf(t.own.shape).fromOwn((bu0 + bu1) / 2, (bv0 + bv1) / 2);
      const cost = doorsIn(t.own.shape) * 3 + Math.abs(t.own.plot.size - wish) / wish - Math.hypot(x - middle[0], z - middle[1]) / Math.max(u1 - u0, v1 - v0);
      if (best === null || cost < best.cost) best = { ...t, of, cost };
    }
  }
  if (!best) return null;
  const { own, rest, of } = best;
  return { own, blocks: [...blocks.filter((b) => b !== of), ...rest] };
}

/** Tables before a row of stalls, open to the concourse, and the blocks without them. */
function* eatIn(blocks: readonly Block[], blockOf: (s: Shape) => Block, panes: readonly Pane[], turn: number, isWay: (x: number, z: number) => boolean, wish: number, index: number, rng: Rng): Steps<{ blocks: Block[]; part: Part } | null> {
  let best: { own: Block; rest: Block[]; of: Block; cost: number } | null = null;
  for (const of of blocks) {
    const { plot } = of;
    const deep = plot.deep - plot.step;
    if (!hasWay(of) || deep < STALL_DEEP + 4.6 || plot.to - plot.from < STALL_WIDE * 3) continue;
    const long = Math.max(STALL_WIDE * 3.05, Math.min(STALL_WIDE * 9, wish / (deep - STALL_DEEP)));
    const tries: { own: Block; rest: Block[] }[] = [];
    if (plot.wide < long * 1.45) tries.push({ own: of, rest: [] });
    else for (const line of [long, plot.wide - long]) {
      yield STOP;
      const parts = cutBy(of.shape, plot, [line, -1, line, plot.deep + 1]).map(blockOf);
      const [own] = parts.filter((p) => { const mid = groundOf(p.shape).spots(1)[0] ?? [0, 0]; return line === long ? plot.toOwn(...mid)[0] < line : plot.toOwn(...mid)[0] > line; });
      if (parts.length === 2 && own && parts.every(hasWay)) tries.push({ own, rest: parts.filter((p) => p !== own) });
    }
    for (const t of tries) {
      const size = t.own.plot.size - long * STALL_DEEP;
      const cost = Math.abs(size - wish) / wish + (1 - t.own.plot.size / Math.max(1, t.own.plot.wide * t.own.plot.deep)) * 3 + rng.next() * 0.3;
      if (best === null || cost < best.cost) best = { ...t, of, cost };
    }
  }
  if (!best) return null;
  const { own, rest, of } = best;
  const plot = new Plot(own.shape, turn, isWay, panes, own.plot.size > 220);
  const count = Math.max(3, Math.floor(plot.wide / STALL_WIDE));
  const from = plot.deep - STALL_DEEP;
  const each = plot.wide / count;
  const rects: Rect[] = [{ room: 'court', use: 'food-court', box: [-60, -60, 500, 500], entry: true }, ...Array.from({ length: count }, (_, i): Rect => ({ room: `stall ${i}`, use: 'stall', box: [i === 0 ? -60 : i * each, from, i === count - 1 ? 500 : (i + 1) * each, 500] }))];
  // A corner that is too small for a stall belongs to the tables.
  const m = plot.measure(rects);
  const good = rects.filter((r) => r.entry || (m.size[m.rooms.findIndex((o) => o.room === r.room)] ?? 0) > 8);
  return {
    blocks: [...blocks.filter((b) => b !== of), ...rest],
    part: {
      ground: groundOf(own.shape),
      lines: [...segsOf(own.shape), ...plot.lines(good)],
      use(x, z) {
        const r = plot.rectAt(good, x, z) ?? (good[0] as Rect);
        return { use: r.use, name: `eat ${index} ${r.room}`, keep: true };
      },
    },
  };
}

/** A block cut into shops side by side, each with its own front, and with no more than one door to the street where that can be. */
function* sliced(b: Block, front: readonly [number, number], doors: readonly Door[], blockOf: (s: Shape) => Block, rng: Rng): Steps<Block[]> {
  if (!hasWay(b)) return [b];
  const { plot } = b;
  const [least, most] = front;
  const deep = plot.size / Math.max(1, plot.wide);
  const g = groundOf(b.shape);
  // Along the front, whichever of the other walls the doors are in: at the side they are all in one spot.
  const spots = doors.filter((d) => g.has(d.x - d.nx * 0.5, d.z - d.nz * 0.5)).map((d) => plot.toOwn(d.x - d.nx * 0.5, d.z - d.nz * 0.5)[0]).sort((p, q) => p - q);
  // A very large one is better cut into slim ones than not at all.
  const low = Math.min(plot.size > LARGE * 1.6 ? 6.5 : most, Math.max(least, deep / SLIM));
  /** Both sides of a line, if all that comes of it is a shop. */
  const cut = function* (line: number, way: 0 | 1): Steps<[Block[], Block[]] | null> {
    const shapes = cutBy(b.shape, plot, way === 0 ? [line, -1, line, plot.deep + 1] : [-1, line, plot.wide + 1, line]);
    if (shapes.length < 2 || shapes.some((s) => sizeOf(s) < LEAST)) return null;
    const parts: Block[] = [];
    for (const s of shapes) {
      const part = blockOf(s);
      yield STOP;
      if (!hasWay(part)) return null;
      parts.push(part);
    }
    const isFirst = (p: Block): boolean => plot.toOwn(...(groundOf(p.shape).spots(1)[0] ?? [0, 0]))[way] < line;
    const [here, there] = [parts.filter(isFirst), parts.filter((p) => !isFirst(p))];
    return here.length > 0 && there.length > 0 ? [here, there] : null;
  };
  const size = 45 + (rng.next() + rng.next()) * 75;
  const first = Math.min(most, Math.max(low, size / Math.max(3, deep)));
  const from = Math.max(0, plot.from);
  if (plot.to - from > low * 1.8) for (let more = 0; from + first + more < plot.to - low * 0.85; more += 1.1) {
    if (more > 0) yield STOP;
    let line = from + first + more;
    // Each door has a shop of its own, if both can be wide enough.
    const [p, q] = spots.filter((s) => s > from - 0.5 && s < line + FROM_DOOR);
    if (p !== undefined && q !== undefined && (p + q) / 2 - from >= 3 && q - p > FROM_DOOR * 2) line = (p + q) / 2;
    const near = spots.find((s) => Math.abs(s - line) < FROM_DOOR);
    if (near !== undefined) line = near + FROM_DOOR;
    if (plot.to - line < low * 0.85) break;
    const found = yield* cut(line, 0);
    if (!found) continue;
    const out: Block[] = [];
    // One that came out wide may be cut once more, along another of its sides.
    for (const h of found[0]) out.push(...(h.plot.size > LARGE ? yield* sliced(h, front, doors, blockOf, rng) : [h]));
    for (const t of found[1]) out.push(...(yield* sliced(t, front, doors, blockOf, rng)));
    return out;
  }
  // Behind each other, where there is a way to both.
  if (plot.size > LARGE) for (const share of [0.5, 0.4, 0.6, 0.3, 0.7]) {
    yield STOP;
    const found = yield* cut(plot.step + (plot.deep - plot.step) * share, 1);
    if (!found) continue;
    const out: Block[] = [];
    for (const h of found.flat()) out.push(...(yield* sliced(h, front, doors, blockOf, rng)));
    return out;
  }
  return [b];
}

/** Who is in which shop: those behind their own doors, those that the map has on this floor, and whoever else suits it, nobody beside somebody of their trade. */
function letTo(units: readonly Unit[], frame: Frame, storey: Storey, theme: MallFloor, rng: Rng): Trade[] {
  const out = new Array<Trade | null>(units.length).fill(null);
  const waiting: Tenant[] = [];
  units.forEach((u, i) => {
    const own = u.doors.map((d) => frame.tenants.doors.get(d) as Tenant);
    const [first, ...others] = own;
    if (first && !u.large) out[i] = first.trade;
    waiting.push(...(u.large ? own : others));
  });
  waiting.push(...(frame.tenants.floors.get(storey.floor) ?? []));
  const lowest = storey.floor <= 0 && storey.floor === frame.storeys[0]?.floor;
  units.forEach((u, i) => {
    if (!u.large) return;
    out[i] = lowest ? 'grocery' : 'department';
    const own = waiting.findIndex((t) => t.trade === out[i]);
    if (own >= 0) waiting.splice(own, 1);
  });
  const near = (i: number, trade: Trade): boolean => {
    const u = units[i] as Unit;
    return units.some((o, k) => k !== i && out[k] === trade && Math.hypot(o.x - u.x, o.z - u.z) < ALIKE + Math.sqrt(o.size + u.size) / 4);
  };
  const free = (): number[] => out.flatMap((t, i) => (t === null ? [i] : []));
  for (const t of waiting) {
    const like = LIKES[t.trade] ?? USUAL;
    const [best] = free().map((i) => ({ i, cost: Math.abs(Math.log((units[i] as Unit).size / like)) + (near(i, t.trade) ? 3 : 0) })).sort((p, q) => p.cost - q.cost);
    if (!best) break;
    out[best.i] = t.trade;
  }
  const list = shuffled(rng, MALL_FLOORS[theme]);
  let turn = 0;
  for (const i of free()) {
    const { size } = units[i] as Unit;
    let best: { trade: Trade; cost: number; k: number } | null = null;
    const from = size > LARGE * 1.7 ? FOR_LARGE : list;
    for (let k = 0; k < from.length; k++) {
      const trade = from[(turn + k) % from.length] as Trade;
      const cost = Math.max(0, Math.abs(Math.log(size / (LIKES[trade] ?? USUAL))) - 0.5) + (near(i, trade) ? 4 : 0) + k * 0.12;
      if (best === null || cost < best.cost) best = { trade, cost, k };
    }
    out[i] = best?.trade ?? 'gifts';
    turn += 1;
  }
  return out as Trade[];
}

const inUnit = (u: Use): boolean => (u.home ?? 0) >= UNITS;
const isOpenTo = (use: string): boolean => use === 'corridor' || use === 'food-court';
/** Every shop is entered from a concourse, and nobody goes through one to another. */
function leads(from: Use, to: Use): number | null {
  if (inUnit(from) && inUnit(to)) return unitLeads(from, to, 5) ?? null;
  if (inUnit(to)) return !to.entry || from.use === 'lift' ? null : isOpenTo(from.use) ? 5 : 80;
  if (inUnit(from)) return from.entry && isOpenTo(to.use) ? 6 : from.entry && to.use !== 'lift' ? 70 : null;
  if (from.use === 'lift') return null;
  if (to.use === 'lift') return from.use === 'core' ? 6 : from.use === 'corridor' ? 1 : 45;
  if (to.use === 'stall') return from.use === 'food-court' ? 1 : 60;
  if (from.use === 'stall') return 70;
  if (isOpenTo(from.use)) return isOpenTo(to.use) || to.use === 'core' ? 1 : 3;
  if (from.use === 'core') return to.use === 'corridor' ? 1 : 30;
  return to.use === 'corridor' ? 4 : to.use === 'core' ? 30 : 55;
}

const PLAIN = [0.9] as const;
const DOORED = [1.2, 0.9] as const;
const SHOPFRONT = [4.8, 3.9, 3, 2.4, 1.8, 1.2, 0.9] as const;
const WIDE = [8.4, 6.9, 5.4, 3.9, 2.4, 1.8, 1.2, 0.9] as const;
const COUNTER = [3, 2.4, 1.8, 1.2, 0.9] as const;
function widths(a: Use, b: Use): readonly number[] {
  if (isOpenTo(a.use) && isOpenTo(b.use)) return WIDE;
  if (a.use === 'stall' || b.use === 'stall') return COUNTER;
  const [way, other] = isOpenTo(a.use) ? [a, b] : [b, a];
  return !isOpenTo(way.use) || !other.entry || !isTrade(other.use) ? PLAIN : BEHIND_DOORS.has(other.use) ? DOORED : SHOPFRONT;
}
