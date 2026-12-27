import { MOVING_IN } from '../../content/escalators.ts';
import type { Kind } from '../../content/kinds.ts';
import type { Steps } from '../../core/steps.ts';
import { at, type Box, type Core, corners, isEscalator, isWell, liftBox, longOf, MOVING, OUTER, stairBox } from './cores.ts';
import type { Door } from './doors.ts';
import { groundOf } from './room.ts';
import type { Storey } from './storeys.ts';

/**
 * A pair of escalators through the floors of a mall, or from the lobby of a tower to its first floor: up on one lane,
 * down on the other. They are placed after all stairs and take the place of none, so a building that was visited before
 * there were any keeps its stairs and has none, and all others have the same stairs with and without them.
 */

/** Metres: a lane with its balustrades, a landing, metres along for each metre up (30 degrees). */
const [LANE, LAND, SLOPE] = [1.2, 1.5, 1.732];
/** Metres of floor before both ends, beside them where they stand open, and to the next stair. */
const [BEFORE, APART] = [1.9, 2.8];
/** Beside them their balustrade needs so much, and whoever goes past them so much. */
export const [BESIDE, PAST] = [0.35, 1.6];
/** Metres to a door to the street, and into a building from its main door to where one looks for them. */
const [FROM_DOOR, BEHIND_DOOR] = [2.6, 11];
const STOP = { done: 0, total: 1 };

/** The floor that belongs to them where they stand open: around the steps, and before both ends. */
export const aroundMoving = (c: Pick<Core, 'run' | 'land' | 'lane'>): Box => [-BEFORE + LAND * 0.6, -c.lane - BESIDE, longOf(c) + BEFORE - LAND * 0.6, c.lane + BESIDE];

/** Those among the stairs of a building that stand between its floors, and not at a platform. */
export const isMoving = (c: Pick<Core, 'climb'>): boolean => isEscalator(c) && !isWell(c);

export function* movingSteps(kind: Kind, storeys: readonly Storey[], stairs: readonly Core[], doors: readonly Door[]): Steps<Omit<Core, 'id'>[]> {
  const has = MOVING_IN[kind];
  if (!has || storeys.filter((s) => s.floor >= 0).length < has.storeys) return [];
  const ground = storeys.findIndex((s) => s.floor === 0);
  const good = (i: number): boolean => {
    const s = storeys[i];
    return s !== undefined && s.floor >= has.from && s.floor <= has.to && Math.max(...s.shapes.map((o) => groundOf(o).size)) >= has.area;
  };
  if (ground < 0 || !good(ground)) return [];
  let [low, high] = [ground, ground];
  while (good(low - 1)) low--;
  while (good(high + 1)) high++;
  const out: Omit<Core, 'id'>[] = [];
  const wanted = has.each ? Math.min(3, 1 + Math.floor((storeys[ground] as Storey).area / has.each.area)) : 1;
  // As many floors as they fit through, from the street on.
  for (; high > ground && out.length < wanted; high--) {
    for (let from = low; from <= ground && out.length < wanted; from++) {
      for (let more = true; more && out.length < wanted; ) {
        const found = yield* spotFor(storeys.slice(from, high + 1), [...stairs, ...out.map((c, i) => ({ ...c, id: -1 - i }))], doors, has.open, out, has.each?.apart ?? 0);
        more = found !== null;
        if (found) out.push({ ...found, from: (storeys[from] as Storey).floor, to: (storeys[high] as Storey).floor });
      }
    }
    // A second pair need not go as high as the first, but one that goes nowhere much is none.
    if (out.length > 0 && high - ground <= 2) break;
  }
  return out;
}

function* spotFor(storeys: readonly Storey[], stairs: readonly Core[], doors: readonly Door[], open: boolean, others: readonly Pick<Core, 'x' | 'z'>[], apart: number): Steps<Omit<Core, 'id' | 'from' | 'to'> | null> {
  const run = Math.round(Math.max(...storeys.slice(0, -1).map((s) => s.height)) * SLOPE * 20) / 20;
  const [first, last] = [(storeys[0] as Storey).floor, (storeys.at(-1) as Storey).floor];
  // The smallest floor says where they can be.
  const shapes = [...new Map(storeys.map((s) => [[...s.shapes].sort((a, b) => groundOf(b).size - groundOf(a).size)[0], s.floor])).keys()].flatMap((s) => (s ? [groundOf(s)] : []));
  const g = shapes.reduce((a, b) => (b.size < a.size ? b : a));
  const own = stairs.filter((c) => c.from <= last && c.to >= first);
  const [near] = own;
  const turn = near ? near.turn : g.turn;
  const boxes = own.flatMap((c) => [stairBox(c), liftBox(c)].flatMap((b) => (b ? [corners(c, b, 0.2)] : [])));
  /** The floor before each stair, where people come out. */
  const fronts = own.map((c) => corners(c, [-2, -c.lane, 0, c.lane], 0.2));
  const main = first <= 0 && last >= 0 ? doors.find((d) => d.kind === 'main') : undefined;
  const all = g.spots(420);
  const middle = all.reduce(([x, z], [px, pz]) => [x + px / all.length, z + pz / all.length], [0, 0] as [number, number]);
  // A mall's are in its middle, a tower's a few steps in from its door.
  const goal: readonly [number, number] = open || !main ? middle : [main.x - main.nx * BEHIND_DOOR, main.z - main.nz * BEHIND_DOOR];
  const long = run + LAND * 2;
  let best: { t: Omit<Core, 'id' | 'from' | 'to'>; cost: number } | null = null;
  const [u0, v0, u1, v1] = g.box;
  for (const [n, [x, z]] of all.entries()) {
    if (n % 12 === 11) yield STOP;
    const cost = Math.hypot(x - goal[0], z - goal[1]);
    if (best && cost - 5 >= best.cost) continue;
    if (others.some((o) => Math.hypot(o.x - x, o.z - z) < apart)) continue;
    for (let q = 0; q < 4; q++) {
      const way = turn + (q * Math.PI) / 2;
      const t = { x: x - (Math.cos(way) * long) / 2, z: z - (Math.sin(way) * long) / 2, turn: way, lane: LANE, run, land: LAND, climb: MOVING, lift: 0 as const, open };
      // Along the longer side of the floor.
      const along = Math.abs(Math.cos(way - g.turn)) > 0.7 === u1 - u0 >= v1 - v0;
      const own_ = cost + (along ? 0 : 5);
      if (best && own_ >= best.cost - 1e-6) continue;
      const whole: Box = [-BEFORE, -LANE - (open ? PAST : 0.4), long + BEFORE, LANE + (open ? PAST : 0.4)];
      if (!shapes.every((s) => s.holds(corners(t, whole, OUTER)))) continue;
      if (!clearOf(t, whole, [...boxes, ...fronts], open ? APART - PAST : 0.6)) continue;
      if (first <= 0 && doors.some((d) => offOf(t, whole, d.x, d.z) < FROM_DOOR)) continue;
      best = { t, cost: own_ };
    }
  }
  return best?.t ?? null;
}

/** Metres from a spot to a box of something that is turned. */
function offOf(c: Pick<Core, 'x' | 'z' | 'turn'>, [u0, v0, u1, v1]: Box, x: number, z: number): number {
  const [cos, sin] = [Math.cos(c.turn), Math.sin(c.turn)];
  const [u, v] = [(x - c.x) * cos + (z - c.z) * sin, (z - c.z) * cos - (x - c.x) * sin];
  return Math.hypot(Math.max(u0 - u, 0, u - u1), Math.max(v0 - v, 0, v - v1));
}

/** Whether none of these boxes comes nearer to one than so many metres. */
function clearOf(c: Pick<Core, 'x' | 'z' | 'turn'>, box: Box, others: readonly (readonly (readonly [number, number])[])[], apart: number): boolean {
  const [u0, v0, u1, v1] = box;
  return others.every((o) => {
    // All of them lie the same way or across it, so their extent in this one's own way of counting is all of them.
    const own = o.map(([x, z]) => {
      const [cos, sin] = [Math.cos(c.turn), Math.sin(c.turn)];
      return [(x - c.x) * cos + (z - c.z) * sin, (z - c.z) * cos - (x - c.x) * sin] as const;
    });
    const [us, vs] = [own.map((p) => p[0]), own.map((p) => p[1])];
    return Math.min(...us) > u1 + apart || Math.max(...us) < u0 - apart || Math.min(...vs) > v1 + apart || Math.max(...vs) < v0 - apart;
  });
}

/**
 * A pair of a tower as the rule of one of its floors sees it: a stair with walls and its front where people come out of
 * it or go to it on that floor. What lies under its upper end, and over its foot, belongs to the floor.
 */
export function seenOn(c: Core, floor: number): Core {
  const box = { ...c, run: c.run - c.land, open: false };
  if (floor < c.to) return box;
  const [x, z] = at(c, longOf(c), 0);
  return { ...box, x, z, turn: c.turn + Math.PI };
}
