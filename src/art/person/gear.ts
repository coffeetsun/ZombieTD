import type { GearLook } from '../../content/gear.ts';
import { between, type Pixels, type Ramp, type Spot } from './pixels.ts';
import { CAP, EYE, GLOVE, LENS, MASK, MIDDLE, SOLE } from './slots.ts';

/** What somebody has put on over their clothes: helmets and hats, a gas mask, gloves and knee pads. */

type Facing = 'toward' | 'away' | 'side' | 'near' | 'far';

/** What is on a head, over hair and face. `y` is the top of the head, and `wide` half of how wide it is there. */
export function headGear(c: Pixels, gear: ReadonlySet<GearLook>, y: number, way: Facing, wide: number): void {
  const side = way === 'side';
  const behind = way === 'away' || way === 'far';
  /** How far the head is turned to the right in the picture. */
  const turn = way === 'near' ? 2 : way === 'far' ? -2 : 0;
  if (gear.has('gasMask')) {
    if (!behind) {
      const x = side ? 28.5 : MIDDLE + turn;
      c.oval(x, y + 16.4, side ? 5.6 : 8, 6.4, MASK);
      // A round pane for each eye, and what one breathes through.
      for (const at of side ? [29] : way === 'near' ? [23, 30] : [20, 28]) {
        c.oval(at, y + 14, 2.5, 2.5, [EYE, EYE, LENS, LENS]);
        c.dot(LENS, [at - 1, y + 13], [at, y + 13]);
      }
      const nose = side ? 33 : MIDDLE + turn * 1.6;
      c.oval(nose, y + 20, side ? 2.6 : 3.2, 2.8, MASK);
      c.dot(MASK[0], [Math.round(nose) - 1, y + 20], [Math.round(nose), y + 20], [Math.round(nose) - 1, y + 21]);
    } else c.dot(MASK[1], ...between([MIDDLE - Math.round(wide), y + 14], [MIDDLE + Math.round(wide) - 1, y + 14]), ...between([MIDDLE - Math.round(wide), y + 15], [MIDDLE + Math.round(wide) - 1, y + 15]));
  }
  if (gear.has('fullHelmet')) {
    c.oval(side ? 23.8 : MIDDLE, y + 11.4, wide + 2.2, 12.4, CAP);
    if (side) c.slab([[y + 9, 26.5, 35.5], [y + 13, 26.5, 36], [y + 16.4, 27.5, 35]], [EYE, EYE, LENS, LENS]);
    else if (!behind) {
      const [l, r] = way === 'near' ? [19, 34] : [16, 32];
      c.slab([[y + 9, l, r], [y + 13, l - 0.4, r + 0.4], [y + 16.6, l + 1.4, r - 1.4]], [EYE, EYE, LENS, LENS]);
      c.dot(LENS, ...between([l + 2, y + 11], [l + 5, y + 11]));
      c.dot(CAP[0], ...between([l + 4, y + 20], [r - 4, y + 20]));
    } else c.dot(CAP[0], ...between([15 + turn, y + 17], [32 + turn, y + 17]));
    c.dot(CAP[3], ...between([18 + turn, y + 3], [22 + turn, y + 2]));
  }
  if (gear.has('bikeHelmet')) {
    c.oval(side ? 23 : MIDDLE, y + 7.6, wide + 1.6, 8.6, CAP, (_, z) => z <= y + (behind ? 10 : 8.6));
    // Slits that let the wind through.
    for (const at of side ? [18, 23, 28] : [18 + turn, 23 + turn, 28 + turn]) c.dot(CAP[0], ...between([at, y + 1], [at + (side ? 2 : 0), y + 5]), ...between([at + 1, y + 2], [at + 1 + (side ? 2 : 0), y + 6]));
    if (!behind) c.dot(EYE, ...(side ? [...between([25, y + 9], [27, y + 21])] : [...between([15 + turn, y + 10], [19 + turn, y + 21]), ...between([32 + turn, y + 10], [28 + turn, y + 21])]));
  }
  if (gear.has('hardHat')) {
    c.oval(side ? 23.4 : MIDDLE, y + 7.4, wide + 1.2, 8.4, CAP, (_, z) => z <= y + 7.6);
    // A ridge over the crown, and the brim all round it.
    c.dot(CAP[3], ...between([(side ? 22 : 23) + turn, y - 1], [(side ? 20 : 23) + turn, y + 5]));
    if (side) c.slab([[y + 6.8, 12.5, 37], [y + 9, 13, 38]], CAP, -0.3);
    else c.slab([[y + 6.8, 12.4 + turn, 35.6 + turn], [y + (behind ? 9 : 9.6), 13 + turn, 35 + turn]], CAP, -0.3);
  }
  if (gear.has('woollyHat')) {
    c.oval(side ? 23 : MIDDLE, y + 7.8, wide + 0.9, 8.6, CAP, (_, z) => z <= y + 8);
    const [l, r] = side ? [13, 33] : [Math.round(MIDDLE - wide), Math.round(MIDDLE + wide)];
    c.slab([[y + 5.4, l, r], [y + 9, l - 0.4, r + 0.4]], CAP, -0.2);
    for (let x = l + 1; x < r; x += 3) c.dot(CAP[1], [x, y + 6], [x, y + 7], [x, y + 8]);
    c.oval(side ? 22 : MIDDLE, y - 0.6, 2.2, 2, CAP);
  }
}

/** Over a hand: `at` is its middle, and `cuff` the way back to the elbow, one long. Work gloves go up over the wrist. */
export function glove(c: Pixels, gear: ReadonlySet<GearLook>, [x, y]: Spot, [ux, uy]: readonly [number, number], thick: number, far: boolean): void {
  const works = gear.has('workGloves');
  if (!works && !gear.has('woolGloves')) return;
  const ramp: Ramp = far ? [GLOVE[0], GLOVE[0], GLOVE[1], GLOVE[1]] : GLOVE;
  c.limb([x - ux * 0.6, y - uy * 0.6], [x + ux * 1.4, y + uy * 1.4], (works ? 3.3 : 2.9) * thick, (works ? 3 : 2.6) * thick, ramp);
  if (works) c.limb([x + ux * 2.2, y + uy * 2.2], [x + ux * 3.2, y + uy * 3.2], 3.7 * thick, 3.6 * thick, ramp, false);
  if (!far) c.dot(ramp[0], [Math.round(x), Math.round(y)], [Math.round(x), Math.round(y) + 1]);
}

/** Over a knee. */
export function kneePad(c: Pixels, gear: ReadonlySet<GearLook>, [x, y]: Spot, thick: number, far: boolean): void {
  if (!gear.has('kneePads')) return;
  c.oval(x, y, 4 * thick, 3.6, far ? [SOLE, SOLE, EYE, MASK[0]] : [SOLE, EYE, MASK[0], MASK[1]]);
}
