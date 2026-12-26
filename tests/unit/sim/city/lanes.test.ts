import { describe, expect, test } from 'vitest';
import { drivesLeft } from '../../../../src/content/regions.ts';
import { countrySteps } from '../../../../src/sim/city/country.ts';
import { lanesEach, lanesOf, wayAt } from '../../../../src/sim/city/lanes.ts';
import { footprintOf } from '../../../../src/sim/city/props.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { cityOf } from '../../../helpers/city.ts';
import { LANDMARKS, VIADUCTS } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

const [SINGAPORE, TOKYO, LONDON, PARIS, BOSTON] = [[1.29, 103.86], [35.66, 139.7], [51.5, -0.12], [48.85, 2.35], [42.36, -71.06]].map(([lat, lon]) => ({ lat, lon })) as [{ lat: number; lon: number }, { lat: number; lon: number }, { lat: number; lon: number }, { lat: number; lon: number }, { lat: number; lon: number }];

test('a side of the road for each part of the world', () => {
  expect([SINGAPORE, TOKYO, LONDON].map(drivesLeft)).toEqual([true, true, true]);
  expect([PARIS, BOSTON].map(drivesLeft)).toEqual([false, false]);
});

describe('lanes', () => {
  test('there are as many as the width has room for, and they fill it', () => {
    expect([5.5, 6, 6.5, 7.5, 10.5, 14].map((width) => lanesEach({ width, oneWay: 1 }))).toEqual([1, 1, 2, 2, 3, 4]);
    expect([5, 8, 13, 14, 24.4].map((width) => lanesEach({ width, oneWay: 0 }))).toEqual([1, 1, 2, 2, 3]);
    for (const [width, oneWay] of [[8, 0], [13, 0], [10.5, 1], [6, -1]] as const) {
      const lanes = lanesOf({ centre: PARIS }, { width, oneWay });
      expect(lanes.reduce((sum, l) => sum + l.wide, 0)).toBeCloseTo(width, 9);
      for (const l of lanes) expect(Math.abs(l.off) + l.wide / 2).toBeLessThanOrEqual(width / 2 + 1e-9);
      expect(new Set(lanes.map((l) => l.way)).size).toBe(oneWay === 0 ? 2 : 1);
    }
  });

  test('cars keep right in Paris and left in Tokyo', () => {
    const road = { width: 8, oneWay: 0 } as const;
    expect(lanesOf({ centre: PARIS }, road).find((l) => l.way === 1)?.off).toBe(2);
    expect(lanesOf({ centre: TOKYO }, road).find((l) => l.way === 1)?.off).toBe(-2);
    expect([wayAt({ centre: PARIS }, road, 1), wayAt({ centre: PARIS }, road, -1), wayAt({ centre: TOKYO }, road, 1), wayAt({ centre: TOKYO }, road, -1)]).toEqual([1, -1, -1, 1]);
    expect([1, -1].map((side) => wayAt({ centre: PARIS }, { oneWay: -1 }, side as 1 | -1))).toEqual([-1, -1]);
  });
});

/** Metres of road that a car has to itself. */
const FREE = 2.7;
test.each([...LANDMARKS, ...VIADUCTS])('a car gets along every road of %s, past all that stands on it', (name) => {
  const place = placeOf(name);
  const { props } = cityOf(name);
  const country = runAll(countrySteps(place));
  const things = new Map<string, { x: number; z: number; kind: string }[]>();
  for (const p of props) if (p.blocks > 0 && p.y === 0) for (const [x, z] of footprintOf(p)) {
    const key = `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
    things.set(key, [...(things.get(key) ?? []), { x, z, kind: p.kind }]);
  }
  const wrong = new Set<string>();
  let looked = 0;
  for (const s of place.streets) {
    if (s.level !== 'ground' || (s.cls !== 'main' && s.cls !== 'street') || s.width < 5 || country.has(s)) continue;
    const half = s.width / 2;
    for (let i = 0; i + 3 < s.pts.length; i += 2) {
      const [ax, az, bx, bz] = s.pts.slice(i, i + 4) as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      const [dx, dz] = [(bx - ax) / (long || 1), (bz - az) / (long || 1)];
      for (let at = 0.5; at < long; at++) {
        looked++;
        const [x, z] = [ax + dx * at, az + dz * at];
        const across = [-half, half];
        for (let c = -1; c <= 1; c++) for (let r = -1; r <= 1; r++) for (const o of things.get(`${Math.floor(x / 8) + c},${Math.floor(z / 8) + r}`) ?? []) {
          const [u, v] = [(o.x - x) * dx + (o.z - z) * dz, (o.z - z) * dx - (o.x - x) * dz];
          if (Math.abs(u) < 1.2 && Math.abs(v) < half) across.push(v);
        }
        across.sort((p, q) => p - q);
        if (!across.some((v, k) => k > 0 && v - (across[k - 1] as number) >= FREE)) wrong.add(`${s.cls} of ${s.width} m at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      }
    }
  }
  expect(looked).toBeGreaterThan(50);
  expect([...wrong]).toEqual([]);
});
