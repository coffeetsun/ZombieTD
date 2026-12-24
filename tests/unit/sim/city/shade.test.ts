import { expect, test } from 'vitest';
import { buildBuildings } from '../../../../src/sim/city/buildings.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

test('the ground is shaded along the foot of every wall, and lighter further out', () => {
  const [chunk] = buildBuildings(town({ buildings: [solid('a', [square(0, 0, 10)])] }), 200).chunks;
  if (!chunk) throw new Error('no chunk');
  const { positions, dark, indexes } = chunk.shade;
  expect(indexes.length).toBe(4 * 6);
  dark.forEach((v, i) => {
    const [x, z] = [positions[i * 3] ?? 0, positions[i * 3 + 2] ?? 0];
    const outside = Math.max(-x, x - 10, -z, z - 10);
    expect(v).toBe(outside > 0.5 ? 0 : 1);
  });
});

test('a part that hangs in the air shades nothing', () => {
  const [chunk] = buildBuildings(town({ buildings: [solid('a', [square(0, 0, 10)], 12, { parts: [{ rings: [square(0, 0, 10)], base: 6, height: 12 }] })] }), 200).chunks;
  expect(chunk?.shade.indexes.length).toBe(0);
});

test('light falls out of a shop onto the ground before it, and not behind it', () => {
  const place = town({ buildings: [solid('a', [square(-5, 6, 10)], 9, { kind: 'shop' })], streets: [street([-50, 0, 50, 0])] });
  const { positions, dark, indexes } = buildBuildings(place, 1000).chunks.find((c) => c.spill.indexes.length > 0)?.spill ?? { positions: [], dark: [], indexes: [] };
  expect(indexes.length).toBeGreaterThan(0);
  dark.forEach((v, i) => {
    expect(positions[i * 3 + 2]).toBeLessThanOrEqual(6);
    if (v === 1) expect(positions[i * 3 + 2]).toBeCloseTo(6, 5);
  });
  expect([...dark].some((v) => v === 0)).toBe(true);
});
