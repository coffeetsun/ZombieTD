import type { Sex } from '../../src/content/faces.ts';
import {
  at, blur, clamp, grow, keepPatches, luma, moved, paintOver, PIXELS, plane, planeOf, ramp, shiftBetween, SIZE,
  type Box, type Picture, type Plane,
} from './raster.ts';

/**
 * What all cutting stands on: the master, a picture laid on it, and the paint between two pictures. Parts are cut in `cut.ts`,
 * and what is added to a face (worn things, marks, wounds) in `added.ts`. How:
 *
 * 1. A part's picture is moved and tinted until what should not have changed is the same as on its master.
 * 2. The master is made into a blank: a bald head with no brows, eyes, nose and mouth. So no part has to cover another.
 * 3. A part is what differs from the master without that part, inside the area where the part may be. What differs a little
 *    (shading) becomes thin paint, what differs much becomes solid.
 * 4. Every part says of each spot how much of it is skin, hair, or iris or hat, for repainting.
 */
export interface Sheet {
  /** Colour, not multiplied with `alpha`. */
  readonly colour: Picture;
  readonly alpha: Plane;
  /** Shares of skin, hair, and iris (in eyes) or hat (in hair), from 0 to 1. */
  readonly paint: Picture;
}
/** `back` goes behind the body: hair that hangs down behind the neck. `hole` is what the part
 * takes away from the head, or from hair when it is a hat. `torn` is a wound seen through a hole in the clothes, for whoever has clothes there. */
export interface Cut { readonly front: Sheet; readonly back?: Sheet; readonly hole?: Plane; readonly torn?: Sheet }

interface Areas {
  /** Where the master's own parts are, to be painted over for the blank. */
  readonly own: Readonly<Record<'eyes' | 'nose' | 'mouth', readonly Box[]>>;
  /** Where a part of a kind may differ from the master. */
  readonly may: Readonly<Record<'eyes' | 'brows' | 'nose' | 'mouth' | 'beard', readonly Box[]>>;
  /** What stays the same whatever the part, for measuring shifts: with hair or clothes, and with a face part. */
  readonly still: { readonly face: Box; readonly body: Box };
  readonly browBand: readonly [top: number, bottom: number];
  /** From here down clothes hold everything, the skin too, and the head ends. */
  readonly neck: { readonly clothesFrom: number; readonly headTo: number };
}

export const AREAS: Readonly<Record<Sex, Areas>> = {
  f: {
    own: { eyes: [[362, 338, 500, 420], [524, 338, 664, 420]], nose: [[474, 392, 552, 508]], mouth: [[450, 513, 576, 574]] },
    may: { eyes: [[350, 300, 505, 462], [519, 300, 676, 462]], brows: [[350, 262, 676, 384]], nose: [[424, 412, 602, 513], [470, 336, 554, 430]], mouth: [[424, 440, 606, 596]], beard: [[0, 0, 1, 1]] },
    still: { face: [330, 370, 700, 625], body: [80, 700, 950, 1010] },
    browBand: [300, 376],
    neck: { clothesFrom: 640, headTo: 664 },
  },
  m: {
    own: { eyes: [[380, 338, 507, 393], [380, 393, 487, 426], [517, 338, 650, 393], [540, 393, 650, 426]], nose: [[507, 345, 517, 393], [487, 393, 540, 440], [468, 428, 558, 508]], mouth: [[446, 517, 580, 572]] },
    may: { eyes: [[368, 306, 511, 470], [513, 306, 662, 470]], brows: [[366, 270, 662, 386]], nose: [[424, 424, 602, 516], [480, 340, 548, 440]], mouth: [[420, 440, 610, 600]], beard: [[300, 340, 730, 1000]] },
    still: { face: [330, 380, 700, 625], body: [60, 700, 960, 1010] },
    browBand: [306, 384],
    neck: { clothesFrom: 616, headTo: 640 },
  },
};

/** How far from the edge of an area a part may still be thin, so that nothing ends in a line. */
const FEATHER = 12;

export interface Master {
  readonly sex: Sex;
  readonly picture: Picture;
  /** 0 on the magenta, 1 on the person. */
  readonly alpha: Plane;
  readonly skin: Plane;
  readonly brows: Plane;
  readonly withoutBrows: Picture;
  readonly without: Readonly<Record<'eyes' | 'nose' | 'mouth', Picture>>;
  readonly blank: Picture;
  /** How steep the picture is at a spot: edges there may differ without meaning anything. */
  readonly slope: Plane;
  /** Its vest is the flat green one, on which grey hair stands out. */
  readonly green: boolean;
}

export const chroma = (p: Picture, i: number): number => at(p, 3 * i) - at(p, 3 * i + 2);
export const far = (a: Picture, b: Picture, i: number): number =>
  Math.max(Math.abs(at(a, 3 * i) - at(b, 3 * i)), Math.abs(at(a, 3 * i + 1) - at(b, 3 * i + 1)), Math.abs(at(a, 3 * i + 2) - at(b, 3 * i + 2)));
export const inBox = (x: number, y: number, [l, t, r, b]: Box): boolean => x >= l && x < r && y >= t && y < b;
export const boxes = (list: readonly Box[]): Plane => planeOf((_, x, y) => (list.some((box) => inBox(x, y, box)) ? 1 : 0));

/** How warm a spot is: 0 for greys, 1 for skin of any shade. */
export const warmth = (p: Picture, i: number): number => ramp(chroma(p, i) / Math.max(24, at(p, 3 * i)), 0.13, 0.27);

/** How green a spot is for its brightness: about 0.6 for the green vest, in its shade too, and under 0 for skin and hair. */
export const greenness = (p: Picture, i: number): number => (at(p, 3 * i + 1) - Math.max(at(p, 3 * i), at(p, 3 * i + 2))) / Math.max(30, at(p, 3 * i + 1));

/** What share of a spot is not the magenta behind. With `gaps`, also where the magenta shows only through a narrow gap. */
export function solid(p: Picture, gaps = false): Plane {
  const raw = planeOf((i) => 1 - clamp((Math.min(at(p, 3 * i), at(p, 3 * i + 2)) - at(p, 3 * i + 1)) / 240));
  const behind = planeOf((i) => (at(raw, i) < 0.12 ? 1 : 0));
  const near = grow(behind, 7);
  // Purples and pinks inside the person are their own colour. Only what is near the magenta can have some of it.
  return planeOf((i) => (gaps || at(near, i) > 0.5 ? clamp((at(raw, i) - 0.08) / 0.84) : 1));
}

const MAGENTA = [248, 1, 249];
export function withoutMagenta(p: Picture, alpha: Plane): Picture {
  const out = Float32Array.from(p);
  for (let i = 0; i < PIXELS; i++) {
    const a = at(alpha, i);
    if (a >= 1 || a <= 0) continue;
    for (let c = 0; c < 3; c++) out[3 * i + c] = clamp((at(p, 3 * i + c) - (1 - a) * at(MAGENTA, c)) / Math.max(a, 0.1), 0, 255);
    // What is left of it would show as a pink line.
    const limit = at(out, 3 * i + 1) + 6;
    if (Math.min(at(out, 3 * i), at(out, 3 * i + 2)) > limit) for (const c of [0, 2]) out[3 * i + c] = Math.min(at(out, 3 * i + c), limit);
  }
  return out;
}

export const slopeOf = (p: Picture): Plane => {
  const raw = planeOf((i, x, y) => (x < 1 || y < 1 || x > SIZE - 2 || y > SIZE - 2 ? 0
    : Math.hypot(luma(p, i + 1) - luma(p, i - 1), luma(p, i + SIZE) - luma(p, i - SIZE)) / 2));
  return blur(raw, 1);
};

/** The dark patches of a picture where the brows are, with their soft edges. */
export function browsOf(picture: Picture, sex: Sex, near?: Plane): Plane {
  const [top, bottom] = AREAS[sex].browBand;
  const [left, right] = sex === 'f' ? [362, 664] : [374, 652];
  const dark = planeOf((i, x, y) => (y >= top && y < bottom && x > left && x < right && luma(picture, i) < 118 ? 1 : 0));
  return grow(keepPatches(dark, ({ pixels, box }) =>
    near ? pixels.filter((i) => at(near, i) > 0.5).length > 0.35 * pixels.length && pixels.length > 12
      : pixels.length > 150 && box[1] < (sex === 'f' ? 345 : 350)), 6);
}

export function readMaster(sex: Sex, picture: Picture): Master {
  const alpha = solid(picture);
  const { own } = AREAS[sex];
  const brows = browsOf(picture, sex);
  const areas = { eyes: boxes(own.eyes), nose: boxes(own.nose), mouth: boxes(own.mouth) };
  const withoutBrows = paintOver(picture, brows, 3);
  const every = planeOf((i) => Math.max(at(brows, i), at(areas.eyes, i), at(areas.nose, i), at(areas.mouth, i)));
  const blank = paintOver(picture, every, 3);
  const without = (kind: 'eyes' | 'nose' | 'mouth'): Picture => {
    const source = kind === 'eyes' ? withoutBrows : picture;
    const out = Float32Array.from(source);
    for (let i = 0; i < PIXELS; i++) {
      if (at(areas[kind], i) > 0.5 || (kind === 'eyes' && at(brows, i) > 0.5)) for (let c = 0; c < 3; c++) out[3 * i + c] = at(blank, 3 * i + c);
    }
    return out;
  };
  return {
    sex, picture, alpha, brows, withoutBrows, blank,
    skin: planeOf((i) => (at(alpha, i) > 0.9 && warmth(picture, i) > 0.6 && luma(picture, i) > 95 ? 1 : 0)),
    without: { eyes: without('eyes'), nose: without('nose'), mouth: without('mouth') },
    slope: slopeOf(picture),
    green: greenness(picture, 850 * SIZE + 300) > 0.5,
  };
}

/** What of a picture says how far it lies from its master: the face when the body changed, the body when the face did. */
export type Still = 'face' | 'body';
/**
 * A part's picture, moved and tinted to lie on its master. The model draws each picture a little redder or paler. `changed` is
 * where the part itself may be, which says nothing about that.
 */
export function settle(by: Still, changed: Plane, raw: Picture, master: Master): { readonly picture: Picture; readonly shift: readonly [number, number] } {
  const shift = shiftBetween(master.picture, raw, AREAS[master.sex].still[by]);
  const picture = moved(raw, ...shift);
  const counts = planeOf((i) => (at(master.skin, i) > 0.5 && at(changed, i) < 0.5 && at(master.slope, i) < 6 && far(picture, master.picture, i) < 14 ? 1 : 0));
  const share = blur(counts, 32, 2);
  const out = Float32Array.from(picture);
  for (let c = 0; c < 3; c++) {
    const off = planeOf((i) => (at(counts, i) > 0 ? at(picture, 3 * i + c) - at(master.picture, 3 * i + c) : 0));
    let [sum, count] = [0, 0];
    for (let i = 0; i < PIXELS; i++) { sum += at(off, i); count += at(counts, i); }
    const mean = count > 0 ? sum / count : 0;
    const near = blur(off, 32, 2);
    for (let i = 0; i < PIXELS; i++) {
      const d = (at(near, i) + 0.05 * mean) / (at(share, i) + 0.05);
      out[3 * i + c] = clamp(at(picture, 3 * i + c) - d * warmth(picture, i), 0, 255);
    }
  }
  return { picture: out, shift };
}

/** 1 inside the areas, falling to 0 at their edges. */
export function inside(list: readonly Box[], feather = FEATHER): Plane {
  return planeOf((_, x, y) => {
    let most = 0;
    for (const [l, t, r, b] of list) most = Math.max(most, clamp(Math.min(x - l, r - x, y - t, b - y) / feather));
    return ramp(most, 0, 1);
  });
}

/**
 * The paint that turns `under` into `picture`: as thin as it can be, so that shading stays shading over whatever comes to lie
 * under it. Differences within the grain of the drawing are nothing, and more is allowed where the master has a line.
 */
export function paintBetween(picture: Picture, under: Picture, where: Plane, slope: Plane, thick: number): { colour: Picture; alpha: Plane } {
  const rough = blur(planeOf((i) => (at(where, i) > 0 ? far(picture, under, i) / (1 + 0.12 * at(slope, i)) : 0)), 2);
  const colour = Float32Array.from(picture);
  const alpha = plane();
  for (let i = 0; i < PIXELS; i++) {
    const keep = at(where, i) * ramp(at(rough, i), 2.5, 7);
    if (keep <= 0) continue;
    let a = clamp((far(picture, under, i) * keep) / thick);
    // Thin paint cannot be darker than black or lighter than white.
    for (let c = 0; c < 3; c++) {
      const [to, from] = [at(picture, 3 * i + c), at(under, 3 * i + c)];
      const d = (to - from) * keep;
      a = Math.max(a, d < 0 ? -d / Math.max(from, 1) : d / Math.max(255 - from, 1));
    }
    a = clamp(a);
    if (a < 0.004) continue;
    alpha[i] = a;
    for (let c = 0; c < 3; c++) {
      const from = at(under, 3 * i + c);
      colour[3 * i + c] = clamp(from + ((at(picture, 3 * i + c) - from) * keep) / a, 0, 255);
    }
  }
  return { colour, alpha };
}

export const paintMap = (make: (i: number) => readonly [skin: number, hair: number, other: number]): Picture => {
  const out = new Float32Array(3 * PIXELS);
  for (let i = 0; i < PIXELS; i++) out.set(make(i), 3 * i);
  return out;
};

