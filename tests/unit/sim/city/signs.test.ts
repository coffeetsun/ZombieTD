import { expect, test } from 'vitest';
import { buildBuildings } from '../../../../src/sim/city/buildings.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

const signs = (...more: Parameters<typeof solid>[3][]) =>
  buildBuildings(town({ streets: [street([-50, 0, 200, 0])], buildings: more.map((m, i) => solid(`b${i}`, [square(i * 30, 6, 14, 9)], 12, m)) }), 1000).chunks.flatMap((c) => c.signs);

test('a shop with a name has a board over its front, facing the street', () => {
  const [sign, ...rest] = signs({ kind: 'shop', name: 'Corner', floors: [4.5, 3.75, 3.75] });
  expect(rest).toEqual([]);
  expect(sign).toMatchObject({ building: 0, name: 'Corner' });
  expect(sign?.nz).toBeCloseTo(-1, 6);
  expect(sign?.x).toBeCloseTo(7, 6);
  expect(sign?.z).toBeLessThan(6);
  expect(sign?.z).toBeGreaterThan(5.7);
  expect(sign?.y).toBeGreaterThan(2.7);
  expect(sign?.y).toBeLessThan(3.8);
  expect(sign?.wide).toBeLessThanOrEqual(14);
});

test('no name, no board, and none on a house or an office without a shop', () => {
  expect(signs({ kind: 'shop' }, { kind: 'office', name: 'Tower' }, { kind: 'flats', name: 'Court' })).toEqual([]);
  expect(signs({ kind: 'office', name: 'Tower', shops: [0] })).toHaveLength(1);
});
