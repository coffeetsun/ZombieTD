import type { Place } from '../../content/wounds.ts';
import type { Look } from '../../sim/person/look.ts';
import { FIGHT, LEFT, TOP_ } from './fight.ts';
import { OUTLINE } from './pixels.ts';
import { H, type Joints, W } from './slots.ts';

/** What shows of a wound: blood, or what it is bound with. */
export interface WoundMark {
  place: Place;
  bound: boolean;
}

/** One drawing in palette slots: where it begins in a sheet, and how wide that is. */
export interface CellIn {
  slots: Uint8Array;
  width: number;
  cell: { w: number; h: number };
  row: number;
  col: number;
}

/** Whether something is worn over that spot that nothing shows through: a helmet that closes, gloves. */
export function isCovered({ gear = [] }: Look, place: Place): boolean {
  return place === 'head' ? gear.includes('fullHelmet') : place.startsWith('hand') && (gear.includes('workGloves') || gear.includes('woolGloves'));
}

/** How wide and how high a bandage is, in pixels. */
const BOUND: Readonly<Record<string, readonly [number, number]>> = { head: [8, 3], chest: [10, 4], belly: [10, 4], arm: [6, 4], hand: [4, 3], leg: [7, 4], foot: [6, 3] };
type Ink = readonly [number, number, number];
const [EDGE, FOLD, LINEN]: readonly [Ink, Ink, Ink] = [[178, 172, 160], [212, 206, 194], [236, 231, 220]];
const [WET, DARK]: readonly [Ink, Ink] = [[152, 22, 24], [108, 16, 18]];
/** What only shows from in front. A bandage goes all the way round. */
const FRONT: ReadonlySet<Place> = new Set(['head', 'chest', 'belly']);

const across = (place: Place): Place => (place.endsWith('-left') ? (place.replace('-left', '-right') as Place) : (place.replace('-right', '-left') as Place));

/**
 * Wounds and bandages for one drawing of the person, as large as those of a fight, with everybody's feet at the same spot.
 * It is laid over the drawing, so that no sheet is made again for a wound. `joints` are of that drawing: a mark goes with
 * the arm or leg that it is on, and lies only on what is drawn there. `turned` when the drawing is shown turned over: then
 * the side that is nearer is their left one.
 */
export function drawHurts(into: Uint8Array, marks: readonly WoundMark[], joints: Joints, on: CellIn, turned: boolean): void {
  into.fill(0);
  const { w, h } = on.cell;
  const [left, top] = w === W && h === H ? [LEFT, TOP_] : [0, 0];
  const put = (x: number, y: number, [r, g, b]: Ink): void => {
    if (x < 0 || y < 0 || x >= w || y >= h || (on.slots[(on.row * h + y) * on.width + on.col * w + x] as number) <= OUTLINE) return;
    const at = ((top + y) * FIGHT.w + left + x) * 4;
    into[at] = r;
    into[at + 1] = g;
    into[at + 2] = b;
    into[at + 3] = 255;
  };
  const away = on.row === 1 || on.row === 4;
  // Bandages last, over blood on the same spot.
  for (const last of [false, true]) for (const { place, bound } of marks) {
    if (bound !== last || (!bound && away && FRONT.has(place))) continue;
    const joint = joints[turned && on.row >= 2 ? across(place) : place];
    if (!joint) continue;
    const [x, y] = [Math.round(joint[0]), Math.round(joint[1])];
    if (!bound) {
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [0, 2]] as const) put(x + dx, y + dy, DARK);
      put(x, y, WET);
      continue;
    }
    const [wide, high] = BOUND[place.split('-')[0] as string] as readonly [number, number];
    for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) put(x - (wide >> 1) + i, y - (high >> 1) + j, j === high - 1 ? EDGE : (i + j) % 3 === 0 ? FOLD : LINEN);
  }
}
