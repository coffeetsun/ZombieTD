import { expect, test } from 'vitest';
import { area, centroid, clipToCircle, contains, distanceToRing, fewerCorners, lineInCircle, simplify } from '../../../src/core/poly.ts';

const square = [0, 0, 10, 0, 10, 10, 0, 10];
const hole = [2, 2, 4, 2, 4, 4, 2, 4];
const outermost = (pts: number[]): number => {
  let far = 0;
  for (let i = 0; i < pts.length; i += 2) far = Math.max(far, Math.hypot(pts[i] ?? 0, pts[i + 1] ?? 0));
  return far;
};

test('area is signed, and the centre is the middle', () => {
  expect(Math.abs(area(square))).toBe(100);
  const turned = [0, 10, 10, 10, 10, 0, 0, 0];
  expect(area(turned)).toBe(-area(square));
  expect(centroid(square)).toEqual({ x: 5, z: 5 });
  expect(centroid(turned)).toEqual({ x: 5, z: 5 });
  // an L leans toward its heavy side
  expect(centroid([0, 0, 20, 0, 20, 10, 10, 10, 10, 20, 0, 20]).x).toBeCloseTo(8.333, 2);
});

test('inside, outside and in the hole', () => {
  expect(contains([square, hole], 5, 5)).toBe(true);
  expect(contains([square, hole], 3, 3)).toBe(false);
  expect(contains([square, hole], 11, 5)).toBe(false);
  expect(contains([], 0, 0)).toBe(false);
});

test('a line across the circle comes back as the piece inside', () => {
  const [piece, ...more] = lineInCircle([-20, 0, 20, 0], 10);
  expect(more).toEqual([]);
  expect(piece).toHaveLength(4);
  expect(piece?.[0]).toBeCloseTo(-10);
  expect(piece?.[2]).toBeCloseTo(10);
});

test('a line that leaves and comes back is two pieces, one inside is whole, one outside is none', () => {
  const pieces = lineInCircle([-5, 0, -5, 30, 5, 30, 5, 0], 10);
  expect(pieces).toHaveLength(2);
  for (const p of pieces) expect(outermost(p)).toBeLessThanOrEqual(10 + 1e-9);
  expect(lineInCircle([1, 1, 2, 2, 3, 1], 10)).toEqual([[1, 1, 2, 2, 3, 1]]);
  expect(lineInCircle([20, 0, 30, 0], 10)).toEqual([]);
  expect(lineInCircle([-20, 11, 20, 11], 10)).toEqual([]);
});

test('a ring is cut to the circle', () => {
  expect(clipToCircle(square, 100)).toEqual([square]);
  expect(clipToCircle([200, 200, 210, 200, 210, 210], 100)).toEqual([]);
  // far bigger than the circle: what is left is the circle itself
  const [whole] = clipToCircle([-500, -500, 500, -500, 500, 500, -500, 500], 100);
  expect(outermost(whole ?? [])).toBeLessThanOrEqual(100 + 1e-9);
  expect(Math.abs(area(whole ?? []))).toBeGreaterThan(Math.PI * 100 * 100 * 0.99);
  // half in
  const [half] = clipToCircle([0, -500, 500, -500, 500, 500, 0, 500], 100);
  expect(Math.abs(area(half ?? [])) / (Math.PI * 100 * 100)).toBeCloseTo(0.5, 2);
});

test('simplify drops what is nearly straight and keeps corners and ends', () => {
  expect(simplify([0, 0, 5, 0.1, 10, 0, 10, 10], 0.5)).toEqual([0, 0, 10, 0, 10, 10]);
  expect(simplify([0, 0, 5, 0.1, 10, 0], 0.01)).toEqual([0, 0, 5, 0.1, 10, 0]);
  expect(simplify([1, 1, 2, 2], 9)).toEqual([1, 1, 2, 2]);
});

test('distance to a ring, from outside and in', () => {
  expect(distanceToRing(square, 13, 5)).toBe(3);
  expect(distanceToRing(square, 5, 4)).toBe(4);
  expect(distanceToRing(square, 13, 14)).toBe(5);
});

test('broken rings are worth nothing and never throw', () => {
  for (const ring of [[], [1, 1], [0, 0, 5, 5], [0, 0, 5, 0, 9, 0], [3, 3, 3, 3, 3, 3], [0, 0, 5, 5, 0, 0, 5, 5]]) {
    expect(Math.abs(area(ring))).toBe(0);
    expect(() => [centroid(ring), contains([ring], 1, 1), clipToCircle(ring, 3), lineInCircle(ring, 3), simplify(ring, 1), distanceToRing(ring, 0, 0)]).not.toThrow();
    const c = centroid(ring);
    expect(Number.isFinite(c.x) && Number.isFinite(c.z)).toBe(true);
    expect(clipToCircle(ring, 100)).toEqual([]);
  }
});

test('a ring loses the corners that matter least, down to so many', () => {
  const round = Array.from({ length: 200 }, (_, i) => [30 * Math.cos((i / 200) * 2 * Math.PI), 30 * Math.sin((i / 200) * 2 * Math.PI)]).flat();
  const less = fewerCorners(round, 48);
  expect(less.length / 2).toBe(48);
  expect(Math.abs(area(less))).toBeGreaterThan(Math.abs(area(round)) * 0.99);
  expect(fewerCorners(square, 48)).toEqual(square);
  expect(fewerCorners([0, 0, 5, 0.01, 10, 0, 10, 10, 0, 10], 4)).toEqual([0, 0, 10, 0, 10, 10, 0, 10]);
});
