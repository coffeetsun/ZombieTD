import { expect, test } from 'vitest';
import { drawSheet, type Sheet } from '../../../../src/art/person/sheet.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { defaultLook, type Look, randomLook } from '../../../../src/sim/person/look.ts';

const COLS = 8;
const cellOf = (s: Sheet, col: number, row: number): number[] => {
  const out: number[] = [];
  for (let y = 0; y < 72; y++) for (let x = 0; x < 48; x++) {
    const i = ((row * 72 + y) * s.width + col * 48 + x) * 4;
    out.push(s.pixels[i + 3] === 0 ? -1 : ((s.pixels[i] ?? 0) << 16) | ((s.pixels[i + 1] ?? 0) << 8) | (s.pixels[i + 2] ?? 0));
  }
  return out;
};
const everyCell = (s: Sheet): number[][] => [0, 1, 2].flatMap((row) => Array.from({ length: COLS }, (_, col) => cellOf(s, col, row)));

const someone = (seed: number, more: Partial<Look> = {}): Look => ({ ...randomLook(createRng(seed)), ...more });

test('eight columns by three rows of 48 by 72', () => {
  const s = drawSheet(defaultLook());
  expect(s).toMatchObject({ width: 384, height: 216, cell: { w: 48, h: 72 }, rows: ['down', 'up', 'side'], idle: 2, walk: 6 });
  expect(s.pixels).toHaveLength(384 * 216 * 4);
});

test('everybody fills their cell, stands on its last row, and has nothing half see-through', () => {
  for (const look of [defaultLook(), ...Array.from({ length: 20 }, (_, i) => someone(i))]) {
    const s = drawSheet(look);
    everyCell(s).forEach((cell, i) => {
      const drawn = cell.filter((c) => c >= 0).length;
      expect(drawn).toBeGreaterThan(300);
      expect(drawn).toBeLessThan(2600);
      expect(cell.slice(71 * 48).some((c) => c >= 0), `cell ${i}`).toBe(true);
      // About 1.75 m: the top of the head is near the top of the cell.
      expect(cell.findIndex((c) => c >= 0)).toBeLessThan(6 * 48);
    });
    for (let i = 3; i < s.pixels.length; i += 4) if (s.pixels[i] !== 0 && s.pixels[i] !== 255) throw new Error('half see-through');
  }
});

test('they breathe and they walk', () => {
  const s = drawSheet(defaultLook());
  for (let row = 0; row < 3; row++) {
    expect(cellOf(s, 0, row)).not.toEqual(cellOf(s, 1, row));
    for (let f = 0; f < 6; f++) expect(cellOf(s, 2 + f, row)).not.toEqual(cellOf(s, 2 + ((f + 1) % 6), row));
  }
});

test('hair colour changes hair and nothing else', () => {
  for (const look of [defaultLook(), someone(4), someone(9)]) {
    const [a, b, c] = [0, 1, 2].map((hairColour) => drawSheet({ ...look, hairColour })) as [Sheet, Sheet, Sheet];
    const changed = (p: Sheet, q: Sheet): Set<number> => {
      const out = new Set<number>();
      for (let i = 0; i < p.pixels.length; i += 4) if ([0, 1, 2, 3].some((k) => p.pixels[i + k] !== q.pixels[i + k])) out.add(i);
      return out;
    };
    const hair = changed(a, b);
    expect(hair.size).toBeGreaterThan(500);
    expect(changed(a, c)).toEqual(hair);
    // In the front view hair stays off the legs.
    for (const i of hair) expect(Math.floor(i / 4 / a.width) % 72).toBeLessThan(50);
  }
});

test('twenty people are twenty different sheets', () => {
  const rng = createRng(11);
  expect(new Set(Array.from({ length: 20 }, () => drawSheet(randomLook(rng)).pixels.join())).size).toBe(20);
});

test('every choice of every layer changes the picture', () => {
  for (const gender of ['male', 'female'] as const) {
    const base: Look = { ...defaultLook(), gender };
    const lists: Partial<Look>[][] = [
      [0, 1].map((build) => ({ build })),
      [0, 1, 2, 3, 4, 5].map((skin) => ({ skin })),
      [0, 1, 2, 3, 4, 5].map((hair) => ({ hair })),
      [0, 1, 2, 3].map((top) => ({ top })),
      [0, 1, 2].map((bottom) => ({ bottom })),
      [0, 1].map((shoes) => ({ shoes })),
      [{ carried: [] }, { carried: [0] }],
    ];
    for (const list of lists) expect(new Set(list.map((more) => drawSheet({ ...base, ...more }).pixels.join())).size, JSON.stringify(list[1])).toBe(list.length);
  }
});

test('a choice this game does not know is drawn as the first of its list', () => {
  const strange: Look = { ...defaultLook(), build: 99, skin: 99, hair: 99, hairColour: 99, top: 99, topColour: 99, bottom: 99, bottomColour: 99, shoes: 99, carried: [99], marks: [99], eyes: 99 };
  const first: Look = { ...defaultLook(), build: 0, skin: 0, hair: 0, hairColour: 0, top: 0, topColour: 0, bottom: 0, bottomColour: 0, shoes: 0, carried: [0], marks: [], eyes: 0 };
  expect(drawSheet(strange).pixels).toEqual(drawSheet(first).pixels);
});
