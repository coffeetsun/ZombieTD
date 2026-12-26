import { DRAWN } from '../art/things/drawn.ts';
import { drawThing, SKETCH } from '../art/things/picture.ts';
import { colourOf } from '../core/colour.ts';
import type { ThingId } from '../content/things.ts';
import { h } from './dom.ts';

/** The sheets of drawn pictures, by their number. There are none until the owner's image agent has drawn them. */
const SHEETS: Readonly<Record<string, string>> = import.meta.glob('../art/things/drawn/sheet-*.webp', { eager: true, query: '?url', import: 'default' });
const sheetAt = (n: number): string | undefined => SHEETS[`../art/things/drawn/sheet-${n}.webp`];
/** Pixels across one picture on a sheet, and across and down a whole sheet. */
export const [PICTURE, SHEET_WIDE, SHEET_HIGH] = [192, 8, 8];

const plain = new Map<string, string>();
function plainOf(id: ThingId, dyed: string | null): string {
  const name = `${id} ${dyed ?? ''}`;
  const had = plain.get(name);
  if (had) return had;
  const canvas = h('canvas', '');
  canvas.width = canvas.height = SKETCH;
  canvas.getContext('2d')?.putImageData(new ImageData(drawThing(id, dyed ? colourOf(dyed) : undefined), SKETCH, SKETCH), 0, 0);
  const url = canvas.toDataURL();
  plain.set(name, url);
  return url;
}

/** The picture of a thing, as large as whoever holds it: the drawn one where there is one, else the plain one, which can be of the colour that a garment has. */
export function thingPicture(id: ThingId, dyed: string | null = null): HTMLElement {
  const el = h('span', 'pic');
  el.setAttribute('aria-hidden', 'true');
  const [sheet, x, y] = DRAWN[id] ?? [-1, 0, 0];
  const url = sheetAt(sheet);
  if (url) {
    el.style.backgroundImage = `url("${url}")`;
    el.style.backgroundSize = `${SHEET_WIDE * 100}% ${SHEET_HIGH * 100}%`;
    el.style.backgroundPosition = `${(x / PICTURE / (SHEET_WIDE - 1)) * 100}% ${(y / PICTURE / (SHEET_HIGH - 1)) * 100}%`;
  } else {
    el.classList.add('plain');
    el.style.backgroundImage = `url("${plainOf(id, dyed)}")`;
  }
  return el;
}
