import { expect, test } from 'vitest';
import { buildBuildings } from '../../../../src/sim/city/buildings.ts';
import { solid, square, town } from '../../../helpers/places.ts';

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
