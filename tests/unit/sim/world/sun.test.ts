import { expect, test } from 'vitest';
import { type Sky, shutAt, skyAt, sunAt } from '../../../../src/sim/world/sun.ts';
import { WEATHERS } from '../../../../src/sim/world/weather.ts';

const degrees = (rad: number): number => (rad * 180) / Math.PI;

test('the sun rises in the east at six, stands highest at noon and sets in the west', () => {
  expect(Math.abs(degrees(sunAt(360).elevation))).toBeLessThan(0.5);
  expect(Math.abs(degrees(sunAt(1080).elevation))).toBeLessThan(0.5);
  expect(degrees(sunAt(720).elevation)).toBeCloseTo(60, 5);
  expect(degrees(sunAt(360).azimuth)).toBeCloseTo(90, 5);
  expect(degrees(sunAt(1080).azimuth)).toBeCloseTo(270, 5);
  for (const minute of [0, 200, 1100, 1439]) expect(sunAt(minute).elevation).toBeLessThan(0);
});

/** Everything about the sky that moves, each as a share of its whole range. */
const channels = (s: Sky): number[] => [
  ...[s.sun, s.sky, s.ground, s.fog, s.zenith].flatMap((c) => c.map((v) => v / 255)),
  s.sunStrength,
  s.ambient,
  s.fogStart / 1500,
  s.fogEnd / 4000,
  s.windowsLit,
];

test.each(WEATHERS)('in %s weather nothing jumps from one minute to the next', (weather) => {
  let before = channels(skyAt(1439, weather));
  for (let minute = 0; minute < 1440; minute++) {
    const now = channels(skyAt(minute, weather));
    now.forEach((v, i) => expect(Math.abs(v - (before[i] as number)), `channel ${i} at ${minute}`).toBeLessThan(0.04));
    before = now;
  }
});

test.each(WEATHERS)('in %s weather it is never black', (weather) => {
  for (let minute = 0; minute < 1440; minute += 7) expect(skyAt(minute, weather).ambient).toBeGreaterThanOrEqual(0.22);
});

test('lamps are on exactly while the sun is lower than three degrees', () => {
  for (let minute = 0; minute < 1440; minute++) expect(skyAt(minute, 'clear').lampsOn).toBe(degrees(sunAt(minute).elevation) < 3);
});

test('windows are lit in the evening and few at noon, and fog closes in', () => {
  expect(skyAt(20 * 60, 'clear').windowsLit).toBeGreaterThan(0.4);
  expect(skyAt(12 * 60, 'clear').windowsLit).toBeLessThan(0.15);
  expect(skyAt(3 * 60, 'clear').windowsLit).toBeLessThan(skyAt(20 * 60, 'clear').windowsLit / 2);
  expect(skyAt(720, 'fog')).toMatchObject({ fogStart: 15, fogEnd: 120 });
  expect(skyAt(720, 'rain').sunStrength).toBeLessThan(skyAt(720, 'clear').sunStrength / 3);
});

test('shops shut one after the other in the evening, never all of them, and open in the morning', () => {
  expect(shutAt(12 * 60)).toBe(0);
  expect(shutAt(19.9 * 60)).toBe(0);
  expect(shutAt(21 * 60)).toBeGreaterThan(0.1);
  expect(shutAt(23.5 * 60)).toBeGreaterThan(shutAt(21 * 60));
  expect(shutAt(3 * 60)).toBeLessThan(0.7);
  expect(shutAt(9 * 60)).toBe(0);
  for (let minute = 1; minute <= 1440; minute++) expect(Math.abs(shutAt(minute) - shutAt(minute - 1))).toBeLessThan(0.02);
});
