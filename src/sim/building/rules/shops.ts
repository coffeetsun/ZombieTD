import { LEADS as HOME_LEADS } from '../../../content/homes.ts';
import type { Trade } from '../../../content/trades.ts';
import { BACK_ROOMS, type BackUse } from '../../../content/units.ts';
import { layOut, type Seg, type Shape, segsOf, sizeOf, spotIn } from '../../../core/planar.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import { at, type Box, type Core, corners, INNER, liftBox, longOf, offBox, within } from '../cores.ts';
import { Corridors } from '../corridors.ts';
import { coreLines, coresOn, coreUse, cutFloor, type Use } from '../cut.ts';
import type { Door } from '../doors.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import { Plot, type Rect } from '../plot.ts';
import { type Ground, groundOf } from '../room.ts';
import type { Storey } from '../storeys.ts';
import type { Tenant } from '../tenants.ts';
import { bare, unitSteps } from './bare.ts';
import { around, cutBy, entrances, type Hall, inBox, sidePassages, wellOf } from './blocks.ts';
import { boxAt, overlap } from './boxes.ts';
import { cutFlat } from './flatCuts.ts';
import { panesFor } from './flats.ts';
import type { Draft } from './judge.ts';
import { along, type Fitted, fitOut, judge, linesIn, shuffled, unitLeads, useIn } from './units.ts';

/** 2: a passage to the stairs beside every shop that is wide enough for it. */
export const SHOPS = 2;

const STOP = { done: 0, total: 1 };
/** Half the width of the way from the main door to the stairs. */
const HALL = 0.82;
/** Metres of landing before a stair, upstairs. */
const LANDING = 1.6;
/** Metres across a way along the side of a stair. */
const PASSAGE = 1.35;
/** Upper floors larger than this have corridors, in square metres. */
const CORRIDORS_FROM = 170;
/** Square metres that a shop beside a passage has at least, metres of width that it keeps, and how deep it is there. */
const [ENOUGH, KEEPS, SHALLOW] = [16, 4, 2.9];
/** Metres that two pieces of a floor share at least to be one. */
const PASS = 0.9;
/** The way in that each unit upstairs needs, in metres. */
const FRONT = 1.5;
/** How far back a shop goes at a side of the building where few doors are. */
const SIDE_DEEP = 9;

/** A floor of a building that lets all of it: shops side by side on the ground floor, a landing with tenants above. */
export function* shops(frame: Frame, storey: Storey, rng: Rng, whole: Rng): Steps<FloorPlan> {
  if (storey.floor < 0) return yield* bare(frame, storey, rng, whole);
  return yield* letFloor(frame, storey, whole, ['shops', SHOPS]);
}

/** The same for whichever rule asks: a small clinic is cut like a building of practices. With `all` whatever is left of the ground floor is theirs as well. */
export function* letFloor(frame: Frame, storey: Storey, whole: Rng, rule: readonly [name: string, version: number], all: Trade | null = null): Steps<FloorPlan> {
  const scheme = yield* storey.floor === 0 ? street(frame, storey, whole.fork('street'), all) : above(frame, storey, whole.fork('above', storey.floor));
  return yield* roomsOf(frame, storey, scheme, rule);
}

/** What a rule has made of a floor before it becomes rooms. */
interface Scheme {
  lines: Seg[];
  units: Fitted[];
  /** Halls, landings and corridors. */
  shared(x: number, z: number): string | null;
  /** What nobody lets: the same as a home where somebody lives. */
  rest: { ground: Ground; home?: { plot: Plot; draft: Draft }; use: string }[];
}

function* roomsOf(frame: Frame, storey: Storey, { lines, units, shared, rest }: Scheme, [name, version]: readonly [string, number]): Steps<FloorPlan> {
  const useAt = (x: number, z: number): Use => {
    const own = units.findIndex((u) => u.ground.has(x, z));
    if (own >= 0) return useIn(units[own] as Fitted, own, x, z);
    const way = shared(x, z);
    if (way) return { use: way, name: way, keep: true };
    const other = rest.findIndex((r) => r.ground.has(x, z));
    const { home, use } = rest[other] ?? { use: 'store' };
    const rect = home?.plot.rectAt(home.draft.rects, x, z);
    if (home && rect) return { use: rect.use, name: `home ${rect.room}`, home: 0, entry: home.draft.rects.some((r) => r.entry && r.room === rect.room) };
    return { use, name: `${use} ${other}` };
  };
  const all = [...lines, ...units.flatMap(linesIn), ...rest.flatMap((r) => (r.home ? r.home.plot.lines(r.home.draft.rects) : []))];
  return yield* cutFloor(frame, storey, { lines: all, useAt, order: ['hall', 'corridor', 'core', 'store', 'lift'], leads }, name, version);
}

/** Which doors there are: each unit has its own way in, and nobody goes through one to get to another. */
function leads(from: Use, to: Use): number | null {
  const units = unitLeads(from, to, 5);
  if (units !== undefined) return units;
  if (from.home !== undefined && to.home !== undefined) return flatLeads(from, to);
  if (from.home !== undefined) return to.use === 'core' || to.use === 'lift' ? 40 : null;
  if (to.home !== undefined) return to.entry && from.use !== 'lift' && from.use !== 'store' ? 5 : null;
  if (from.use === 'lift' || from.use === 'store') return null;
  if (to.use === 'lift') return from.use === 'core' ? 6 : 1;
  return to.use === 'store' ? 7 : 1;
}

/** Tenants of a ground floor by the doors they are behind. */
interface Behind {
  index: number;
  door: Door;
  tenant: Tenant;
}

function* street(frame: Frame, storey: Storey, rng: Rng, all: Trade | null): Steps<Scheme> {
  const cores = coresOn(frame, 0);
  const scheme: Scheme = { lines: [], units: [], shared: () => null, rest: [] };
  const halls: { ground: Ground; at(x: number, z: number): boolean }[] = [];
  for (const shape of storey.shapes) {
    const g = groundOf(shape);
    const own = cores.filter((c) => g.has(...at(c, c.land / 2, 0)));
    const inside = (d: Door): boolean => g.has(d.x - d.nx * 0.45, d.z - d.nz * 0.45);
    const behind = [...frame.tenants.doors].map(([index, tenant]): Behind => ({ index, tenant, door: frame.doors[index] as Door })).filter((b) => inside(b.door));
    const mains = frame.doors.filter((d, i) => d.kind === 'main' && !frame.tenants.doors.has(i) && inside(d));
    // The way to the stairs, unless the main door is a shop's own.
    let hall: Hall[] = own.length > 0 && behind.length > 0 ? yield* entrances(frame, g, own, null, { half: HALL, only: (d) => mains.includes(d) }) : [];
    // Where that is shut by somebody else's door, along the side wall.
    if (hall.length === 0 && own.length > 0 && behind.length > 0) for (const d of mains) {
      const [first] = yield* sidePassages(d, g, own, HALL, frame.doors.filter((o) => o !== d));
      if (first) hall = first.map((box): Hall => ({ use: 'lobby', box }));
      if (first) break;
    }
    const [only] = behind;
    // One door for a shop and for all who live and work above it: a passage to the stairs, where enough is left beside it.
    let beside: Shape | null = null;
    if (only && behind.length === 1 && only.door.kind === 'main' && own.length > 0 && frame.kind !== 'supermarket' && frame.storeys.some((s) => s.floor > 0)) {
      const straight = yield* entrances(frame, g, own, null, { half: HALL, only: (d) => d === only.door });
      const aside = (yield* sidePassages(only.door, g, own, HALL)).map((boxes) => boxes.map((box): Hall => ({ use: 'lobby', box })));
      // The one that leaves the most to the shop, in one piece that is wide enough for one.
      let most = 0;
      for (const passage of [straight, ...aside]) {
        if (passage.length === 0) continue;
        yield STOP;
        const taken = (x: number, z: number): boolean => coreUse(own, x, z) !== null || own.some((c) => c.open && offBox(c, wellOf(c), x, z) < INNER / 2) || passage.some((h) => inBox(h.box, x, z));
        const wells = own.filter((c) => c.open).flatMap((c) => around(corners(c, wellOf(c), INNER / 2)));
        const [piece] = regions(shape, drawnOn([...coreLines(own), ...wells, ...passage.flatMap((h) => around(h.box))]), (x, z) => (taken(x, z) ? -1 : 0), []).left.sort((p, q) => sizeOf(q) - sizeOf(p));
        if (!piece || sizeOf(piece) < Math.max(ENOUGH, most)) continue;
        const plot = new Plot(piece, turnOf(only.door), (x, z) => passage.some((h) => inBox(h.box, x, z)), [], sizeOf(piece) > 130);
        const [square = 0] = plot.measure([{ room: 'all', use: 'office', box: [-60, -60, 300, 300] }]).square;
        if (square < SHALLOW || Math.max(plot.wide, plot.deep) < KEEPS || plot.way <= FRONT) continue;
        [hall, beside, most] = [passage, piece, sizeOf(piece)];
      }
    }
    const wells = own.filter((c) => c.open);
    const well = (x: number, z: number): boolean => hall.length > 0 && wells.some((c) => offBox(c, wellOf(c), x, z) < INNER / 2);
    const isHall = (x: number, z: number): boolean => well(x, z) || hall.some((h) => inBox(h.box, x, z));
    halls.push({ ground: g, at: isHall });
    const shut = [...coreLines(own), ...(hall.length > 0 ? wells.flatMap((c) => around(corners(c, wellOf(c), INNER / 2))) : []), ...hall.flatMap((h) => around(h.box))];
    scheme.lines.push(...shut);
    if (behind.length === 0) {
      scheme.rest.push({ ground: g, use: own.length > 0 ? 'hall' : 'store' });
      continue;
    }
    const { lines, nameAt } = yield* strips(frame, storey, g, behind, mains, hall.length > 0, own);
    scheme.lines.push(...lines);
    const middle = beside && spotIn(beside);
    const seeds = behind.map(({ door: d }): [number, number] => (middle ? [middle.x, middle.z] : [d.x - d.nx * 0.5, d.z - d.nz * 0.5]));
    const found = regions(shape, [...drawnOn(shut), ...lines], (x, z) => (coreUse(own, x, z) !== null || isHall(x, z) ? -1 : nameAt(x, z)), seeds);
    yield STOP;
    for (const [i, b] of behind.entries()) {
      const piece = found.regions[i];
      if (!piece) continue;
      const doors = frame.doors.filter((d) => inside(d) && groundOf(piece).has(d.x - d.nx * 0.45, d.z - d.nz * 0.45) && (d === b.door || d.kind === 'main'));
      const before = doors.map((d) => boxAt(d, -d.width / 2 - 0.35, d.width / 2 + 0.35, -1, 0.02));
      const isWay = (x: number, z: number): boolean => (beside ? isHall(x, z) : before.some((box) => inBox(box, x, z)));
      scheme.lines.push(...segsOf(piece));
      const luck = rng.fork('unit', b.index);
      // Whoever comes in at another door, or goes up from here, does so through the shop.
      const others = frame.doors.filter((d) => d !== b.door && (d.kind === 'shop' || d.kind === 'main')).map((d): [number, number] => [d.x - d.nx * 0.6, d.z - d.nz * 0.6]);
      const passing = [...others, ...(hall.length > 0 ? [] : beforeOf(own))].filter((o) => groundOf(piece).has(...o));
      const hallOf = frame.doors.find((d) => d.kind === 'bay' && inside(d)) ?? frame.doors.find((d) => d.kind === 'back' && inside(d));
      scheme.units.push(frame.kind === 'supermarket' && b.tenant.trade === 'grocery' ? yield* market(piece, turnOf(b.door), isWay, hallOf ?? null, luck) : yield* fitOut(piece, b.tenant.trade, turnOf(b.door), isWay, luck, passing));
    }
    for (const [n, piece] of found.left.entries()) {
      if (all && sizeOf(piece) >= ENOUGH) scheme.units.push(yield* fitOut(piece, all, g.turn, isHall, rng.fork('left', n)));
      else scheme.rest.push({ ground: groundOf(piece), use: 'store' });
      if (all) scheme.lines.push(...segsOf(piece));
    }
  }
  scheme.shared = (x, z) => (halls.some((h) => h.at(x, z) && h.ground.has(x, z)) ? 'hall' : null);
  return scheme;
}

/** Lines drawn on a little at both ends, so that what lies between them and a wall is a piece by itself and joins nothing. */
export const drawnOn = (lines: readonly Seg[]): Seg[] => lines.flatMap(([ax, az, bx, bz]): Seg[] => {
  const long = Math.hypot(bx - ax, bz - az);
  if (long < 0.3) return [[ax, az, bx, bz]];
  const [dx, dz] = [((bx - ax) / long) * PASS, ((bz - az) / long) * PASS];
  return [[ax - dx, az - dz, bx + dx, bz + dz]];
});

/** Where people stand before a stair and its lift. */
const beforeOf = (cores: readonly Core[]): [number, number][] => cores.flatMap((c) => [-0.4, -1.1].flatMap((u) => [-c.lane + 0.2, 0, c.lane - 0.2, ...(c.lift === 0 ? [] : [c.lift > 0 ? (liftBox(c) as Box)[3] - 0.3 : (liftBox(c) as Box)[1] + 0.3])].map((v) => at(c, u, v))));

/** Along the wall that a door is in. */
export const turnOf = (d: Door): number => Math.atan2(d.nz, d.nx) + Math.PI / 2;

/** The lines between the shops of a ground floor, and whose each spot is by them. */
function* strips(frame: Frame, storey: Storey, g: Ground, behind: readonly Behind[], mains: readonly Door[], hasHall: boolean, cores: readonly Core[]): Steps<{ lines: Seg[]; nameAt(x: number, z: number): number }> {
  // Doors that look the same way from about the same line are neighbours.
  const groups: { nx: number; nz: number; off: number; list: number[] }[] = [];
  behind.forEach(({ door: d }, i) => {
    const off = d.x * d.nx + d.z * d.nz;
    const own = groups.find((o) => o.nx * d.nx + o.nz * d.nz > 0.9 && Math.abs(o.off - (d.x * o.nx + d.z * o.nz)) < 2.5);
    if (own) own.list.push(i);
    else groups.push({ nx: d.nx, nz: d.nz, off, list: [i] });
  });
  groups.sort((a, b) => b.list.length - a.list.length);
  const [first, ...others] = groups as [(typeof groups)[number], ...typeof groups];
  const across = others.find((o) => o.nx * first.nx + o.nz * first.nz < -0.9);
  const lines: Seg[] = [];
  const span = 200;
  /** Where one shop ends and the next begins along a wall. */
  const cut = (o: (typeof groups)[number]): { along(x: number, z: number): number; ends: number[]; order: number[] } => {
    const along = (x: number, z: number): number => z * o.nx - x * o.nz;
    const order = [...o.list].sort((a, b) => along((behind[a] as Behind).door.x, (behind[a] as Behind).door.z) - along((behind[b] as Behind).door.x, (behind[b] as Behind).door.z));
    const spots = order.map((i) => along((behind[i] as Behind).door.x, (behind[i] as Behind).door.z));
    const between = mains.filter((d) => d.nx * o.nx + d.nz * o.nz > 0.9).map((d) => along(d.x, d.z));
    const ends = spots.slice(1).map((s, i) => {
      const before = spots[i] as number;
      // The way in from the main door is a wall between two shops by itself.
      const middle = (before + s) / 2;
      if (hasHall) return between.find((m) => m > before && m < s) ?? middle;
      // With no way in behind it a main door is a second one of a shop, and no wall ends in it.
      const door = between.find((m) => Math.abs(m - middle) < 0.9);
      return door === undefined ? middle : door - before > s - door ? door - 0.9 : door + 0.9;
    });
    return { along, ends, order };
  };
  const main = cut(first);
  const back = across && cut(across);
  // Where shops look out at the front and at the back they share the depth.
  const middle = across ? (first.off - across.off) / 2 : -Infinity;
  const depth = (x: number, z: number): number => x * first.nx + z * first.nz;
  const line = (o: { nx: number; nz: number }, t: number, from: number, to: number): Seg => [o.nx * from - o.nz * t, o.nz * from + o.nx * t, o.nx * to - o.nz * t, o.nz * to + o.nx * t];
  for (const t of main.ends) lines.push(line(first, t, Math.max(middle, first.off - span), first.off + 1));
  if (across && back) {
    lines.push([first.nx * middle - first.nz * -span, first.nz * middle + first.nx * -span, first.nx * middle - first.nz * span, first.nz * middle + first.nx * span]);
    for (const t of back.ends) lines.push(line(across, t, -middle, across.off + 1));
  }
  // At other sides a shop is a box behind its door.
  const boxes: { i: number; box: [number, number][] }[] = [];
  const side = others.filter((o) => o !== across).flatMap((o) => o.list);
  if (side.length > 0) {
    const only = new Set(side.map((i) => (behind[i] as Behind).index));
    const units = yield* unitSteps(frame, storey, cores, { only: (i) => only.has(i), deep: SIDE_DEEP });
    for (const u of units) {
      const i = behind.findIndex((b) => `unit ${b.index}` === u.name);
      boxes.push({ i, box: u.corner });
      lines.push(...around(u.corner));
    }
    // Where none fits beside the others, as much of their floor as makes a shop. Failing that the door is a second one of theirs.
    for (const i of side) {
      if (boxes.some((b) => b.i === i)) continue;
      const box = squeezed(g, (behind[i] as Behind).door, frame.doors, cores, boxes.map((b) => b.box));
      yield STOP;
      if (!box) continue;
      boxes.push({ i, box });
      lines.push(...around(box));
    }
  }
  yield STOP;
  const nameAt = (x: number, z: number): number => {
    const own = boxes.find((b) => inBox(b.box, x, z));
    if (own) return own.i;
    const o = back && depth(x, z) < middle ? back : main;
    const t = o.along(x, z);
    const n = o.ends.findIndex((e) => t < e);
    return o.order[n < 0 ? o.order.length - 1 : n] as number;
  };
  return { lines: lines.filter((l) => touches(g, l)), nameAt };
}

/** The box behind a door that is nearest to a small shop in size and in shape, clear of stairs and of what is behind other doors. */
function squeezed(g: Ground, d: Door, doors: readonly Door[], cores: readonly Core[], taken: readonly [number, number][][]): [number, number][] | null {
  const shut = [...doors.filter((o) => o !== d).map((o) => boxAt(o, -o.width / 2 - 0.6, o.width / 2 + 0.6, 0, 1.8)), ...taken, ...cores.flatMap((c) => [corners(c, [-1.2, -c.lane, longOf(c), c.lane], 0.1), ...(liftBox(c) ? [corners(c, [-1.2, ...(liftBox(c) as Box).slice(1)] as Box, 0.1)] : [])])];
  let best: { box: [number, number][]; cost: number } | null = null;
  for (const left of SIDES) for (const right of SIDES) for (let deep = 2.4; deep <= SIDE_DEEP; deep += 0.6) {
    const area = (left + right) * deep;
    if (area < KIOSK) continue;
    const cost = Math.abs(area - SMALL_SHOP) / SMALL_SHOP + Math.abs(Math.log((left + right) / deep)) * 0.4 + Math.abs(left - right) * 0.05;
    if (best !== null && cost >= best.cost) continue;
    const inner = boxAt(d, -left + 0.05, right - 0.05, 0.35, deep - 0.05);
    if (!g.holds(inner) || shut.some((o) => overlap(inner, o))) continue;
    best = { box: boxAt(d, -left, right, -1, deep), cost };
  }
  return best && best.box;
}
/** Square metres: the least that is a shop, and what is wished for where there is little. */
const [KIOSK, SMALL_SHOP] = [10, 20];
/** Metres to one side of its door. */
const SIDES = [0.9, 1.4, 1.9, 2.5, 3.2, 4] as const;

const touches = (g: Ground, [ax, az, bx, bz]: Seg): boolean => {
  const long = Math.hypot(bx - ax, bz - az);
  for (let t = 0; t <= long; t += 0.4) if (g.has(ax + ((bx - ax) * t) / long, az + ((bz - az) * t) / long)) return true;
  return false;
};

/**
 * A floor by whose each part is. Each region hangs together and holds its seed. What is cut off from its own goes to
 * the neighbour with which it shares the most wall; what touches nobody is left.
 */
export function regions(shape: Shape, lines: readonly Seg[], nameAt: (x: number, z: number) => number, seeds: readonly (readonly [number, number])[]): { regions: (Shape | null)[]; left: Shape[] } {
  const laid = layOut([...segsOf(shape), ...lines]);
  const g = groundOf(shape);
  const names = laid.faces.map((f) => {
    const spot = spotIn(f);
    return spot && g.has(spot.x, spot.z) ? nameAt(spot.x, spot.z) : -1;
  });
  const group = names.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : find(group[i] as number));
  const inner = laid.edges.filter((e) => e.left >= 0 && e.right >= 0 && (names[e.left] as number) >= 0 && (names[e.right] as number) >= 0);
  // Pieces of one name are one where somebody can pass from one to the other.
  const touching = new Map<string, { e: (typeof inner)[number]; long: number }>();
  for (const e of inner) {
    if (names[e.left] !== names[e.right]) continue;
    const key = `${Math.min(e.left, e.right)} ${Math.max(e.left, e.right)}`;
    const had = touching.get(key) ?? { e, long: 0 };
    had.long += Math.hypot(e.bx - e.ax, e.bz - e.az);
    touching.set(key, had);
  }
  for (const { e, long } of touching.values()) if (long >= PASS) group[find(e.left)] = find(e.right);
  const faceAt = (x: number, z: number): number => laid.faces.findIndex((f, i) => (names[i] as number) >= 0 && groundOf(f).has(x, z));
  const owner = new Map<number, number>();
  seeds.forEach(([x, z], i) => {
    const face = faceAt(x, z);
    if (face >= 0 && !owner.has(find(face))) owner.set(find(face), i);
  });
  for (;;) {
    // The longest wall between a piece that nobody has and one that somebody does.
    const beside = new Map<string, { loose: number; own: number; long: number }>();
    for (const e of inner) {
      const [a, b] = [find(e.left), find(e.right)];
      if (a === b || owner.has(a) === owner.has(b)) continue;
      const [loose, own] = owner.has(a) ? [b, a] : [a, b];
      const had = beside.get(`${loose} ${own}`) ?? { loose, own, long: 0 };
      had.long += Math.hypot(e.bx - e.ax, e.bz - e.az);
      beside.set(`${loose} ${own}`, had);
    }
    const [best] = [...beside.values()].sort((p, q) => q.long - p.long || p.loose - q.loose || p.own - q.own);
    if (!best || best.long < PASS) break;
    group[best.loose] = best.own;
  }
  const roots = [...new Set(names.flatMap((n, i) => (n >= 0 ? [find(i)] : [])))];
  const net = laid.join(names.map((n, i) => (n < 0 ? -1 : roots.indexOf(find(i)))));
  const shapeOf = (root: number): Shape => net.faces[roots.indexOf(root)] ?? [];
  const by = new Map([...owner].map(([root, i]) => [i, root]));
  return {
    regions: seeds.map((_, i) => (by.has(i) ? shapeOf(by.get(i) as number) : null)),
    left: roots.filter((r) => !owner.has(r)).map(shapeOf).filter((s) => (s[0]?.length ?? 0) >= 6 && sizeOf(s) > 0.5),
  };
}

/** The hall of a supermarket, with its stock where the lorries come and cold rooms and the staff beside it. */
function* market(shape: Shape, turn: number, isWay: (x: number, z: number) => boolean, bay: Door | null, rng: Rng): Steps<Fitted> {
  const plot = new Plot(shape, turn, isWay, [], true);
  const { size, wide, deep } = plot;
  const uses: BackUse[] = size > 420 ? ['stock', 'cold', 'staffroom', 'back-office', 'toilet'] : size > 200 ? ['stock', 'cold', 'staffroom', 'toilet'] : ['stock', 'toilet'];
  const whole: Rect = { room: 'front', use: 'grocery', box: [-60, -60, 500, 500], entry: true };
  const spot = bay && plot.toOwn(bay.x, bay.z);
  const [p, q] = spot ?? [wide / 2, deep];
  let best: { rects: Rect[]; cost: number } | null = null;
  for (let i = 0; i < 48; i++) {
    if (i % 4 === 3) yield STOP;
    const area = Math.max(uses.reduce((s, u) => s + BACK_ROOMS[u].size[0] * 1.3, 0), size * (0.15 + 0.1 * rng.next()));
    // Along whichever wall the bay is in, clear of the tills at the front.
    const sides: ('back' | 'left' | 'right')[] = i % 8 === 7 ? ['back', 'left', 'right'] : [q > deep - 1.5 ? 'back' : p < wide / 2 ? 'left' : 'right'];
    const side = rng.pick(sides);
    const front = Math.min(deep * 0.35, 6);
    const d = Math.max(2.8, Math.min((side === 'back' ? deep : wide) * 0.42, area / ((side === 'back' ? wide : deep - front) * 0.95)));
    const box = side === 'back' ? ([-60, deep - d, 500, 500] as const) : side === 'left' ? ([-60, front, d, 500] as const) : ([wide - d, front, 500, 500] as const);
    const rects = [whole, ...along(plot, box, uses, rng)];
    const m = plot.measure(rects);
    let cost = judge(m, 'grocery', uses) + rng.next() * 0.4;
    // The lorries' door opens into the stock, and into nothing else.
    if (spot && bay) {
      const own = plot.roomAt(m, bay.x - bay.nx * 0.6, bay.z - bay.nz * 0.6);
      if (own >= 0 && m.rooms[own]?.use !== 'stock') cost += bay.kind === 'bay' ? 60 : 2;
    }
    if (best === null || cost < best.cost) best = { rects, cost };
  }
  if (!best || best.cost >= 100) return yield* fitOut(shape, 'grocery', turn, isWay, rng.fork('small'));
  return { trade: 'grocery', ground: groundOf(shape), plot, rects: best.rects };
}

/** A part of a floor that nobody on the map rents is still somebody's office, from so many square metres on. */
const SUITE = 24;
/** No floor larger than this is only somebody's store. */
const LARGE = 150;
/** What a floor is that nobody rents. */
const EMPTY = ['office', 'office', 'home', 'home', 'store'] as const;

/** A floor that several share: the blocks between its landing or its corridors, and whether each has a way in. */
export interface Divided {
  blocks: Block[];
  /** What belongs to everybody. */
  shared(x: number, z: number): boolean;
  lines: Seg[];
  /** From where one comes into a block. */
  isWay(x: number, z: number): boolean;
  turn: number;
}

/** Lays a landing by the stairs, or corridors on a floor larger than `from`, and cuts what is left into so many pieces with a way in. */
export function* divide(shape: Shape, own: readonly Core[], wanted: number, rng: Rng, { from = CORRIDORS_FROM, reach = 13, most = 6 }: { from?: number; reach?: number; most?: number } = {}): Steps<Divided | null> {
  const g = groundOf(shape);
  let best: Divided | null = null;
  // A landing by the stairs, the same with a way along one side of them, or corridors.
  const tries: ('landing' | 'near' | 'far' | 'corridors')[] = g.size > from || own.length > 1 ? ['corridors'] : ['landing', 'near', 'far', 'corridors'];
  for (const how of tries) {
    const walks = how === 'corridors' ? new Corridors(shape, own, { reach, most }) : null;
    if (walks) yield* walks.grow(true);
    const landings = own.flatMap((c) => {
      const lift = liftBox(c);
      const [v0, v1] = [Math.min(-c.lane, lift?.[1] ?? 0) - INNER / 2, Math.max(c.lane, lift?.[3] ?? 0) + INNER / 2];
      const before = corners(c, [-LANDING, v0, -INNER / 2, v1]);
      if (how === 'landing') return [before];
      const box = how === 'near' ? ([-LANDING, v0 - PASSAGE, longOf(c), v0] as const) : ([-LANDING, v1, longOf(c), v1 + PASSAGE] as const);
      return [before, corners(c, [...box])];
    });
    const shared = (x: number, z: number): boolean => own.some((c) => c.open && offBox(c, wellOf(c), x, z) < INNER / 2) || (walks ? walks.has(x, z) : landings.some((l) => inBox(l, x, z)));
    const lines = [...coreLines(own), ...own.filter((c) => c.open).flatMap((c) => around(corners(c, wellOf(c), INNER / 2))), ...(walks ? walks.boxesOf() : landings).flatMap(around)];
    const isWay = (x: number, z: number): boolean => (coreUse(own, x, z) === null ? shared(x, z) : own.some((c) => {
      const [u, v] = within(c, x, z);
      return !c.open && u < c.land + 0.1 && u > -INNER && Math.abs(v) < c.lane + INNER;
    }));
    const turn = walks?.ground.turn ?? (own[0] ? (((own[0].turn % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2)) : g.turn);
    const free = regions(shape, drawnOn(lines), (x, z) => (coreUse(own, x, z) !== null || shared(x, z) ? -1 : 0), []).left;
    yield STOP;
    const whole: Block[] = [];
    for (const s of free) {
      whole.push({ shape: s, plot: new Plot(s, turn, isWay, [], true) });
      yield STOP;
    }
    const blocks = yield* share(whole, wanted, rng.fork('share', how));
    const good = blocks.filter((b) => hasWay(b));
    if (best === null || good.length > best.blocks.filter((b) => hasWay(b)).length) best = { blocks, shared, lines, isWay, turn };
    if (good.length >= wanted) break;
  }
  return best;
}

function* above(frame: Frame, storey: Storey, rng: Rng): Steps<Scheme> {
  const cores = coresOn(frame, storey.floor);
  const scheme: Scheme = { lines: [], units: [], shared: () => null, rest: [] };
  const ways: { ground: Ground; at(x: number, z: number): boolean }[] = [];
  let tenants: Tenant[] = [...(frame.tenants.floors.get(storey.floor) ?? [])];
  const vacant = tenants.length === 0;
  const luck = vacant ? rng.pick(EMPTY) : null;
  const empty = luck === 'store' && storey.area > LARGE ? 'office' : luck;
  if (empty === 'office') tenants = Array.from({ length: Math.max(1, Math.min(3, Math.round(storey.area / 190))) }, () => ({ point: null, trade: 'office' as Trade }));
  const shapes = [...storey.shapes].sort((a, b) => sizeOf(b) - sizeOf(a));
  for (const [n, shape] of shapes.entries()) {
    const g = groundOf(shape);
    const own = cores.filter((c) => g.has(...at(c, c.land / 2, 0)));
    // The largest piece of a floor has the most of them.
    const mine = tenants.splice(0, n === shapes.length - 1 ? tenants.length : Math.max(1, Math.round((tenants.length * g.size) / storey.area)));
    const wanted = Math.max(1, mine.length);
    const best = yield* divide(shape, own, wanted, rng);
    if (!best) continue;
    const { blocks, shared, lines, isWay, turn } = best;
    ways.push({ ground: g, at: shared });
    scheme.lines.push(...lines);
    // Whoever needs the most room gets it: the first in the list of a floor is no better than the last.
    const list = shuffled(rng.fork('order', n), mine);
    for (const b of [...blocks].sort((p, q) => q.plot.size - p.plot.size)) {
      scheme.lines.push(...segsOf(b.shape));
      const front = hasWay(b);
      const next = front ? list.shift() : undefined;
      if (next) scheme.units.push(yield* fitOut(b.shape, next.trade, turn, isWay, rng.fork('unit', next.point ?? list.length)));
      else if (empty === 'home' && front && scheme.rest.every((r) => !r.home) && b.plot.size > 24 && b.plot.size < 150) {
        const plot = new Plot(b.shape, turn, isWay, panesFor(frame, storey));
        const [draft] = yield* cutFlat(plot, rng.fork('flat'), null, new Map());
        scheme.rest.push({ ground: groundOf(b.shape), use: 'store', ...(draft && plot.lit > 0 ? { home: { plot, draft } } : {}) });
      } else if (front && empty !== 'store' && b.plot.size > SUITE) scheme.units.push(yield* fitOut(b.shape, 'office', turn, isWay, rng.fork('suite', scheme.units.length)));
      else scheme.rest.push({ ground: groundOf(b.shape), use: 'store' });
    }
  }
  scheme.shared = (x, z) => (ways.some((w) => w.at(x, z) && w.ground.has(x, z)) ? 'corridor' : null);
  return scheme;
}

export interface Block {
  shape: Shape;
  plot: Plot;
  /** Whether somebody can come into it: worked out when it is first asked. */
  way?: boolean;
}

/** Whether there is a wall towards the landing long enough for a door, with room to stand behind it. */
export function hasWay(b: Block): boolean {
  if (b.way !== undefined) return b.way;
  b.way = b.plot.way >= FRONT - 0.25;
  if (b.way && b.plot.size < 130) {
    const fine = b.plot.like(b.shape, false);
    const m = fine.measure([{ room: 'all', use: 'office', box: [-60, -60, 300, 300] }]);
    b.way = (m.front[0] as number) >= FRONT - 0.4 && fine.cutOff(m, 0) < 2;
  }
  return b.way;
}

/** Cuts blocks until there are so many with a way in, the largest first. */
function* share(blocks: Block[], wanted: number, rng: Rng): Steps<Block[]> {
  const out = [...blocks];
  const front = (b: Block): boolean => hasWay(b) && b.plot.size >= 9;
  for (let tries = 0; tries < 12 && out.filter(front).length < wanted; tries++) {
    yield STOP;
    let done = false;
    for (const b of out.filter(front).sort((p, q) => q.plot.size - p.plot.size)) {
      const { plot } = b;
      let best: { parts: Block[]; cost: number } | null = null;
      for (let k = 0; k < 14; k++) {
        const way = k % 4 === 3 ? 'q' : 'p';
        const long = way === 'p' ? plot.wide : plot.deep;
        // Within the front, so that both sides have some of it.
        const from = way === 'p' ? Math.max(1.6, plot.from + FRONT) : 2;
        const to = way === 'p' ? Math.min(long - 1.6, plot.to - FRONT) : long - 2;
        if (to < from) continue;
        const line = from + (to - from) * (0.5 + (rng.next() - 0.5) * (0.3 + k * 0.05));
        const parts = cutBy(b.shape, plot, way === 'p' ? [line, -1, line, plot.deep + 1] : [-1, line, plot.wide + 1, line]).map((s): Block => ({ shape: s, plot: plot.like(s) }));
        if (parts.length !== 2 || !parts.every(front)) continue;
        const [p, q] = parts as [Block, Block];
        const cost = Math.abs(p.plot.size - q.plot.size) / plot.size + (way === 'q' ? 0.2 : 0);
        if (best === null || cost < best.cost) best = { parts, cost };
      }
      if (!best) continue;
      out.splice(out.indexOf(b), 1, ...best.parts);
      done = true;
      break;
    }
    if (!done) break;
  }
  return out;
}

const flatLeads = (from: Use, to: Use): number | null => HOME_LEADS[from.use]?.[to.use] ?? null;
