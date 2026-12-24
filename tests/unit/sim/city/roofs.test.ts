import { expect, test } from 'vitest';
import { gablesOf, inset } from '../../../../src/sim/city/roofs.ts';
import { area } from '../../../../src/core/poly.ts';
import { square } from '../../../helpers/places.ts';

test('a rectangular house has one ridge along its long side, 30% of the short side high', () => {
  const gables = gablesOf(square(0, 0, 10, 8));
  expect(gables).toHaveLength(1);
  const [g] = gables;
  expect(g?.rise).toBeCloseTo(2.4, 6);
  expect(Math.abs((g?.along[0] ?? 0))).toBeCloseTo(1, 6);
  expect([g?.long, g?.short]).toEqual([10, 8]);
  expect([g?.x, g?.z]).toEqual([5, 4]);
});

test('a house shaped like an L has two ridges that cross', () => {
  const gables = gablesOf([0, 0, 14, 0, 14, 7, 6, 7, 6, 15, 0, 15]);
  expect(gables).toHaveLength(2);
  const ways = gables.map((g) => Math.round(Math.abs(g.along[0])));
  expect(new Set(ways)).toEqual(new Set([0, 1]));
});

test('a round or ragged house keeps a flat roof', () => {
  const round = Array.from({ length: 24 }, (_, i) => [8 * Math.cos((i * Math.PI) / 12), 8 * Math.sin((i * Math.PI) / 12)]).flat();
  expect(gablesOf(round)).toEqual([]);
  expect(gablesOf([0, 0, 10, 0, 0, 10])).toEqual([]);
});

test('an inset ring lies inside, whichever way the ring turns, and a spike does not throw it far', () => {
  for (const ring of [square(0, 0, 10), [0, 0, 0, 10, 10, 10, 10, 0]]) {
    const inner = inset(ring, 0.2);
    expect(Math.abs(area(inner))).toBeCloseTo(9.6 * 9.6, 6);
    for (const v of inner) expect(v > 0 && v < 10).toBe(true);
  }
  const spike = [0, 0, 20, 0.1, 0, 0.2];
  inset(spike, 0.2).forEach((v, i) => expect(Math.abs(v - (spike[i] ?? 0))).toBeLessThan(0.61));
});
