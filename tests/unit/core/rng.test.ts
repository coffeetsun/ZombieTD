import { expect, test } from 'vitest';
import { createRng, hash32, type Rng } from '../../../src/core/rng.ts';

const take = (rng: Rng, n: number): number[] => Array.from({ length: n }, () => rng.next());

test('same seed, same numbers', () => {
  expect(take(createRng(7), 5)).toEqual(take(createRng(7), 5));
});

test('different seeds differ', () => {
  expect(take(createRng(7), 5)).not.toEqual(take(createRng(8), 5));
});

test('the numbers themselves never change', () => {
  // A saved city is made again from its seed, so a new generator would move its rooms.
  expect({ hash: hash32('building', 12, 3), ints: Array.from({ length: 6 }, ((r) => () => r.int(0, 999))(createRng(7))) }).toMatchInlineSnapshot(`
    {
      "hash": 1659535225,
      "ints": [
        528,
        471,
        173,
        294,
        68,
        327,
      ],
    }
  `);
});

test('fork does not depend on draws', () => {
  const a = createRng(7);
  const b = createRng(7);
  a.next();
  a.next();
  expect(take(a.fork('building', 12, 3), 3)).toEqual(take(b.fork('building', 12, 3), 3));
});

test('fork parts matter and order matters', () => {
  expect(hash32('a', 1)).not.toBe(hash32(1, 'a'));
  expect(take(createRng(7).fork(1, 2), 3)).not.toEqual(take(createRng(7).fork(2, 1), 3));
});

test('parts keep their edges and their type', () => {
  expect(hash32('ab', 'c')).not.toBe(hash32('a', 'bc'));
  expect(hash32('1')).not.toBe(hash32(1));
  expect(hash32(0.25)).not.toBe(hash32(0.75));
  expect(hash32(1)).not.toBe(hash32(1 + 2 ** 32));
});

test('hash32 is an unsigned 32-bit integer', () => {
  for (const h of [hash32(), hash32(-1), hash32('x', 2 ** 40, 0.5)]) {
    expect(Number.isInteger(h)).toBe(true);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThan(2 ** 32);
  }
});

test('int is inclusive and in range', () => {
  const rng = createRng(1);
  const seen = new Set(Array.from({ length: 10_000 }, () => rng.int(2, 4)));
  expect([...seen].sort()).toEqual([2, 3, 4]);
});

test('roughly even', () => {
  const values = take(createRng(3), 100_000);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  expect(Math.abs(mean - 0.5)).toBeLessThan(0.01);
  expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
});

test('pick takes from the list', () => {
  const rng = createRng(1);
  const seen = new Set(Array.from({ length: 200 }, () => rng.pick(['a', 'b', 'c'])));
  expect([...seen].sort()).toEqual(['a', 'b', 'c']);
});

test('pick on an empty list throws', () => {
  expect(() => createRng(1).pick([])).toThrow();
});

test('minus zero is zero, as it is after a save is exported and read back', () => {
  expect(hash32(-0)).toBe(hash32(0));
});
