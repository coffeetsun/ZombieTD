import type { Kind, Sex } from './face.ts';
import {
  at, blur, clamp, fillHoles, grow, keepPatches, luma, moved, paintOver, patches, PIXELS, plane, planeOf, ramp, shiftBetween, SIZE,
  type Box, type Picture, type Plane,
} from './raster.ts';

/**
 * Cuts the drawn parts out of their pictures. How:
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
/** `back` goes behind the body: hair that hangs down behind the neck. */
export interface Cut { readonly front: Sheet; readonly back?: Sheet }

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

const AREAS: Readonly<Record<Sex, Areas>> = {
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
}

const chroma = (p: Picture, i: number): number => at(p, 3 * i) - at(p, 3 * i + 2);
const far = (a: Picture, b: Picture, i: number): number =>
  Math.max(Math.abs(at(a, 3 * i) - at(b, 3 * i)), Math.abs(at(a, 3 * i + 1) - at(b, 3 * i + 1)), Math.abs(at(a, 3 * i + 2) - at(b, 3 * i + 2)));
const inBox = (x: number, y: number, [l, t, r, b]: Box): boolean => x >= l && x < r && y >= t && y < b;
const boxes = (list: readonly Box[]): Plane => planeOf((_, x, y) => (list.some((box) => inBox(x, y, box)) ? 1 : 0));

/** How warm a spot is: 0 for greys, 1 for skin of any shade. */
const warmth = (p: Picture, i: number): number => ramp(chroma(p, i) / Math.max(24, at(p, 3 * i)), 0.13, 0.27);

/** What share of a spot is not the magenta behind. */
function solid(p: Picture): Plane {
  const raw = planeOf((i) => 1 - clamp((Math.min(at(p, 3 * i), at(p, 3 * i + 2)) - at(p, 3 * i + 1)) / 240));
  const behind = planeOf((i) => (at(raw, i) < 0.12 ? 1 : 0));
  const near = grow(behind, 7);
  // Purples and pinks inside the person are their own colour. Only what is near the magenta can have some of it.
  return planeOf((i) => (at(near, i) > 0.5 ? clamp((at(raw, i) - 0.08) / 0.84) : 1));
}

const MAGENTA = [248, 1, 249];
function withoutMagenta(p: Picture, alpha: Plane): Picture {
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

const slopeOf = (p: Picture): Plane => {
  const raw = planeOf((i, x, y) => (x < 1 || y < 1 || x > SIZE - 2 || y > SIZE - 2 ? 0
    : Math.hypot(luma(p, i + 1) - luma(p, i - 1), luma(p, i + SIZE) - luma(p, i - SIZE)) / 2));
  return blur(raw, 1);
};

/** The dark patches of a picture where the brows are, with their soft edges. */
function browsOf(picture: Picture, sex: Sex, near?: Plane): Plane {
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
  };
}

/** A part's picture, moved and tinted to lie on its master. The model draws each picture a little redder or paler. */
export function settle(kind: Kind, raw: Picture, master: Master): { readonly picture: Picture; readonly shift: readonly [number, number] } {
  const { still, may } = AREAS[master.sex];
  const shift = shiftBetween(master.picture, raw, kind === 'hair' || kind === 'clothes' ? still.face : still.body);
  const picture = moved(raw, ...shift);
  const changed = kind === 'hair' || kind === 'clothes' ? plane() : grow(boxes(may[kind]), 4);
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
function inside(list: readonly Box[], feather = FEATHER): Plane {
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
function paintBetween(picture: Picture, under: Picture, where: Plane, slope: Plane, thick: number): { colour: Picture; alpha: Plane } {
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

const paintMap = (make: (i: number) => readonly [skin: number, hair: number, other: number]): Picture => {
  const out = new Float32Array(3 * PIXELS);
  for (let i = 0; i < PIXELS; i++) out.set(make(i), 3 * i);
  return out;
};

function cutEyes(picture: Picture, master: Master): Cut {
  const { may } = AREAS[master.sex];
  // The brows go with the brows. Under them the lid goes on. Where a brow touches the lashes, it ends near the master's.
  const reach = grow(master.brows, 5);
  const found = browsOf(picture, master.sex, grow(master.brows, 2));
  const bare = paintOver(picture, planeOf((i) => at(found, i) * at(reach, i)), 3);
  const { colour, alpha } = paintBetween(bare, master.without.eyes, inside(may.eyes), plane(), 60);
  const blue = planeOf((i, x, y) => (y > 340 && y < 425 && x > 380 && x < 650
    && at(bare, 3 * i + 2) - at(bare, 3 * i) > 0.3 * Math.max(40, at(bare, 3 * i + 2)) ? 1 : 0));
  // An iris is one disc: the pupil and the dark ring are part of it, the shine in it is not.
  const disc = grow(grow(keepPatches(blue, (p) => p.pixels.length > 100), 5), -4);
  const iris = blur(fillHoles(disc, (p) => p.pixels.length < 600), 1);
  return { front: { colour, alpha, paint: paintMap((i) => {
    const light = luma(bare, i);
    const shine = ramp(light, 185, 225);
    const lid = warmth(bare, i) * ramp(light, 70, 110);
    const eye = at(iris, i) * (1 - Math.max(shine, lid));
    // The whites are grey, or a little blue; everything warm is skin and its lines.
    return [(1 - eye) * warmth(colour, i), 0, eye];
  }) } };
}

/** Pixels in the band of the brows, lids included, under which a picture has only faint ones. */
const FEW = 700;
function cutBrows(picture: Picture, master: Master): Cut {
  const { may, browBand } = AREAS[master.sex];
  const area = boxes(may.brows);
  const lashes = grow(planeOf((i, _, y) => (y > browBand[0] && at(master.brows, i) < 0.5 && luma(master.picture, i) < 118 ? 1 : 0)), 1);
  // Shadow under a brow is dark as well, but red.
  const darker = (than: number, red: number): Plane => planeOf((i) => (at(area, i) > 0.5 && luma(picture, i) < than * luma(master.withoutBrows, i)
    && (luma(picture, i) < 85 || chroma(picture, i) < red * at(picture, 3 * i)) ? 1 : 0));
  const usual = darker(0.74, 0.4);
  // Hardly any brow is found when it is only a few thin hairs: those are neither dark nor grey.
  const faint = usual.reduce((sum, v) => sum + v, 0) < FEW;
  const dark = faint ? darker(0.86, 1) : usual;
  const apart = planeOf((i) => at(dark, i) * (1 - at(lashes, i)));
  const lowest = master.sex === 'f' ? 352 : 356;
  // The thick of a brow, and all that is dark around it; and thin brows, as long as they stand clear of the eyes.
  const thick = keepPatches(grow(apart, -2), ({ pixels, box }) => pixels.length > 60 && box[1] < lowest);
  const around = grow(thick, 6);
  const thin = keepPatches(apart, ({ pixels, box }) => pixels.length > 10 && box[1] < lowest && box[3] < lowest + 12);
  const brow = planeOf((i) => (at(thin, i) > 0.5 || (at(dark, i) > 0.5 && at(around, i) > 0.5) ? 1 : 0));
  // Cut from the skin of its own picture, not from the master's: only hairs, whatever else was drawn anew.
  const own = grow(brow, 5);
  const under = paintOver(picture, own, 3);
  const { colour, alpha } = paintBetween(picture, under, blur(grow(brow, 3), 1), plane(), 60);
  const deep = blur(grow(thick, 1), 1);
  for (let i = 0; i < PIXELS; i++) {
    const full = at(deep, i) * at(brow, i);
    if (full <= at(alpha, i)) continue;
    alpha[i] = full;
    for (let c = 0; c < 3; c++) colour[3 * i + c] = at(picture, 3 * i + c);
  }
  return { front: { colour, alpha, paint: paintMap(() => [0, 1, 0]) } };
}

function cutFeature(kind: 'nose' | 'mouth', picture: Picture, master: Master): Cut {
  const areas = AREAS[master.sex];
  const own = grow(boxes(areas.own[kind]), 2);
  // On lines of the master outside this part (the jaw, the eyes) small differences mean nothing.
  const { colour, alpha } = paintBetween(picture, master.without[kind], inside(areas.may[kind]), planeOf((i) => (at(own, i) > 0.5 ? 0 : at(master.slope, i))), 60);
  if (kind === 'nose') {
    // Beside the bridge a nose may add shadow, but not wipe away that of the eyes.
    const bridge = areas.may.nose[0]?.[1] ?? 0;
    for (let i = 0; i < bridge * SIZE; i++) if (Math.abs((i % SIZE) - 512) > 14 && luma(colour, i) > luma(master.without.nose, i)) alpha[i] = 0;
  }
  return { front: { colour, alpha, paint: paintMap((i) => [ramp(chroma(colour, i) / Math.max(24, at(colour, 3 * i)), 0.05, 0.16), 0, 0]) } };
}

/** Beards of a few days: grey thinly over skin, with no edge. */
const STUBBLE: ReadonlySet<string> = new Set(['m/beard-01', 'm/beard-08']);

function cutBeard(id: string, picture: Picture, master: Master): Cut {
  const { hair, colour, alpha } = strands(picture, solid(picture), master, inside(AREAS[master.sex].may.beard), STUBBLE.has(id) ? 'stubble' : 'beard');
  return { front: { colour, alpha, paint: paintMap((i) => [1 - at(hair, i), at(hair, i), 0]) } };
}

/** How much of a spot's warmth is gone, for its brightness: 0 for skin, in shadow too, and 1 for hair. */
const greyness = (p: Picture, i: number): number => 1 - clamp((chroma(p, i) / Math.max(24, at(p, 3 * i)) - 0.1) / 0.2);

/**
 * Hair is grey, skin is warm, so on skin the share of hair is how much of the warmth is gone. On the grey vest it is what
 * differs, with the gaps inside a strand filled. Over the magenta it is whatever is there.
 */
function strands(picture: Picture, alphaIn: Plane, master: Master, where: Plane, what: 'hair' | 'beard' | 'stubble'): { hair: Plane; colour: Picture; alpha: Plane } {
  const { clothesFrom } = AREAS[master.sex].neck;
  const clean = withoutMagenta(picture, alphaIn);
  const changed = blur(planeOf((i) => (at(where, i) > 0 ? far(picture, master.picture, i) / (1 + 0.12 * at(master.slope, i)) : 0)), 1);
  const skin = grow(master.skin, 3);
  const vest = planeOf((i, _, y) => (y > clothesFrom && at(skin, i) < 0.5 && at(master.alpha, i) > 0.95 ? 1 : 0));
  const grey = planeOf((i) => (at(where, i) > 0 ? greyness(picture, i) : 0));
  const onSkin = planeOf((i) => (at(where, i) > 0.5 && at(skin, i) > 0.5 && at(master.alpha, i) > 0.5 && at(changed, i) > 9 && at(grey, i) > 0.4 ? 1 : 0));
  const beyond = blur(planeOf((i) => (at(vest, i) > 0.5 ? Math.max(beyondRange(picture, master.picture, i), beyondRange(master.picture, picture, i)) : 0)), 1);
  const elsewhere = planeOf((i) => {
    if (at(where, i) < 0.5 || (at(skin, i) > 0.5 && at(master.alpha, i) > 0.5)) return 0;
    if (at(master.alpha, i) < 0.5) return at(alphaIn, i) > 0.5 ? 1 : 0;
    return at(vest, i) > 0.5 ? (at(beyond, i) > 5 ? 1 : 0) : at(changed, i) > 9 ? 1 : 0;
  });
  // Strands on the vest have flat places of its very grey. Close them, and let the edge run smoothly.
  const lines = keepPatches(elsewhere, (p) => p.pixels.length > 60);
  const closed = grow(grow(lines, 4), -4);
  const smooth = blur(closed, 2, 2);
  // Thin leftovers along the master's own lines are not hair; they vanish when the mask is made smaller and grown again.
  const all = planeOf((i) => Math.max(at(onSkin, i), at(vest, i) > 0.5 ? (at(smooth, i) > 0.55 ? 1 : 0) : at(elsewhere, i)));
  const core = grow(grow(all, -1), 2);
  const seed = planeOf((i, _, y) => (at(all, i) > 0.5 && (at(core, i) > 0.5 || (at(onSkin, i) > 0.5 && y < clothesFrom)) ? 1 : 0));
  const groups = keepPatches(grow(seed, 2), ({ pixels, box }) => pixels.length > (box[1] > clothesFrom - 30 ? 2500 : 120));
  const joined = planeOf((i) => (what === 'stubble' ? 0 : at(seed, i) * at(groups, i)));
  const whole = fillHoles(joined, ({ pixels }) => {
    if (pixels.length > 2500) return false;
    let [onVest, open] = [0, 0];
    for (const i of pixels) {
      if (at(alphaIn, i) < 0.5) open++;
      else if (at(vest, i) > 0.5) onVest++;
    }
    return open < 0.2 * pixels.length && (pixels.length < 12 || onVest > 0.5 * pixels.length);
  });
  const peeled = fillHoles(peel(whole, planeOf((i) => (at(vest, i) > 0.5 && at(beyond, i) < 4 ? 1 : 0)), 16), ({ pixels }) => pixels.length < 150 && pixels.every((i) => at(vest, i) > 0.5));
  const evened = blur(peeled, 2);
  const filled = planeOf((i) => (at(vest, i) > 0.5 ? (at(evened, i) > 0.5 ? 1 : 0) : at(peeled, i)));
  const deep = grow(filled, -2);
  const edge = blur(filled, 1);
  const reach = grow(filled, 3);
  const close = blur(filled, 14, 2);
  const softGrey = blur(grey, 1);
  // Away from the person everything drawn is hair, down to the last wisp. Close by it may be the outline, drawn a little off.
  const body = grow(planeOf((i) => (at(master.alpha, i) > 0.05 ? 1 : 0)), 4);
  const hair = planeOf((i, _, y) => {
    if (at(where, i) <= 0) return 0;
    if (at(master.alpha, i) < 0.05) return at(body, i) > 0.5 ? at(reach, i) : 1;
    if (at(deep, i) > 0.5) return 1;
    if (at(skin, i) < 0.5 || at(master.alpha, i) < 0.95) return at(edge, i);
    // Shaved sides, stubble and single hairs fade out; the drawn line around hair is dark, not grey.
    const near = what === 'hair' ? (y < clothesFrom ? ramp(at(close, i), 0.01, 0.1) : ramp(at(edge, i), 0, 0.3)) : 1;
    const thin = ramp(what === 'stubble' ? at(softGrey, i) : at(grey, i), 0.12, 0.7) * ramp(at(changed, i), 5, 11) * near * at(where, i);
    const line = at(reach, i) < 0.5 ? 0 : clamp((luma(master.picture, i) - luma(picture, i)) / Math.max(40, luma(master.picture, i) - 45)) * ramp(at(close, i), 0, 0.15);
    return Math.max(thin, line);
  });
  // The shadow that hair throws on the face and neck. What lies lower is hidden by clothes.
  const shadow = what === 'stubble' ? { colour: picture, alpha: plane() } : paintBetween(picture, master.picture,
    planeOf((i, _, y) => at(where, i) * at(skin, i) * ramp(at(close, i), 0.02, 0.2) * (1 - ramp(at(softGrey, i), 0.05, 0.3)) * (1 - ramp(y, clothesFrom - 24, clothesFrom))), planeOf((i) => 3 * at(master.slope, i)), 60);
  const colour = Float32Array.from(clean);
  const alpha = planeOf((i) => {
    const h = at(hair, i);
    const outside = 1 - at(master.alpha, i);
    const key = at(alphaIn, i) * outside + (1 - outside);
    if (h >= 0.98) return key;
    const a = h + (1 - h) * at(shadow.alpha, i);
    for (let c = 0; c < 3; c++) {
      const own = h > 0.02 ? clamp((at(picture, 3 * i + c) - (1 - h) * at(master.picture, 3 * i + c)) / Math.max(h, 0.25), 0, 255) : 0;
      colour[3 * i + c] = a <= 0 ? at(master.picture, 3 * i + c) : (h * (outside > 0.05 ? at(clean, 3 * i + c) : own) + (a - h) * at(shadow.colour, 3 * i + c)) / a;
    }
    return a * key;
  });
  return { hair: planeOf((i) => (at(alpha, i) <= 0.004 ? 0 : clamp(at(hair, i) / Math.max(at(alpha, i), 0.01)))), colour, alpha };
}

/**
 * How far a spot of one picture lies outside everything that another has within two pixels of it: a fold of the vest that
 * was drawn again a little to the side is nothing new. Asked both ways, a seam that is gone counts as well.
 */
function beyondRange(picture: Picture, master: Picture, i: number): number {
  const down = Math.min(2, SIZE - 1 - Math.floor(i / SIZE));
  let most = 0;
  for (let c = 0; c < 3; c++) {
    let [low, high] = [255, 0];
    for (let dy = -2; dy <= down; dy++) for (let dx = -2; dx <= 2; dx++) {
      const v = at(master, 3 * (i + dy * SIZE + dx) + c);
      if (v < low) low = v;
      if (v > high) high = v;
    }
    const v = at(picture, 3 * i + c);
    most = Math.max(most, v - high, low - v);
  }
  return most;
}

/** Takes away from the edges of a mask, so many steps deep, what is only there by filling. The outline of hair stops it. */
function peel(mask: Plane, loose: Plane, steps: number): Plane {
  let out = mask;
  for (let n = 0; n < steps; n++) {
    const less = grow(out, -1);
    const before = out;
    out = planeOf((i) => (at(before, i) > 0.5 && (at(less, i) > 0.5 || at(loose, i) < 0.5) ? 1 : 0));
  }
  // What is left standing by itself is a speck or a thread of an old fold.
  const solid = grow(grow(out, -1), 2);
  return planeOf((i) => (at(out, i) > 0.5 && (at(solid, i) > 0.5 || at(loose, i) < 0.5) ? 1 : 0));
}

/** A line through points given by how far they lie from the middle of the head, the same on both sides. */
const arch = (...points: readonly (readonly [away: number, y: number])[]) => (x: number): number => {
  const away = Math.abs(x - 514);
  let [from, to] = [points[0], points[0]];
  for (const point of points) { from = to; to = point; if (point[0] >= away) break; }
  if (!from || !to || to[0] <= from[0]) return to?.[1] ?? 0;
  return from[1] + (to[1] - from[1]) * clamp((away - from[0]) / (to[0] - from[0]));
};
const bandTop = arch([0, 165], [60, 170], [120, 196], [160, 230], [185, 260], [200, 285]);
const bandEnd = arch([0, 254], [60, 259], [110, 284], [150, 313], [170, 336], [190, 356]);
const capEnd = arch([0, 313], [80, 327], [130, 353], [148, 359], [156, 347], [185, 339], [186, 0]);
const hatEnd = arch([0, 305], [60, 309], [110, 327], [140, 345], [165, 363], [200, 372]);
/** Which parts of a hair picture are cloth and not hair. Read off the pictures, by hand. */
const HATS: Readonly<Record<string, (x: number, y: number) => boolean>> = {
  'f/hair-19': (x, y) => y > bandTop(x) && y < bandEnd(x),
  'f/hair-33': (x, y) => y < capEnd(x),
  'f/hair-34': (x, y) => y < hatEnd(x),
  'f/hair-35': () => true,
  'm/hair-14': () => true,
};
/** Hair tied at the back or falling behind the shoulders, by hand too: it lies behind the body, and under a collar. */
const BEHIND: Readonly<Record<string, 'both' | 'left' | 'right'>> = {
  'f/hair-08': 'right', 'f/hair-10': 'both', 'f/hair-12': 'left', 'f/hair-19': 'both', 'f/hair-26': 'both', 'f/hair-33': 'both', 'f/hair-35': 'both',
};
const BEHIND_FROM = 440;

function cutHair(id: string, picture: Picture, master: Master): Cut {
  const { hair, colour, alpha } = strands(picture, solid(picture), master, planeOf(() => 1), 'hair');
  const hat = HATS[id];
  const paint = paintMap((i) => {
    const h = at(hair, i);
    const cloth = hat?.(i % SIZE, Math.floor(i / SIZE)) ? h : 0;
    return [1 - h, h - cloth, cloth];
  });
  const side = BEHIND[id];
  if (!side) return { front: { colour, alpha, paint } };
  const behind = planeOf((i, x, y) => {
    if (at(alpha, i) <= 0 || at(master.alpha, i) > 0.95 || (side === 'left' && x > 512) || (side === 'right' && x < 512)) return 0;
    return ramp(y, BEHIND_FROM, BEHIND_FROM + 24);
  });
  // A little more of it goes on under the shoulders, for clothes that are cut lower than the vest.
  const under = spread(colour, alpha, behind, 16);
  return {
    front: { colour, alpha: planeOf((i) => at(alpha, i) * (1 - at(behind, i))), paint },
    back: { colour: under.colour, alpha: under.alpha, paint: under.paint(paint) },
  };
}

function spread(colour: Picture, alpha: Plane, where: Plane, steps: number): { colour: Picture; alpha: Plane; paint: (from: Picture) => Picture } {
  const from = new Int32Array(PIXELS).fill(-1);
  for (let i = 0; i < PIXELS; i++) if (at(where, i) > 0 && at(alpha, i) > 0) from[i] = i;
  const first = Int32Array.from(from);
  for (let n = 0; n < steps; n++) {
    const last = Int32Array.from(from);
    for (let i = SIZE; i < PIXELS - SIZE; i++) {
      if (at(last, i) >= 0) continue;
      for (const d of [-1, 1, -SIZE]) if (at(last, i + d) >= 0 && at(alpha, at(last, i + d)) > 0.9) { from[i] = at(last, i + d); break; }
    }
  }
  const pick = (source: Picture): Picture => {
    const out = new Float32Array(3 * PIXELS);
    for (let i = 0; i < PIXELS; i++) if (at(from, i) >= 0) for (let c = 0; c < 3; c++) out[3 * i + c] = at(source, 3 * at(from, i) + c);
    return out;
  };
  // Only into the body: what stands beside it stays as it was drawn.
  return {
    colour: pick(colour), paint: pick,
    alpha: planeOf((i) => (at(from, i) < 0 ? 0 : at(first, i) >= 0 ? at(alpha, i) : at(alpha, at(from, i)))),
  };
}

function cutClothes(id: string, picture: Picture, master: Master): Cut {
  const { neck } = AREAS[master.sex];
  const alphaIn = solid(picture);
  const clean = withoutMagenta(picture, alphaIn);
  const skin = skinIn(id, picture, master);
  const changed = blur(planeOf((i) => far(picture, master.picture, i) / (1 + 0.12 * at(master.slope, i))), 1);
  const above = planeOf((i, _, y) => {
    if (y >= neck.clothesFrom + 12 || at(alphaIn, i) < 0.5) return 0;
    if (at(master.alpha, i) < 0.5) return 1;
    return at(changed, i) > 14 && at(skin, i) < 0.5 ? 1 : 0;
  });
  // Collars and hoods hang together with what is below. The jaw and the ears drawn a hair's breadth off do not.
  const collar = fillHoles(keepPatches(grow(above, -1), ({ pixels, box }) => pixels.length > 150 && box[3] > neck.clothesFrom - 25), (p) => p.pixels.length < 400);
  const near = grow(collar, 2);
  const cloth = planeOf((i) => Math.max(at(collar, i), at(near, i) * at(above, i)));
  const soft = blur(cloth, 1);
  const shadow = paintBetween(picture, master.picture, planeOf((i, _, y) => (y > neck.clothesFrom - 120 ? at(master.skin, i) * ramp(at(blur14(cloth), i), 0.02, 0.2) : 0)), planeOf((i) => 3 * at(master.slope, i)), 60);
  const colour = Float32Array.from(clean);
  const alpha = planeOf((i, _, y) => {
    const whole = ramp(y, neck.clothesFrom, neck.clothesFrom + 12);
    const a = Math.max(whole, at(cloth, i) > 0.5 && at(master.alpha, i) < 0.5 ? 1 : at(soft, i));
    if (a < 1) {
      const thin = at(shadow.alpha, i) * (1 - a);
      if (thin > 0) for (let c = 0; c < 3; c++) colour[3 * i + c] = (a * at(clean, 3 * i + c) + thin * at(shadow.colour, 3 * i + c)) / (a + thin);
      return (a + thin) * at(alphaIn, i);
    }
    return at(alphaIn, i);
  });
  return { front: { colour, alpha, paint: paintMap((i) => [at(cloth, i) > 0.5 && at(skin, i) < 0.5 ? 0 : at(skin, i), 0, 0]) } };
}

let last: { of: Plane; blurred: Plane } | undefined;
const blur14 = (mask: Plane): Plane => (last?.of === mask ? last : (last = { of: mask, blurred: blur(mask, 14, 2) })).blurred;

/** A spot of plain skin on both masters. */
const CHEEK = 450 * SIZE + 430;
/** The bare skin in a picture of clothes: it runs on from skin that is the same on the master, and stops at drawn lines. */
function skinIn(id: string, picture: Picture, master: Master): Plane {
  // A beige coat is hardly another colour than skin: only a little yellower, so the grain is evened out before asking.
  const [r, g, b] = [0, 1, 2].map((c) => blur(planeOf((i) => at(picture, 3 * i + c)), 1)) as [Plane, Plane, Plane];
  const yellow = (at(master.blank, 3 * CHEEK + 1) - at(master.blank, 3 * CHEEK + 2)) / (at(master.blank, 3 * CHEEK) - at(master.blank, 3 * CHEEK + 2));
  const bare = (i: number): boolean => id !== 'f/clothes-09' || inOpening(i % SIZE, Math.floor(i / SIZE));
  const like = planeOf((i) => {
    const warm = at(r, i) - at(b, i);
    const share = (at(g, i) - at(b, i)) / Math.max(warm, 1);
    const c = warm / Math.max(at(r, i), 24);
    return at(r, i) > 90 && c > 0.24 && c < 0.6 && share > 0.2 && share < yellow + 0.05 && bare(i) ? 1 : 0;
  });
  const sure = grow(planeOf((i) => (at(master.skin, i) > 0.5 && at(like, i) > 0.5 && far(picture, master.picture, i) < 16 ? 1 : 0)), -3);
  const out = plane();
  const queue: number[] = [];
  for (const { pixels } of patches(sure)) if (pixels.length > 60) for (const i of pixels) { out[i] = 1; queue.push(i); }
  for (let n = 0; n < queue.length; n++) {
    const i = at(queue, n);
    for (const d of [-1, 1, -SIZE, SIZE]) {
      const j = i + d;
      if (j < 0 || j >= PIXELS || at(out, j) > 0 || at(like, j) < 0.5 || far2(picture, i, j) > 12) continue;
      out[j] = 1;
      queue.push(j);
    }
  }
  // Lines drawn on skin are skin too.
  const closed = grow(grow(out, 3), -1);
  // So is the light along its edge, which is nearly white.
  const same = blur(planeOf((i) => far(picture, master.picture, i) / (1 + 0.12 * at(master.slope, i))), 1);
  const body = grow(grow(master.skin, 5), -4);
  const rim = planeOf((i) => (at(body, i) > 0.5 && at(same, i) < 7 && bare(i) ? 1 : 0));
  return blur(fillHoles(planeOf((i) => Math.max(at(closed, i), at(rim, i))), (p) => p.pixels.length < 500), 1);
}
/** The opening of the beige coat, by hand: its colour is so near to skin that no rule can tell them apart. */
const inOpening = (x: number, y: number): boolean => {
  const down = clamp((y - 696) / 176);
  return y < 872 && x > 405 + 119 * down && x < 624 - 100 * down;
};
const far2 = (p: Picture, i: number, j: number): number =>
  Math.max(Math.abs(at(p, 3 * i) - at(p, 3 * j)), Math.abs(at(p, 3 * i + 1) - at(p, 3 * j + 1)), Math.abs(at(p, 3 * i + 2) - at(p, 3 * j + 2)));

/** The bald head with no face, down to the neck. */
export function cutHead(master: Master): Cut {
  const { neck } = AREAS[master.sex];
  const colour = withoutMagenta(master.blank, master.alpha);
  return { front: { colour, alpha: planeOf((i, _, y) => at(master.alpha, i) * (1 - ramp(y, neck.headTo - 8, neck.headTo + 8))), paint: paintMap(() => [1, 0, 0]) } };
}

/** `id` is the sex and the file's name, as in `f/hair-05`. The picture must be settled. */
export function cutPart(kind: Kind, id: string, picture: Picture, master: Master): Cut {
  switch (kind) {
    case 'eyes': return cutEyes(picture, master);
    case 'brows': return cutBrows(picture, master);
    case 'nose': case 'mouth': return cutFeature(kind, picture, master);
    case 'beard': return cutBeard(id, picture, master);
    case 'hair': return cutHair(id, picture, master);
    case 'clothes': return cutClothes(id, picture, master);
  }
}
