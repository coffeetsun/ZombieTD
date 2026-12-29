import { describe, expect, test } from 'vitest';
import { REST } from '../../../../src/content/body.ts';
import { type Body, freshBody, passed } from '../../../../src/sim/body/body.ts';
import { counts, isTired, type Sleep, softness, type Woken, wokenBy } from '../../../../src/sim/body/sleep.ts';

const at = (hour: number, day = 1): number => (day - 1) * 1440 + hour * 60;
function sleepFrom(body: Body, from: number, sleep: Partial<Sleep> = {}): { body: Body; minute: number; why: Woken } {
  const own: Sleep = { from, until: null, soft: 1, closed: true, ...sleep };
  let [now, minute] = [body, from];
  for (;;) {
    const why = wokenBy(now, own, minute);
    if (why) return { body: now, minute, why };
    now = passed(now, 5, { doing: 'sleep', soft: own.soft }, minute);
    minute += 5;
  }
}

describe('a night', () => {
  test('from eleven somebody sleeps until morning and is rested, and whoever goes to bed at eight does not get up at two', () => {
    const night = sleepFrom({ ...freshBody(), rest: 0 }, at(23));
    expect(night.why).toBe('rested');
    expect(night.minute).toBeGreaterThanOrEqual(at(6, 2));
    expect(night.minute).toBeLessThan(at(8, 2));
    expect(night.body.rest).toBeCloseTo(REST.most, 1);
    expect(sleepFrom({ ...freshBody(), rest: 4 }, at(20.5)).minute).toBe(at(6, 2));
  });

  test('a day of sleep ends when they are rested, a nap after its hour', () => {
    const day = sleepFrom({ ...freshBody(), rest: 0 }, at(9));
    expect(day.minute).toBeLessThan(at(18));
    expect(sleepFrom(freshBody(), at(13), { until: at(14) })).toMatchObject({ why: 'nap', minute: at(14) });
  });

  test('thirst wakes them, but not at once', () => {
    const { why, minute } = sleepFrom({ ...freshBody(), rest: 0, water: -1290 }, at(23));
    expect(why).toBe('thirsty');
    expect(minute - at(23)).toBeGreaterThanOrEqual(150);
  });
});

test('open doors, light and hunger make it worse, a blanket better, and only a closed hour counts', () => {
  const well = { closed: true, lit: false, extras: 0 };
  expect(softness(1, freshBody(), well)).toBe(1);
  expect(softness(1, freshBody(), { ...well, closed: false })).toBeLessThan(0.8);
  expect(softness(1, freshBody(), { ...well, lit: true })).toBeLessThan(1);
  // Behind a lock one sleeps deeper than behind a door that is only shut.
  expect(softness(0.9, freshBody(), { ...well, locked: true })).toBeGreaterThan(softness(0.9, freshBody(), well));
  expect(softness(0.6, freshBody(), { ...well, extras: 2 })).toBeGreaterThan(0.6);
  expect(softness(1, { ...freshBody(), food: -100 }, well)).toBeLessThan(1);
  const nap: Sleep = { from: 100, until: 160, soft: 1, closed: true };
  expect([counts(nap, 159), counts(nap, 160), counts({ ...nap, closed: false }, 300)]).toEqual([false, true, false]);
  expect([isTired(freshBody()), isTired({ rest: 3 })]).toEqual([false, true]);
});
