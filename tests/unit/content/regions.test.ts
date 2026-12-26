import { expect, test } from 'vitest';
import { GROUNDS } from '../../../src/content/grounds.ts';
import { REGIONS, regionOf } from '../../../src/content/regions.ts';

test.each([
  ['singapore', 1.3327, 103.8478],
  ['singapore', 1.4437, 103.786],
  ['malaysia', 1.4635, 103.764],
  ['malaysia', 3.158, 101.712],
  ['malaysia', 5.98, 116.07],
  ['hongkong', 22.3, 114.17],
  ['hongkong', 22.19, 113.54],
  ['china', 22.54, 114.06],
  ['china', 31.23, 121.47],
  ['china', 39.9, 116.4],
  ['taiwan', 25.04, 121.51],
  ['korea', 37.55, 126.97],
  ['japan', 35.659, 139.7],
  ['japan', 43.068, 141.35],
  ['japan', 26.21, 127.68],
  ['southeast-asia', 13.75, 100.5],
  ['southeast-asia', -6.2, 106.8],
  ['southeast-asia', 14.6, 120.98],
  ['south-asia', 19.07, 72.88],
  ['south-asia', 27.7, 85.32],
  ['middle-east', 25.2, 55.27],
  ['middle-east', 41.01, 28.98],
  ['africa', 12.03, 39.04],
  ['africa', -33.92, 18.42],
  ['europe', 52.476, -1.88],
  ['europe', 48.86, 2.35],
  ['north-america', 42.36, -71.06],
  ['north-america', 25.76, -80.19],
  ['latin-america', 19.43, -99.13],
  ['latin-america', -23.55, -46.63],
  ['oceania', -33.86, 151.21],
  ['elsewhere', -80, 0],
] as const)('%s at %f, %f', (region, lat, lon) => {
  expect(regionOf({ lat, lon })).toBe(region);
});

test('every region says what is under its blocks, and the shares are a whole', () => {
  for (const region of REGIONS) {
    for (const shares of Object.values(GROUNDS[region])) expect(Object.values(shares).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
  }
});

test('only Singapore and Malaysia have void decks', () => {
  expect(REGIONS.filter((r) => (GROUNDS[r].tall.deck ?? 0) > 0)).toEqual(['singapore', 'malaysia']);
});
