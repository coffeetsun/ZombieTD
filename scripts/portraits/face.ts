import { blend, colourOf, shade, type Colour } from '../../src/core/colour.ts';
import type { Rng } from '../../src/core/rng.ts';

/** What a drawn face is made of, how one is chosen from a seed, and how its colours are changed. No pictures here. */
export type Sex = 'f' | 'm';
export type FaceKind = 'eyes' | 'brows' | 'nose' | 'mouth' | 'hair' | 'beard' | 'clothes';
/** What a living face may have besides: 0 of each is usual. */
export type ExtraKind = 'wear' | 'ornament' | 'makeup' | 'mark';
export type DeadKind = 'dead-eyes' | 'dead-mouth' | 'dead-wound' | 'dead-skin';
export type LivingKind = FaceKind | ExtraKind;
export type Kind = LivingKind | DeadKind;

/** How many of each kind are drawn. Their numbers begin at 1. */
export const COUNTS: Readonly<Record<Sex, Readonly<Record<Kind, number>>>> = {
  f: { eyes: 30, brows: 24, nose: 24, mouth: 30, hair: 40, beard: 0, clothes: 30, wear: 10, ornament: 8, makeup: 8, mark: 14, 'dead-eyes': 6, 'dead-mouth': 6, 'dead-wound': 10, 'dead-skin': 4 },
  m: { eyes: 10, brows: 8, nose: 8, mouth: 10, hair: 14, beard: 8, clothes: 12, wear: 6, ornament: 2, makeup: 0, mark: 10, 'dead-eyes': 6, 'dead-mouth': 6, 'dead-wound': 10, 'dead-skin': 4 },
};
export const FACE_KINDS: readonly FaceKind[] = ['eyes', 'brows', 'nose', 'mouth', 'hair', 'beard', 'clothes'];
export const EXTRA_KINDS: readonly ExtraKind[] = ['wear', 'ornament', 'makeup', 'mark'];
export const LIVING_KINDS: readonly LivingKind[] = [...FACE_KINDS, ...EXTRA_KINDS];
export const DEAD_KINDS: readonly DeadKind[] = ['dead-eyes', 'dead-mouth', 'dead-wound', 'dead-skin'];
export const KINDS: readonly Kind[] = [...LIVING_KINDS, ...DEAD_KINDS];

export interface Tones { readonly skin: number; readonly hair: number; readonly eyes: number; readonly hat: number }
/** What became of somebody: these eyes and this mouth in place of their own, and the rest over them. */
export interface Dead { readonly eyes: number; readonly mouth: number; readonly skin: number; readonly wounds: readonly number[] }
/** The number of each part; 0 is none (a man with no beard). */
export interface Face { readonly sex: Sex; readonly parts: Readonly<Record<LivingKind, number>>; readonly tones: Tones; readonly dead?: Dead }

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

/** How often each number of a kind comes up, for those that not everybody has. What is not named comes up once. */
type Odds = Readonly<Record<number, number>>;
interface Extra { readonly share: number; readonly odds: Odds }
const EXTRAS: Readonly<Record<Sex, Readonly<Record<ExtraKind, Extra>>>> = {
  f: {
    // Glasses are common, masks less so, an eye patch is rare.
    wear: { share: 0.32, odds: { 1: 6, 2: 6, 3: 4, 4: 5, 5: 1, 6: 3, 7: 3, 8: 2, 9: 1, 10: 2 } },
    ornament: { share: 0.4, odds: { 1: 4, 2: 4, 3: 2, 4: 2, 5: 3, 6: 2, 7: 2, 8: 2 } },
    makeup: { share: 0.4, odds: { 1: 5, 2: 2, 3: 4, 4: 3, 5: 1, 6: 4, 7: 4, 8: 2 } },
    mark: { share: 0.45, odds: { 1: 5, 2: 2, 3: 4, 4: 4, 5: 2, 6: 1, 7: 2, 8: 1, 9: 1, 10: 1, 11: 3, 12: 5, 13: 3, 14: 1 } },
  },
  m: {
    wear: { share: 0.28, odds: { 1: 6, 2: 5, 3: 1, 4: 3, 5: 2, 6: 1 } },
    ornament: { share: 0.22, odds: { 1: 1, 2: 1 } },
    makeup: { share: 0, odds: {} },
    mark: { share: 0.5, odds: { 1: 4, 2: 4, 3: 2, 4: 1, 5: 2, 6: 1, 7: 1, 8: 3, 9: 5, 10: 3 } },
  },
};
/** Hair with a hat or a scarf in it: nothing is pushed up into that. */
export const HATTED: ReadonlySet<string> = new Set(['f/hair-19', 'f/hair-33', 'f/hair-34', 'f/hair-35', 'm/hair-14']);
const PUSHED_UP: ReadonlySet<string> = new Set(['f/wear-06']);
const MASKS: ReadonlySet<string> = new Set(['f/wear-07', 'f/wear-08', 'f/wear-10', 'm/wear-04', 'm/wear-05']);
/** Lines of somebody in their fifties or sixties. Their hair is grey more often. */
const LINED: ReadonlySet<string> = new Set(['f/mark-12', 'f/mark-13', 'm/mark-09', 'm/mark-10']);
const GREYING = [7, 7, 7, 8, 8];

const numbers = (sex: Sex, kind: Kind, without: ReadonlySet<string>): number[] =>
  Array.from({ length: COUNTS[sex][kind] }, (_, i) => i + 1).filter((n) => !without.has(nameOf(sex, kind, n)));

/** Any living face, from a seeded stream. Parts in `without` (named as `nameOf` does) are never taken. */
export function pickFace(sex: Sex, rng: Rng, without: ReadonlySet<string> = new Set()): Face {
  const part = (kind: FaceKind): number => {
    const all = numbers(sex, kind, without);
    // Every kind has a stream of its own, so that one part more changes no other choice.
    return all.length === 0 ? 0 : rng.fork(kind).pick(all);
  };
  const beard = rng.fork('bearded').next() < 0.55 ? part('beard') : 0;
  const skin = rng.fork('skin').pick(ANY_SKINS);
  const [hair, clothes] = [part('hair'), part('clothes')];
  const extra = (kind: ExtraKind): number => {
    const { share, odds } = EXTRAS[sex][kind];
    if (rng.fork('has', kind).next() >= share) return 0;
    const all = numbers(sex, kind, without).filter((n) => {
      const name = nameOf(sex, kind, n);
      return !(PUSHED_UP.has(name) && HATTED.has(nameOf(sex, 'hair', hair))) && isBare(clothes, name);
    }).flatMap((n) => Array.from({ length: odds[n] ?? 1 }, () => n));
    return all.length === 0 ? 0 : rng.fork(kind).pick(all);
  };
  const mark = extra('mark');
  const usual = rng.fork('hair colour').pick(skin >= DARK_SKIN ? DARK_HAIRS : ANY_HAIRS);
  const grey = LINED.has(nameOf(sex, 'mark', mark)) && rng.fork('greying').next() < 0.6;
  return {
    sex,
    parts: {
      eyes: part('eyes'), brows: part('brows'), nose: part('nose'), mouth: part('mouth'), hair, beard, clothes,
      wear: extra('wear'), ornament: extra('ornament'), makeup: extra('makeup'), mark,
    },
    tones: {
      skin,
      hair: grey ? rng.fork('grey').pick(GREYING) : usual,
      eyes: rng.fork('eye colour').pick(skin >= DARK_SKIN ? DARK_EYES : ANY_EYES),
      hat: rng.fork('hat colour').int(0, HATS.length - 1),
    },
  };
}

/** The same person dead: their own face, hair and clothes, with the dead's eyes, mouth and skin, and a wound or two. */
export function makeDead(face: Face, rng: Rng, without: ReadonlySet<string> = new Set()): Face {
  const { sex, parts } = face;
  const one = (kind: DeadKind): number => {
    const all = numbers(sex, kind, without);
    return all.length === 0 ? 0 : rng.fork(kind).pick(all);
  };
  const wounds: number[] = [];
  const many = rng.fork('wounds').next() < 0.4 ? 2 : 1;
  for (let k = 0; k < many; k++) {
    const all = numbers(sex, 'dead-wound', without).filter((n) => isBare(parts.clothes, nameOf(sex, 'dead-wound', n))
      && wounds.every((other) => other !== n && PLACES[n] !== PLACES[other]));
    if (all.length > 0) wounds.push(rng.fork('dead-wound', k).pick(all));
  }
  // A mask is lost, so that the mouth is seen; glasses are lost more often than not. Fine make-up does not last either.
  const wear = MASKS.has(nameOf(sex, 'wear', parts.wear)) || rng.fork('keeps').next() < 0.6 ? 0 : parts.wear;
  const makeup = LAST.has(parts.makeup) ? parts.makeup : 0;
  return { ...face, parts: { ...parts, wear, makeup }, dead: { eyes: one('dead-eyes'), mouth: one('dead-mouth'), skin: one('dead-skin'), wounds: wounds.sort((a, b) => a - b) } };
}
/** Where on somebody each wound is (the same for women and men). Two wounds are never in one place. */
const PLACES: Readonly<Record<number, string>> = { 1: 'neck', 2: 'cheek', 3: 'forehead', 4: 'shoulder', 5: 'cheek', 6: 'ear', 7: 'all over', 8: 'forehead', 9: 'chest', 10: 'neck' };
/** Make-up that is still seen on the dead: dark shadow around the eyes, and what has run. */
const LAST: ReadonlySet<number> = new Set([2, 5]);

/** Whether the clothes leave open where a part goes. Parts that are not in the list go on the face, or on any clothes. */
export const isBare = (clothes: number, name: string): boolean => SHOWN[name]?.includes(clothes) ?? true;
/** The clothes with which a part around the neck or on the chest is seen: measured, and looked at. */
const WITH_CHAIN = [1, 4, 7, 8, 10, 11, 12, 13, 14, 15, 17, 18, 20, 25];
const HIGH_NECKS = [6, 19, 23, 28];
const womensBut = (...these: readonly number[]): readonly number[] => Array.from({ length: COUNTS.f.clothes }, (_, i) => i + 1).filter((n) => !these.includes(n));
const SHOWN: Readonly<Record<string, readonly number[]>> = {
  'f/ornament-05': WITH_CHAIN, 'f/ornament-06': WITH_CHAIN, 'f/ornament-07': womensBut(...HIGH_NECKS), 'f/ornament-08': [11, 12, 15, 18, 20, 25],
  'm/ornament-02': [3, 4, 6, 7, 8, 12],
  'f/dead-wound-01': womensBut(...HIGH_NECKS), 'm/dead-wound-01': [1, 2, 3, 4, 6, 7, 8, 9, 10, 12],
  'f/dead-wound-09': [1, 4, 5, 7, 8, 10, 11, 12, 13, 15, 17, 18, 20, 21, 22, 25, 30], 'm/dead-wound-09': [1, 4, 6, 7, 9, 12],
  'f/dead-wound-10': womensBut(...HIGH_NECKS, 2, 16, 24, 29), 'm/dead-wound-10': [1, 2, 3, 4, 6, 7, 8, 9, 10, 12],
};
/** Clothes without sleeves. With any other a bite in the shoulder is seen through a hole in them. */
const SLEEVELESS: Readonly<Record<Sex, readonly number[]>> = { f: [20, 21], m: [] };
const SHOULDER = 4;

/** One picture to be laid on: a file, how it is repainted, and on what. */
export interface Laid { readonly layer: Layer; readonly name: string; readonly on: 'all' | 'skin' }
/** `back` is hair that hangs behind the neck. */
export type Layer = Kind | 'head' | 'back';
/** Make-up of the lips is drawn with the mouth, so it stands in its place. */
const LIPSTICK: ReadonlySet<string> = new Set(['f/makeup-06', 'f/makeup-08']);
/** Scars through a brow: they lie over it. All other marks lie under. */
const OVER_BROWS: ReadonlySet<string> = new Set(['f/mark-05', 'm/mark-03']);
/** Wounds that go on over cloth and brows. The others are on skin, and clothes hide them. */
const OVER_ALL: ReadonlySet<number> = new Set([2, 3, 5, 6, 7, 8]);
const OVER_HAIR = PUSHED_UP;

/** What a face is made of, from the back to the front. */
export function layersOf(face: Face): readonly Laid[] {
  const { sex, parts, dead } = face;
  const out: Laid[] = [];
  const add = (layer: Layer, n: number, on: 'all' | 'skin' = 'all'): void => {
    if (n > 0) out.push({ layer, name: layer === 'back' ? `${nameOf(sex, 'hair', n)}.back` : layer === 'head' ? `${sex}/head` : nameOf(sex, layer, n), on });
  };
  const [makeup, mark, wear] = [nameOf(sex, 'makeup', parts.makeup), nameOf(sex, 'mark', parts.mark), nameOf(sex, 'wear', parts.wear)];
  add('back', parts.hair);
  add('head', 1);
  // Clothes have the skin below the neck, so what lies on skin comes after them.
  add('clothes', parts.clothes);
  if (dead) add('dead-eyes', dead.eyes); else add('eyes', parts.eyes);
  add('nose', parts.nose);
  if (dead) add('dead-mouth', dead.mouth); else if (LIPSTICK.has(makeup)) add('makeup', parts.makeup); else add('mouth', parts.mouth);
  if (dead) add('dead-skin', dead.skin, 'skin');
  if (!OVER_BROWS.has(mark)) add('mark', parts.mark, 'skin');
  if (!LIPSTICK.has(makeup)) add('makeup', parts.makeup, 'skin');
  add('brows', parts.brows);
  if (OVER_BROWS.has(mark)) add('mark', parts.mark);
  for (const n of dead?.wounds ?? []) {
    if (n === SHOULDER && !SLEEVELESS[sex].includes(parts.clothes)) out.push({ layer: 'dead-wound', name: `${nameOf(sex, 'dead-wound', n)}.torn`, on: 'all' });
    else add('dead-wound', n, OVER_ALL.has(n) ? 'all' : 'skin');
  }
  add('beard', parts.beard);
  add('ornament', parts.ornament, HUNG.has(nameOf(sex, 'ornament', parts.ornament)) ? 'skin' : 'all');
  if (!OVER_HAIR.has(wear)) add('wear', parts.wear);
  add('hair', parts.hair);
  if (OVER_HAIR.has(wear)) add('wear', parts.wear);
  return out;
}
/** Around the neck: cloth lies over it. */
const HUNG: ReadonlySet<string> = new Set(['f/ornament-05', 'f/ornament-06', 'f/ornament-07', 'f/ornament-08', 'm/ornament-02']);

/** The colours the masters were drawn in. */
export const DRAWN_SKIN: Readonly<Record<Sex, Colour>> = { f: [221, 177, 145], m: [235, 199, 168] };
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

/** The skin of the dead: most of its warmth is gone, and some of its light. */
export function deadSkin(tone: Colour): Colour {
  const light = luma(...tone);
  return shade(blend(tone, [light * 0.98, light, light * 0.93], 0.62), 0.84);
}

/** How a spot of a layer looks in other tones. `skin`, `hair` and `other` are its shares; what is left keeps its colour. */
export function repaint(layer: Layer, sex: Sex, tones: Tones, rgb: Colour, skin: number, hair: number, other: number, dead = false): Colour {
  const light = luma(...rgb);
  const drawn = DRAWN_SKIN[sex];
  const own = SKINS[tones.skin] as Colour;
  const tone = dead ? deadSkin(own) : own;
  const hairTone = HAIRS[layer === 'brows' && tones.hair === DYED ? 1 : tones.hair] as Colour;
  let out: [number, number, number] = [0, 0, 0];
  const add = (c: readonly [number, number, number], share: number): void => { out = [out[0] + c[0] * share, out[1] + c[1] * share, out[2] + c[2] * share]; };
  const kept = Math.max(0, 1 - skin - hair - other);
  if (kept > 0) add(rgb, kept);
  if (skin > 0) add([rgb[0] * tone[0] / drawn[0], rgb[1] * tone[1] / drawn[1], rgb[2] * tone[2] / drawn[2]], skin);
  if (hair > 0) add(layer === 'brows' ? shade(blend(hairTone, [52, 34, 28], 0.5), 0.45 + 0.55 * Math.min(1.15, light / BROW_LIGHT)) : dye(hairTone, light, HAIR_LIGHT), hair);
  if (other > 0) add(layer === 'eyes' || layer === 'dead-eyes' ? shade(EYES[tones.eyes] as Colour, light / IRIS_LIGHT) : dye(HATS[tones.hat] as Colour, light, HAIR_LIGHT), other);
  return [Math.min(255, out[0]), Math.min(255, out[1]), Math.min(255, out[2])];
}
