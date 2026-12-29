import { contains } from '../../src/core/poly.ts';
import { DOOR_BREAKS, type LockKind } from '../../src/content/locks.ts';
import type { Story } from '../../src/content/outbreak.ts';
import { footOf } from '../../src/sim/building/house.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import { homesOf } from '../../src/sim/building/home.ts';
import { hasHomes } from '../../src/sim/building/household.ts';
import { leavesIn } from '../../src/sim/building/leaves.ts';
import { lockUp } from '../../src/sim/building/locks.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { doorsOf, type HungDoor } from '../../src/sim/building/shutting.ts';

/** Hanging the leaves takes longest, and does not depend on any story. */
const leaves = new WeakMap<FloorPlan, ReturnType<typeof leavesIn>>();
const leavesOf = (plan: FloorPlan, frame: Frame, seed: number): ReturnType<typeof leavesIn> => {
  const own = leaves.get(plan) ?? leavesIn(plan, frame, seed, []);
  leaves.set(plan, own);
  return own;
};

/** The doors of a floor as somebody finds them where the same happened everywhere. */
export function lockedDoors(plan: FloorPlan, frame: Frame, story: Story, minute: number, seed = 1): HungDoor[] {
  const stories = { building: story, home: () => story };
  const doors = doorsOf(plan, frame, seed, leavesOf(plan, frame, seed), stories, true);
  lockUp(doors, plan, frame, seed, stories, minute);
  return doors;
}

/** What is behind something that no hands open: its rooms may be shut off, and nothing else. */
const STRONG: ReadonlySet<LockKind | undefined> = new Set<LockKind | undefined>(['steel', 'cell', 'armoury', 'cage', 'room', 'shutter']);

/**
 * What of a floor is out of reach for somebody with nothing but time and their hands: the street, a stair, a home, or a
 * room that is not behind steel or bars. Worked out here by itself, and not by what the rule for locks does about it.
 */
export function shutOff(plan: FloorPlan, frame: Frame, doors: readonly HungDoor[]): string[] {
  const out: string[] = [];
  const byDoor = new Map(doors.map((d) => [d.door, d]));
  const holds = (i: number): HungDoor | null => {
    const d = byDoor.get(i);
    return d?.locked && !d.found && DOOR_BREAKS[d.kind].body === null ? d : null;
  };
  const street = plan.doors.flatMap((d, i) => (d.outer !== null ? [i] : []));
  if (plan.floor === 0 && street.length > 0 && street.every((i) => holds(i) !== null)) out.push('nobody gets in from the street');
  const roomOf = (x: number, z: number): number => plan.rooms.findIndex((r) => contains([r.ring, ...r.holes], x, z));
  const stairs = frame.cores.filter((c) => c.from <= plan.floor && c.to >= plan.floor).map((c) => roomOf(...footOf(c))).filter((r) => r >= 0);
  const reach = (from: number, through: (i: number) => boolean): Set<number> => {
    const seen = new Set([from]);
    for (const id of seen) for (const [i, d] of plan.doors.entries()) if (d.outer === null && (d.a === id || d.b === id) && through(i)) seen.add(d.a === id ? d.b : d.a);
    return seen;
  };
  const way = street.find((i) => holds(i) === null);
  const from = way === undefined ? stairs[0] : plan.doors[way]?.a === -1 ? plan.doors[way]?.b : plan.doors[way]?.a;
  if (from === undefined) return out;
  // What hangs together at all is the business of other tests.
  const [all, own] = [reach(from, () => true), reach(from, (i) => holds(i) === null)];
  for (const r of stairs) if (all.has(r) && !own.has(r)) out.push(`the stair in room ${r}`);
  if (hasHomes(plan, frame)) for (const h of homesOf(plan, frame)) if (all.has(h.entry) && !own.has(h.entry)) out.push(`home ${h.number}`);
  for (const [i, d] of plan.doors.entries()) {
    const lock = holds(i);
    if (lock && own.has(d.a) !== own.has(d.b) && !STRONG.has(lock.lock)) out.push(`room ${own.has(d.a) ? d.b : d.a} behind ${lock.lock}`);
  }
  return out;
}

/** Stories and hours that between them try every line of the table. */
export const CASES: readonly (readonly [Story, number])[] = [['none', 485], ['early', 540], ['shut', 600], ['turned', 630]];
export const lockFlaws = (plan: FloorPlan, frame: Frame): string[] => CASES.flatMap(([story, minute]) => shutOff(plan, frame, lockedDoors(plan, frame, story, minute)).map((o) => `${story}: ${o}`));
