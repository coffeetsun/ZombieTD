import { expect, test } from 'vitest';
import { fill } from '../../../src/core/fill.ts';

test('values go where their names are', () => {
  expect(fill('{h}h {m}m {h}', { h: 1, m: 'x' })).toBe('1h xm 1');
});

test('a missing value is an error, not a hole in the text', () => {
  expect(() => fill('{h}', {})).toThrow('h');
});
