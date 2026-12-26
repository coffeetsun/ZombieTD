import { expect, test } from 'vitest';
import { modelsOf } from '../../../../src/art/props/models.ts';
import { CAR_BODIES, PROP_KINDS } from '../../../../src/content/props.ts';
import { vertices } from '../../../helpers/mesh.ts';

const sizeOf = (points: readonly (readonly number[])[], k: number): number => Math.max(...points.map((p) => p[k] ?? 0)) - Math.min(...points.map((p) => p[k] ?? 0));

/** Of these a dozen are drawn at most. */
const FEW: ReadonlySet<string> = new Set(['busStop', 'slide', 'climber', 'fountain']);

test('every model stands on the ground, is sound and is light enough to be drawn hundreds of times', () => {
  for (const kind of PROP_KINDS) {
    for (const mesh of modelsOf(kind)) {
      const all = vertices(mesh);
      expect(Math.min(...all.map((p) => p[1])), kind).toBeGreaterThanOrEqual(-0.16);
      expect(Math.min(...all.map((p) => p[1])), kind).toBeLessThan(0.13);
      expect([...mesh.positions, ...mesh.normals, ...mesh.uvs].every(Number.isFinite), kind).toBe(true);
      expect(mesh.indexes.length / 3, kind).toBeLessThanOrEqual(FEW.has(kind) ? 145 : 100);
      for (const v of mesh.uvs) expect(v >= -0.001 && v <= 1.001, kind).toBe(true);
    }
  }
});

test('things are as large as they are in the street', () => {
  const [lamp] = modelsOf('lamp');
  expect(sizeOf(vertices(lamp as NonNullable<typeof lamp>), 1)).toBeCloseTo(7.8, 0);
  const cars = modelsOf('car');
  expect(cars).toHaveLength(CAR_BODIES.length);
  for (const mesh of cars) {
    const all = vertices(mesh);
    expect(sizeOf(all, 0)).toBeLessThanOrEqual(4.51);
    expect(sizeOf(all, 0)).toBeGreaterThan(3.3);
    expect(sizeOf(all, 1)).toBeGreaterThan(1.3);
    expect(sizeOf(all, 1)).toBeLessThan(2);
  }
});

test('a car has both of its sides, whole', () => {
  for (const mesh of modelsOf('car')) {
    for (const side of [1, -1]) {
      let covered = 0;
      for (let t = 0; t < mesh.indexes.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => vertices(mesh)[mesh.indexes[t + k] ?? -1] ?? [0, 0, 0]) as [number[], number[], number[]];
        if ([a, b, c].some((p) => Math.abs((p[2] ?? 0) - side * (Math.max(...vertices(mesh).map((q) => q[2])) - 0.14)) > 0.02 || (p[1] ?? 0) > 1.07)) continue;
        covered += Math.abs(((b[0] ?? 0) - (a[0] ?? 0)) * ((c[1] ?? 0) - (a[1] ?? 0)) - ((c[0] ?? 0) - (a[0] ?? 0)) * ((b[1] ?? 0) - (a[1] ?? 0))) / 2;
      }
      expect(covered).toBeGreaterThan(1.9);
    }
  }
});
