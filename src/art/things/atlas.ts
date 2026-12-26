import { THING_IDS, type ThingId } from '../../content/things.ts';
import { DRAWN } from './drawn.ts';
import { drawThing, SKETCH } from './picture.ts';

/** Every thing on one sheet, small, for those that lie about in the world. */
export const MARK = SKETCH;
const ACROSS = Math.ceil(Math.sqrt(THING_IDS.length));
export const ATLAS = ACROSS * MARK;

const placeOf = new Map(THING_IDS.map((id, i) => [id, i]));
/** Where a thing is on it: its column and its row. */
export const cellOfThing = (id: ThingId): readonly [col: number, row: number] => {
  const i = placeOf.get(id) as number;
  return [i % ACROSS, Math.floor(i / ACROSS)];
};

/** The sheet with the plain pictures. Drawn ones are painted over theirs when they have been loaded. */
export function plainAtlas(): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(ATLAS * ATLAS * 4);
  for (const id of THING_IDS) {
    const [col, row] = cellOfThing(id);
    const picture = drawThing(id);
    for (let y = 0; y < MARK; y++) out.set(picture.subarray(y * MARK * 4, (y + 1) * MARK * 4), ((row * MARK + y) * ATLAS + col * MARK) * 4);
  }
  return out;
}

/** Pixels across one drawn picture, how many lie across and down a sheet, and pixels across that. `scripts/things-pack.ts` makes them. */
export const [PICTURE, DRAWN_ACROSS] = [192, 8];
export const SHEET = PICTURE * DRAWN_ACROSS;
/** The same pictures small, for the world, are on one sheet of their own with so many side by side. */
export const MARKS_ACROSS = 20;

/** Where the small drawn picture of a thing begins on its sheet, or null for one that has only its plain one. */
export function markOf(id: ThingId, drawn = DRAWN): readonly [x: number, y: number] | null {
  const at = drawn[id];
  if (!at) return null;
  const n = at[0] * DRAWN_ACROSS * DRAWN_ACROSS + (at[2] / PICTURE) * DRAWN_ACROSS + at[1] / PICTURE;
  return [(n % MARKS_ACROSS) * MARK, Math.floor(n / MARKS_ACROSS) * MARK];
}

/** Puts the small drawn pictures in place of the plain ones on the world's sheet. `marks` is their sheet, so many pixels wide. */
export function paintMarks(sheet: Uint8ClampedArray, marks: Uint8ClampedArray, wide: number, drawn = DRAWN): void {
  for (const id of THING_IDS) {
    const from = markOf(id, drawn);
    if (!from) continue;
    const [col, row] = cellOfThing(id);
    for (let y = 0; y < MARK; y++) {
      const start = ((from[1] + y) * wide + from[0]) * 4;
      sheet.set(marks.subarray(start, start + MARK * 4), ((row * MARK + y) * ATLAS + col * MARK) * 4);
    }
  }
}
