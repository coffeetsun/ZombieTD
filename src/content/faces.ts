import { type Colour, colourOf } from '../core/colour.ts';

/**
 * The drawn parts of a face, by number: how many there are, which are what, and in which colours they are repainted.
 * Saves have these numbers, so a list only grows at its end and no number ever means another part. The pictures are in
 * `art/portraits/cut/`.
 */
export type Sex = 'f' | 'm';
export type FaceKind = 'eyes' | 'brows' | 'nose' | 'mouth' | 'hair' | 'beard' | 'clothes';
/** What a living face may have besides: 0 of each is usual. */
export type ExtraKind = 'wear' | 'ornament' | 'makeup' | 'mark';
/** Wounds of somebody alive, and what is wound around a head for them. */
export type HurtKind = 'hurt';
export type DeadKind = 'dead-eyes' | 'dead-mouth' | 'dead-wound' | 'dead-skin';
export type LivingKind = FaceKind | ExtraKind;
export type Kind = LivingKind | HurtKind | DeadKind;

/** How many of each kind are drawn. Their numbers begin at 1. */
export const COUNTS: Readonly<Record<Sex, Readonly<Record<Kind, number>>>> = {
  f: { eyes: 30, brows: 24, nose: 24, mouth: 30, hair: 40, beard: 0, clothes: 37, wear: 15, ornament: 8, makeup: 8, mark: 14, hurt: 4, 'dead-eyes': 6, 'dead-mouth': 6, 'dead-wound': 10, 'dead-skin': 4 },
  m: { eyes: 10, brows: 8, nose: 8, mouth: 10, hair: 14, beard: 8, clothes: 20, wear: 11, ornament: 2, makeup: 0, mark: 10, hurt: 3, 'dead-eyes': 6, 'dead-mouth': 6, 'dead-wound': 10, 'dead-skin': 4 },
};
/**
 * Where a list has more than chance may choose from. What came later is only put on as a thing: with one more to choose
 * from, everybody in a game that is kept would get another face.
 */
const BY_CHANCE: Readonly<Record<Sex, Readonly<Partial<Record<Kind, number>>>>> = { f: { clothes: 30, wear: 10 }, m: { clothes: 12, wear: 6 } };
export const byChance = (sex: Sex, kind: Kind): number => BY_CHANCE[sex][kind] ?? COUNTS[sex][kind];
export const FACE_KINDS: readonly FaceKind[] = ['eyes', 'brows', 'nose', 'mouth', 'hair', 'beard', 'clothes'];
export const EXTRA_KINDS: readonly ExtraKind[] = ['wear', 'ornament', 'makeup', 'mark'];
export const LIVING_KINDS: readonly LivingKind[] = [...FACE_KINDS, ...EXTRA_KINDS];
export const DEAD_KINDS: readonly DeadKind[] = ['dead-eyes', 'dead-mouth', 'dead-wound', 'dead-skin'];
export const KINDS: readonly Kind[] = [...LIVING_KINDS, 'hurt', ...DEAD_KINDS];

export const SKINS: readonly Colour[] = ['#f3d6c0', '#ecc6a6', '#dfb48c', '#cf9f76', '#b8835a', '#9c6a45', '#80543a', '#684430'].map(colourOf);
export const HAIRS: readonly Colour[] = ['#2f2c30', '#40322d', '#5e4231', '#83603f', '#80432c', '#b8935a', '#d9c08d', '#8c8b8d', '#cfccc6', '#5b2f3c'].map(colourOf);
export const EYES: readonly Colour[] = ['#4b3226', '#74502f', '#8f7434', '#5d7a48', '#6b7f8a', '#3f7fb5'].map(colourOf);
export const HATS: readonly Colour[] = ['#3b4048', '#5c5f45', '#7a3b35', '#3f546b', '#9a8f7c', '#5f8fc0', '#e0ac34'].map(colourOf);
/** So many of them come by chance. The others are those of helmets. */
export const ANY_HATS = 5;
/** The middle ones come up more often. */
export const ANY_SKINS = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 7];
/** Dyed hair is dyed; the brows with it are not. */
export const DYED = 9;
/** Skins from this one on go with dark hair and brown eyes, unless the hair is grey or dyed. */
export const DARK_SKIN = 5;
export const DARK_HAIRS = [0, 0, 0, 0, 1, 1, 1, 2, 7, 8, 9];
export const ANY_HAIRS = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 5, 6, 7, 8, 9];
export const DARK_EYES = [0, 0, 0, 1, 1];
export const ANY_EYES = [0, 0, 0, 1, 1, 1, 2, 3, 4, 5];

export const nameOf = (sex: Sex, kind: Kind, n: number): string => `${sex}/${kind}-${String(n).padStart(2, '0')}`;

/** The file of the build that a part is in, by its name: `f-eyes` for `f/eyes-01`. */
export const packName = (name: string): string => name.replace(/^([fm])\/([a-z]+(?:-[a-z]+)?).*$/, '$1-$2');

/** How often each number of a kind comes up, for those that not everybody has. What is not named comes up once. */
export type Odds = Readonly<Record<number, number>>;
export interface Extra { readonly share: number; readonly odds: Odds }
export const EXTRAS: Readonly<Record<Sex, Readonly<Record<ExtraKind, Extra>>>> = {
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
export const PUSHED_UP: ReadonlySet<string> = new Set(['f/wear-06']);
export const MASKS: ReadonlySet<string> = new Set(['f/wear-07', 'f/wear-08', 'f/wear-10', 'm/wear-04', 'm/wear-05']);
/** Lines of somebody in their fifties or sixties. Their hair is grey more often. */
export const LINED: ReadonlySet<string> = new Set(['f/mark-12', 'f/mark-13', 'm/mark-09', 'm/mark-10']);
export const GREYING = [7, 7, 7, 8, 8];

/** Where on somebody each wound is (the same for women and men). Two wounds are never in one place. */
export const PLACES: Readonly<Record<number, string>> = { 1: 'neck', 2: 'cheek', 3: 'forehead', 4: 'shoulder', 5: 'cheek', 6: 'ear', 7: 'all over', 8: 'forehead', 9: 'chest', 10: 'neck' };
/** Make-up that is still seen on the dead: dark shadow around the eyes, and what has run. */
export const LAST: ReadonlySet<number> = new Set([2, 5]);

/** The clothes with which a part around the neck or on the chest is seen: measured, and looked at. */
const WITH_CHAIN = [1, 4, 7, 8, 10, 11, 12, 13, 14, 15, 17, 18, 20, 25, 31];
const HIGH_NECKS = [6, 19, 23, 28, 35];
const womensBut = (...these: readonly number[]): readonly number[] => Array.from({ length: COUNTS.f.clothes }, (_, i) => i + 1).filter((n) => !these.includes(n));
export const SHOWN: Readonly<Record<string, readonly number[]>> = {
  'f/ornament-05': WITH_CHAIN, 'f/ornament-06': WITH_CHAIN, 'f/ornament-07': womensBut(...HIGH_NECKS), 'f/ornament-08': [11, 12, 15, 18, 20, 25],
  'm/ornament-02': [3, 4, 6, 7, 8, 12],
  'f/dead-wound-01': womensBut(...HIGH_NECKS, 37), 'm/dead-wound-01': [1, 2, 3, 4, 6, 7, 8, 9, 10, 12, 13, 15, 16, 18, 20],
  'f/dead-wound-09': [1, 4, 5, 7, 8, 10, 11, 12, 13, 15, 17, 18, 20, 21, 22, 25, 30, 31], 'm/dead-wound-09': [1, 4, 6, 7, 9, 12, 13, 15, 18, 20],
  'f/dead-wound-10': womensBut(...HIGH_NECKS, 2, 16, 24, 29, 32, 34, 36, 37), 'm/dead-wound-10': [1, 2, 3, 4, 6, 7, 8, 9, 10, 12, 13, 15, 16, 18, 20],
};
/** Clothes without sleeves. With any other a bite in the shoulder is seen through a hole in them. */
export const SLEEVELESS: Readonly<Record<Sex, readonly number[]>> = { f: [20, 21, 32], m: [] };
export const SHOULDER = 4;

/** Make-up of the lips is drawn with the mouth, so it stands in its place. */
export const LIPSTICK: ReadonlySet<string> = new Set(['f/makeup-06', 'f/makeup-08']);
/** Scars through a brow: they lie over it. All other marks lie under. */
export const OVER_BROWS: ReadonlySet<string> = new Set(['f/mark-05', 'm/mark-03']);
/** Wounds that go on over cloth and brows. The others are on skin, and clothes hide them. */
export const OVER_ALL: ReadonlySet<number> = new Set([2, 3, 5, 6, 7, 8]);
export const OVER_HAIR = PUSHED_UP;
/** Worn over the whole face, and its straps over the hair. */
export const FULL_MASKS: ReadonlySet<string> = new Set(['f/wear-14', 'm/wear-10']);
/** Wound around the head: over the hair, and under a hat. */
export const BANDS: ReadonlySet<string> = new Set(['f/hurt-03', 'f/hurt-04', 'm/hurt-03']);

/** Around the neck: cloth lies over it. */
export const HUNG: ReadonlySet<string> = new Set(['f/ornament-05', 'f/ornament-06', 'f/ornament-07', 'f/ornament-08', 'm/ornament-02']);

