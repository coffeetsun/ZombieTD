import { expect, test } from 'vitest';
import { AROUND, CROWDED_FROM } from '../../../../src/content/crowding.ts';
import { isCrowded, peopleAround } from '../../../../src/sim/outbreak/crowding.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square, town } from '../../../helpers/places.ts';

/** Of so many careful and plain lives, how many were lived to the end of two weeks: the table is in docs/NEXT.md. */
const LIVED: Readonly<Record<Landmark, readonly [alive: number, of: number]>> = {
  'kansas-crossroads': [6, 10],
  lalibela: [18, 20],
  levittown: [18, 20],
  'harvard-yard': [11, 20],
  digbeth: [14, 20],
  'toa-payoh': [4, 20],
  'shibuya-crossing': [0, 20],
  'bowdoin-square': [0, 10],
  'sapporo-station': [0, 10],
  'jurong-east': [3, 10],
  'marina-bay-sands': [4, 20],
};

test.each(Object.entries(LIVED) as [Landmark, readonly [number, number]][])('%s is called crowded only if fewer than half live there, with any seed', (name, [alive, of]) => {
  for (const seed of [1, 2, 3]) {
    const place = placeOf(name, seed);
    expect(isCrowded(place, seed)).toBe(alive / of < 0.5);
    // Not by a hair: another seed must not say another thing.
    const people = peopleAround(place, seed);
    expect(Math.abs(people / CROWDED_FROM - 1), `${people}`).toBeGreaterThan(0.3);
  }
});

test('only what is near the pin counts, and the size of the place does not', () => {
  const office = (x: number): ReturnType<typeof solid> => solid(`at ${x}`, [square(x, -20, 40)], 60);
  const near = peopleAround(town({ buildings: [office(50)] }), 1);
  expect(near).toBeGreaterThan(5);
  expect(peopleAround(town({ buildings: [office(50), office(AROUND + 20)] }), 1)).toBeCloseTo(near, 9);
  expect(peopleAround(town({ buildings: [office(50)], radius: 300 }), 1)).toBe(near);
  // The pin in the middle of a large hall is in it, however far its walls are.
  expect(peopleAround(town({ buildings: [solid('hall', [square(-300, -300, 600)], 9)] }), 1)).toBeGreaterThan(0);
  expect(peopleAround(town({}), 1)).toBe(0);
});
