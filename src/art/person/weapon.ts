import type { WeaponShape } from '../../content/weapons.ts';
import type { Pixels, Ramp, Spot } from './pixels.ts';
import { BAG, CASE, MASK, PACK } from './slots.ts';

/** What somebody fights with, as it is drawn in their hand: in a fight, and as they carry it about. */

/** How each thing looks: how long it is in pixels of 2.4 cm, how much of that is behind the hand, and whether it is thrust or swung. */
interface Drawn {
  long: number;
  behind: number;
  thrust?: true;
  both?: true;
}
export const DRAWN: Readonly<Record<Exclude<WeaponShape, 'none'>, Drawn>> = {
  stick: { long: 30, behind: 3, both: true },
  club: { long: 34, behind: 3, both: true },
  bar: { long: 25, behind: 3 },
  knife: { long: 11, behind: 1, thrust: true },
  machete: { long: 21, behind: 2 },
  hammer: { long: 13, behind: 2 },
  axe: { long: 27, behind: 4, both: true },
  pan: { long: 18, behind: 2 },
  bottle: { long: 12, behind: 1 },
  pole: { long: 46, behind: 12, both: true },
  spear: { long: 62, behind: 32, both: true, thrust: true },
  fork: { long: 50, behind: 16, both: true, thrust: true },
  shovel: { long: 50, behind: 18, both: true },
  tool: { long: 11, behind: 1 },
};
const [WOOD, STEEL, IRON, GLASS]: Ramp[] = [BAG, MASK, CASE, PACK] as const;

/** Draws a weapon from a hand, `way` being where it points in the picture: shorter than one long when it points away from whoever looks. */
export function drawWeapon(c: Pixels, shape: WeaponShape, [x, y]: Spot, [wx, wy]: readonly [number, number]): void {
  if (shape === 'none') return;
  const { long, behind } = DRAWN[shape];
  const at = (far: number, aside = 0): Spot => [x + wx * far - wy * aside, y + wy * far + wx * aside];
  const [end, tail] = [long - behind, -behind];
  const [wood, steel, iron, glass] = [WOOD, STEEL, IRON, GLASS] as [Ramp, Ramp, Ramp, Ramp];
  switch (shape) {
    case 'stick': c.limb(at(tail), at(end - 3), 1, 1.1, wood); c.limb(at(end - 4), at(end), 1.4, 1.7, wood); break;
    case 'club': c.limb(at(tail), at(end * 0.4), 1.2, 1.4, wood); c.limb(at(end * 0.4), at(end), 1.5, 2.6, wood, false); break;
    case 'bar': c.limb(at(tail), at(end), 1.2, 1.2, iron); c.limb(at(end), at(end - 1, 3), 1.1, 0.9, iron, false); break;
    case 'knife': c.limb(at(tail - 1), at(2), 1.2, 1.2, iron); c.limb(at(3), at(end), 1.5, 0.7, steel); break;
    case 'machete': c.limb(at(tail - 1), at(3), 1.3, 1.3, iron); c.limb(at(4), at(end), 1.5, 2.1, steel); break;
    case 'hammer': c.limb(at(tail), at(end), 1, 1, wood); c.limb(at(end, -2.6), at(end, 2.8), 1.7, 1.4, iron); break;
    case 'axe': c.limb(at(tail), at(end), 1.1, 1.1, wood); c.limb(at(end - 2, 0.6), at(end - 2.4, 4), 1.6, 3, steel); break;
    case 'pan': c.limb(at(tail), at(end - 8), 1, 1, iron); c.oval(...at(end - 4), 4.6 * Math.max(0.6, Math.abs(wx) + 0.2), 4.6, iron); break;
    case 'bottle': c.limb(at(tail), at(3), 1, 1.1, glass); c.limb(at(4), at(end), 2, 2.2, glass, false); break;
    case 'pole': c.limb(at(tail), at(end), 1, 1, wood); break;
    case 'spear': c.limb(at(tail), at(end - 6), 1, 1, wood); c.limb(at(end - 6), at(end), 1.6, 0.6, steel); break;
    case 'fork': c.limb(at(tail), at(end - 8), 1, 1, wood); for (const k of [-2.2, 0, 2.2]) c.limb(at(end - 8, k), at(end, k), 0.7, 0.6, steel, k === -2.2); break;
    case 'shovel': c.limb(at(tail), at(end - 9), 1, 1, wood); c.limb(at(end - 8), at(end - 1), 3, 2.4, steel); break;
    case 'tool': c.limb(at(tail), at(end), 1.1, 1.3, steel); c.limb(at(end, -1.4), at(end, 1.4), 1.2, 1.2, steel, false); break;
  }
}

/** The same as it is carried: a long one upright against the shoulder, a short one hanging from the hand. `ahead` is how much of the way before them goes across the picture. */
export function carryWeapon(c: Pixels, shape: WeaponShape, [x, y]: Spot, ahead: number): void {
  if (shape === 'none') return;
  const { long, thrust } = DRAWN[shape];
  drawWeapon(c, shape, [x, y + 2], long > 18 ? [0.14 * ahead, -0.99] : thrust ? [0.5 * ahead, 0.8] : [0.35 * ahead, 0.93]);
}
