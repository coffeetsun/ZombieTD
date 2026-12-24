import { expect, test } from 'vitest';
import { PALETTE, RAMPS } from '../../../src/content/palette.ts';

test('at most 64 colours, and none twice', () => {
  expect(PALETTE.length).toBeLessThanOrEqual(64);
  expect(new Set(PALETTE.map((c) => c.join())).size).toBe(PALETTE.length);
});

test('every ramp goes from dark to light, and points into the palette', () => {
  const light = (i: number): number => {
    const [r, g, b] = PALETTE[i] ?? [Number.NaN, 0, 0];
    return 0.3 * r + 0.59 * g + 0.11 * b;
  };
  for (const [name, ramp] of Object.entries(RAMPS)) {
    for (let i = 1; i < ramp.length; i++) expect(light(ramp[i] as number), `${name} ${i}`).toBeGreaterThan(light(ramp[i - 1] as number));
  }
});
