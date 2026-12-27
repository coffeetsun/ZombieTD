import { expect, test } from 'vitest';
import { someoneAt } from '../../../../src/sim/zombie/point.ts';

/** The eye is ten metres up and ten back, looking down by 45 degrees. */
const eye = { x: 0, y: 10, z: 10 };
const up = { x: 0, y: Math.SQRT1_2, z: -Math.SQRT1_2 };
const through = (x: number, y: number, z: number) => ({ from: eye, to: { x, y, z } });
/** A spot so far up somebody as they are drawn. */
const on = ([x, z]: readonly [number, number], high: number) => through(x, up.y * high, z + up.z * high);
const at = (x: number, z: number, more: object = {}) => ({ x, y: 0, z, ...more });

test('a tap on the head, the chest or the feet of one of them means that one', () => {
  const list = [at(0, 0), at(3, 0)];
  for (const high of [0.05, 0.9, 1.65]) {
    expect(someoneAt(on([0, 0], high), up, list)).toBe(list[0]);
    expect(someoneAt(on([3, 0], high), up, list)).toBe(list[1]);
  }
  expect(someoneAt(on([1.5, 0], 0.9), up, list)).toBeNull();
  expect(someoneAt(on([0, 0], 2.6), up, list)).toBeNull();
});

test('a finger may miss by a little, and by more far off', () => {
  expect(someoneAt(on([0.45, 0], 0.9), up, [at(0, 0)])).not.toBeNull();
  expect(someoneAt(on([0.75, 0], 0.9), up, [at(0, 0)])).toBeNull();
  const far = [at(0, -60)];
  expect(someoneAt(on([0.95, -60], 0.9), up, far)).toBe(far[0]);
});

test('of two that stand one behind the other the nearer is meant, unless it is hidden', () => {
  const list = [at(0, -0.6), at(0, 0)];
  expect(someoneAt(on([0, 0], 0.9), up, list)).toBe(list[1]);
  expect(someoneAt(on([0, 0], 0.9), up, list, (one) => one === list[1])).toBe(list[0]);
});

test('one that lies is found along the floor, and not in the air over their feet', () => {
  const lying = [at(0, 0, { lies: { hx: 1, hz: 0 } })];
  expect(someoneAt(through(1.4, 0.1, 0), up, lying)).toBe(lying[0]);
  expect(someoneAt(on([0, 0], 1.5), up, lying)).toBeNull();
});
