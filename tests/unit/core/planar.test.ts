import { expect, test } from 'vitest';
import { layOut, segsOf, sizeOf, spotIn, straighten } from '../../../src/core/planar.ts';
import { area, contains } from '../../../src/core/poly.ts';
import { square } from '../../helpers/places.ts';

const sizes = (faces: number[][][]): number[] => faces.map((f) => Math.round(sizeOf(f) * 100) / 100).sort((a, b) => a - b);

test('a cross of lines cuts a square into four', () => {
  const { faces, edges } = layOut([...segsOf([square(0, 0, 10)]), [4, -1, 4, 11], [-1, 3, 11, 3]]);
  expect(sizes(faces)).toEqual([12, 18, 28, 42]);
  // The ends that stick out have the outside on both sides.
  expect(edges.filter((e) => e.left === e.right)).toHaveLength(4);
});

test('the face said to be left of a line is there', () => {
  const { faces, edges } = layOut([...segsOf([square(0, 0, 10)]), [4, 0, 4, 10]]);
  for (const { ax, az, bx, bz, left, right } of edges) {
    const long = Math.hypot(bx - ax, bz - az);
    // Walking east, left is north, which is toward smaller z.
    const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
    const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
    const at = (way: number): number => faces.findIndex((f) => contains(f, mx + nx * 0.1 * way, mz + nz * 0.1 * way));
    expect(at(1)).toBe(left);
    expect(at(-1)).toBe(right);
  }
});

test('a ring inside is a hole of the face around it, and a face of its own', () => {
  const { faces } = layOut([...segsOf([square(0, 0, 10)]), ...segsOf([square(3, 3, 2)])]);
  expect(sizes(faces)).toEqual([4, 96]);
  expect(faces.find((f) => sizeOf(f) > 50)).toHaveLength(2);
});

test('faces that are joined lose the line between them', () => {
  const lines = [...segsOf([square(0, 0, 10)]), [4, 0, 4, 10], [7, 0, 7, 10]] as const;
  const laid = layOut(lines);
  const { faces, edges } = laid.join(laid.faces.map((f) => (contains(f, 8, 5) ? 1 : 0)));
  expect(sizes(faces)).toEqual([30, 70]);
  expect(faces[0]?.map((r) => area(straighten(r)))).toHaveLength(1);
  expect(straighten(faces[0]?.[0] ?? [])).toHaveLength(8);
  expect(edges.filter((e) => e.left >= 0 && e.right >= 0)).toHaveLength(1);
});

test('faces that touch only by a corner are walked around one by one', () => {
  const { faces } = layOut([...segsOf([square(0, 0, 5)]), ...segsOf([square(5, 5, 5)])]);
  expect(sizes(faces)).toEqual([25, 25]);
});

test('a spot inside is inside, also in a thin ring', () => {
  const ring = [square(0, 0, 10), square(0.2, 0.2, 9.6)];
  const spot = spotIn(ring);
  expect(spot && contains(ring, spot.x, spot.z)).toBe(true);
});
