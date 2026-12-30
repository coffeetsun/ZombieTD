import { expect, test } from 'vitest';
import { AROUND, CROWDED_FROM, type Crowding } from '../../../../src/content/crowding.ts';
import { crowdingOf, peopleAround } from '../../../../src/sim/outbreak/crowding.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square, town } from '../../../helpers/places.ts';

/** Of so many careful and plain lives, how many were lived to the end of two weeks (docs/NEXT.md), and what is said of the place. */
const LIVED: Readonly<Record<Landmark, readonly [alive: number, of: number, says: Crowding | null]>> = {
  'kansas-crossroads': [0, 0, null],
  lalibela: [18, 20, null],
  levittown: [18, 20, null],
  digbeth: [14, 20, null],
  'harvard-yard': [11, 20, null],
  'toa-payoh': [4, 20, 'crowded'],
  'bowdoin-square': [0, 0, 'very_crowded'],
  'sapporo-station': [0, 0, 'very_crowded'],
  'jurong-east': [0, 0, 'very_crowded'],
  'shibuya-crossing': [0, 20, 'very_crowded'],
  'marina-bay-sands': [4, 20, 'very_crowded'],
};

test.each(Object.entries(LIVED) as [Landmark, (typeof LIVED)[Landmark]][])('what is said of %s is what the lives there say, with any seed', (name, [, , says]) => {
  for (const seed of [1, 2, 3]) {
    const people = peopleAround(placeOf(name, seed), seed);
    expect(crowdingOf(people), `${people}`).toBe(says);
    // Not by a hair: another seed must not say another thing.
    for (const from of Object.values(CROWDED_FROM)) expect(Math.abs(people / from - 1), `${people} beside ${from}`).toBeGreaterThan(0.15);
  }
});

test('it is said of places where fewer than half live, and of no other', () => {
  for (const [name, [alive, of, says]] of Object.entries(LIVED)) expect(alive / of < 0.5, name).toBe(says !== null);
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

test('the grades begin at their numbers', () => {
  expect(crowdingOf(CROWDED_FROM.crowded - 1)).toBeNull();
  expect(crowdingOf(CROWDED_FROM.crowded)).toBe('crowded');
  expect(crowdingOf(CROWDED_FROM.very_crowded)).toBe('very_crowded');
});
