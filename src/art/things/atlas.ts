import { THING_IDS, type ThingId } from '../../content/things.ts';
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
