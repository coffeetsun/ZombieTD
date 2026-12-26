import { expect, test } from 'vitest';
import { ATLAS, cellOfThing, MARK, markOf, MARKS_ACROSS, paintMarks, plainAtlas } from '../../../src/art/things/atlas.ts';
import { THING_IDS, type ThingId } from '../../../src/content/things.ts';

/** As the packer lays them: 64 on a sheet, in the order of the list. */
const drawn = Object.fromEntries(THING_IDS.slice(0, 70).map((id, n) => [id, [Math.floor(n / 64), (n % 8) * 192, Math.floor((n % 64) / 8) * 192] as const]));

test('the small drawn pictures lie one after another, over the end of a sheet too', () => {
  const at = THING_IDS.slice(0, 70).map((id) => markOf(id, drawn));
  expect(at[0]).toEqual([0, 0]);
  expect(at[21]).toEqual([MARK, MARK]);
  expect(at[64]).toEqual([4 * MARK, 3 * MARK]);
  expect(new Set(at.map(String)).size).toBe(70);
  expect(markOf(THING_IDS[70] as ThingId, drawn)).toBeNull();
});

test('a drawn picture takes the place of the plain one, and all others keep theirs', () => {
  const [sheet, before] = [plainAtlas(), plainAtlas()];
  const wide = MARKS_ACROSS * MARK;
  const marks = new Uint8ClampedArray(wide * MARK * 4 * 4).map((_, i) => (i % 4 === 3 ? 255 : Math.floor((i / 4 % wide) / MARK)));
  paintMarks(sheet, marks, wide, drawn);
  const inCell = (list: Uint8ClampedArray, id: ThingId): number[] => {
    const [col, row] = cellOfThing(id);
    return [...list.subarray(((row * MARK + 7) * ATLAS + col * MARK + 5) * 4, ((row * MARK + 7) * ATLAS + col * MARK + 9) * 4)];
  };
  expect(inCell(sheet, THING_IDS[5] as ThingId)).toEqual(Array.from({ length: 4 }, () => [5, 5, 5, 255]).flat());
  for (const id of THING_IDS.slice(70)) expect(inCell(sheet, id)).toEqual(inCell(before, id));
});
