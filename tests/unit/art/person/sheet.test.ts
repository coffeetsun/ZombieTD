import { expect, test } from 'vitest';
import { drawCell, drawSheet, type Sheet } from '../../../../src/art/person/sheet.ts';
import { BOTTOMS, BUILDS, CARRIED, CLOTH_COLOURS, HAIR_COLOURS, HAIRS, MARKS, SHOES, SKINS, TOPS } from '../../../../src/content/looks.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { defaultLook, type Look, randomLook } from '../../../../src/sim/person/look.ts';

const COLS = 14;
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

test('fourteen columns by three rows of 48 by 72', () => {
  const s = drawSheet(defaultLook());
  expect(s).toMatchObject({ width: 672, height: 216, cell: { w: 48, h: 72 }, rows: ['down', 'up', 'side'], idle: 2, walk: 6, run: 6 });
  expect(s.pixels).toHaveLength(672 * 216 * 4);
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

test('they breathe, they walk, and they run another way', () => {
  const s = drawSheet(defaultLook());
  for (let row = 0; row < 3; row++) {
    expect(cellOf(s, 0, row)).not.toEqual(cellOf(s, 1, row));
    for (const from of [2, 8]) for (let f = 0; f < 6; f++) expect(cellOf(s, from + f, row)).not.toEqual(cellOf(s, from + ((f + 1) % 6), row));
    for (let f = 0; f < 6; f++) for (let g = 0; g < 6; g++) expect(cellOf(s, 8 + f, row)).not.toEqual(cellOf(s, 2 + g, row));
  }
});

test('hair colour changes hair and nothing else', () => {
  for (const look of [defaultLook(), someone(4, { hair: 3, marks: [] }), someone(9, { hair: 5, marks: [] })]) {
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
  expect(new Set(Array.from({ length: 20 }, () => Buffer.from(drawSheet(randomLook(rng)).pixels.buffer).toString('base64'))).size).toBe(20);
});

test('every choice of every layer changes the picture', () => {
  for (const gender of ['male', 'female'] as const) {
    const base: Look = { ...defaultLook(), gender };
    const each = <T,>(list: { length: number }, more: (at: number) => T): T[] => Array.from({ length: list.length }, (_, at) => more(at));
    const lists: Partial<Look>[][] = [
      each(BUILDS[gender], (build) => ({ build })),
      each(SKINS, (skin) => ({ skin })),
      each(HAIRS[gender], (hair) => ({ hair })),
      each(HAIR_COLOURS, (hairColour) => ({ hairColour })),
      each(TOPS, (top) => ({ top })),
      each(CLOTH_COLOURS, (topColour) => ({ topColour })),
      each(BOTTOMS, (bottom) => ({ bottom })),
      each(CLOTH_COLOURS, (bottomColour) => ({ bottomColour })),
      each(SHOES, (shoes) => ({ shoes })),
      [{ carried: [] }, ...each(CARRIED, (at) => ({ carried: [at] }))],
      [{ marks: [] }, ...each(MARKS, (at) => ({ marks: [at] })).filter((_, at) => gender === 'male' || MARKS[at] !== 'beard')],
    ];
    for (const list of lists) expect(new Set(list.map((more) => Buffer.from(drawSheet({ ...base, ...more }).pixels.buffer).toString('base64'))).size, JSON.stringify(list[1])).toBe(list.length);
  }
});

test('a choice this game does not know is drawn as the first of its list', () => {
  const strange: Look = { ...defaultLook(), build: 99, skin: 99, hair: 99, hairColour: 99, top: 99, topColour: 99, bottom: 99, bottomColour: 99, shoes: 99, carried: [99], marks: [99], eyes: 99 };
  const first: Look = { ...defaultLook(), build: 0, skin: 0, hair: 0, hairColour: 0, top: 0, topColour: 0, bottom: 0, bottomColour: 0, shoes: 0, carried: [0], marks: [], eyes: 0 };
  expect(drawSheet(strange).pixels).toEqual(drawSheet(first).pixels);
});

test('the first, middle and last of every list draw a whole person on their feet', () => {
  for (const gender of ['male', 'female'] as const) {
    const base: Look = { ...defaultLook(), gender };
    const ends = (list: { length: number }): number[] => [0, Math.floor(list.length / 2), list.length - 1];
    const looks = [
      ...ends(BUILDS[gender]).map((build) => ({ build })),
      ...ends(SKINS).map((skin) => ({ skin })),
      ...ends(HAIRS[gender]).map((hair) => ({ hair })),
      ...ends(HAIR_COLOURS).map((hairColour) => ({ hairColour })),
      ...ends(TOPS).map((top) => ({ top })),
      ...ends(BOTTOMS).map((bottom) => ({ bottom })),
      ...ends(SHOES).map((shoes) => ({ shoes })),
      ...ends(CARRIED).map((at) => ({ carried: [at] })),
      ...ends(MARKS).map((at) => ({ marks: [at] })),
    ];
    for (const more of looks) {
      everyCell(drawSheet({ ...base, ...more })).forEach((cell, i) => {
        const drawn = cell.filter((c) => c >= 0).length;
        expect(drawn > 300 && drawn < 2600, `${JSON.stringify(more)} in cell ${i}: ${drawn}`).toBe(true);
        expect(cell.slice(70 * 48).some((c) => c >= 0), `${JSON.stringify(more)} in cell ${i}`).toBe(true);
        expect(pieces(cell), `${JSON.stringify(more)} in cell ${i}`).toBe(1);
      });
    }
  }
}, 30_000);

/** How many separate pieces a drawing falls into. */
function pieces(cell: readonly number[]): number {
  const left = new Set(cell.flatMap((c, i) => (c >= 0 ? [i] : [])));
  let count = 0;
  for (const start of left) {
    count++;
    const queue = [start];
    left.delete(start);
    for (let at = queue.pop(); at !== undefined; at = queue.pop()) {
      for (const next of [at - 49, at - 48, at - 47, at - 1, at + 1, at + 47, at + 48, at + 49]) if (Math.abs((next % 48) - (at % 48)) <= 1 && left.delete(next)) queue.push(next);
    }
  }
  return count;
}

test('any two heads of hair can be told apart from in front', () => {
  for (const gender of ['male', 'female'] as const) {
    const fronts = HAIRS[gender].map((_, hair) => cellOf(drawSheet({ ...defaultLook(), gender, hair }), 0, 0));
    fronts.forEach((a, i) => fronts.slice(i + 1).forEach((b, k) => expect(a.filter((c, n) => c !== b[n]).length, `${gender} ${i} and ${i + 1 + k}`).toBeGreaterThanOrEqual(40)));
  }
});

test('two hundred people are two hundred different sheets', () => {
  const rng = createRng(5);
  expect(new Set(Array.from({ length: 200 }, () => Buffer.from(drawSheet(randomLook(rng)).pixels.buffer).toString('base64'))).size).toBe(200);
}, 30_000);

test('one cell alone is the same as in the sheet', () => {
  const look = someone(6);
  const s = drawSheet(look);
  for (const [row, col] of [[0, 0], [1, 5], [2, 10]] as const) {
    const cell = drawCell(look, row, col);
    expect(cell).toHaveLength(48 * 72 * 4);
    for (let y = 0; y < 72; y += 5) expect(cell.slice(y * 48 * 4, (y + 1) * 48 * 4)).toEqual(s.pixels.slice(((row * 72 + y) * s.width + col * 48) * 4, ((row * 72 + y) * s.width + (col + 1) * 48) * 4));
  }
});
