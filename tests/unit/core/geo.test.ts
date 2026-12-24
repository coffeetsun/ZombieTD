import { expect, test } from 'vitest';
import { tilesCovering, tileToLatLon, toLatLon, toMetres } from '../../../src/core/geo.ts';

test('a thousandth of a degree east is shorter further north', () => {
  expect(Math.abs(toMetres({ lat: 0, lon: 0 }, { lat: 0, lon: 0.001 }).x - 111.32)).toBeLessThan(0.05);
  expect(Math.abs(toMetres({ lat: 60, lon: 10 }, { lat: 60, lon: 10.001 }).x - 55.66)).toBeLessThan(0.05);
});

test('north is negative z, east is positive x', () => {
  const p = toMetres({ lat: 1, lon: 2 }, { lat: 1.001, lon: 2.001 });
  expect(p.z).toBeLessThan(-110);
  expect(p.x).toBeGreaterThan(110);
});

test('there and back again is the same point', () => {
  for (const centre of [{ lat: 1.2834, lon: 103.8607 }, { lat: 43.0686, lon: 141.3508 }, { lat: -60, lon: -170 }]) {
    for (const [x, z] of [[800, 0], [0, -800], [-565, 565]] as const) {
      const p = toLatLon(centre, x, z);
      const back = toLatLon(centre, toMetres(centre, p).x, toMetres(centre, p).z);
      expect(Math.abs(back.lat - p.lat)).toBeLessThan(1e-9);
      expect(Math.abs(back.lon - p.lon)).toBeLessThan(1e-9);
      expect(toMetres(centre, p).x).toBeCloseTo(x, 6);
      expect(toMetres(centre, p).z).toBeCloseTo(z, 6);
    }
  }
});

test('across the date line the near way round is taken', () => {
  expect(toMetres({ lat: 0, lon: 179.999 }, { lat: 0, lon: -179.999 }).x).toBeCloseTo(222.64, 1);
});

test('tiles: four at a corner, one in the middle of one', () => {
  const corner = tileToLatLon(14, 12915, 8133, 0, 0, 4096);
  expect(tilesCovering(corner, 800, 14)).toHaveLength(4);
  const middle = tileToLatLon(14, 12915, 8133, 2048, 2048, 4096);
  expect(tilesCovering(middle, 100, 14)).toEqual([{ z: 14, x: 12915, y: 8133 }]);
});

test('tiles wrap round the world and stop at its top', () => {
  const xs = tilesCovering({ lat: 0, lon: 180 }, 800, 14).map((t) => t.x);
  expect(new Set(xs)).toEqual(new Set([0, 16383]));
  for (const t of tilesCovering({ lat: 85.05, lon: 0 }, 800, 14)) expect(t.y).toBeGreaterThanOrEqual(0);
});

test('the corner of the first tile is the top left of the world', () => {
  const p = tileToLatLon(0, 0, 0, 0, 0, 4096);
  expect(p.lon).toBe(-180);
  expect(p.lat).toBeCloseTo(85.0511, 3);
  expect(tileToLatLon(0, 0, 0, 2048, 2048, 4096)).toEqual({ lat: 0, lon: 0 });
});
