import { afterEach, expect, test, vi } from 'vitest';
import { clearOf, fitView, liveCanvas, panView, toGround, zoomView } from '../../../src/ui/flatMap.ts';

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

afterEach(() => vi.unstubAllGlobals());

test('a map that is closed is watched and drawn no more', () => {
  let [watching, drawn] = [0, 0];
  const frames = new Map<number, () => void>();
  let resized = (): void => undefined;
  vi.stubGlobal('ResizeObserver', class {
    constructor(act: () => void) {
      resized = act;
    }
    observe(): void {
      watching++;
    }
    disconnect(): void {
      watching--;
    }
  });
  vi.stubGlobal('window', { devicePixelRatio: 2 });
  vi.stubGlobal('requestAnimationFrame', (act: () => void) => frames.set(frames.size + 1, act).size);
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  const canvas = { clientWidth: 100, clientHeight: 80, width: 0, height: 0, getContext: () => ({}) } as unknown as HTMLCanvasElement;
  const live = liveCanvas(canvas, () => drawn++);
  live.draw();
  live.draw();
  expect(frames.size).toBe(1);
  for (const act of frames.values()) act();
  frames.clear();
  expect([watching, drawn]).toEqual([1, 1]);
  live.draw();
  live.stop();
  expect([watching, frames.size]).toEqual([0, 0]);
  // Whoever asks later gets nothing.
  live.draw();
  resized();
  expect(frames.size).toBe(0);
});
