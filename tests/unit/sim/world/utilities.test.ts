import { expect, test } from 'vitest';
import { hasPower, isFailing, tapAt, utilitiesOf } from '../../../../src/sim/world/utilities.ts';

const day = (minute: number): number => 1 + Math.floor(minute / 1440);
const seeds = Array.from({ length: 400 }, (_, i) => i * 7919 + 1);

test('the power fails between day 4 and day 9 and the water between day 7 and day 14, later and after a warning', () => {
  const [power, water] = [new Set<number>(), new Set<number>()];
  for (const seed of seeds) {
    const u = utilitiesOf(seed);
    power.add(day(u.power.fails));
    water.add(day(u.water.fails));
    expect(u.water.fails - u.power.fails).toBeGreaterThan(1440);
    expect(u.power.fails - u.power.warns).toBeGreaterThanOrEqual(20 * 60);
    expect(u.power.fails - u.power.warns).toBeLessThanOrEqual(48 * 60);
    expect(u.power.cuts.length).toBeGreaterThan(2);
    for (const [from, to] of u.power.cuts) {
      expect(from).toBeGreaterThanOrEqual(u.power.warns);
      expect(to).toBeLessThan(u.power.fails);
      expect(to - from).toBeLessThan(45);
      expect(hasPower(u, from)).toBe(false);
      expect(hasPower(u, to)).toBe(true);
      expect(isFailing(u, from)).toBe(true);
    }
    expect(hasPower(u, 480)).toBe(true);
    expect(hasPower(u, u.power.fails)).toBe(false);
    expect([tapAt(u, 480), tapAt(u, u.water.brown), tapAt(u, u.water.fails)]).toEqual(['clean', 'brown', 'dry']);
  }
  expect([...power].sort((a, b) => a - b)).toEqual([4, 5, 6, 7, 8, 9]);
  expect(Math.min(...water)).toBe(7);
  expect(Math.max(...water)).toBeLessThanOrEqual(14);
  expect(water.size).toBeGreaterThan(5);
});
