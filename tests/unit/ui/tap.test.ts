import { expect, test } from 'vitest';
import { createTaps } from '../../../src/ui/tap.ts';

const SCREEN = { width: 1200, height: 800 };
function make(): { taps: ReturnType<typeof createTaps>; got: [number, number, boolean][] } {
  const got: [number, number, boolean][] = [];
  return { taps: createTaps(() => SCREEN, (x, y, double) => got.push([x, y, double])), got };
}
const finger = (id: number, x: number, y: number, time: number, mouse = false) => ({ id, x, y, time, mouse });

test('short and still is a tap; long or far is not', () => {
  for (const [ms, px, is] of [[249, 9, true], [260, 0, false], [100, 12, false]] as const) {
    const { taps, got } = make();
    taps.down(finger(1, 800, 300, 0));
    taps.move(finger(1, 800 + px, 300, ms / 2));
    taps.up(finger(1, 800 + px, 300, ms));
    expect(got.length, `${ms} ms, ${px} px`).toBe(is ? 1 : 0);
  }
});

test('one that went far and came back is not a tap', () => {
  const { taps, got } = make();
  taps.down(finger(1, 800, 300, 0));
  taps.move(finger(1, 830, 300, 50));
  taps.up(finger(1, 801, 300, 100));
  expect(got).toEqual([]);
});

test('a second finger cancels, and so do the fingers of a pinch as they lift', () => {
  const { taps, got } = make();
  taps.down(finger(1, 800, 300, 0));
  taps.down(finger(2, 900, 300, 60));
  taps.up(finger(2, 900, 300, 100));
  taps.up(finger(1, 800, 300, 120));
  expect(got).toEqual([]);
  // Down while another is still on the glass.
  taps.down(finger(1, 800, 300, 1000));
  taps.down(finger(2, 900, 300, 2000));
  taps.up(finger(2, 900, 300, 2100));
  taps.up(finger(1, 800, 300, 2200));
  expect(got).toEqual([]);
  taps.down(finger(3, 700, 300, 3000));
  taps.up(finger(3, 700, 300, 3100));
  expect(got).toEqual([[700, 300, false]]);
});

test('a touch in the corner of the stick is never a tap, and does not spoil one elsewhere', () => {
  const { taps, got } = make();
  taps.down(finger(1, 100, 700, 0));
  taps.up(finger(1, 100, 700, 100));
  expect(got).toEqual([]);
  taps.down(finger(1, 100, 700, 200));
  taps.down(finger(2, 900, 200, 1000));
  taps.up(finger(2, 900, 200, 1100));
  expect(got).toEqual([[900, 200, false]]);
  // There is no stick for a mouse.
  taps.down(finger(5, 100, 700, 5000, true));
  taps.up(finger(5, 100, 700, 5050, true));
  expect(got).toHaveLength(2);
});

test('two taps on one spot soon after each other are a double tap', () => {
  const { taps, got } = make();
  for (const [t, x] of [[0, 800], [250, 805], [2000, 805], [2200, 400]] as const) {
    taps.down(finger(1, x, 300, t));
    taps.up(finger(1, x, 300, t + 60));
  }
  expect(got.map(([, , double]) => double)).toEqual([false, true, false, false]);
});

test('a touch that the system takes away is not a tap', () => {
  const { taps, got } = make();
  taps.down(finger(1, 800, 300, 0));
  taps.cancel(1);
  taps.up(finger(1, 800, 300, 50));
  expect(got).toEqual([]);
});

test('a finger that stays is a hold where it lies, and no tap when it lifts', () => {
  const { taps, got } = make();
  taps.down(finger(1, 800, 300, 0));
  taps.move(finger(1, 804, 300, 100));
  expect(taps.held(1)).toEqual({ x: 800, y: 300 });
  expect(taps.held(1)).toBeNull();
  taps.up(finger(1, 804, 300, 200));
  expect(got).toEqual([]);
  // One that went, one of two, and one in the corner of the stick are none.
  taps.down(finger(2, 800, 300, 300));
  taps.move(finger(2, 900, 300, 350));
  expect(taps.held(2)).toBeNull();
  taps.up(finger(2, 900, 300, 400));
  taps.down(finger(3, 800, 300, 500));
  taps.down(finger(4, 900, 300, 510));
  expect(taps.held(3)).toBeNull();
  taps.down(finger(5, 100, 700, 600));
  expect(taps.held(5)).toBeNull();
});

test('a short and still touch in the corner of the stick is told apart, for whoever stands there', () => {
  const [taps, corner]: [[number, number][], [number, number][]] = [[], []];
  const { down, move, up } = createTaps(() => SCREEN, (x, y) => taps.push([x, y]), (x, y) => corner.push([x, y]));
  down(finger(1, 100, 700, 0));
  up(finger(1, 102, 700, 120));
  expect(corner).toEqual([[102, 700]]);
  // Steering: it stays, or it goes somewhere, or another finger is on the glass.
  down(finger(1, 100, 700, 1000));
  up(finger(1, 100, 700, 1400));
  down(finger(1, 100, 700, 2000));
  move(finger(1, 140, 700, 2050));
  up(finger(1, 100, 700, 2100));
  down(finger(1, 900, 200, 3000));
  down(finger(2, 100, 700, 3050));
  up(finger(2, 100, 700, 3100));
  expect(corner).toHaveLength(1);
  expect(taps).toEqual([]);
  up(finger(1, 900, 200, 3150));
  expect(taps).toEqual([[900, 200]]);
});
