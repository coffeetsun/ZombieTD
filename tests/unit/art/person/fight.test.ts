import { expect, test } from 'vitest';
import { drawFight, FIGHT, FIGHT_COLUMNS, fightCell, fightColumn } from '../../../../src/art/person/fight.ts';
import { drawSheet } from '../../../../src/art/person/sheet.ts';
import { personOf } from '../../../../src/art/person/slots.ts';
import { SHAPES } from '../../../../src/content/weapons.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { defaultLook, randomLook } from '../../../../src/sim/person/look.ts';

const { w: W, h: H } = FIGHT;
const ROWS = 5;

test('every drawing of a fight, with every shape of weapon, stands on the last row and is whole at every edge', () => {
  const person = personOf(defaultLook());
  for (const shape of SHAPES) for (const col of FIGHT_COLUMNS) for (let row = 0; row < ROWS; row++) {
    const cell = fightCell(person, row, col, shape);
    const say = `${shape} ${col} row ${row}`;
    expect(cell.reduce((n, s) => n + (s > 0 ? 1 : 0), 0), say).toBeGreaterThan(500);
    // On one leg, seen from the corner, they stand a pixel higher.
    expect(cell.subarray((H - (col.startsWith('kick') ? 2 : 1)) * W).some((s) => s > 0), say).toBe(true);
    for (let y = 0; y < H; y++) for (const x of [0, W - 1]) expect(cell[y * W + x], `${say} at ${x}, ${y}`).toBeLessThan(2);
    // Half of the uppermost row is left out where it is drawn.
    for (let x = 0; x < W; x++) expect(cell[x], `${say} at ${x}, 0`).toBe(0);
  }
}, 30_000);

test('what is in the hand is seen in every drawing in which it is raised or comes down, and each shape is its own', () => {
  const person = personOf(defaultLook());
  for (const col of ['back', 'hits', 'through'] as const) for (const row of [0, 2, 3]) {
    const cells = SHAPES.map((shape) => fightCell(person, row, col, shape).join());
    expect(new Set(cells).size, `${col} row ${row}`).toBe(SHAPES.length);
  }
});

test('a blow goes back, comes down when it lands, and ends on guard; a shove and a kick have their own', () => {
  const through = (is: 'blow' | 'shove' | 'kick') => [...new Set(Array.from({ length: 100 }, (_, i) => fightColumn({ is, share: i / 100 }, 0)))];
  expect(through('blow')).toEqual(['back', 'hits', 'through', 'ready']);
  // It lands at 0.42 of it (`BLOWS.lands`).
  for (const [is, col] of [['blow', 'hits'], ['shove', 'shoved'], ['kick', 'kicked']] as const) expect(fightColumn({ is, share: 0.42 }, 0)).toBe(col);
  expect(through('shove')).toEqual(['shoves', 'shoved', 'ready']);
  expect(through('kick')).toEqual(['kicks', 'kicked', 'ready']);
  // Held, they are pulled to and fro for as long as it lasts.
  expect(new Set(Array.from({ length: 20 }, (_, i) => fightColumn({ is: 'held', share: 0.5 }, i / 10)))).toEqual(new Set(['held', 'pulls']));
});

test('a sheet of a fight is as large as it says, in the colours of whoever it is', () => {
  const sheet = drawFight(defaultLook(), 'club');
  expect(sheet.pixels).toHaveLength(sheet.width * sheet.height * 4);
  expect([sheet.width, sheet.height]).toEqual([W * FIGHT_COLUMNS.length, H * ROWS]);
  const other = drawFight(randomLook(createRng(5)), 'club');
  expect(other.pixels.some((v, i) => v !== sheet.pixels[i])).toBe(true);
});

test('they carry it about with them: it is seen in their hand as they stand and walk', () => {
  const look = defaultLook();
  const bare = drawSheet(look).pixels;
  for (const shape of SHAPES) {
    if (shape === 'none') continue;
    const has = drawSheet(look, false, shape).pixels;
    let differs = 0;
    for (let i = 3; i < has.length; i += 4) if (has[i] !== bare[i] || has[i - 1] !== bare[i - 1]) differs++;
    expect(differs, shape).toBeGreaterThan(200);
  }
});
