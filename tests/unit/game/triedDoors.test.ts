import { expect, test } from 'vitest';
import { runAll } from '../../../src/core/steps.ts';
import { createInsides } from '../../../src/game/insides.ts';
import { outsideOf } from '../../../src/sim/building/doors.ts';
import { findRoute } from '../../../src/sim/building/route.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { cityOf, frameIn } from '../../helpers/city.ts';
import { placeOf } from '../../helpers/places.ts';

test('a door that was found locked is still the way in where no other door leads to what is behind it', () => {
  const city = cityOf('harvard-yard');
  const insides = createInsides(placeOf('harvard-yard'), city.map, city.doors, 1);
  let [asked, others] = [0, 0];
  for (const building of [...new Set(city.doors.map((d) => d.building))].slice(0, 90)) {
    const frame = frameIn('harvard-yard', building);
    if (!frame || frame.doors.length < 2 || asked > 60) continue;
    for (const [nth, d] of frame.doors.slice(0, 3).entries()) {
      if (d.kind === 'open' || d.kind === 'ramp') continue;
      const from: Spot = { ...outsideOf(d), level: 0 };
      const to: Spot = { x: d.x - d.nx * 1.2, z: d.z - d.nz * 1.2, level: 0, inside: { building, floor: 0, stair: null } };
      insides.tried.clear();
      const free = runAll(findRoute(insides, from, to));
      if (!free.reached) continue;
      insides.tried.add(`${frame.id}:out:${nth}`);
      const again = runAll(findRoute(insides, from, to));
      expect([frame.id, nth, again.reached]).toEqual([frame.id, nth, true]);
      asked++;
      // Where another door leads there too, that one is tried.
      if (again.length > free.length + 1) others++;
    }
  }
  expect(asked).toBeGreaterThan(40);
  expect(others).toBeGreaterThan(5);
});
