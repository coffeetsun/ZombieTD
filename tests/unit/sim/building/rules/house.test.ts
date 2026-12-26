import { describe, expect, test } from 'vitest';
import { createRng } from '../../../../../src/core/rng.ts';
import { runAll } from '../../../../../src/core/steps.ts';
import { type Frame, frameOf } from '../../../../../src/sim/building/frame.ts';
import type { FloorPlan } from '../../../../../src/sim/building/plan.ts';
import { cutHouse } from '../../../../../src/sim/building/rules/house.ts';
import { planFloor, planSteps } from '../../../../../src/sim/building/rules/index.ts';
import type { Building } from '../../../../../src/sim/place/shape.ts';
import { houseFlaws } from '../../../../helpers/houses.ts';
import { homeFlaws } from '../../../../helpers/homes.ts';
import { placeOf, solid, square, street, town } from '../../../../helpers/places.ts';
import { doorsOn, frameIn } from '../../../../helpers/city.ts';

const house = (rings: number[][], height: number, more: Partial<Building> = {}): Building => solid('a', rings, height, { kind: 'house', ...more });
const HOUSES: Record<string, Building> = {
  'two storeys': house([square(0, 0, 10, 8)], 6),
  bungalow: house([square(0, 0, 14, 10)], 3),
  L: house([[0, 0, 13, 0, 13, 7, 7, 7, 7, 14, 0, 14]], 6),
  terrace: house([square(0, 0, 4.5, 12)], 6),
  'three storeys and a basement': house([square(0, 0, 9, 9)], 9, { basements: 1 }),
};

function made(b: Building, seed: number): Frame {
  const place = town({ radius: 150, buildings: [b], streets: [street([-100, -8, 100, -8])] });
  const frame = frameOf(place, 0, seed, doorsOn(place, seed));
  if (!frame) throw new Error('no frame');
  return frame;
}

describe.each(Object.entries(HOUSES))('%s', (_, b) => {
  test.each([1, 2, 3, 4, 5, 6])('is a house, seed %i', (seed) => {
    const frame = made(b, seed);
    const plans = frame.storeys.map((s) => planFloor(frame, s.floor, seed) as FloorPlan);
    expect(houseFlaws(frame, plans)).toEqual([]);
    for (const plan of plans) if (plan.floor >= 0) expect(homeFlaws(plan, frame), `floor ${plan.floor}`).toEqual([]);
  });
});

test('a hut is one room', () => {
  const frame = made(house([square(0, 0, 5)], 3), 1);
  const plan = planFloor(frame, 0, 1) as FloorPlan;
  expect(plan.rooms.map((r) => r.use)).toEqual(['studio']);
});

test('a basement is a cellar with a boiler, and the rest beside it', () => {
  const frame = made(HOUSES['three storeys and a basement'] as Building, 1);
  expect((planFloor(frame, -1, 1) as FloorPlan).rooms.map((r) => r.use)).toEqual(expect.arrayContaining(['cellar-hall', 'boiler-room']));
});

test.each(['levittown', 'marina-bay-sands'] as const)('%s: its houses are cut in many ways', (name) => {
  const ways = new Map<string, number>();
  const houses = placeOf(name).buildings.flatMap((b, i) => (b.kind === 'house' ? [i] : []));
  // Twenty of them, from all over the place. That they are houses is asked of every one: see `sweep`.
  const every = Math.max(1, Math.floor(houses.length / 20));
  houses.filter((_, n) => n % every === 0).slice(0, 20).forEach((i) => {
    const frame = frameIn(name, i);
    for (const s of frame?.storeys ?? []) {
      if (!frame || s.floor < 0) continue;
      const { way } = runAll(cutHouse(frame, s, createRng(1).fork('floor', frame.id, s.floor), createRng(1).fork('building', frame.id)));
      ways.set(way, (ways.get(way) ?? 0) + 1);
    }
  });
  console.log(`${name}: ${[...ways].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${n} ${w}`).join(', ')}`);
  expect(ways.size).toBeGreaterThanOrEqual(5);
}, 60_000);

test('the most awkward house of all is given up in good time, and no part of the search holds up a frame', () => {
  const place = placeOf('marina-bay-sands', 1, 2);
  const doors = doorsOn(place, 1);
  // No hall fits it: a score of searches comes to nothing, and it is one room at last. It took 6 to 14 seconds.
  const frame = frameOf(place, 243, 1, doors) as Frame;
  const times: number[] = [];
  let whole = Infinity;
  for (let run = 0; run < 3; run++) {
    const steps = planSteps(frame, 1, 1);
    let sum = 0;
    for (let n = 0; ; n++) {
      const began = performance.now();
      const { done } = steps.next();
      const took = performance.now() - began;
      sum += took;
      // A busy machine holds up any step now and then, but not the same one each time.
      times[n] = Math.min(times[n] ?? Infinity, took);
      if (done) break;
    }
    whole = Math.min(whole, sum);
  }
  console.log(`house 243: ${whole.toFixed(0)} ms, its longest step ${Math.max(...times).toFixed(1)} ms`);
  expect(whole).toBeLessThan(3000);
  expect(Math.max(...times)).toBeLessThan(16);
}, 60_000);
