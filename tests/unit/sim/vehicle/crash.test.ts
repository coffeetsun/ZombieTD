import { expect, test } from 'vitest';
import { VEHICLES } from '../../../../src/content/vehicles.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { battered, burstsAt, dented, dentsOf, isHitLeft, isMarred, killsFrom, runsInto, thrown, topples } from '../../../../src/sim/vehicle/crash.ts';
import type { Condition } from '../../../../src/sim/vehicle/found.ts';

const WHOLE: Condition = { locked: false, key: 'in', wired: false, fuel: 20, battery: true, flat: 0, engine: 1, glass: 0 };
const many = <T>(make: (luck: ReturnType<typeof createRng>) => T): T[] => Array.from({ length: 600 }, (_, n) => make(createRng(n).fork('crash')));
const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length;

test('a bump costs nothing, a crash at town pace a part of the engine, and one at full pace all of it', () => {
  const left = (speed: number, ahead = 1): number => mean(many((l) => battered(VEHICLES.saloon, WHOLE, speed, ahead, l).engine));
  expect(left(2)).toBe(1);
  expect(left(7)).toBeGreaterThan(0.85);
  expect(left(13.9)).toBeGreaterThan(0.2);
  expect(left(13.9)).toBeLessThan(0.5);
  expect(left(19)).toBe(0);
  expect(left(13.9, 0)).toBeGreaterThan(left(13.9) + 0.2);
  // The same luck breaks the same things.
  expect(battered(VEHICLES.van, WHOLE, 12, 1, createRng(4))).toEqual(battered(VEHICLES.van, WHOLE, 12, 1, createRng(4)));
});

test('a belt keeps whoever has it from the worst, and nobody stays on two wheels', () => {
  const lost = (is: 'car' | 'motorbike', speed: number): number => mean(many((l) => thrown({ is }, speed, l).health));
  expect(lost('car', 5)).toBe(0);
  expect(lost('car', 12)).toBeLessThan(lost('motorbike', 12));
  expect(many((l) => thrown({ is: 'motorbike' }, 8, l)).every((t) => t.off)).toBe(true);
  expect(many((l) => thrown({ is: 'car' }, 18, l)).some((t) => t.off)).toBe(false);
  // Leather turns what takes the skin off, and keeps no bone whole.
  const clad = many((l) => thrown({ is: 'motorbike' }, 9, l, () => 1).wounds).flat();
  expect(clad.every((w) => w.kind === 'break' || w.kind === 'sprain')).toBe(true);
});

test('what is heavy puts them down where what is light only throws them over, and pays for it', () => {
  expect(runsInto(VEHICLES.saloon, 0.8).does).toBe('nothing');
  expect(runsInto(VEHICLES.saloon, 2).does).toBe('staggers');
  expect(runsInto(VEHICLES.saloon, 12).harm).toBeGreaterThan(128);
  expect(runsInto(VEHICLES.bicycle, 6).harm).toBeLessThan(40);
  expect(runsInto(VEHICLES.bicycle, 6).keeps).toBeLessThan(runsInto(VEHICLES.van, 6).keeps);
  expect(killsFrom(VEHICLES.van)).toBeLessThan(VEHICLES.van.top);
  expect(topples(VEHICLES.scooter, 5)).toBe(true);
  expect(topples(VEHICLES.boxy, 15)).toBe(false);
  // Forty of them end an engine sooner or later, one does not.
  let c = WHOLE;
  for (let n = 0; n < 40; n++) c = dented(VEHICLES.saloon, c, 12, createRng(n));
  expect(c.engine).toBeLessThan(0.6);
  expect(c.engine).toBeGreaterThan(0);
  expect(dented(VEHICLES.saloon, WHOLE, 12, createRng(1)).engine).toBeGreaterThan(0.95);
});

test('a kerb at a crawl does nothing to a tyre', () => {
  expect(burstsAt(6, 0)).toBe(false);
  expect(burstsAt(20, 0.01)).toBe(true);
});

test('how a car looks follows from what is left of it, and on which side from its name', () => {
  expect([1, 0.96, 0.94, 0.71, 0.7, 0.35, 0.26, 0.25, 0].map((engine) => dentsOf({ engine }))).toEqual([0, 0, 1, 1, 2, 2, 2, 3, 3]);
  expect(isMarred({ engine: 1, glass: 0 })).toBe(false);
  expect(isMarred({ engine: 1, glass: 2 })).toBe(true);
  expect(isMarred({ engine: 0.5, glass: 0 })).toBe(true);
  const sides = Array.from({ length: 40 }, (_, n) => isHitLeft(`car@${n},3`));
  expect(sides).toEqual(Array.from({ length: 40 }, (_, n) => isHitLeft(`car@${n},3`)));
  expect(new Set(sides).size).toBe(2);
});
