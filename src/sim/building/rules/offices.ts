import { FIRMS, firmOfRoom, type FirmType, TURNS } from '../../../content/firms.ts';
import { OFFICE_FLOORS } from '../../../content/wings.ts';
import { type Seg, segsOf, type Shape, sizeOf } from '../../../core/planar.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import { at } from '../cores.ts';
import { coresOn, cutFloor, type Use } from '../cut.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan, Room } from '../plan.ts';
import { Plot } from '../plot.ts';
import { type Ground, groundOf } from '../room.ts';
import type { Storey } from '../storeys.ts';
import { carveOff, ONE_TOILET, type Part, TWO_TOILETS } from './carve.ts';
import { panesFor } from './flats.ts';
import { type Block, divide, hasWay, letFloor } from './shops.ts';
import { cutSuite, type Suite } from './suites.ts';
import { type Fitted, fitOut, linesIn, shuffled, unitLeads, useIn } from './units.ts';
import { wing } from './wings.ts';

export const OFFICES = 1;
const RULE = ['offices', OFFICES] as const;
const STOP = { done: 0, total: 1 };
/** A ground floor up to so many square metres is an office behind its door. */
const SMALL = 170;
/** Firms of a floor are counted from here on, apart from homes and shops. */
const FIRM = 3000;
/** Square metres: what is no firm, and what is a store at most. */
const [LEAST, STORE] = [20, 36];
/** A firm with one stair before it needs no corridor up to this size. */
const LANDING_TO = 520;
/** Square metres for each firm of a floor. */
const EACH = 340;

/** Square metres up to which a tower beside a larger one has space for its stair and nobody else. */
const SHAFT = 110;

/** The same floor where that cannot be walked: a tower as narrow as its stair is all landing. Null where there is none. */
export function* plainOffices(frame: Frame, storey: Storey, whole: Rng): Steps<FloorPlan | null> {
  const isShaft = (s: Shape): boolean => sizeOf(s) <= SHAFT;
  if (storey.floor <= 0 || storey.shapes.every(isShaft) || !storey.shapes.some(isShaft)) return null;
  return yield* above(frame, storey, whole, new Set(), isShaft);
}

/** Offices: a lobby on the ground floor, and floors of different firms over it. */
export function* offices(frame: Frame, storey: Storey, _: Rng, whole: Rng): Steps<FloorPlan> {
  if (storey.floor > 0) return yield* above(frame, storey, whole);
  if (storey.floor === 0 && storey.area <= SMALL) return yield* letFloor(frame, storey, whole, RULE, 'office');
  const main = frame.doors.find((d) => d.kind === 'main');
  return yield* wing(frame, storey, {
    rule: RULE,
    programme: storey.floor < 0 ? OFFICE_FLOORS.below : OFFICE_FLOORS.ground,
    wide: 1.9,
    reach: 7.5,
    halls: main ? [{ use: 'office-lobby', door: main, wide: [4, 16], deep: [3, 14], size: Math.min(190, Math.max(34, storey.area * 0.14)), always: true }] : [],
    let: new Set(frame.tenants.doors.keys()),
  }, whole.fork('wing', storey.floor));
}

/** The firms of a floor by turns, so that none is of the kind of the one beside it or of the one below. */
function firmsOf(frame: Frame, storey: Storey, whole: Rng, count: number, size: number): FirmType[] {
  const luck = whole.fork('firms');
  // A room or two are no call centre and no chambers.
  const turns = shuffled(luck, TURNS.filter((t) => FIRMS[t].from <= size));
  const [first, hole, board] = [luck.int(0, 5), luck.int(0, 6), luck.next() < 0.6];
  const out = Array.from({ length: count }, (_, i) => turns[(first + storey.floor * count + i) % turns.length] as FirmType);
  const top = frame.storeys.at(-1)?.floor ?? 0;
  if (board && storey.floor === top && top >= 5) out[0] = 'board';
  // One floor in seven has something to let.
  else if (storey.floor % 7 === hole && whole.fork('empty', storey.floor).next() < 0.8) out[count === 1 ? 0 : whole.fork('empty', storey.floor).int(0, count - 1)] = 'empty';
  return out;
}

const isLanding = (r: Room | undefined): boolean => r?.use === 'corridor' || r?.use === 'core';

/** `open` are firms that nothing is cut off from, `isLobby` says which pieces of the floor nobody lets. */
function* above(frame: Frame, storey: Storey, whole: Rng, open: ReadonlySet<number> = new Set(), isLobby: (s: Shape) => boolean = () => false): Steps<FloorPlan> {
  const rng = whole.fork('floor', storey.floor);
  const cores = coresOn(frame, storey.floor);
  const panes = panesFor({ ...frame, storeys: [storey] }, storey);
  const tenants = [...(frame.tenants.floors.get(storey.floor) ?? [])];
  const count = Math.max(1, Math.min(4, Math.round(storey.area / EACH + whole.fork('share').next() * 0.7 - 0.35)));
  const types = firmsOf(frame, storey, whole, count, (storey.area / count) * 0.6);
  const lines: Seg[] = [];
  const parts: Part[] = [];
  const ways: { ground: Ground; at(x: number, z: number): boolean }[] = [];
  const free: { b: Block; turn: number; isWay(x: number, z: number): boolean; u: number }[] = [];
  /** Nobody else is there to share a toilet with. */
  let alone = false;
  const shapes = [...storey.shapes].sort((a, b) => sizeOf(b) - sizeOf(a));
  for (const [n, shape] of shapes.entries()) {
    const g = groundOf(shape);
    if (isLobby(shape)) {
      ways.push({ ground: g, at: () => true });
      continue;
    }
    const own = cores.filter((c) => g.has(...at(c, c.land / 2, 0)));
    const wanted = Math.max(1, Math.round((Math.max(count, tenants.length + 1) * g.size) / storey.area));
    const cut = yield* divide(shape, own, wanted, rng.fork('divide', n), { from: wanted === 1 && own.length === 1 ? LANDING_TO : undefined, most: 14 });
    if (!cut) continue;
    ways.push({ ground: g, at: cut.shared });
    lines.push(...cut.lines);
    const [c, s] = [Math.cos(g.turn), Math.sin(g.turn)];
    const [u0, v0, u1, v1] = g.box;
    let blocks = cut.blocks;
    const plots = new Map<Block, Plot>();
    // Everybody on a floor shares its toilets.
    for (let k = 0; k < Math.max(1, Math.round(g.size / 900)); k++) {
      const luck = rng.fork('toilets', n, k);
      const found = (g.size > 150 ? yield* carveOff(blocks, TWO_TOILETS, cut.turn, cut.isWay, panes, luck, plots) : null) ?? (yield* carveOff(blocks, ONE_TOILET, cut.turn, cut.isWay, panes, luck.fork('one'), plots));
      yield STOP;
      if (!found && k === 0 && n === 0) alone = true;
      if (!found) break;
      blocks = found.blocks;
      parts.push(found.part);
      lines.push(...found.part.lines);
    }
    for (const b of blocks) {
      const [bu0, bv0, bu1, bv1] = groundOf(b.shape).box;
      const middle = groundOf(b.shape).fromOwn((bu0 + bu1) / 2, (bv0 + bv1) / 2);
      // Along the longer side of the floor, one shape after the other.
      free.push({ b, turn: cut.turn, isWay: cut.isWay, u: n * 1000 + (u1 - u0 >= v1 - v0 ? middle[0] * c + middle[1] * s : middle[1] * c - middle[0] * s) });
      lines.push(...segsOf(b.shape));
    }
  }
  // Whoever is on the map has a room of its own, the others share the rest side by side.
  const firms = free.filter(({ b }) => hasWay(b) && b.plot.size >= LEAST).sort((p, q) => p.u - q.u);
  for (const t of tenants) {
    if (firms.length < 2 && !(firms.length === 1 && tenants.length === 1 && count === 1)) break;
    // The smallest that is large enough.
    const best = [...firms].sort((p, q) => Math.abs(p.b.plot.size - 70) - Math.abs(q.b.plot.size - 70))[0] as (typeof firms)[number];
    firms.splice(firms.indexOf(best), 1);
    const index = parts.length;
    const f: Fitted = yield* fitOut(best.b.shape, t.trade, best.turn, best.isWay, rng.fork('tenant', t.point ?? index));
    parts.push({ ground: f.ground, lines: linesIn(f), use: (x, z) => useIn(f, index, x, z) });
  }
  const sum = firms.reduce((s, { b }) => s + b.plot.size, 0);
  let gone = 0;
  for (const { b, turn, isWay } of firms) {
    const index = parts.length;
    const wanted = types[Math.min(count - 1, Math.floor(((gone + b.plot.size / 2) / sum) * count))] as FirmType;
    gone += b.plot.size;
    // A small block goes to somebody whose rooms are not told apart.
    const type = b.plot.size >= FIRMS[wanted].from ? wanted : (types.find((t) => FIRMS[t].from <= b.plot.size) ?? (['open', 'studio', 'tech'] as const)[storey.floor % 3] as FirmType);
    const suite = yield* cutSuite(b.shape, type, turn, isWay, panes, rng.fork('suite', index), alone ? ['toilet'] : []);
    alone = false;
    parts.push(partOf(open.has(index) ? { ...suite, rects: suite.rects.filter((r) => r.entry).slice(0, 1).map((r) => ({ ...r, box: [-99, -99, 999, 999] as const })) } : suite, index));
  }
  for (const { b } of free) {
    if (parts.some((p) => p.ground === groundOf(b.shape))) continue;
    const index = parts.length;
    const use = b.plot.size > STORE ? (b.plot.light > 2 ? 'staffroom' : 'archive') : 'stock';
    parts.push({ ground: groundOf(b.shape), lines: [], use: () => ({ use, name: `rest ${index}` }) });
  }
  const useAt = (x: number, z: number): Use => {
    const own = parts.find((p) => p.ground.has(x, z));
    if (own) return own.use(x, z);
    if (ways.some((w) => w.at(x, z) && w.ground.has(x, z))) return { use: 'corridor', name: 'corridor', keep: true };
    return { use: 'stock', name: 'rest' };
  };
  const plan = yield* cutFloor(frame, storey, { lines: [...lines, ...parts.flatMap((p) => p.lines)], useAt, order: [], leads }, ...RULE);
  // In a narrow place the rooms of a firm may leave its first one no wall for a door: then it does without them.
  const shut = plan.rooms.flatMap((r): number[] => {
    if (!firmOfRoom(r.use) || plan.doors.some((d) => [d.a, d.b].includes(r.id) && isLanding(plan.rooms[d.a === r.id ? d.b : d.a]))) return [];
    const [x, z] = groundOf([r.ring, ...r.holes]).spots(1)[0] ?? [Infinity, 0];
    const i = parts.findIndex((p) => p.ground.has(x, z));
    return i < 0 || open.has(i) ? [] : [i];
  });
  return shut.length > 0 ? yield* above(frame, storey, whole, new Set([...open, ...shut]), isLobby) : plan;
}

const partOf = ({ plot, rects }: Suite, index: number): Part => ({
  ground: groundOf(plot.shape),
  lines: plot.lines(rects),
  use(x, z) {
    const r = plot.rectAt(rects, x, z) ?? (rects[0] as (typeof rects)[number]);
    return { use: r.use, name: `firm ${index} ${r.room}`, home: FIRM + index, ...(r.entry ? { entry: true } : {}), keep: true };
  },
});

/** Every firm has a door to the landing, and its rooms one to its first. */
function leads(from: Use, to: Use): number | null {
  const units = unitLeads(shopOnly(from), shopOnly(to), 5);
  if (units !== undefined) return units;
  if (from.use === 'lift') return null;
  if (to.use === 'lift') return from.use === 'core' ? 6 : from.use === 'corridor' ? 1 : 45;
  if (from.home !== undefined && from.home === to.home) return from.entry ? 1 : 20;
  if (to.home !== undefined) return from.home === undefined && from.use !== 'toilet' && from.use !== 'stock' ? (to.entry ? 3 : 45) : 60;
  if (from.home !== undefined) return to.use === 'core' ? 30 : to.use === 'corridor' ? 30 : from.entry ? 25 : 50;
  return to.use === 'core' || to.use === 'corridor' ? 1 : from.use === 'core' || from.use === 'corridor' ? 4 : 50;
}
const shopOnly = (u: Use): Use => ((u.home ?? 0) >= FIRM ? { use: u.use, name: u.name } : u);
