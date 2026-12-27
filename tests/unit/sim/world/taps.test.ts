import { expect, test } from 'vitest';
import { useOf } from '../../../../src/content/uses.ts';
import { PIECES } from '../../../../src/content/furniture.ts';
import { rainedBetween } from '../../../../src/sim/world/rained.ts';
import { drawnFrom, sourceOf } from '../../../../src/sim/world/taps.ts';
import { utilitiesOf } from '../../../../src/sim/world/utilities.ts';

const u = utilitiesOf(5);
const water = (piece: string) => useOf(piece) as Extract<ReturnType<typeof useOf>, { does: 'water' }>;
const at = { place: 'b:0', key: 'toilet@1,2' };

test('a tap runs, runs brown and runs dry; a cistern gives what is in it once, and a boiler clean water', () => {
  expect(sourceOf(water('sink-unit'), at, {}, u, 500)).toEqual({ ml: Infinity, bad: false, is: 'clean' });
  expect(sourceOf(water('basin'), at, {}, u, u.water.brown + 1)).toEqual({ ml: Infinity, bad: true, is: 'brown' });
  expect(sourceOf(water('basin'), at, {}, u, u.water.fails)).toMatchObject({ ml: 0, is: 'dry' });
  const later = u.water.fails + 10;
  expect(sourceOf(water('toilet'), at, {}, u, later)).toEqual({ ml: 7000, bad: true, is: 'tank' });
  const drawn = drawnFrom(drawnFrom({}, at, 5000, u, later), at, 1990, u, later);
  expect(sourceOf(water('toilet'), at, drawn, u, later).ml).toBe(0);
  expect(drawnFrom({}, at, 5000, u, 500)).toEqual({});
  expect(sourceOf(water('boiler'), at, {}, u, later)).toEqual({ ml: 90000, bad: false, is: 'tank' });
});

test('beds are slept on, chairs sat on, and what is neither is left alone', () => {
  expect(useOf('bed-double')).toEqual({ does: 'sleep', soft: 1 });
  expect(useOf('sofa-three')).toMatchObject({ does: 'sit', soft: 0.85 });
  expect(useOf('chair')).toEqual({ does: 'sit', soft: null });
  for (const p of ['table-theatre', 'cot', 'wardrobe', 'fridge', 'urinal']) expect(useOf(p), p).toBeNull();
  expect(PIECES.filter((p) => useOf(p) !== null).length).toBeGreaterThan(80);
});

test('rain falls in some hours, the same for one seed', () => {
  const week = rainedBetween(3, 480, 480 + 14 * 1440);
  expect(week).toBeGreaterThan(5);
  expect(week).toBeLessThan(150);
  expect(rainedBetween(3, 480, 5000) + rainedBetween(3, 5000, 9000)).toBeCloseTo(rainedBetween(3, 480, 9000), 6);
});
