import { describe, expect, test } from 'vitest';
import { drawTile, TILE } from '../../../../src/art/surfaces/index.ts';
import { PALETTE } from '../../../../src/content/palette.ts';
import { DOOR_BOX, type DoorId, GROUNDS, INSIDE_FLOORS, INSIDE_WALLS, INSIDES, SURFACES, THINGS, tileIndex } from '../../../../src/content/surfaces.ts';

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

const inside = INSIDES.map((id) => ({ id, ...drawTile(id) }));

describe.each(inside)('inside: $id', ({ id, rgba, glow }) => {
  test('is a full tile in the colours of the palette', () => {
    expect(rgba).toHaveLength(96 * 96 * 4);
    const strange = new Set<string>();
    for (let i = 0; i < rgba.length; i += 4) if (!known.has(`${rgba[i]},${rgba[i + 1]},${rgba[i + 2]}`) || rgba[i + 3] !== 255) strange.add(`${i}`);
    expect([...strange]).toEqual([]);
  });
  if ((INSIDE_WALLS as readonly string[]).includes(id)) {
    test('is a wall that repeats to the side, with plain wall where a high storey takes it more than once', () => {
      expect(seamless(rgba, true)).toBe(true);
      expect(glow.some((v) => v > 0)).toBe(false);
    });
  }
  if ((INSIDE_FLOORS as readonly string[]).includes(id) || id === 'tread') {
    test('repeats without a seam', () => {
      expect(seamless(rgba, true)).toBe(true);
      expect(seamless(rgba, false)).toBe(true);
    });
  }
});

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

  if (!(THINGS as readonly string[]).includes(id)) test('repeats without a seam', () => {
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

test('the stretch of wall that a tall storey repeats holds nothing that would show twice', () => {
  // Rows 8 to 23. A sign there would hang four times over a high shop.
  for (const { id, rgba, glow } of drawn) {
    // A wide door is drawn once whatever the storey is: see `doorRow`.
    if (([...GROUNDS, ...THINGS] as readonly string[]).includes(id) || (DOOR_BOX[id as DoorId]?.top ?? 99) <= 8) continue;
    // Glass from the ground to the roof of a hall is the same all the way up.
    if (id === 'hall-glass') continue;
    expect(glow.slice(8 * TILE, 24 * TILE).some((v) => v > 0), id).toBe(false);
    // A line all of its own at the edge of the stretch: the foot of it must look like the middle of it.
    if (/glass|mall|front|office-banded/.test(id)) continue;
    const light = (row: number): number => {
      let sum = 0;
      for (let i = row * TILE * 4; i < (row + 1) * TILE * 4; i += 4) sum += (rgba[i] as number) + (rgba[i + 1] as number) + (rgba[i + 2] as number);
      return sum / (TILE * 3);
    };
    const others = Array.from({ length: 14 }, (_, i) => light(9 + i));
    expect(light(23), id).toBeGreaterThanOrEqual(Math.min(...others) - 10);
    expect(light(23), id).toBeLessThanOrEqual(Math.max(...others) + 10);
  }
});

test('no two tiles are the same, and each is drawn the same every time', () => {
  const text = drawn.map(({ rgba, glow }) => `${Buffer.from(rgba.buffer).toString('base64')} ${Buffer.from(glow.buffer).toString('base64')}`);
  expect(new Set(text).size).toBe(SURFACES.length);
  for (const id of [SURFACES[0], SURFACES[60], 'asphalt-b'] as const) if (id) expect(drawTile(id).rgba).toEqual(drawn[tileIndex(id)]?.rgba);
});

test('no two tiles inside are the same, and none has the name of one outside', () => {
  expect(INSIDES.filter((id) => (SURFACES as readonly string[]).includes(id))).toEqual([]);
  expect(new Set(inside.map(({ rgba }) => Buffer.from(rgba.buffer).toString('base64'))).size).toBe(INSIDES.length);
});

test('there is room for every layer in one byte', () => {
  expect(SURFACES.length).toBeLessThanOrEqual(256);
});
