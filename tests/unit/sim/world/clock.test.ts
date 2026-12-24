import { expect, test } from 'vitest';
import { advance, hourOf } from '../../../../src/sim/world/clock.ts';

test('a game day is 40 real minutes', () => {
  expect(advance({ day: 1, minute: 480 }, 2400)).toEqual({ day: 2, minute: 480 });
  expect(advance({ day: 1, minute: 0 }, 2400 * 3)).toEqual({ day: 4, minute: 0 });
});

test('the last minute rolls into the next day', () => {
  const next = advance({ day: 3, minute: 1439 }, 1 / 0.6);
  expect(next.day).toBe(4);
  expect(next.minute).toBeCloseTo(0, 6);
  expect(next.minute).toBeLessThan(1440);
});

test('many small steps come to the same as one', () => {
  const twice = advance(advance({ day: 1, minute: 100 }, 5), 5);
  expect(twice.minute).toBeCloseTo(advance({ day: 1, minute: 100 }, 10).minute, 9);
});

test('time never goes back, and a minute is never as large as a day', () => {
  expect(advance({ day: 1, minute: 100 }, -50)).toEqual({ day: 1, minute: 100 });
  expect(advance({ day: 1, minute: 100 }, Number.NaN)).toEqual({ day: 1, minute: 100 });
  let clock = { day: 1, minute: 1439.9999999999998 };
  for (let i = 0; i < 50; i++) {
    clock = advance(clock, 1e-13);
    expect(clock.minute).toBeLessThan(1440);
  }
});

test('the hour of a clock', () => {
  expect(hourOf({ day: 1, minute: 390 })).toBe(6.5);
});
