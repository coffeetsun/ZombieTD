import { expect, test } from 'vitest';
import { pixelRatio } from '../../../src/render/quality.ts';

test('high is sharp but never above 2', () => {
  expect(pixelRatio('high', 3)).toBe(2);
  expect(pixelRatio('high', 1.25)).toBe(1.25);
});

test('medium is 1.5, or less where the screen has less', () => {
  expect(pixelRatio('medium', 2)).toBe(1.5);
  expect(pixelRatio('medium', 1)).toBe(1);
});

test('low is 1', () => {
  expect(pixelRatio('low', 2)).toBe(1);
});
