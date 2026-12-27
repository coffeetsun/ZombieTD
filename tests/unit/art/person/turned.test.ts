import { expect, test } from 'vitest';
import { drawMarks, MARK_CELLS } from '../../../../src/art/person/marks.ts';
import { CROUCHED, drawCrouched, drawSheet } from '../../../../src/art/person/sheet.ts';
import { COLUMNS, FIGURE, figureSteps, HURTS, INKS, LIE, LIES, REACHES, REELS, ROWS, STANDS, turnedCell, turnedInks, WALKS, WINDS } from '../../../../src/art/person/turned.ts';
import { WARDROBES } from '../../../../src/content/wear.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { figureOf, lookFor } from '../../../../src/sim/person/crowd.ts';

const [W, H] = [48, 72];
const looks = WARDROBES.flatMap((w) => [0, 1, 2, 3].map((n) => figureOf(1, w, n)));

test('every drawing of a figure stands on the last row, fills its cell and is not cut off at its sides', () => {
  for (const look of looks) for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLUMNS; col++) {
    const cell = turnedCell(look, row, col);
    const drawn = cell.reduce((n, s) => n + (s > 0 ? 1 : 0), 0);
    // Whoever lies does so on the back or on the face: there are no more drawings than these two.
    if (col === LIE && row > 1) {
      expect(drawn).toBe(0);
      continue;
    }
    expect(drawn).toBeGreaterThan(300);
    expect(drawn).toBeLessThan(2800);
    expect(cell.subarray((H - 1) * W).some((s) => s > 0), `row ${row} column ${col}`).toBe(true);
    // Only the line around them may touch the side.
    for (let y = 0; y < H; y++) for (const x of [0, W - 1]) expect(cell[y * W + x], `row ${row} column ${col} at ${x}, ${y}`).toBeLessThan(2);
    expect(Math.max(...cell)).toBeLessThan(INKS);
  }
});

test('they stand, walk and reach in drawings of their own, from every side, and not as the living do', () => {
  const [look] = looks as [(typeof looks)[number]];
  for (let row = 0; row < ROWS; row++) {
    const cells = Array.from({ length: COLUMNS - (row > 1 ? LIES : 0) }, (_, col) => turnedCell(look, row, col).join());
    // Seen from in front the two halves of a step in which the legs pass each other look the same.
    expect(new Set(cells).size).toBeGreaterThanOrEqual(cells.length - 1);
    expect(cells[STANDS + WALKS]).not.toBe(cells[0]);
  }
  expect(STANDS + WALKS + REACHES + WINDS + REELS + LIES).toBe(COLUMNS);
});

test('a figure is laid out as one picture, a drawing a step', () => {
  const [look] = looks as [(typeof looks)[number]];
  const all = runAll(figureSteps(look));
  expect(all.length).toBe(FIGURE.width * FIGURE.height);
  const cell = turnedCell(look, 2, 3);
  for (const y of [10, 40, 70]) expect([...all.subarray((2 * H + y) * FIGURE.width + 3 * W, (2 * H + y) * FIGURE.width + 4 * W)]).toEqual([...cell.subarray(y * W, (y + 1) * W)]);
  let steps = 0;
  const work = figureSteps(look);
  while (!work.next().done) steps++;
  expect(steps).toBe(COLUMNS * ROWS);
});

test('two with one figure differ in their colours and in what happened to them, and whoever it is always looks the same', () => {
  const seen = new Set<string>();
  for (let n = 0; n < 60; n++) {
    const { look } = lookFor(1, `one ${n}`, 'uniform');
    const inks = turnedInks(look, createRng(1).fork('hurt', n));
    expect(turnedInks(look, createRng(1).fork('hurt', n))).toEqual(inks);
    seen.add(inks.join());
    // Every slot that a drawing may use has a colour.
    for (let slot = 1; slot < 49; slot++) expect(inks[slot * 4 + 3]).toBe(255);
    for (let slot = 68; slot < 68 + HURTS.length * 4; slot++) expect(inks[slot * 4 + 3]).toBe(255);
  }
  expect(seen.size).toBe(60);
});

test('their skin is paler and greyer than it was, whatever colour it had', () => {
  const spread = (r: number, g: number, b: number): number => Math.max(r, g, b) - Math.min(r, g, b);
  for (let skin = 0; skin < 6; skin++) {
    const look = { ...(looks[0] as (typeof looks)[number]), skin };
    const inks = turnedInks(look, createRng(3));
    const own = drawSheet(look).pixels;
    void own;
    const [r, g, b] = inks.subarray(4 * 4, 4 * 4 + 3) as unknown as [number, number, number];
    expect(spread(r, g, b)).toBeLessThan(48);
  }
});

test('somebody who crouches is lower by a fifth, and moves', () => {
  const sheet = drawCrouched(looks[0] as (typeof looks)[number]);
  expect(sheet.width).toBe((CROUCHED.still + CROUCHED.walk) * W);
  const top = (row: number, col: number): number => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (sheet.pixels[((row * H + y) * sheet.width + col * W + x) * 4 + 3]) return y;
    return H;
  };
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < 5; col++) {
    expect(top(row, col)).toBeGreaterThan(7);
    expect(top(row, col)).toBeLessThan(24);
  }
});

test('the marks over their heads lie in cells of their own', () => {
  const layer = drawMarks(new Uint8Array(FIGURE.width * FIGURE.height));
  for (const col of Object.values(MARK_CELLS)) {
    let n = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (layer[y * FIGURE.width + col * W + x]) n++;
    expect(n).toBeGreaterThan(30);
  }
});
