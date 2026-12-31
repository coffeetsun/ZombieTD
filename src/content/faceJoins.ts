import type { Sex } from './faces.ts';
import type { ThingId } from './things.ts';
import { CLOTH_COLOURS, type TOPS } from './looks.ts';

/**
 * What joins a drawn face to the rest of a person: to the skin, hair and eyes of the pixel person, to what is worn, to
 * wounds of the head, and to how somebody died. Where nothing drawn fits, nothing is here, the portrait shows nothing,
 * and `docs/portraits/worn-brief.md` asks for a picture. No part is ever drawn by code.
 */

/** Parts that nobody has: judged by eye, and `scripts/portraits/poor.ts` says why. */
export const LEFT_OUT: ReadonlySet<string> = new Set(['f/eyes-22']);
/** What passes: bruises, plasters and dirt. Nobody is made with these, but one of the dead may have had them. */
export const PASSING: ReadonlySet<string> = new Set(['f/mark-08', 'f/mark-09', 'f/mark-10', 'f/mark-11', 'm/mark-06', 'm/mark-07', 'm/mark-08']);

/** For each tone of the pixel person the drawn one, and the other way round. Two agree when either table says so. */
interface Join { readonly drawn: readonly number[]; readonly pixel: readonly number[] }
/** `SKINS`, by how light they are, eight and eight. */
export const SKIN_JOIN: Join = { drawn: [2, 1, 3, 4, 5, 6, 0, 7], pixel: [6, 1, 0, 2, 3, 4, 5, 7] };
/** `HAIR_COLOURS`, nearest to nearest. Dyed blue and wine are each other's; the lightest blond is the white of the old. */
export const HAIR_JOIN: Join = { drawn: [1, 0, 2, 3, 5, 7, 4, 9, 6, 4], pixel: [1, 0, 2, 3, 6, 4, 8, 5, 8, 7] };
/** The lightest hair of the pixel person, and what it is on somebody old. */
export const WHITE = { pixel: 8, drawn: 8 } as const;
export const EYE_JOIN: Join = { drawn: [0, 1, 2, 5, 3, 4], pixel: [0, 1, 2, 4, 5, 3] };

/** Roughly how much hair somebody has, which a portrait and a pixel person have in common. `covered` is hair under a hat that is worn: nobody chooses it. */
export const HAIR_CLASSES = ['none', 'short', 'middle', 'long', 'tied', 'covered'] as const;
export type HairClass = (typeof HAIR_CLASSES)[number];
const [N, S, M, L, T, C] = HAIR_CLASSES;
/** Of the drawn hair, by its number from 1. */
export const DRAWN_HAIR: Readonly<Record<Sex, readonly HairClass[]>> = {
  f: [S, S, M, T, L, M, M, T, T, T, T, T, L, M, S, S, M, L, T, M, M, S, L, M, L, T, T, S, L, M, M, S, C, C, T, T, S, L, T, M],
  m: [S, S, L, T, N, S, S, S, S, N, S, M, T, C],
};
/** Of `HAIRS` of the pixel person, by its place. */
export const PIXEL_HAIR: Readonly<Record<Sex, readonly HairClass[]>> = {
  f: [L, M, T, S, T, T, L, S, T, M, T, M, T, L, L, L, T, S],
  m: [S, S, S, S, M, S, N, N, S, S, S, L, T, M, S],
};

/** Marks of the pixel person that a drawn part goes with: choosing the part sets the mark. */
export const EARRINGS: Readonly<Record<Sex, readonly number[]>> = { f: [1, 2, 3, 4], m: [1] };
export const SCARS: Readonly<Record<Sex, readonly number[]>> = { f: [5, 6, 7, 14], m: [3, 4, 5] };

/** Drawn glasses, of which somebody has one pair in mind for when they wear any, and the patch that is no thing of the game. */
export const FRAMES: Readonly<Record<Sex, readonly number[]>> = { f: [1, 2, 3, 4, 5], m: [1, 2, 3] };
export const PATCH: Readonly<Record<Sex, number>> = { f: 9, m: 6 };

/** Hair with the hat on it, `tone` a place in `HATS` near the colour that the pixel person's has. `for` says with which hair it can be shown, and all when left out. */
export interface Hat { readonly hair: number; readonly tone: number; readonly for?: readonly HairClass[] }
/**
 * What is drawn of a thing on a head: hair with a hat, or a part of `wear`: before the eyes, over the mouth, or on the
 * head, where `tone` is its place in `HATS`. With both a hat and a `head`, the second is for hair that the first is not for.
 */
export interface WornPart { readonly hat?: Hat; readonly wear?: number; readonly mask?: number; readonly head?: number; readonly tone?: number }
export const WORN_PARTS: Readonly<Record<Sex, Readonly<Partial<Record<ThingId, WornPart>>>>> = {
  f: {
    // One cap has a long tail of hair through its back, the other sits on any other hair.
    cap: { hat: { hair: 33, tone: 1, for: [L, T] }, head: 11, tone: 1 },
    'bike-helmet': { head: 12, tone: 5 },
    'hard-hat': { head: 13, tone: 6 },
    'gas-mask': { mask: 14 },
    'woolly-hat': { hat: { hair: 34, tone: 2 } },
    sunglasses: { wear: 15 },
    'dust-mask': { mask: 7 },
  },
  m: {
    'woolly-hat': { hat: { hair: 14, tone: 2 } }, 'dust-mask': { mask: 4 },
    'motorcycle-helmet': { head: 7 }, 'bike-helmet': { head: 8, tone: 5 }, 'hard-hat': { head: 9, tone: 6 }, 'gas-mask': { mask: 10 }, sunglasses: { wear: 11 },
  },
};
/** Things that somebody can have on their head and of which there is no picture for one sex: the image agent did not get them right. */
export const NO_PICTURE: Readonly<Record<Sex, readonly ThingId[]>> = { f: ['motorcycle-helmet'], m: ['cap'] };
/**
 * Drawn clothes for a garment. The first of a list that has the garment's colour among `colours` is taken as it is
 * drawn; else the last, whose cloth is dyed when `light` says how light it is drawn. Colours are places in `CLOTH_COLOURS`.
 */
export interface Cut { readonly n: number; readonly colours?: readonly number[]; readonly light?: number }
type Style = (typeof TOPS)[number];
const place = (hex: (typeof CLOTH_COLOURS)[number]): number => CLOTH_COLOURS.indexOf(hex);
const [RUST, NAVY, OLIVE, WINE, GREY, BEIGE, BLACK, YELLOW, WHITE_CLOTH, PALE] = (['#a95a24', '#303c5a', '#465636', '#7a2f35', '#565a63', '#b9ae97', '#2c2c33', '#d3a03f', '#dfe0dc', '#86a9c2'] as const).map(place) as [number, number, number, number, number, number, number, number, number, number];
/** As it was first. The wounds of the dead were chosen by these clothes, so this table stays; `CUTS_NOW` is what is seen. */
export const CUTS: Readonly<Record<Sex, Readonly<Record<Style, readonly Cut[]>>>> = {
  f: {
    jacket: [{ n: 1, colours: [OLIVE] }, { n: 8, colours: [BLACK] }, { n: 7, colours: [PALE] }, { n: 19, light: 175 }],
    hoodie: [{ n: 2, light: 176 }],
    tee: [{ n: 4, colours: [BLACK, GREY] }, { n: 12, light: 186 }],
    coat: [{ n: 16, colours: [OLIVE] }, { n: 15, colours: [YELLOW] }, { n: 23, colours: [NAVY, BLACK] }, { n: 9, light: 184 }],
    shirt: [{ n: 10, colours: [WINE, RUST] }, { n: 3, light: 235 }],
    vest: [{ n: 24 }],
    uniform: [{ n: 14, colours: [NAVY, BLACK] }, { n: 13, colours: [WHITE_CLOTH] }, { n: 12, light: 186 }],
    overall: [{ n: 21 }],
    sweater: [{ n: 6, colours: [BLACK] }, { n: 5, light: 225 }],
    blouse: [{ n: 29, colours: [NAVY] }, { n: 3, light: 235 }],
  },
  m: {
    jacket: [{ n: 1, colours: [OLIVE] }, { n: 7, colours: [BLACK] }, { n: 10, light: 95 }],
    hoodie: [{ n: 2, light: 160 }],
    tee: [{ n: 4, colours: [BLACK, GREY, NAVY] }, { n: 12, light: 215 }],
    coat: [{ n: 11, colours: [NAVY, BLACK, GREY] }, { n: 1, colours: [OLIVE] }, { n: 11 }],
    shirt: [{ n: 6, colours: [WINE, RUST] }, { n: 3, light: 235 }],
    // Orange with bright bands, or a dark jacket over a shirt.
    vest: [{ n: 9, colours: [RUST, YELLOW] }, { n: 5 }],
    uniform: [{ n: 8, colours: [NAVY, BLACK] }, { n: 3, light: 235 }],
    overall: [{ n: 10, light: 95 }],
    sweater: [{ n: 4, colours: [BLACK] }, { n: 2, light: 160 }],
    blouse: [{ n: 3, light: 235 }],
  },
};
/** The styles for which better clothes were drawn since, in one light cloth that dyes well. */
export const CUTS_NOW: Readonly<Record<Sex, Readonly<Partial<Record<Style, readonly Cut[]>>>>> = {
  f: {
    tee: [{ n: 4, colours: [BLACK, GREY] }, { n: 31, light: 201 }],
    coat: [{ n: 16, colours: [OLIVE] }, { n: 15, colours: [YELLOW] }, { n: 23, colours: [NAVY, BLACK] }, { n: 9, colours: [BEIGE] }, { n: 35, light: 187 }],
    vest: [{ n: 24, colours: [BLACK] }, { n: 32, light: 187 }],
    overall: [{ n: 33, light: 185 }],
  },
  m: {
    tee: [{ n: 4, colours: [BLACK, GREY, NAVY] }, { n: 13, light: 206 }],
    coat: [{ n: 11, colours: [NAVY, BLACK, GREY] }, { n: 1, colours: [OLIVE] }, { n: 17, light: 198 }],
    // Orange with bright bands is what works wear.
    vest: [{ n: 9, colours: [RUST, YELLOW] }, { n: 14, light: 196 }],
    overall: [{ n: 15, light: 201 }],
    sweater: [{ n: 20, light: 201 }],
  },
};
/** Garments that are known by more than their cut. */
export const CUT_OF: Readonly<Record<Sex, Readonly<Partial<Record<ThingId, Cut>>>>> = {
  f: { 'leather-jacket': { n: 8 }, raincoat: { n: 34, light: 195 }, 'police-vest': { n: 36 }, 'firefighter-jacket': { n: 37 } },
  m: { 'leather-jacket': { n: 7 }, raincoat: { n: 16, light: 213 }, 'police-vest': { n: 18 }, 'firefighter-jacket': { n: 19 } },
};

/** How a wound of the head is just now, for its picture. */
export const DRESSINGS = ['open', 'bandage', 'rag', 'sewn'] as const;
export type Dressing = (typeof DRESSINGS)[number];
export interface HurtPart { readonly kind: 'mark' | 'dead-wound' | 'hurt'; readonly n: number }
type OfBoth = Readonly<Record<Sex, HurtPart>>;
const PLASTER: OfBoth = { f: { kind: 'mark', n: 9 }, m: { kind: 'mark', n: 7 } };
const BRUISE: OfBoth = { f: { kind: 'mark', n: 8 }, m: { kind: 'mark', n: 6 } };
const cut = (n: number): OfBoth => ({ f: { kind: 'dead-wound', n }, m: { kind: 'dead-wound', n } });
const both = (f: number, m = f): OfBoth => ({ f: { kind: 'hurt', n: f }, m: { kind: 'hurt', n: m } });
const [BITE, STITCHES, RAG] = [both(1), both(2), both(3)];
/** There is none of a man: his is the rag. */
const BANDAGE = both(4, 3);
/** Which part shows a wound of the head. A plaster holds on what is shallow; a bite and a deep wound are bandaged around the head. */
export const HEAD_WOUNDS: Readonly<Record<'bruise' | 'scratch' | 'cut' | 'deep' | 'bite', Readonly<Partial<Record<Dressing, OfBoth>>>>> = {
  bruise: { open: BRUISE },
  scratch: { open: cut(5), bandage: PLASTER, rag: RAG },
  cut: { open: cut(2), bandage: PLASTER, rag: RAG },
  deep: { open: cut(3), bandage: BANDAGE, rag: RAG, sewn: STITCHES },
  bite: { open: BITE, bandage: BANDAGE, rag: RAG },
};

/** Wounds of the dead: whoever turned was bitten once, and whoever was put down was mostly struck on the head. */
export const [BITES, BLOWS] = [[1, 4, 6, 9], [2, 3, 5, 7, 8]] as const;
export const STRUCK = 0.7;
/** The eyes, mouth and skin of the dead for a player who was not torn apart: sunken eyes, cracked lips. */
export const WASTED = { eyes: 5, mouth: 4, skin: 4 } as const;
