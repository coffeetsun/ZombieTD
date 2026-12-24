import type { Kind } from '../../../content/kinds.ts';
import { createRng } from '../../../core/rng.ts';
import { runAll, type Steps } from '../../../core/steps.ts';
import { mend, reachSteps } from '../floorWalk.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan, FloorRule } from '../plan.ts';
import { rounded } from '../stored.ts';
import type { Storey } from '../storeys.ts';
import { bare, open } from './bare.ts';

/**
 * How each kind of building is cut into rooms. A later step adds a rule to this list and names it for its kinds. A
 * floor that somebody has seen is kept in the save, so a rule may change: its version goes up then.
 */
export const RULES: Readonly<Record<string, FloorRule>> = { bare };

export const ruleFor = (_kind: Kind): string => 'bare';

/** A rule's own plan where all of it can be walked, else one open room around the stairs. */
export function* planWith(rule: FloorRule, frame: Frame, storey: Storey, seed: number): Steps<FloorPlan> {
  const plan = rounded(yield* rule(frame, storey, createRng(seed).fork('floor', frame.id, storey.floor)));
  if ((yield* reachSteps(plan, frame)).ok) return plan;
  const mended = rounded(yield* mend(plan, frame));
  if ((yield* reachSteps(mended, frame)).ok) return mended;
  return yield* openFloor(frame, storey);
}

/** One open room around the stairs. */
export function* openFloor(frame: Frame, storey: Storey): Steps<FloorPlan> {
  const whole = rounded(yield* open(frame, storey));
  return (yield* reachSteps(whole, frame)).ok ? whole : rounded(yield* mend(whole, frame));
}

/** The plan of one floor. It depends on the seed, the building and the floor's number, never on what was made before. */
export function* planSteps(frame: Frame, floor: number, seed: number): Steps<FloorPlan | null> {
  const storey = frame.storeys.find((s) => s.floor === floor);
  return storey ? yield* planWith(RULES[frame.rule] ?? bare, frame, storey, seed) : null;
}

export const planFloor = (frame: Frame, floor: number, seed: number): FloorPlan | null => runAll(planSteps(frame, floor, seed));
