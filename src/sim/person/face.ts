import { z } from 'zod';
import {
  ANY_EYES, ANY_HAIRS, ANY_HATS, ANY_SKINS, BANDS, byChance, DARK_EYES, DARK_HAIRS, DARK_SKIN, EXTRAS, FULL_MASKS, GREYING, HATTED, HUNG, LAST, LINED, LIPSTICK, MASKS, nameOf, OVER_ALL, OVER_BROWS, OVER_HAIR,
  PLACES, PUSHED_UP, SHOULDER, SHOWN, SLEEVELESS, type DeadKind, type ExtraKind, type FaceKind, type Kind, type LivingKind, type Sex,
} from '../../content/faces.ts';
import type { HurtPart } from '../../content/faceJoins.ts';
import type { Rng } from '../../core/rng.ts';

/** What a drawn face is: which part of each kind, and its tones. How one is chosen from a seed, and in which order its parts lie. */
const Part = z.number().int().min(0);
/** A face as a save has it: only the player's is kept. Everybody else's follows from who they are. */
export const FaceSchema = z.object({
  sex: z.enum(['f', 'm']),
  parts: z.object({ eyes: Part, brows: Part, nose: Part, mouth: Part, hair: Part, beard: Part, clothes: Part, wear: Part, ornament: Part, makeup: Part, mark: Part }),
  tones: z.object({ skin: Part, hair: Part, eyes: Part, hat: Part }),
});
export interface Tones { readonly skin: number; readonly hair: number; readonly eyes: number; readonly hat: number; /** What the cloth is dyed with, a place in `CLOTH_COLOURS`, and how light it was drawn. Left out where it stays as it is. */ readonly cloth?: { readonly colour: number; readonly light: number } }
/** What became of somebody: these eyes and this mouth in place of their own, and the rest over them. */
export interface Dead { readonly eyes: number; readonly mouth: number; readonly skin: number; readonly wounds: readonly number[] }
/** The number of each part; 0 is none (a man with no beard). */
export interface Face {
  readonly sex: Sex;
  readonly parts: Readonly<Record<LivingKind, number>>;
  readonly tones: Tones;
  readonly dead?: Dead;
  /** Of one that is shown: a mask besides what is before the eyes, a hat or a helmet, and wounds with what covers them. The first two are parts of `wear`. */
  readonly mask?: number;
  readonly head?: number;
  readonly hurts?: readonly HurtPart[];
}

const numbers = (sex: Sex, kind: Kind, without: ReadonlySet<string>): number[] =>
  Array.from({ length: byChance(sex, kind) }, (_, i) => i + 1).filter((n) => !without.has(nameOf(sex, kind, n)));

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
      hat: rng.fork('hat colour').int(0, ANY_HATS - 1),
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
/** Whether the clothes leave open where a part goes. Parts that are not in the list go on the face, or on any clothes. */
export const isBare = (clothes: number, name: string): boolean => SHOWN[name]?.includes(clothes) ?? true;
/** One picture to be laid on: a file, how it is repainted, and on what. */
export interface Laid { readonly layer: Layer; readonly name: string; readonly on: 'all' | 'skin' }
/** `back` is hair that hangs behind the neck. */
export type Layer = Kind | 'head' | 'back';
/** What a face is made of, from the back to the front. */
export function layersOf(face: Face): readonly Laid[] {
  const { sex, parts, dead } = face;
  const out: Laid[] = [];
  const add = (layer: Layer, n: number, on: 'all' | 'skin' = 'all'): void => {
    if (n > 0) out.push({ layer, name: layer === 'back' ? `${nameOf(sex, 'hair', n)}.back` : layer === 'head' ? `${sex}/head` : nameOf(sex, layer, n), on });
  };
  const [makeup, scar, wear] = [nameOf(sex, 'makeup', parts.makeup), nameOf(sex, 'mark', parts.mark), nameOf(sex, 'wear', parts.wear)];
  add('back', parts.hair);
  add('head', 1);
  // Clothes have the skin below the neck, so what lies on skin comes after them.
  add('clothes', parts.clothes);
  if (dead) add('dead-eyes', dead.eyes); else add('eyes', parts.eyes);
  add('nose', parts.nose);
  if (dead) add('dead-mouth', dead.mouth); else if (LIPSTICK.has(makeup)) add('makeup', parts.makeup); else add('mouth', parts.mouth);
  if (dead) add('dead-skin', dead.skin, 'skin');
  if (!OVER_BROWS.has(scar)) add('mark', parts.mark, 'skin');
  if (!LIPSTICK.has(makeup)) add('makeup', parts.makeup, 'skin');
  add('brows', parts.brows);
  if (OVER_BROWS.has(scar)) add('mark', parts.mark);
  for (const n of dead?.wounds ?? []) {
    if (n === SHOULDER && !SLEEVELESS[sex].includes(parts.clothes)) out.push({ layer: 'dead-wound', name: `${nameOf(sex, 'dead-wound', n)}.torn`, on: 'all' });
    else add('dead-wound', n, OVER_ALL.has(n) ? 'all' : 'skin');
  }
  const isBand = ({ kind, n }: HurtPart): boolean => BANDS.has(nameOf(sex, kind, n));
  const bands = (): void => { for (const hurt of face.hurts ?? []) if (isBand(hurt)) add(hurt.kind, hurt.n); };
  for (const hurt of face.hurts ?? []) if (!isBand(hurt)) add(hurt.kind, hurt.n, hurt.kind === 'dead-wound' && OVER_ALL.has(hurt.n) ? 'all' : 'skin');
  add('beard', parts.beard);
  add('ornament', parts.ornament, HUNG.has(nameOf(sex, 'ornament', parts.ornament)) ? 'skin' : 'all');
  const mask = face.mask ?? 0;
  const isFull = FULL_MASKS.has(nameOf(sex, 'wear', mask));
  if (!isFull) add('wear', mask);
  if (!OVER_HAIR.has(wear)) add('wear', parts.wear);
  // Hair that is drawn with its hat hides a bandage as the hat would.
  const isHatted = HATTED.has(nameOf(sex, 'hair', parts.hair));
  if (isHatted) bands();
  add('hair', parts.hair);
  if (!isHatted) bands();
  if (OVER_HAIR.has(wear)) add('wear', parts.wear);
  if (isFull) add('wear', mask);
  add('wear', face.head ?? 0);
  return out;
}
