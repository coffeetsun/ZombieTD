import { expect, test } from 'vitest';
import type { Steer } from '../../../src/ui/stick.ts';
import { handsOf } from '../../../src/ui/driving.ts';

const none: Steer = { drag: null, keys: new Set() };

test('left and right of the stick steer, however far up or down it is, and finely near the middle', () => {
  expect(handsOf(none, 0)).toEqual({ wheel: 0, pedal: 0 });
  expect(handsOf({ ...none, drag: { dx: 1, dy: 0 } }, 0).wheel).toBeCloseTo(1);
  expect(handsOf({ ...none, drag: { dx: -1, dy: 1 } }, 0).wheel).toBeCloseTo(-1);
  expect(handsOf({ ...none, drag: { dx: 0.05, dy: -1 } }, 0).wheel).toBeCloseTo(0);
  const half = handsOf({ ...none, drag: { dx: 0.5, dy: 0 } }, 0).wheel;
  expect(half).toBeGreaterThan(0.2);
  expect(half).toBeLessThan(0.5);
});

test('the pedals are what the other thumb holds, and keys do both', () => {
  expect(handsOf({ ...none, drag: { dx: 0.4, dy: 0 } }, 1).pedal).toBe(1);
  expect(handsOf({ ...none, keys: new Set(['KeyA', 'KeyW']) }, 0)).toEqual({ wheel: -1, pedal: 1 });
  expect(handsOf({ ...none, keys: new Set(['ArrowDown', 'ArrowRight']) }, 1)).toEqual({ wheel: 1, pedal: -1 });
});
