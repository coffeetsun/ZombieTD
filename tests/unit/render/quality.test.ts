import { expect, test } from 'vitest';
import { firstQuality, nextQuality, pixelRatio, QUALITY } from '../../../src/render/quality.ts';

test('what each level gives', () => {
  expect(QUALITY).toEqual({
    high: { draw: 900, trim: 170, shadows: true, ratio: 2, fog: 500 },
    medium: { draw: 600, trim: 80, shadows: false, ratio: 1.5, fog: 350 },
    low: { draw: 400, trim: 25, shadows: false, ratio: 1, fog: 250 },
  });
});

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

test('a strong device starts at high, any other at medium', () => {
  expect(firstQuality(8)).toBe('high');
  expect(firstQuality(10)).toBe('high');
  expect(firstQuality(4)).toBe('medium');
  expect(firstQuality(undefined)).toBe('medium');
});

test('the button goes round', () => {
  expect([nextQuality('high'), nextQuality('medium'), nextQuality('low')]).toEqual(['medium', 'low', 'high']);
});
