import { expect, test } from 'vitest';
import { NOISES } from '../../../src/content/zombies.ts';
import { barsOf } from '../../../src/ui/actions.ts';

test('the meter tells a crouching step, a walk, a door, a run and what is louder than that apart', () => {
  expect([0, NOISES.creep, NOISES.walk, NOISES.door, NOISES.run, NOISES.blow, NOISES.glass].map(barsOf)).toEqual([0, 1, 2, 3, 4, 5, 5]);
});
