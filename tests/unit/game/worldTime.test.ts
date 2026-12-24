import { expect, test } from 'vitest';
import { createWorldTime } from '../../../src/game/worldTime.ts';
import { skyAt } from '../../../src/sim/world/sun.ts';
import { weatherAt } from '../../../src/sim/world/weather.ts';

const morning = { day: 1, minute: 480 };

test('the clock goes on by the time played', () => {
  const time = createWorldTime(morning, 1);
  for (let i = 0; i < 100; i++) time.step(0.1);
  expect(time.clock().minute).toBeCloseTo(486, 6);
});

test('an hour in the background is not an hour played, and the sky does not jump', () => {
  const time = createWorldTime(morning, 1);
  time.step(0.016);
  const before = time.shown();
  // The first frame after coming back may say that an hour has gone.
  time.step(3600);
  expect(time.clock().minute - morning.minute).toBeLessThan(1);
  expect(Math.abs(time.shown().sky.ambient - before.sky.ambient)).toBeLessThan(0.02);
});

test('what the panel shows does not touch the clock, and auto goes back to the rule', () => {
  const time = createWorldTime(morning, 7);
  time.show({ hour: 23, weather: 'fog' });
  time.step(30);
  for (let i = 0; i < 100; i++) time.step(0.1);
  expect(time.shown().minute).toBe(23 * 60);
  expect(time.shown().sky.fogEnd).toBeCloseTo(skyAt(1380, 'fog').fogEnd, 5);
  expect(time.clock().minute).toBeLessThan(490);
  expect(time.override()).toEqual({ hour: 23, weather: 'fog' });
  time.show({ hour: null, weather: null });
  for (let i = 0; i < 100; i++) time.step(0.1);
  const { day, minute } = time.clock();
  expect(time.shown().minute).toBe(minute);
  expect(time.shown().sky).toEqual(skyAt(minute, weatherAt(7, day, minute)));
});

test('the weather comes on slowly', () => {
  const time = createWorldTime(morning, 1);
  time.show({ hour: 12, weather: 'clear' });
  for (let i = 0; i < 100; i++) time.step(0.1);
  time.show({ hour: 12, weather: 'rain' });
  time.step(0.5);
  const { rain } = time.shown().sky;
  expect(rain).toBeGreaterThan(0);
  expect(rain).toBeLessThan(0.5);
  for (let i = 0; i < 100; i++) time.step(0.1);
  expect(time.shown().sky.rain).toBe(1);
});

test('a picture can be asked for at once', () => {
  const time = createWorldTime(morning, 1);
  time.show({ hour: 6, weather: 'rain' }, true);
  expect(time.shown().sky).toEqual(skyAt(360, 'rain'));
});
