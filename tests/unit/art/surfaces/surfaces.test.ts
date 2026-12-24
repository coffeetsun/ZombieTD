import { describe, expect, test } from 'vitest';
import { drawTile, TILE } from '../../../../src/art/surfaces/index.ts';
import { PALETTE } from '../../../../src/content/palette.ts';
import { GROUNDS, SURFACES, tileIndex } from '../../../../src/content/surfaces.ts';

const known = new Set(PALETTE.map((c) => c.join()));
const drawn = SURFACES.map((id) => ({ id, ...drawTile(id) }));

/** The mean difference of colour between two columns, or two rows, from 0 to 255. */
function apart(rgba: Uint8ClampedArray, a: number, b: number, across: boolean): number {
  let sum = 0;
  for (let i = 0; i < TILE; i++) {
    const [p, q] = across ? [(i * TILE + a) * 4, (i * TILE + b) * 4] : [(a * TILE + i) * 4, (b * TILE + i) * 4];
    for (let c = 0; c < 3; c++) sum += Math.abs((rgba[p + c] as number) - (rgba[q + c] as number));
  }
  return sum / (TILE * 3);
}
/** Panels and frames have lines of their own, so the join may stand out as much as the strongest line inside the tile, and a tenth of the range more. */
const seamless = (rgba: Uint8ClampedArray, across: boolean): boolean => {
  const inside = Math.max(...Array.from({ length: TILE - 1 }, (_, i) => apart(rgba, i, i + 1, across)));
  return apart(rgba, TILE - 1, 0, across) <= inside + 25.5;
};

describe.each(drawn)('$id', ({ id, size, rgba, glow }) => {
  test('is a full tile in the colours of the palette', () => {
    expect(size).toBe(96);
    expect(rgba).toHaveLength(96 * 96 * 4);
    expect(glow).toHaveLength(96 * 96);
    const strange = new Set<string>();
    for (let i = 0; i < rgba.length; i += 4) {
      const colour = `${rgba[i]},${rgba[i + 1]},${rgba[i + 2]}`;
      if (!known.has(colour) || rgba[i + 3] !== 255) strange.add(colour);
    }
    expect([...strange]).toEqual([]);
  });

  test('repeats without a seam', () => {
    expect(seamless(rgba, true)).toBe(true);
    if ((GROUNDS as readonly string[]).includes(id)) expect(seamless(rgba, false)).toBe(true);
  });

  if (id.endsWith('-upper') || id.endsWith('-blank')) {
    test('shines at night only through its windows', () => {
      const share = glow.reduce((n, v) => n + (v > 0 ? 1 : 0), 0) / glow.length;
      if (id.endsWith('-blank')) expect(share).toBe(0);
      else expect(share >= 0.04 && share <= 0.6, `${share}`).toBe(true);
    });
  }
});

test('no two tiles are the same, and each is drawn the same every time', () => {
  const text = drawn.map(({ rgba, glow }) => `${Buffer.from(rgba.buffer).toString('base64')} ${Buffer.from(glow.buffer).toString('base64')}`);
  expect(new Set(text).size).toBe(SURFACES.length);
  for (const id of [SURFACES[0], SURFACES[60], 'asphalt-b'] as const) if (id) expect(drawTile(id).rgba).toEqual(drawn[tileIndex(id)]?.rgba);
});

test('there is room for every layer in one byte', () => {
  expect(SURFACES.length).toBeLessThanOrEqual(256);
});
