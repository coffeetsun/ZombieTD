import { expect, test } from 'vitest';
import { clearOf, fitView, panView, toGround, zoomView } from '../../../src/ui/flatMap.ts';

const size = { width: 1000, height: 800 };
const view = { cx: 10, cz: -20, metresPerPixel: 2 };

test('dragging the map right shows what lies west', () => {
  expect(panView(view, 50, 10)).toEqual({ cx: -90, cz: -40, metresPerPixel: 2 });
});

test('zooming keeps the point under the finger where it is', () => {
  const before = toGround(view, size, 700, 100);
  const zoomed = zoomView(view, size, 0.5, 700, 100);
  expect(zoomed.metresPerPixel).toBe(1);
  const after = toGround(zoomed, size, 700, 100);
  expect(after.x).toBeCloseTo(before.x);
  expect(after.z).toBeCloseTo(before.z);
});

test('zoom stops at both ends', () => {
  expect(zoomView(view, size, 1e-6, 0, 0).metresPerPixel).toBeGreaterThan(0.01);
  expect(zoomView(view, size, 1e6, 0, 0).metresPerPixel).toBeLessThan(100);
});

test('the whole circle fits', () => {
  const v = fitView(size, 800);
  expect(v).toMatchObject({ cx: 0, cz: 0 });
  expect(1600 / v.metresPerPixel).toBeLessThanOrEqual(800);
  expect(1600 / v.metresPerPixel).toBeGreaterThan(650);
});

test('of tags that would cover each other, the first is kept', () => {
  const box = (left: number, top: number) => ({ left, top, width: 50, height: 24 });
  expect(clearOf([box(0, 0), box(40, 10), box(80, 0), box(0, 30)])).toEqual([true, false, true, true]);
  expect(clearOf([])).toEqual([]);
});
