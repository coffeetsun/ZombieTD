import { blend, colourOf, shade, type Colour } from '../../src/core/colour.ts';
import type { Rng } from '../../src/core/rng.ts';

/** What a drawn face is made of, how one is chosen from a seed, and how its colours are changed. No pictures here. */
export type Sex = 'f' | 'm';
export type Kind = 'eyes' | 'brows' | 'nose' | 'mouth' | 'hair' | 'beard' | 'clothes';

/** How many of each kind are drawn. Their numbers begin at 1. */
export const COUNTS: Readonly<Record<Sex, Readonly<Record<Kind, number>>>> = {
  f: { eyes: 30, brows: 24, nose: 24, mouth: 30, hair: 40, beard: 0, clothes: 30 },
  m: { eyes: 10, brows: 8, nose: 8, mouth: 10, hair: 14, beard: 8, clothes: 12 },
};
export const KINDS: readonly Kind[] = ['eyes', 'brows', 'nose', 'mouth', 'hair', 'beard', 'clothes'];

export type Layer = Kind | 'head' | 'back';
/** From the back to the front. `back` is hair behind the neck: clothes lie over it, and under the hair in front. */
export const ORDER: readonly Layer[] = ['back', 'head', 'clothes', 'eyes', 'nose', 'mouth', 'brows', 'beard', 'hair'];

export interface Tones { readonly skin: number; readonly hair: number; readonly eyes: number; readonly hat: number }
/** The number of each part; 0 is none (a man with no beard). */
export interface Face { readonly sex: Sex; readonly parts: Readonly<Record<Kind, number>>; readonly tones: Tones }

export const SKINS: readonly Colour[] = ['#f3d6c0', '#ecc6a6', '#dfb48c', '#cf9f76', '#b8835a', '#9c6a45', '#80543a', '#684430'].map(colourOf);
export const HAIRS: readonly Colour[] = ['#2f2c30', '#40322d', '#5e4231', '#83603f', '#80432c', '#b8935a', '#d9c08d', '#8c8b8d', '#cfccc6', '#5b2f3c'].map(colourOf);
export const EYES: readonly Colour[] = ['#4b3226', '#74502f', '#8f7434', '#5d7a48', '#6b7f8a', '#3f7fb5'].map(colourOf);
export const HATS: readonly Colour[] = ['#3b4048', '#5c5f45', '#7a3b35', '#3f546b', '#9a8f7c'].map(colourOf);
/** The middle ones come up more often. */
const ANY_SKINS = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 7];
/** Dyed hair is dyed; the brows with it are not. */
const DYED = 9;
/** Skins from this one on go with dark hair and brown eyes, unless the hair is grey or dyed. */
const DARK_SKIN = 5;
const DARK_HAIRS = [0, 0, 0, 0, 1, 1, 1, 2, 7, 8, 9];
const ANY_HAIRS = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 5, 6, 7, 8, 9];
const DARK_EYES = [0, 0, 0, 1, 1];
const ANY_EYES = [0, 0, 0, 1, 1, 1, 2, 3, 4, 5];

export const nameOf = (sex: Sex, kind: Kind, n: number): string => `${sex}/${kind}-${String(n).padStart(2, '0')}`;

/** Any face, from a seeded stream. Parts in `without` (named as `nameOf` does) are never taken. */
export function pickFace(sex: Sex, rng: Rng, without: ReadonlySet<string> = new Set()): Face {
  const part = (kind: Kind): number => {
    const all = Array.from({ length: COUNTS[sex][kind] }, (_, i) => i + 1).filter((n) => !without.has(nameOf(sex, kind, n)));
    // Every kind has a stream of its own, so that one part more changes no other choice.
    return all.length === 0 ? 0 : rng.fork(kind).pick(all);
  };
  const beard = rng.fork('bearded').next() < 0.55 ? part('beard') : 0;
  const skin = rng.fork('skin').pick(ANY_SKINS);
  return {
    sex,
    parts: { eyes: part('eyes'), brows: part('brows'), nose: part('nose'), mouth: part('mouth'), hair: part('hair'), beard, clothes: part('clothes') },
    tones: {
      skin,
      hair: rng.fork('hair colour').pick(skin >= DARK_SKIN ? DARK_HAIRS : ANY_HAIRS),
      eyes: rng.fork('eye colour').pick(skin >= DARK_SKIN ? DARK_EYES : ANY_EYES),
      hat: rng.fork('hat colour').int(0, HATS.length - 1),
    },
  };
}

/** The colours the masters were drawn in. */
const DRAWN_SKIN: Readonly<Record<Sex, Colour>> = { f: [221, 177, 145], m: [235, 199, 168] };
const HAIR_LIGHT = 186;
const BROW_LIGHT = 78;
const IRIS_LIGHT = 122;
const luma = (r: number, g: number, b: number): number => 0.3 * r + 0.59 * g + 0.11 * b;

/** From a line's near-black over the colour itself, where the drawing is as light as `usual`, to a shine. */
function dye(colour: Colour, light: number, usual: number): Colour {
  const v = light / usual;
  const line = blend(shade(colour, 0.2), [44, 28, 24], 0.4);
  if (v < 1) return blend(line, colour, Math.max(0, (v - 0.25) / 0.75) ** 1.15);
  return blend(colour, blend(colour, [255, 250, 240], 0.45), Math.min(1, (v - 1) / 0.3));
}

/** How a spot of a layer looks in other tones. `skin`, `hair` and `other` are its shares; what is left keeps its colour. */
export function repaint(layer: Layer, sex: Sex, tones: Tones, rgb: Colour, skin: number, hair: number, other: number): Colour {
  const light = luma(...rgb);
  const drawn = DRAWN_SKIN[sex];
  const tone = SKINS[tones.skin] as Colour;
  const hairTone = HAIRS[layer === 'brows' && tones.hair === DYED ? 1 : tones.hair] as Colour;
  let out: [number, number, number] = [0, 0, 0];
  const add = (c: readonly [number, number, number], share: number): void => { out = [out[0] + c[0] * share, out[1] + c[1] * share, out[2] + c[2] * share]; };
  const kept = Math.max(0, 1 - skin - hair - other);
  if (kept > 0) add(rgb, kept);
  if (skin > 0) add([rgb[0] * tone[0] / drawn[0], rgb[1] * tone[1] / drawn[1], rgb[2] * tone[2] / drawn[2]], skin);
  if (hair > 0) add(layer === 'brows' ? shade(blend(hairTone, [52, 34, 28], 0.5), 0.45 + 0.55 * Math.min(1.15, light / BROW_LIGHT)) : dye(hairTone, light, HAIR_LIGHT), hair);
  if (other > 0) add(layer === 'eyes' ? shade(EYES[tones.eyes] as Colour, light / IRIS_LIGHT) : dye(HATS[tones.hat] as Colour, light, HAIR_LIGHT), other);
  return [Math.min(255, out[0]), Math.min(255, out[1]), Math.min(255, out[2])];
}
