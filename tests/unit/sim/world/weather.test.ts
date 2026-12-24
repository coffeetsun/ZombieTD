import { expect, test } from 'vitest';
import { type Weather, weatherAt } from '../../../../src/sim/world/weather.ts';

test('the weather holds for three hours, and is the same every time', () => {
  for (let day = 1; day < 30; day++) {
    for (let block = 0; block < 8; block++) {
      const first = weatherAt(7, day, block * 180);
      for (const minute of [1, 90, 179.9]) expect(weatherAt(7, day, block * 180 + minute)).toBe(first);
    }
  }
});

test('another seed has other weather', () => {
  const week = (seed: number): string => Array.from({ length: 56 }, (_, i) => weatherAt(seed, 1 + Math.floor(i / 8), (i % 8) * 180)).join();
  expect(week(1)).not.toBe(week(2));
});

test('over a thousand days each comes as often as its weight says, and fog only early', () => {
  const early: Record<Weather, number> = { clear: 0, overcast: 0, rain: 0, fog: 0 };
  const later: Record<Weather, number> = { clear: 0, overcast: 0, rain: 0, fog: 0 };
  for (let day = 1; day <= 1000; day++) {
    for (let block = 0; block < 8; block++) (block === 1 || block === 2 ? early : later)[weatherAt(3, day, block * 180)]++;
  }
  const share = (n: number, all: number): number => (n / all) * 100;
  expect(later.fog).toBe(0);
  for (const [weather, weight] of [['clear', 5], ['overcast', 3], ['rain', 2], ['fog', 1]] as const) {
    expect(Math.abs(share(early[weather], 2000) - (weight / 11) * 100), weather).toBeLessThan(5);
    if (weather !== 'fog') expect(Math.abs(share(later[weather], 6000) - weight * 10), weather).toBeLessThan(5);
  }
});
