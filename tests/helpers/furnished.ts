import type { Frame } from '../../src/sim/building/frame.ts';
import { furnish, type Placed } from '../../src/sim/building/furnish.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { planFloor } from '../../src/sim/building/rules/index.ts';
import { runAll } from '../../src/core/steps.ts';
import { frameIn } from './city.ts';
import type { Landmark } from './landmarks.ts';

/** One floor of a building of a landmark with all that stands in it, made anew each time. */
export function furnishedIn(name: Landmark, building: number, floor: number): { plan: FloorPlan; frame: Frame; placed: Placed[] } | null {
  const frame = frameIn(name, building);
  const plan = frame && planFloor(frame, floor, 1);
  return frame && plan ? { plan, frame, placed: runAll(furnish(plan, frame, 1)) } : null;
}
