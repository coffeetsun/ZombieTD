import { expect, test } from 'vitest';
import { createPlayClock } from '../../../src/game/playClock.ts';

test('time in the background is not played', () => {
  const clock = createPlayClock(100, 1_000);
  expect(clock.seconds(3_000)).toBe(102);
  clock.pause(5_000);
  clock.pause(6_000);
  expect(clock.seconds(90_000)).toBe(104);
  clock.resume(100_000);
  clock.resume(101_000);
  expect(clock.seconds(103_500)).toBe(107.5);
});
