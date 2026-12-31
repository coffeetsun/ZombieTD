import { DRAWN_SKIN } from '../../src/art/person/portrait.ts';
import { BANDS, type Kind, type Sex } from '../../src/content/faces.ts';
import {
  boxes, chroma, far, inside, paintBetween, paintMap, solid, warmth, withoutMagenta,
  type Cut, type Master, type Sheet,
} from './master.ts';
import { at, blur, clamp, fillHoles, grow, keepPatches, luma, PIXELS, plane, planeOf, ramp, SIZE, type Box, type Picture, type Plane } from './raster.ts';

/**
 * Cuts what was added to a whole face: things worn, ornaments, make-up, marks, wounds and the dead's skin. Such a part is all
 * that differs from the master, wherever it is. It is laid over the face of somebody else, so whatever it covers it must
 * cover wholly (a frame over a brow), and whatever is only a shade must stay one.
 */
export type AddedKind = 'wear' | 'ornament' | 'makeup' | 'mark' | 'hurt' | 'dead-wound' | 'dead-skin';
export const isAdded = (kind: Kind): kind is AddedKind => ['wear', 'ornament', 'makeup', 'mark', 'hurt', 'dead-wound', 'dead-skin'].includes(kind);

/** Where a part is, for those that are too faint to be found, and those drawn with something that does not belong to them. */
const ONLY: Readonly<Record<string, readonly Box[]>> = {
  // Blush, bronze and light freckles are as faint as the grain of the drawing.
  'f/makeup-01': [[364, 410, 474, 500], [552, 410, 662, 500]],
  'f/makeup-07': [[344, 390, 680, 500]],
  'f/mark-01': [[390, 396, 640, 480]],
  'm/mark-01': [[380, 396, 640, 480]],
  // The bite only: the torn vest around it is somebody else's clothes by now.
  'f/dead-wound-04': [[88, 740, 262, 852]],
  'm/dead-wound-04': [[88, 755, 246, 960]],
  // The ears came out a little different as well.
  'f/ornament-02': [[300, 452, 378, 512], [646, 452, 722, 512]],
  'm/dead-wound-06': [[300, 340, 440, 660]],
  // The bandage only: its ends on the tips of the ears would lie on whatever hair is there.
  'f/hurt-04': [[300, 150, 730, 345]],
};
const FAINT: ReadonlySet<string> = new Set(['f/makeup-01', 'f/makeup-07', 'f/mark-01', 'm/mark-01']);
/** Made with the lips, so they are cut as a mouth and stand in the place of one. */
export const LIPS: ReadonlySet<string> = new Set(['f/makeup-06', 'f/makeup-08']);
/** Drawn on a face made pale from top to toe. Its skin is given back its colour first. */
export const PALE: ReadonlySet<string> = new Set(['f/makeup-08']);
/** What keeps its own colour on every skin. All other marks and make-up are shades of the skin. */
const OWN_COLOUR: ReadonlySet<string> = new Set([
  'f/makeup-02', 'f/makeup-04', 'f/makeup-05', 'f/mark-11', 'm/mark-08',
]);
type Point = readonly [x: number, y: number];
/** Plasters and gauze: of one piece, on skin, and nearly of its colour. Their outlines are read off the pictures, by hand. */
const PIECES: Readonly<Record<string, readonly Point[]>> = {
  'f/mark-09': [[568, 452], [573, 445], [636, 413], [642, 412], [648, 415], [653, 424], [654, 432], [651, 439], [644, 446], [589, 473], [582, 474], [576, 471], [571, 465]],
  'f/mark-10': [[458, 416], [462, 411], [478, 408], [496, 402], [512, 400], [528, 402], [545, 408], [561, 411], [566, 416], [566, 435], [564, 452], [559, 455], [549, 452], [524, 445], [504, 445], [482, 451], [465, 455], [460, 451], [457, 437]],
  'm/mark-07': [[459, 232], [462, 220], [468, 210], [476, 205], [482, 206], [537, 225], [572, 241], [577, 251], [575, 261], [568, 274], [560, 279], [552, 277], [463, 244], [460, 239]],
};
function within(points: readonly Point[]): Plane {
  return planeOf((_, x, y) => {
    let odd = false;
    points.forEach(([ax, ay], n) => {
      const [bx, by] = points[(n + 1) % points.length] ?? [ax, ay];
      if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) odd = !odd;
    });
    return odd ? 1 : 0;
  });
}
/** Lenses with cracks. The eye behind them is the master's, so of such a lens only the white of its cracks is taken. */
const CRACKED: Readonly<Record<string, Box>> = { 'f/wear-05': [354, 344, 480, 448], 'm/wear-03': [534, 344, 668, 446] };
/** Greys that are meant as grey skin. They are given the hue of skin here, which repainting takes away again. */
const GREY: ReadonlySet<string> = new Set(['f/dead-mouth-04', 'm/dead-mouth-04', 'f/dead-skin-02', 'm/dead-skin-02']);
/** Wounds that take something of the head away. */
const HOLES: Readonly<Record<string, Box>> = { 'f/dead-wound-06': [296, 340, 352, 430], 'm/dead-wound-06': [300, 345, 356, 435] };
/**
 * What cloth or a shell covers wholly, also where its grey is as light as the skin under it: whatever is no skin where the
 * master has skin, with its lines and small gaps. A gap in which the master is seen stays open.
 */
function coverOf(picture: Picture, master: Master, where: Plane, alphaIn: Plane, band: boolean): Plane {
  const sure = planeOf((i) => {
    if (at(where, i) < 0.5 || at(alphaIn, i) < 0.5) return 0;
    if (at(master.alpha, i) < 0.5) return 1;
    // Skin in the slits of a helmet: there the hair of whoever wears it is seen.
    if (!band && at(master.skin, i) > 0.5 && warmth(picture, i) > 0.5 && luma(picture, i) > 110) return 0;
    return far(picture, master.picture, i) > 45 || (warmth(picture, i) < 0.5 && at(master.skin, i) > 0.5) ? 1 : 0;
  });
  const big = keepPatches(grow(grow(sure, 4), -4), ({ pixels }) => pixels.length > 400);
  const whole = fillHoles(big, ({ pixels }) => {
    let skin = 0;
    for (const i of pixels) if (warmth(picture, i) > 0.5 && luma(picture, i) > 110) skin++;
    return pixels.length < 150 || (pixels.length < 12_000 && skin < 0.5 * pixels.length);
  });
  if (band) {
    // Beige cloth is nearly skin. A band goes all the way across, so in each column it is whole.
    const [top, bottom] = [new Float32Array(SIZE).fill(SIZE), new Float32Array(SIZE).fill(-1)];
    for (let i = 0; i < PIXELS; i++) if (at(whole, i) > 0.5) {
      const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
      top[x] = Math.min(at(top, x), y);
      bottom[x] = Math.max(at(bottom, x), y);
    }
    // Where its very edge was not told from skin, it goes on as beside it.
    const near = (list: Float32Array, x: number): number => [...list.subarray(Math.max(0, x - 40), x + 41)].sort((a, b) => a - b)[40] ?? 0;
    const [over, under] = [top.map((y, x) => (y < SIZE && y > near(top, x) + 12 ? near(top, x) : y)), bottom.map((y, x) => (y >= 0 && y < near(bottom, x) - 12 ? near(bottom, x) : y))];
    return blur(grow(planeOf((_, x, y) => (y >= at(over, x) && y <= at(under, x) ? 1 : 0)), -1), 1);
  }
  return blur(grow(whole, -1), 1);
}
/** Hats and helmets, and whether they were drawn in light grey to be dyed. They were drawn on a bald head. */
const HEADGEAR: Readonly<Record<string, { readonly dyed: boolean; /** Nothing of the hair is seen in it. */ readonly closed?: true }>> = {
  'f/wear-11': { dyed: true }, 'f/wear-12': { dyed: true }, 'f/wear-13': { dyed: true },
  'm/wear-07': { dyed: false, closed: true }, 'm/wear-08': { dyed: true }, 'm/wear-09': { dyed: true },
};
/** Eyes of the dead that still have an iris to be coloured. All others keep the colour they were drawn in. */
const WITH_IRIS: ReadonlySet<string> = new Set(['f/dead-eyes-06', 'm/dead-eyes-06']);
export const hasIris = (id: string): boolean => !id.includes('dead') || WITH_IRIS.has(id);

/** How far a spot is from grey, of whatever hue. */
const strength = (p: Picture, i: number): number => {
  const [r, g, b] = [at(p, 3 * i), at(p, 3 * i + 1), at(p, 3 * i + 2)];
  return (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(24, r, g, b);
};
const yellowness = (p: Picture, i: number): number => (at(p, 3 * i + 1) - at(p, 3 * i + 2)) / Math.max(12, chroma(p, i));
/** How much of a spot is blood: a red far stronger than any skin or lip, with nothing of the brown of a drawn line. */
export const bloody = (p: Picture, i: number): number => ramp(chroma(p, i) / Math.max(24, at(p, 3 * i)), 0.48, 0.64) * (1 - ramp(yellowness(p, i), 0.16, 0.27));
/** Of what is warm, how much has the hue of skin: red lids and yellowed eyeballs have not. */
export function skinHue(p: Picture, i: number): number {
  const share = yellowness(p, i);
  return ramp(share, 0.12, 0.26) * (1 - ramp(share, 0.62, 0.76));
}
/** How much of a mouth or nose is skin, by its paint and by the picture it came from: not teeth, blood or lipstick. */
export const lipShares = (id: string, paint: Picture, picture: Picture): Plane => blur(planeOf((i) =>
  (GREY.has(id) ? 1 : ramp(chroma(paint, i) / Math.max(24, at(paint, 3 * i)), 0.05, 0.16)) * (id.includes('dead') || LIPS.has(id) ? 1 - bloody(picture, i) : 1)), 1);

/** For a part of grey skin: its greys in the hue that skin was drawn in. Everything else is given back as it is. */
export function likeSkin(id: string, colour: Picture, sex: Sex): Picture {
  if (!GREY.has(id)) return colour;
  const drawn = DRAWN_SKIN[sex];
  const light = 0.3 * drawn[0] + 0.59 * drawn[1] + 0.11 * drawn[2];
  return colour.map((v, k) => {
    const i = Math.floor(k / 3);
    const grey = 1 - warmth(colour, i);
    return clamp(v * (1 + grey * ((drawn[k % 3] ?? light) / light - 1)), 0, 255);
  });
}

/** Skin made pale is given back the master's colour, by one factor for each of red, green and blue. */
export function unpale(picture: Picture, master: Master): Picture {
  const sums = [0, 1, 2].map((c) => {
    let [here, there] = [0, 0];
    for (let i = 0; i < PIXELS; i++) if (at(master.skin, i) > 0.5 && at(master.slope, i) < 4) { here += at(picture, 3 * i + c); there += at(master.picture, 3 * i + c); }
    return there / Math.max(1, here);
  });
  // The lips and the eyes were not made pale.
  const own = planeOf((i) => 1 - Math.max(bloody(picture, i), 1 - warmth(picture, i)));
  return picture.map((v, k) => clamp(v * (1 + (at(sums, k % 3) - 1) * at(own, Math.floor(k / 3))), 0, 255));
}

/** Where a picture has something that its master has not: all that differs clearly, and a little around it. */
export function found(id: string, picture: Picture, master: Master): Plane {
  const only = ONLY[id];
  if (only && FAINT.has(id)) return inside(only, 28);
  const within = only ? boxes(only) : undefined;
  const differs = blur(planeOf((i) => far(picture, master.picture, i) / (1 + 0.25 * at(master.slope, i))), 1);
  // The magenta is never quite the same twice.
  const strong = planeOf((i) => (at(differs, i) > (at(master.alpha, i) < 0.5 ? 30 : 8) && (!within || at(within, i) > 0.5) ? 1 : 0));
  const near = keepPatches(grow(strong, 6), ({ pixels }) => {
    let [count, most] = [0, 0];
    for (const i of pixels) if (at(strong, i) > 0.5) { count++; most = Math.max(most, at(differs, i)); }
    return count > 100 || (count > 12 && most > 50);
  });
  return blur(near, 3);
}

const NONE = plane();
export function cutAdded(kind: AddedKind, id: string, picture: Picture, master: Master, where: Plane): Cut {
  const thing = kind === 'wear' || kind === 'ornament' || BANDS.has(id);
  // Nothing that is worn is purple, so what is purple is the magenta seen through a loop or a ring.
  const alphaIn = solid(picture, thing || id in HOLES);
  const clean = withoutMagenta(picture, alphaIn);
  const slope = FAINT.has(id) ? master.slope : NONE;
  const near = grow(master.skin, 3);
  const piece = PIECES[id];
  if (piece) return { front: { colour: picture, alpha: blur(within(piece), 1), paint: paintMap(() => [0, 0, 0]) } };
  const { colour, alpha } = paintBetween(picture, master.picture, where, slope, thing ? 140 : 90);
  const cracked = CRACKED[id];
  const covers = id in HEADGEAR || BANDS.has(id);
  let core = NONE;
  if (thing) {
    // What a thing covers is gone, also where it happens to be as dark as the master's brow or lashes under it.
    const sure = planeOf((i) => (at(where, i) > 0.5 && at(alphaIn, i) > 0.5 && far(picture, master.picture, i) > 45 ? 1 : 0));
    const dark = planeOf((i) => (luma(picture, i) < 100 ? 1 : 0));
    const closed = grow(grow(sure, 5), -5);
    if (covers) core = coverOf(picture, master, where, alphaIn, BANDS.has(id));
    const whole = fillHoles(planeOf((i) => Math.max(at(sure, i), at(closed, i) * at(dark, i))), ({ pixels }) => pixels.length < 600);
    if (!covers) core = blur(grow(whole, -1), 1);
    for (let i = 0; i < PIXELS; i++) {
      const c = at(core, i);
      if (c <= at(alpha, i)) continue;
      alpha[i] = c;
      for (let k = 0; k < 3; k++) colour[3 * i + k] = at(picture, 3 * i + k);
    }
  }
  if (cracked) for (let i = 0; i < PIXELS; i++) {
    // The frame is dark, all else is the lens.
    if (at(boxOf(cracked), i) < 0.5 || (luma(picture, i) < 90 && luma(master.picture, i) > 120)) continue;
    const under = luma(master.picture, i);
    alpha[i] = at(where, i) * clamp((luma(picture, i) - under - 6) / Math.max(40, 245 - under));
    for (let k = 0; k < 3; k++) colour[3 * i + k] = 240;
  }
  // At the edge of the body and beside it the magenta behind is in both pictures. Things and blood may reach over it.
  const over = blur(planeOf((i) => (at(where, i) > 0.5 && at(alphaIn, i) > 0.3 && far(picture, master.picture, i) > 45 && far(clean, master.picture, i) > 45 ? 1 : 0)), 1);
  for (let i = 0; i < PIXELS; i++) {
    if (at(master.alpha, i) > 0.97 && at(alphaIn, i) > 0.97) continue;
    alpha[i] = thing || kind === 'dead-wound' ? at(alphaIn, i) * ramp(at(over, i), 0.3, 0.8) : 0;
    for (let k = 0; k < 3; k++) colour[3 * i + k] = at(clean, 3 * i + k);
  }
  // Blood on the vest is taken, and not the vest's folds that were drawn again.
  if (kind === 'dead-wound') for (let i = 0; i < PIXELS; i++) if (at(near, i) < 0.5 && at(master.alpha, i) > 0.97) alpha[i] = at(alpha, i) * ramp(chroma(picture, i) - chroma(master.picture, i), 6, 24);
  // Shreds of the vest that hang over the bite are cloth.
  if (TORN.has(id)) for (let i = 0; i < PIXELS; i++) alpha[i] = at(alpha, i) * ramp(strength(picture, i), 0.1, 0.2);
  // Beside a hat there is only its shadow on skin.
  const skin = (i: number): number => (covers ? 1 - at(core, i) : thing || OWN_COLOUR.has(id) ? 0 : kind === 'dead-wound' || kind === 'hurt' ? 1 - bloody(picture, i) : 1);
  const front: Sheet = { colour: likeSkin(id, colour, master.sex), alpha, paint: paintMap((i) => [skin(i), 0, HEADGEAR[id]?.dyed ? 1 - warmth(picture, i) : 0]) };
  if (HEADGEAR[id]) return { front, hole: aboveHat(core, HEADGEAR[id].closed ?? false) };
  if (TORN.has(id)) return { front, torn: tornOpen(front, picture, master) };
  const hole = HOLES[id];
  if (!hole) return { front };
  const gone = grow(keepPatches(planeOf((i) => at(boxOf(hole), i) * (at(alphaIn, i) < 0.5 && at(master.alpha, i) > 0.06 ? 1 : 0)), ({ pixels }) => pixels.length > 200), 1);
  const open = blur(gone, 1);
  return { front: { ...front, alpha: planeOf((i) => at(alpha, i) * (1 - at(open, i))) }, hole: open };
}
/**
 * Where no hair may be with a hat on: beside the hat and above its brim. Farther out the line falls, so that hair which
 * stands out below the brim is round at the top and not cut level. Inside the hat hair stays, for it is seen through slits.
 */
function aboveHat(core: Plane, closed: boolean): Plane {
  const hat = keepPatches(planeOf((i) => (at(core, i) > 0.5 ? 1 : 0)), ({ pixels }) => pixels.length > 2000);
  const lowest = new Float32Array(SIZE).fill(-1);
  for (let i = 0; i < PIXELS; i++) if (at(hat, i) > 0.5) lowest[i % SIZE] = Math.floor(i / SIZE);
  const across = [...lowest.keys()].filter((x) => at(lowest, x) >= 0);
  const [left, right] = [Math.min(...across), Math.max(...across)];
  const within = closed ? NONE : grow(fillHoles(hat, ({ box }) => box[1] > 0), -2);
  return blur(planeOf((i, x, y) => {
    if (at(within, i) > 0.5) return 0;
    const off = Math.max(left - x, x - right, 0);
    return y < at(lowest, clamp(x, left, right)) + 0.8 * off ? 1 : 0;
  }), 1);
}
/** Where the bite in a shoulder is, for whoever has it covered: a hole in the cloth with a ragged dark edge, and skin in it. */
const TORN: ReadonlySet<string> = new Set(['f/dead-wound-04', 'm/dead-wound-04']);
function tornOpen({ colour, alpha }: Sheet, picture: Picture, master: Master): Sheet {
  const bite = keepPatches(grow(planeOf((i) => (at(alpha, i) > 0.3 && yellowness(picture, i) < 0.33 ? 1 : 0)), 5), ({ pixels }) => pixels.length > 1500);
  // Farther out in some places than in others, in sharp points.
  const reach = blur(bite, 9, 2);
  const jag = (x: number, y: number): number => 0.16 * Math.abs(((x + 0.6 * y) / 13) % 2 - 1) + 0.12 * Math.abs(((y - 0.4 * x + 4000) / 9) % 2 - 1);
  const bare = blur(grow(planeOf((i) => (at(master.skin, i) > 0.5 && warmth(picture, i) > 0.3 ? 1 : 0)), -3), 1);
  const body = grow(planeOf((i) => (at(master.alpha, i) > 0.97 ? 1 : 0)), -5);
  const open = planeOf((i, x, y) => (at(reach, i) > 0.12 + jag(x, y) && at(body, i) > 0.5 ? 1 : 0));
  const whole = fillHoles(keepPatches(open, ({ pixels }) => pixels.length > 1500), ({ pixels }) => pixels.length < 800);
  const inner = blur(whole, 1);
  const outer = blur(grow(whole, 3), 1);
  const out = Float32Array.from(colour);
  for (let i = 0; i < PIXELS; i++) for (let k = 0; k < 3; k++) {
    // Where the vest was, plain skin goes on.
    const skin = at(bare, i) * at(picture, 3 * i + k) + (1 - at(bare, i)) * 0.95 * (DRAWN_SKIN[master.sex][k] ?? 0);
    out[3 * i + k] = at(inner, i) * skin + (1 - at(inner, i)) * at(EDGE, k);
  }
  return { colour: out, alpha: outer, paint: paintMap((i) => [at(inner, i) * (1 - at(bare, i) * bloody(picture, i)), 0, 0]) };
}
const EDGE = [44, 32, 30];

let lastBox: { of: Box; plane: Plane } | undefined;
const boxOf = (box: Box): Plane => (lastBox?.of === box ? lastBox : (lastBox = { of: box, plane: boxes([box]) })).plane;

