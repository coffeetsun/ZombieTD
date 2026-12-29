import { expect, test } from 'vitest';
import { lifeIn } from '../../helpers/life.ts';
import { placeOf } from '../../helpers/places.ts';
import { survive } from '../../helpers/survivor.ts';

/** The whole game with no screen, by which the first two weeks are balanced (`scripts/weeks.ts`): it has to go on running as `play.ts` does. */
test('a day lived with no screen is the same twice, with a home, a search and a night in it', () => {
  const place = placeOf('lalibela');
  const day = () => survive(lifeIn({ place, seed: 3 }), 'careful', 1);
  const [one, two] = [day(), day()];
  expect(two).toEqual(one);
  expect(one.died).toBeNull();
  expect(one.nights).toBeGreaterThan(0);
  expect(one.feet).toBeGreaterThan(0);
  expect(one.food[0] + one.food[1] + one.food[2]).toBeGreaterThan(0);
  expect(one.log.some((l) => l.includes(' a home in '))).toBe(true);
}, 120_000);
