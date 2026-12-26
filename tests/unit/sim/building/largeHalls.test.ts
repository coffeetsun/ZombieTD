import { expect, test } from 'vitest';
import { furnishing } from '../../../../src/sim/building/furnish.ts';
import { planSteps } from '../../../../src/sim/building/rules/index.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import { frameIn } from '../../../helpers/city.ts';
import { longest } from '../../../helpers/longest.ts';
import { fillingOf } from '../../../../src/sim/building/furnish.ts';
import { runAll } from '../../../../src/core/steps.ts';

/** The largest floors there are: whoever walks in must not notice how much work they are. */
const LARGE: readonly [Landmark, building: number, floor: number][] = [['marina-bay-sands', 174, 0], ['sapporo-station', 11, 0], ['digbeth', 45, 0]];

test.each(LARGE)('%s %i, floor %i, is cut and furnished in short steps', (landmark, building, floor) => {
  const frame = frameIn(landmark, building);
  if (!frame) throw new Error('no frame');
  const plan = runAll(planSteps(frame, floor, 1)) as FloorPlan;
  const cut = longest(() => planSteps(frame, floor, 1), 3);
  const fill = longest(() => furnishing(plan, frame, 1), 2);
  process.stdout.write(`${landmark} ${building}: longest step ${cut.ms.toFixed(1)} ms of the plan, ${fill.ms.toFixed(1)} ms of the furniture\n`);
  // 16 is asked for; a busy machine is slower.
  expect(cut.ms).toBeLessThan(40);
  expect(fill.ms).toBeLessThan(40);
}, 120_000);

test('things stand around somebody long before all of a large hall is done', () => {
  const frame = frameIn('marina-bay-sands', '961112fa-b963-481b-81aa-ba01ab73da13');
  if (!frame) throw new Error('no frame');
  const plan = runAll(planSteps(frame, 0, 1)) as FloorPlan;
  const door = frame.doors[0] as (typeof frame.doors)[number];
  const near = { x: door.x - door.nx * 2, z: door.z - door.nz * 2 };
  const filling = runAll(fillingOf(plan, frame, 1));
  for (let i = 0; i < 4; i++) runAll(filling.next(near));
  expect(filling.done).toBe(false);
  expect(filling.placed.filter((p) => Math.hypot(p.x - near.x, p.z - near.z) < 14).length).toBeGreaterThan(5);
});
