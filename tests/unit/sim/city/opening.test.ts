import { expect, test } from 'vitest';
import type { Steps } from '../../../../src/core/steps.ts';
import { buildingSteps } from '../../../../src/sim/city/buildings.ts';
import { groundSteps } from '../../../../src/sim/city/ground.ts';
import { propSteps } from '../../../../src/sim/city/props.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { fullSize, placeOf } from '../../../helpers/places.ts';

/**
 * The longest step of some work, in milliseconds. A busy machine holds up any step now and then, but not the same one
 * each time, so the shortest of a few runs counts.
 */
function longest(work: () => Steps<unknown>, runs: number): { ms: number; at: number; steps: number } {
  const least: number[] = [];
  for (let run = 0; run < runs; run++) {
    const steps = work();
    for (let n = 0; ; n++) {
      const began = performance.now();
      const { done } = steps.next();
      least[n] = Math.min(least[n] ?? Infinity, performance.now() - began);
      if (done) break;
    }
  }
  const ms = Math.max(...least);
  return { ms, at: least.indexOf(ms), steps: least.length };
}
/** Everything that happens between 开始 and the first picture. What is remembered of a place is not there for a copy. */
const opening = (place: PlaceFile) =>
  function* (): Steps<unknown> {
    const fresh = { ...place };
    const { doors } = yield* propSteps(fresh, 1);
    yield* groundSteps(fresh);
    yield* buildingSteps(fresh, 200, 1, doors);
    return null;
  };

test.each([['shibuya-crossing', 30], ['marina-bay-sands', 30], ['full-size', 30]] as const)('%s opens without holding up a frame for long', (name, most) => {
  const place = name === 'full-size' ? fullSize() : placeOf(name);
  const { ms, at, steps } = longest(opening(place), name === 'full-size' ? 2 : 3);
  console.log(`${name}: ${steps} steps, the longest ${ms.toFixed(0)} ms (${at})`);
  expect(ms).toBeLessThan(most);
}, 90_000);
