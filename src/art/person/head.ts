import type { HairShape } from '../../content/looks.ts';
import { headGear } from './gear.ts';
import { between, type Pixels, type Spot } from './pixels.ts';
import { CAP, EYE, GOLD, HAIR, IRIS, LENS, LIP, MASK, MIDDLE, NOSE, type Person, SCAR, SKIN, WHITE } from './slots.ts';

/** Where the fringe ends, for each pixel across the face from the left of the picture. */
const FRINGES: Record<HairShape['fringe'], readonly number[]> = {
  tousled: [15, 14, 11, 9, 10, 11, 10, 8, 8, 9, 10, 9, 8, 8, 9, 10, 12, 14, 15, 15],
  high: [12, 11, 9, 8, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 8, 9, 11, 12, 12],
  parted: [15, 13, 11, 10, 9, 8, 7, 7, 7, 7, 8, 9, 9, 10, 10, 11, 12, 13, 15, 15],
  straight: [16, 14, 11, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 11, 14, 16, 16],
  swept: [17, 15, 13, 11, 10, 9, 8, 7, 6, 6, 7, 8, 8, 9, 10, 11, 13, 15, 17, 17],
  curtain: [18, 17, 16, 14, 12, 10, 8, 7, 6, 5, 5, 6, 7, 8, 10, 12, 14, 16, 17, 18],
  heavy: [13, 11, 9, 7, 7, 7, 8, 9, 10, 11, 12, 13, 14, 14, 14, 15, 15, 17, 18, 18],
  low: [18, 16, 12, 11, 12, 12, 11, 12, 12, 11, 12, 12, 11, 12, 12, 11, 12, 13, 17, 18],
};

/**
 * Combed: from the crown outward every few pixels a darker strand, and between two of them a lighter one where the
 * light falls. Below the head it hangs straight. Tight curls and shaved heads have their own ways.
 */
function strands(c: Pixels, cx: number, y: number, low: number): void {
  const [ox, oy] = [cx - 1.5, y + 1.5];
  for (let v = Math.round(y) - 2; v < y + low; v++) {
    for (let x = 6; x < 42; x++) {
      const slot = c.get(x, v);
      if (slot < HAIR[0] || slot > HAIR[3]) continue;
      const [dx, dy] = [x + 0.5 - ox, v + 0.5 - oy];
      const far = Math.hypot(dx, dy);
      // On the head they go around it, and under it straight down.
      const along = v < y + 12 ? Math.atan2(dx, Math.max(0.6, dy + 3)) * 11 : dx * (11 / Math.max(11, far)) + Math.sin((v - y) * 0.22) * 0.7;
      const place = ((along % 4.4) + 4.4) % 4.4;
      if (far > 5 && place < 1 && (v + Math.round(along)) % 7 !== 0) c.shift(HAIR, -1, [x, v]);
      else if (far > 5 && far < 8 && dx < 3 && place > 2 && place < 3.6) c.shift(HAIR, 1, [x, v]);
    }
  }
}

/** Small round locks along a line around the head: from one angle to another, in steps. */
function locks(c: Pixels, cx: number, cy: number, rx: number, ry: number, from: number, to: number, count: number, size: number): void {
  for (let n = 0; n < count; n++) {
    const a = from + ((to - from) * n) / (count - 1);
    c.oval(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, size, size, HAIR);
  }
}

export type Facing = 'toward' | 'away' | 'side' | 'near' | 'far';
/** How far the middle of a head is to the right when it is turned half way. */
const TURNED: Readonly<Record<Facing, number>> = { toward: 0, away: 0, side: 0, near: 0.4, far: -0.4 };

/** What rises over the top of the head, whichever way they face. */
function crownOf(c: Pixels, crown: HairShape['crown'], y: number, way: Facing, wide: number): void {
  const side = way === 'side';
  const x = side ? 23.4 : MIDDLE + TURNED[way];
  if (crown === 'spikes') {
    for (const [dx, tall, tip] of [[-7, 4, -1.4], [-3.6, 5.2, -0.6], [0, 5.6, 0.2], [3.6, 5.2, 0.8], [7, 4, 1.6]] as const) {
      c.part((px, pz) => {
        const up = y + 5.5 - pz;
        const off = Math.abs(px - (x + dx + (tip * up) / tall));
        return up < 0 || up > tall || off > 2.4 * (1 - up / tall) + 0.35 ? -1 : px < x + dx ? 3 : 2;
      }, HAIR, false);
    }
  } else if (crown === 'quiff') {
    if (side) c.oval(28, y + 3.6, 5.4, 3.4, HAIR);
    else {
      c.oval(way === 'toward' ? 22.6 : way === 'near' ? 26 : x, y + 3.4, 7.6, 3.6, HAIR);
      if (way === 'toward') c.shift(HAIR, 1, ...between([17, y + 3], [21, y + 1]), ...between([23, y + 4], [27, y + 2]));
    }
  } else if (crown === 'crest') {
    if (side) locks(c, 23.4, y + 9.5, 8.6, 8.2, Math.PI * 1.08, Math.PI * 1.86, 9, 2.4);
    else {
      const turn = way === 'near' ? 2.4 : way === 'far' ? -2.4 : 0;
      c.slab([[y + 0.2, x - 1.6 + turn * 0.4, x + 1.6 + turn * 0.4], [y + 3, x - 2.6 + turn, x + 2.6 + turn], [y + (way === 'away' || way === 'far' ? 17 : 8), x - 2.4 + turn * 1.4, x + 2.4 + turn * 1.4]], HAIR);
    }
  } else if (crown === 'curls') locks(c, x, y + 10.4, wide - 0.6, side ? 9.6 : 9.8, Math.PI * (side ? 0.72 : 0.9), Math.PI * (side ? 1.95 : 2.1), 11, 2.9);
}

/** Shaved close: every other spot a step darker, so that it reads as short. */
function cropped(c: Pixels, y: number): void {
  for (let v = 0; v < 18; v++) for (let x = 13; x < 35; x++) if ((x + v) % 2 === 0) c.shift(HAIR, -1, [x, y + v]);
}

/** What is worn or grows on a face and a head, over everything else. */
function marksOf(c: Pixels, p: Person, y: number, way: Facing, wide: number): void {
  const { marks } = p;
  const side = way === 'side';
  const seen = way !== 'away' && way !== 'far';
  /** The middle of the face. */
  const x0 = way === 'near' ? 26 : side ? 25 : MIDDLE;
  if (marks.has('beard') && seen) {
    c.part((x, z) => {
      if (side) {
        const [dx, dy] = [(x - 25) / 7.8, (z - y - 13) / 10];
        // It follows the jaw up to the ear.
        return dx * dx + dy * dy > 1 || x < 22.6 || z < y + 17.2 + Math.max(0, x - 28) * 0.15 - Math.max(0, 25 - x) * 1.2 ? -1 : z > y + 20.5 ? 1 : 2;
      }
      const [dx, dy] = [(x - x0) / (way === 'near' ? (x > x0 ? 6.6 : 8.6) : 8.3), (z - y - 13) / 9.8];
      const from = y + 17.6 - Math.max(0, Math.abs(x - x0) - (x > x0 && way === 'near' ? 3.4 : 4.5)) * 1.1;
      return Math.abs(dx) ** 2.4 + Math.abs(dy) ** 2.4 > 1 || z < from ? -1 : z > y + 20.5 ? 1 : 2;
    }, HAIR, false, [14, y + 8, 35, y + 24]);
    const mouth = side ? 30 : way === 'near' ? 26 : 22;
    if (!side) c.dot(HAIR[1], ...between([mouth - 1, y + 18], [way === 'near' ? 29 : 26, y + 18]));
    c.dot(SKIN[0], ...between([mouth, y + 19], [side ? 32 : way === 'near' ? 28 : 25, y + 19]));
    c.shift(HAIR, -1, [x0 - 4, y + 21], [x0 - 1, y + 22], [x0 + 2, y + 21]);
  }
  if (marks.has('scar') && seen) c.dot(SCAR, ...(side ? between([28, y + 11], [27, y + 19]) : way === 'near' ? between([30, y + 11], [29, y + 19]) : between([29, y + 11], [27, y + 19])).filter(([, v]) => v < y + 13 || v > y + 15));
  if (marks.has('mask')) {
    if (way === 'toward') {
      c.slab([[y + 16, 16.5, 31.5], [y + 19, 17, 31], [y + 23, 20.5, 27.5]], MASK);
      c.shift(MASK, -1, ...between([19, y + 19], [28, y + 19]));
      c.dot(MASK[1], [16, y + 15], [31, y + 15]);
    } else if (way === 'near') {
      c.slab([[y + 16, 19.5, 32.6], [y + 19, 20, 32.2], [y + 23, 22.5, 29.5]], MASK);
      c.shift(MASK, -1, ...between([22, y + 19], [31, y + 19]), ...between([28, y + 17], [28, y + 21]));
      c.dot(MASK[1], [19, y + 16], [18, y + 15]);
    } else if (side) {
      c.slab([[y + 15.5, 27, 33.6], [y + 19, 26.5, 33.2], [y + 23, 27, 30.5]], MASK);
      c.shift(MASK, -1, ...between([28, y + 19], [32, y + 19]));
      c.dot(MASK[1], [26, y + 16], [25, y + 15]);
    } else c.dot(MASK[1], ...between([MIDDLE - Math.round(wide), y + 14], [MIDDLE + Math.round(wide) - 1, y + 14]));
  }
  if (marks.has('glasses') && seen) {
    const frame = (x: number, w = 4): void => {
      c.dot(LENS, [x + 1, y + 13], [x + 1, y + 14]);
      c.dot(EYE, ...between([x, y + 12], [x + w, y + 12]), ...between([x, y + 16], [x + w, y + 16]), ...between([x, y + 12], [x, y + 16]), ...between([x + w, y + 12], [x + w, y + 16]));
    };
    if (side) {
      frame(28);
      c.dot(EYE, ...between([24, y + 13], [27, y + 13]));
    } else if (way === 'near') {
      frame(20);
      frame(28, 3);
      c.dot(EYE, ...between([25, y + 13], [27, y + 13]), [18, y + 13], [19, y + 13]);
    } else {
      frame(18);
      frame(25);
      c.dot(EYE, [23, y + 13], [24, y + 13], [16, y + 13], [17, y + 13], [30, y + 13], [31, y + 13]);
    }
  }
  if (marks.has('cap')) {
    const cap = (x: number, rx: number, low: number): void => c.oval(x, y + 9, rx, 8.4, CAP, (_, z) => z <= y + low);
    if (side) {
      cap(23.4, wide + 0.5, 8.6);
      c.dot(CAP[1], ...between([24, y + 1], [21, y + 7]));
      c.slab([[y + 7, 29, 38], [y + 9.4, 30, 39]], CAP, -0.3);
    } else {
      const turn = way === 'near' ? 3 : way === 'far' ? -3 : 0;
      cap(MIDDLE, wide + 0.6, way === 'toward' || way === 'near' ? 8 : 11);
      c.dot(CAP[0], ...between([24 + Math.round(turn / 2), y + 1], [24 + turn, y + 6]));
      if (way === 'toward') c.slab([[y + 7.4, 15, 33], [y + 10.4, 16, 32]], CAP, -0.3);
      else if (way === 'near') c.slab([[y + 7.2, 19, 36.5], [y + 10.4, 21, 37]], CAP, -0.3);
      else c.dot(CAP[0], ...between([19 + turn, y + 10], [28 + turn, y + 10]));
      // The strap that makes it fit.
      if (way === 'away' || way === 'far') c.dot(CAP[3], [23 + turn, y + 10], [24 + turn, y + 10]);
    }
  }
  if (p.gear.size > 0) headGear(c, p.gear, y, way, wide);
  if (marks.has('earrings') && seen && !p.gear.has('fullHelmet')) c.dot(GOLD, ...(side ? ([[21, y + 18], [21, y + 19]] as const) : way === 'near' ? ([[16, y + 17], [16, y + 18]] as const) : ([[15, y + 17], [15, y + 18], [32, y + 17], [32, y + 18]] as const)));
}

/** An eye: lashes over it, the white with the iris in it, and the shade under it. `d` is the way to the nose. */
function eye(c: Pixels, man: boolean, x: number, y: number, d: 1 | -1, whole = true): void {
  const at = (k: number, z: number): Spot => [x + k * d, y + z];
  c.dot(EYE, at(0, 13), at(1, 13), at(2, 13), at(1, 15), ...(whole ? [at(2, 15)] : []), ...(man || !whole ? [] : [at(-1, 13)]));
  c.dot(IRIS, at(1, 14));
  c.dot(WHITE, at(0, 14), ...(whole ? [at(2, 14)] : []));
}

/** How far to the right a face reaches from the side, row by row from the forehead to the chin. The rows of the nose have one pixel more, without an outline. */
const PROFILE = [20, 24, 26, 28, 29, 30, 31, 31, 32, 32, 32, 32, 31, 31, 31, 32, 32, 31, 31, 31, 31, 31, 30, 27] as const;

/** Seen from the side, facing right. */
function fromSide(c: Pixels, p: Person, y: number, crown: HairShape['crown']): void {
  const { hair, face } = p;
  const man = p.look.gender === 'male';
  const neck = man ? 3.5 : 2.8;
  const v = hair.volume;
  const [bald, capped] = [hair.crown === 'bald', p.marks.has('cap')];
  // The neck leans forward a little, and lies in the shade of the chin.
  c.slab([[y + 18, MIDDLE - neck - 0.4, MIDDLE + neck - 0.6], [y + 25, MIDDLE - neck - 0.6, MIDDLE + neck - 0.4]], SKIN, 0.3);
  c.dot(SKIN[0], ...between([23, y + 23], [27, y + 23]));
  c.dot(SKIN[1], ...between([22, y + 24], [27, y + 24]));
  const long = Math.round(face.long);
  const jaw = face.jaw > 0.6 ? 1 : 0;
  c.part((x, z) => {
    const row = Math.floor(z - y);
    if (row < 2 || row > 23 + Math.min(0, long)) return -1;
    const right = (PROFILE[Math.min(23, Math.max(0, row - (row > 20 ? long : 0)))] as number) + 1;
    // From the ear the jaw runs down to the chin.
    const left = row < 17 ? 18 : 18 + (row - 17) * (1.55 - jaw * 0.45);
    if (x > right || x < left) return -1;
    return row >= 22 || (row > 16 && x < left + 1.6) ? 1 : x > right - 1 && row > 11 ? 1 : row < 12 && x < 29 ? 3 : 2;
  }, SKIN, true, [14, y, 35, y + 25]);
  c.dot(NOSE, [33, y + 15], [33, y + 16]);
  // Under the brow, beside the nose, a cheek with some light on it, and the mouth.
  c.dot(SKIN[1], [31, y + 12], [32, y + 16], [31, y + 17], [30, y + 20], [31, y + 20]);
  c.dot(SKIN[3], [26, y + 17], [27, y + 17], [26, y + 18]);
  c.dot(man ? SKIN[0] : LIP, [30, y + 19], [31, y + 19], ...(man ? [] : ([[31, y + 18]] as const)));
  c.dot(HAIR[0], ...between([27, y + 11], [30, y + 11]), ...(man ? ([[29, y + 10], [30, y + 10]] as const) : []));
  c.dot(EYE, [28, y + 13], [29, y + 13], [30, y + 13], [29, y + 15], ...(man ? [] : ([[31, y + 13]] as const)));
  c.dot(IRIS, [29, y + 14]);
  c.dot(WHITE, [28, y + 14]);
  c.dot(SKIN[1], [30, y + 15], [28, y + 15]);

  // What hangs behind them, and what is tied there.
  if (hair.tied === 'pony') c.limb([14.5, y + 8], [10.5, y + 26], 3.6, 1.6, HAIR);
  if (hair.tied === 'bun') c.oval(14, y + 6, 4.2, 4.2, HAIR);
  if (hair.tied === 'braid') locks(c, 12, y + 24, 1.6, 13, -1.2, 1.4, 6, 2.6);
  if (hair.tied === 'half') c.oval(14.4, y + 4.4, 3.4, 3.4, HAIR);
  if (crown === 'waves') for (let n = 0; n < 7; n++) c.oval(15 + (n % 2) * 1.4, y + 13 + n * 4, 3.4, 2.8, HAIR);
  if (crown === 'curls') crownOf(c, crown, y, 'side', 8.8 + v);
  if (bald) {
    c.oval(23.4, y + 10.5, 8.6, 8.4, SKIN, (x, z) => z < y + 10 || x < 24);
    c.oval(20.4, y + 12.6, 5.6, 5.4, HAIR, (x, z) => z > y + 9.5 && x < 23.6);
  } else {
    const fringe = (FRINGES[hair.fringe][7] as number) + 0.8;
    const [rx, ry] = [8.8 + v, 8.4 + v * 0.8];
    const lies = hair.sides > 18;
    /** Where the hair ends toward the face: back from the fringe to the temple, down before the ear, and around behind it. */
    const front = (row: number): number => (row <= fringe ? 40 : row <= fringe + 1 ? 30.4 : row <= fringe + 2 ? 28.8 : row <= fringe + 3 ? 27.4 : row <= Math.min(hair.sides, 13) ? 25.4 : 20.4);
    c.part((x, z) => {
      const row = z - y;
      const [dx, dy] = [(x - 23.4) / rx, (row - 10.5 + v * 0.3) / ry];
      const onHead = dx * dx + dy * dy <= 1 && x < front(row);
      // Down the neck it narrows to the nape.
      const nape = row >= 12 && row <= Math.min(hair.back, 21.5) && x > 15.2 - v * 0.6 + Math.max(0, row - 15) * 0.5 && x < 20.4;
      const fall = hair.back > 21.5 && row >= 12 && row <= hair.back && x > 14.4 - v * 0.6 + Math.max(0, row - 20) * 0.08 && x < 21.6 - Math.max(0, row - 20) * 0.05 + Math.sin(row * 0.5) * 0.4;
      // Before the ear, over it, down to where it ends.
      const lock = lies && row >= 9 && row <= hair.sides && x >= 19 && x < 26.2 - Math.max(0, row - 12) * 0.09;
      if (!onHead && !nape && !fall && !lock) return -1;
      const [nx, ny] = [onHead ? dx : (x - 18) / 6, onHead ? dy : Math.min(0.7, (row - 12) / 30)];
      const s = -(nx * 0.75 + ny * 0.5);
      return s > 0.42 ? 3 : s > -0.25 ? 2 : s > -0.68 ? 1 : 0;
    }, HAIR, true, [6, y - 2, 40, y + 46]);
    if (hair.tied === 'buns') c.oval(19, y + 1.8, 3.6, 3.2, HAIR);
    if (crown !== 'curls' && crown !== 'buzz') strands(c, 22, y, Math.max(hair.back, 21));
    // The edge of the hair over the cheek.
    if (lies) for (let row = 13; row < hair.sides - 1; row++) c.dot(HAIR[0], [Math.round(25 - Math.max(0, row - 12) * 0.09), y + row]);
  }
  if (hair.tied === 'twin') c.limb([17, y + 15], [15, y + 33], 2.8, 1.8, HAIR);
  if (crown === 'buzz' || crown === 'crest') cropped(c, y);
  if (crown !== 'curls') crownOf(c, crown, y, 'side', 8.6 + v);
  if (hair.sides <= 18) {
    // An ear: its rim in the light, and its hollow.
    c.dot(SKIN[2], ...between([21, y + 13], [23, y + 13]), ...between([20, y + 14], [23, y + 14]), ...between([20, y + 15], [23, y + 15]), ...between([20, y + 16], [22, y + 16]), [21, y + 17], [22, y + 17]);
    c.dot(SKIN[3], [21, y + 13], [22, y + 13], [20, y + 14], [20, y + 15]);
    c.dot(SKIN[0], [22, y + 14], [22, y + 15], [21, y + 15], [24, y + 14], [24, y + 15], [23, y + 16], [20, y + 17], [21, y + 18], [22, y + 18]);
  }
  if (bald) c.dot(SKIN[3], [20, y + 4], [21, y + 3], [22, y + 3]);
  if (capped && crown === 'curls') c.shift(HAIR, -1, ...between([16, y + 10], [28, y + 9]));
  marksOf(c, p, y, 'side', 8.8 + Math.min(v, 1.2));
}

/** A fringe is the same one from half in front: nearer on one side, and going around on the other. */
const fringeAt = (list: readonly number[], x: number): number => {
  const u = x < 26.5 ? 14 + ((x - 13.6) / 12.9) * 10 : 24 + ((x - 26.5) / 6.6) * 6.4;
  return list[Math.max(0, Math.min(19, Math.floor(u) - 14))] as number;
};

/** Half toward the camera, facing to the right. */
function fromNear(c: Pixels, p: Person, y: number, crown: HairShape['crown']): void {
  const { hair, face } = p;
  const man = p.look.gender === 'male';
  const neck = man ? 3.5 : 2.8;
  const v = hair.volume;
  const wide = 8.6 + v;
  const [bald, capped] = [hair.crown === 'bald', p.marks.has('cap')];
  c.slab([[y + 20, MIDDLE - neck, MIDDLE + neck], [y + 25, MIDDLE - neck - 0.4, MIDDLE + neck + 0.4]], SKIN, 0.4);
  c.dot(SKIN[0], ...between([22, y + 23], [27, y + 23]));
  c.shift(SKIN, -1, ...between([21, y + 24], [27, y + 24]));
  if (hair.tied === 'pony') c.limb([15, y + 9], [11.5, y + 26], 3.4, 1.6, HAIR);
  if (hair.tied === 'twin') {
    c.limb([33, y + 12], [34.5, y + 28], 2.5, 1.6, HAIR);
    c.limb([15, y + 13], [12.4, y + 32], 3, 1.8, HAIR);
  }
  if (hair.tied === 'buns') for (const [x, r] of [[16.6, 3.7], [30, 3.2]] as const) c.oval(x, y + 2.4, r, r - 0.2, HAIR);
  if (crown === 'curls') crownOf(c, crown, y, 'near', wide);
  if (hair.back > 24) c.slab([[y + 11, 16.4 - v * 0.8, 21], [y + 18, 16 - v * 0.8, 20.5], [y + hair.back, 16.2 - v * 0.4, 20]], HAIR);
  // The far cheek and the chin make the line of the face.
  const [cx, jaw] = [25.4, (man ? 7.9 : 7.5) + face.jaw * 0.8];
  const cheek = (man ? 7.9 : 7.5) + face.cheek;
  c.part((x, z) => {
    const low = Math.max(0, Math.min(1, (z - y - 14) / 7));
    const w = cheek + (jaw - cheek) * low;
    const dx = (x - cx - (x > cx ? -0.2 : 0)) / (x > cx ? w - 0.4 : w + 0.5);
    const dy = (z - y - 13) / (z > y + 13 ? 9.2 + face.long : 9.6);
    const pow = man ? 2.4 : 2.1;
    const lit = -(dx * 0.75 + 0.02) * 0.75 - dy * 0.3;
    return Math.abs(dx) ** pow + Math.abs(dy) ** pow > 1 ? -1 : lit > 0.42 ? 3 : lit > -0.25 ? 2 : lit > -0.68 ? 1 : 0;
  }, SKIN, true, [14, y, 35, y + 25]);
  c.dot(HAIR[0], [20, y + 11], [21, y + 10], [22, y + 10], [28, y + 10], [29, y + 10], [30, y + 11], ...(man ? ([[23, y + 11], [27, y + 11]] as const) : []));
  eye(c, man, 21, y, 1);
  eye(c, man, 30, y, -1, false);
  // The nose is a shade on its far side, and two dots of light.
  c.dot(SKIN[1], [27, y + 15], [27, y + 16], [27, y + 17], [26, y + 17], [26, y + 20], [27, y + 20]);
  c.dot(SKIN[3], [26, y + 15], [26, y + 16]);
  c.dot(man ? SKIN[0] : LIP, ...between([man ? 25 : 26, y + 19], [28, y + 19]));
  if (bald) {
    c.oval(24.4, y + 10.2, 8.4, 8.6, SKIN, (_, z) => z < y + 10);
    c.slab([[y + 9, 14.8, 18.6], [y + 14, 15.6, 18.2]], HAIR);
  } else c.oval(24.2, y + 10.8 - v * 0.3, wide, 8.8 + v * 0.8, HAIR, (x, z) => z <= y + fringeAt(FRINGES[hair.fringe], x) || (x < 17.4 && z <= y + Math.min(hair.sides, 15)));
  if (hair.sides > 15) {
    const near = MIDDLE - wide + 1.9;
    c.slab([[y + 11, near - 2.3, near + 2.4], [y + hair.sides, near - 1.7, near + 1.9]], HAIR, 0, hair.sides > 20);
    c.slab([[y + 11, 31.4 + v * 0.6, 33.8 + v * 0.8], [y + Math.min(hair.sides, 34), 32 + v * 0.6, 33.8 + v * 0.8]], HAIR, 0.6, hair.sides > 20);
    if (crown === 'waves') for (let n = 0; n < 7; n++) {
      c.oval(near + (n % 2 === 0 ? -1.3 : 0.4), y + 14 + n * 4, 2.8, 2.5, HAIR);
      if (n < 5) c.oval(33.4 + (n % 2 === 0 ? 0.8 : -0.2), y + 14 + n * 4, 1.9, 2.3, HAIR);
    }
  }
  if (!bald && crown !== 'curls' && crown !== 'buzz') strands(c, 24, y, Math.max(hair.back, hair.sides, 16));
  if (crown === 'buzz' || crown === 'crest') cropped(c, y);
  if (crown !== 'curls') crownOf(c, crown, y, 'near', wide);
  if (hair.tied === 'bun' && !capped) c.oval(20.6, y + 1.8, 4.2, 3.4, HAIR);
  if (hair.tied === 'half' && !capped) c.oval(20.8, y + 1.6, 3.1, 2.8, HAIR);
  if (hair.tied === 'braid') for (let n = 0; n < 6; n++) c.oval(16.4 + (n % 2) * 0.8 + n * 0.3, y + 18 + n * 3.6, 2.7 - n * 0.12, 2.5, HAIR);
  if (hair.sides <= 15) {
    c.dot(SKIN[2], [16, y + 13], [17, y + 13], [16, y + 14], [17, y + 14], [16, y + 15], [17, y + 15], [17, y + 16]);
    c.dot(SKIN[0], [17, y + 14], [18, y + 13], [18, y + 14], [18, y + 15], [16, y + 16]);
  }
  if (bald) c.dot(SKIN[3], [19, y + 4], [20, y + 3], [21, y + 3]);
  marksOf(c, p, y, 'near', 8.6 + Math.min(v, 1.2));
}

/** Half away from the camera, facing to the right: the back of the head, an ear and a cheek. */
function fromFar(c: Pixels, p: Person, y: number, crown: HairShape['crown']): void {
  const { hair, face } = p;
  const man = p.look.gender === 'male';
  const neck = man ? 3.5 : 2.8;
  const v = hair.volume;
  const wide = 8.6 + v;
  const bald = hair.crown === 'bald';
  c.slab([[y + 18, MIDDLE - neck + 0.4, MIDDLE + neck + 0.4], [y + 25, MIDDLE - neck, MIDDLE + neck + 0.6]], SKIN, 0.2);
  c.shift(SKIN, -1, ...between([22, y + 22], [28, y + 22]));
  c.oval(26, y + 13.2, 6.9 + face.cheek * 0.5, 8.4 + face.long * 0.6, SKIN, (x, z) => x > 24 && z > y + 6);
  if (hair.tied === 'twin') c.limb([33.4, y + 13], [36, y + 32], 3, 1.8, HAIR);
  if (hair.tied === 'buns') for (const [x, r] of [[18, 3.2], [31, 3.7]] as const) c.oval(x, y + 2.4, r, r - 0.2, HAIR);
  if (crown === 'curls') crownOf(c, crown, y, 'far', wide);
  const nape = hair.back > 24 ? wide - 1 : 6;
  /** Where the hair ends toward the cheek: over the temple, down before the ear, and behind it. */
  const front = (row: number): number => (hair.sides > 18 ? 40 : row < 10 ? 40 : row < 12 ? 31.6 : row < 13 ? 30.4 : 28);
  if (bald) {
    c.oval(23.6, y + 9, 8.4, 8.4, SKIN, (_, z) => z < y + 11);
    c.oval(22.4, y + 12.8, 7.4, 5.4, HAIR, (x, z) => z > y + 9.6 && x < 28.4);
  } else {
    c.part((x, z) => {
      const row = z - y;
      const [dx, dy] = [(x - 23.6) / wide, (row - 10.8 + v * 0.3) / (9 + v * 0.8)];
      const t = Math.min(1, Math.max(0, (row - 12) / Math.max(1, hair.back - 12)));
      const half = wide - 0.6 + (nape - wide + 0.6) * Math.min(1, t * 1.8) - (hair.back > 24 ? 0 : Math.max(0, t - 0.55) * 4);
      const falls = row >= 12 && row <= hair.back && Math.abs(x - 23.2) < half;
      const beside = hair.sides > 18 && row >= 10 && row <= hair.sides && x > 27 && x < 33 + v * 0.6;
      if (!((dx * dx + dy * dy <= 1 || falls) && x < front(row)) && !beside) return -1;
      const s = -(((x - 23.6) / wide) * 0.75 + (row < 12 ? dy : 0.3) * 0.5);
      return s > 0.42 ? 3 : s > -0.25 ? 2 : s > -0.68 ? 1 : 0;
    }, HAIR, true, [6, y - 2, 40, y + 46]);
    if (crown === 'waves') for (let n = 0; n < 7; n++) for (const side of [-1, 1]) c.oval(23.4 + side * (6.2 + (n % 2) * 1.2), y + 15 + n * 4, 2.6, 2.5, HAIR);
    if (crown !== 'curls' && crown !== 'buzz') strands(c, 23, y, Math.max(hair.back, 20));
  }
  if (hair.tied === 'pony') c.limb([20.6, y + 9], [18.4, y + 28], 3.6, 1.8, HAIR);
  if (hair.tied === 'bun') c.oval(20, y + 5, 4.6, 4.4, HAIR);
  if (hair.tied === 'half') c.oval(20.2, y + 5, 3.4, 3.2, HAIR);
  if (hair.tied === 'twin') c.limb([14, y + 13], [12.6, y + 29], 2.5, 1.6, HAIR);
  if (hair.tied === 'braid') for (let n = 0; n < 7; n++) c.oval(20.6 + (n % 2 === 0 ? 0.5 : -0.5) - n * 0.1, y + 17 + n * 3.4, 3 - n * 0.16, 2.5, HAIR);
  if (crown === 'buzz' || crown === 'crest') cropped(c, y);
  if (crown !== 'curls') crownOf(c, crown, y, 'far', wide);
  if (hair.sides <= 18) {
    c.dot(SKIN[2], [28, y + 13], [29, y + 13], [28, y + 14], [29, y + 14], [28, y + 15], [29, y + 15], [28, y + 16]);
    c.dot(SKIN[0], [30, y + 13], [30, y + 14], [29, y + 16], [28, y + 17]);
    c.dot(SKIN[1], [29, y + 14]);
    c.dot(SKIN[3], [28, y + 13]);
    if (p.marks.has('earrings')) c.dot(GOLD, [28, y + 17], [28, y + 18]);
  }
  if (bald) c.dot(SKIN[3], [20, y + 4], [21, y + 3], [22, y + 3]);
  marksOf(c, p, y, 'far', 8.6 + Math.min(v, 1.2));
}

/** A head, its top `y` pixels from the top of the cell. */
export function head(c: Pixels, p: Person, y: number, way: Facing): void {
  const { hair, face } = p;
  // A cap lies flat on whatever is under it.
  const capped = p.marks.has('cap');
  const crown = capped && hair.crown !== 'curls' ? undefined : hair.crown;
  if (way === 'side') return fromSide(c, p, y, crown);
  if (way === 'near') return fromNear(c, p, y, crown);
  if (way === 'far') return fromFar(c, p, y, crown);

  const man = p.look.gender === 'male';
  const neck = man ? 3.5 : 2.8;
  const v = hair.volume;
  const wide = 8.6 + v;
  const bald = hair.crown === 'bald';
  c.slab([[y + 20, MIDDLE - neck, MIDDLE + neck], [y + 25, MIDDLE - neck - 0.4, MIDDLE + neck + 0.4]], SKIN, 0.4);
  if (hair.tied === 'twin') for (const side of [-1, 1]) c.limb([MIDDLE + side * 10, y + 12], [MIDDLE + side * 12.5, y + 31], 2.9, 1.8, HAIR);
  if (hair.tied === 'buns') for (const side of [-1, 1]) c.oval(MIDDLE + side * 7.2, y + 2.6, 3.6, 3.4, HAIR);
  if (crown === 'curls') crownOf(c, crown, y, way, wide);
  if (way === 'toward') {
    // The chin throws a shade on the neck.
    c.dot(SKIN[0], ...between([21, y + 23], [26, y + 23]));
    c.shift(SKIN, -1, ...between([20, y + 24], [27, y + 24]));
    c.dot(SKIN[2], [15, y + 13], [15, y + 14], [15, y + 15]);
    c.dot(SKIN[1], [32, y + 13], [32, y + 14], [32, y + 15], [15, y + 16]);
    const cheek = (man ? 8.2 : 7.8) + face.cheek;
    const jaw = (man ? 8.2 : 7.8) + face.jaw;
    c.part((x, z) => {
      const low = Math.max(0, Math.min(1, (z - y - 14) / 7));
      const [dx, dy] = [(x - MIDDLE) / (cheek + (jaw - cheek) * low), (z - y - 13) / (z > y + 13 ? 9.2 + face.long : 9.6)];
      const out = Math.abs(dx) ** (man ? 2.4 : 2.1) + Math.abs(dy) ** (man ? 2.4 : 2.1);
      const lit = -(dx * 0.75 - 0.15) * 0.75 - dy * 0.3;
      return out > 1 ? -1 : lit > 0.42 ? 3 : lit > -0.25 ? 2 : lit > -0.68 ? 1 : 0;
    }, SKIN, true, [14, y, 34, y + 25]);
    for (const [out, d] of [[19, 1], [28, -1]] as const) {
      const at = (k: number, z: number): Spot => [out + k * d, y + z];
      c.dot(HAIR[0], at(0, 11), at(1, 10), at(2, 10), ...(man ? [at(3, 11)] : []));
      eye(c, man, out, y, d);
    }
    c.dot(SKIN[1], [24, y + 16], [24, y + 17], [23, y + 17], [23, y + 20], [24, y + 20]);
    c.dot(SKIN[3], [23, y + 15], [23, y + 16], [19, y + 17], [20, y + 17]);
    c.dot(man ? SKIN[0] : LIP, ...between([man ? 22 : 23, y + 19], [man ? 25 : 24, y + 19]));
    const ends = FRINGES[hair.fringe];
    if (bald) {
      c.oval(MIDDLE, y + 10.2, 8.4, 8.6, SKIN, (_, z) => z < y + 10);
      for (const side of [-1, 1]) c.slab([[y + 9, MIDDLE + side * 8 - 1.2, MIDDLE + side * 8 + 1.2], [y + 14, MIDDLE + side * 7.8 - 0.9, MIDDLE + side * 7.8 + 0.9]], HAIR);
    } else c.oval(MIDDLE, y + 10.8 - v * 0.3, wide, 8.8 + v * 0.8, HAIR, (x, z) => z <= y + (ends[Math.max(0, Math.min(19, Math.floor(x) - 14))] as number));
    if (hair.sides > 15) {
      for (const side of [-1, 1]) {
        const x = MIDDLE + side * (wide - 1.4);
        c.slab([[y + 11, x - 2, x + 2], [y + hair.sides, x - 1.4 + side * 0.4, x + 1.4 + side * 0.4]], HAIR, 0, hair.sides > 20);
        if (crown === 'waves') for (let n = 0; n < 7; n++) c.oval(x + side * (n % 2 === 0 ? 1.3 : -0.2), y + 14 + n * 4, 2.6, 2.5, HAIR);
      }
    }
    if (!bald && crown !== 'curls' && crown !== 'buzz') strands(c, 23, y, Math.max(hair.sides, 16));
    if (crown === 'buzz' || crown === 'crest') cropped(c, y);
    if (crown !== 'curls') crownOf(c, crown, y, way, wide);
    if (hair.tied === 'bun' && !capped) c.oval(MIDDLE, y + 1.5, 4.4, 3.4, HAIR);
    if (hair.tied === 'half' && !capped) c.oval(MIDDLE, y + 1.4, 3.2, 2.8, HAIR);
    // Over the shoulder.
    if (hair.tied === 'braid') for (let n = 0; n < 6; n++) c.oval(MIDDLE + 8.6 - (n % 2) * 0.8 - n * 0.3, y + 18 + n * 3.6, 2.7 - n * 0.12, 2.5, HAIR);
    if (bald) c.dot(SKIN[3], [19, y + 4], [20, y + 3], [21, y + 3]);
    marksOf(c, p, y, way, 8.6 + Math.min(v, 1.2));
    return;
  }

  c.shift(SKIN, -1, ...between([20, y + 22], [27, y + 22]));
  c.oval(MIDDLE, y + 10.8 - v * 0.3, wide, 9 + v * 0.8, HAIR);
  const nape = hair.back > 24 ? wide - 0.6 : 6.4;
  c.slab([[y + 12, MIDDLE - wide + 0.6, MIDDLE + wide - 0.6], [y + 17, MIDDLE - nape, MIDDLE + nape], [y + hair.back, MIDDLE - nape * 0.8, MIDDLE + nape * 0.8]], HAIR, 0, false);
  if (!bald && crown !== 'curls' && crown !== 'buzz') strands(c, MIDDLE, y, Math.max(hair.back, 20));
  if (hair.tied === 'pony') c.limb([MIDDLE, y + 9], [MIDDLE, y + 29], 3.6, 2, HAIR);
  if (hair.tied === 'bun') c.oval(MIDDLE, y + 5, 4.6, 4.4, HAIR);
  if (hair.tied === 'half') c.oval(MIDDLE, y + 5, 3.4, 3.2, HAIR);
  if (hair.tied === 'braid') for (let n = 0; n < 7; n++) c.oval(MIDDLE + (n % 2 === 0 ? 0.5 : -0.5), y + 17 + n * 3.4, 3 - n * 0.16, 2.5, HAIR);
  if (crown === 'waves') for (let n = 0; n < 7; n++) for (const side of [-1, 1]) c.oval(MIDDLE + side * (6.4 + (n % 2) * 1.2), y + 15 + n * 4, 2.6, 2.5, HAIR);
  if (bald) {
    c.oval(MIDDLE, y + 9, 7.6, 7, SKIN, (_, z) => z < y + 10.5);
    c.dot(SKIN[3], [20, y + 4], [21, y + 3], [22, y + 3]);
  }
  if (crown === 'buzz' || crown === 'crest') cropped(c, y);
  if (crown !== 'curls') crownOf(c, crown, y, way, wide);
  marksOf(c, p, y, way, 8.6 + Math.min(v, 1.2));
}
