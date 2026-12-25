import { describe, expect, test } from 'vitest';
import { createRng } from '../../../../src/core/rng.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { findPath } from '../../../../src/sim/city/path.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { nearestFree } from '../../../../src/sim/city/walk.ts';
import { cityOf } from '../../../helpers/city.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { fullSize, placeOf } from '../../../helpers/places.ts';
import { blockedAt, go, R } from '../../../helpers/ways.ts';

describe.each([...LANDMARKS, 'full'] as const)('%s', (name) => {
  const place = name === 'full' ? fullSize() : placeOf(name);
  test('any two spots have a way that can be walked, found at once', () => {
    const { map } = name === 'full' ? propsAndMap(place, 1) : cityOf(name);
    const rng = createRng(3);
    const spot = (): Spot => nearestFree(map, (rng.next() * 2 - 1) * place.radius * 0.95, (rng.next() * 2 - 1) * place.radius * 0.95, R);
    go(map, spot(), spot());
    let worst = 0;
    let sum = 0;
    const count = name === 'full' ? 150 : 1000;
    for (let n = 0; n < count; n++) {
      const [a, b] = [spot(), spot()];
      const began = performance.now();
      const path = go(map, a, b);
      const took = performance.now() - began;
      sum += took;
      worst = Math.max(worst, took);
      if (n % (name === 'full' ? 10 : 4) === 0) expect(blockedAt(map, path), `from ${JSON.stringify(a)} to ${JSON.stringify(b)}`).toBeNull();
      expect(path.points[0]).toEqual(a);
      if (path.reached) expect(path.points.at(-1)).toEqual(b);
    }
    process.stdout.write(`${name}: worst path ${worst.toFixed(1)} ms, mean ${(sum / count).toFixed(1)} ms\n`);
    // On a desktop alone it is under 50. Other tests run beside this one.
    expect(worst).toBeLessThan(name === 'full' ? 200 : 100);
  }, 60_000);
});

test('no part of a search holds up a frame, not even toward the open sea', () => {
  const { map } = cityOf('marina-bay-sands');
  const rng = createRng(8);
  const home = nearestFree(map, 0, 0, R);
  const pauses: number[] = [];
  for (let n = 0; n < 150; n++) {
    // Anywhere: in the bay, inside buildings, and far beyond the edge.
    const target: Spot = { x: (rng.next() * 2 - 1) * 2000, z: (rng.next() * 2 - 1) * 2000, level: 0 };
    // The same search has the same parts, so the best of three times is the
    // part's own, without what else the machine was doing.
    const best: number[] = [];
    for (let again = 0; again < 3; again++) {
      const steps = findPath(map, home, target);
      for (let part = 0, more = true; more; part++) {
        const began = performance.now();
        more = !steps.next().done;
        best[part] = Math.min(best[part] ?? Infinity, performance.now() - began);
      }
    }
    pauses.push(...best);
  }
  pauses.sort((a, b) => b - a);
  process.stdout.write(`longest parts of a search: ${pauses.slice(0, 4).map((p) => p.toFixed(1)).join(', ')} ms\n`);
  expect(pauses[0]).toBeLessThan(8);
}, 30_000);
