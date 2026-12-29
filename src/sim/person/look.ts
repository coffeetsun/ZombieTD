import { z } from 'zod';
import { BOTTOMS, BUILDS, CLOTH_COLOURS, EYE_COLOURS, FACES, GENDERS, HAIR_COLOURS, HAIRS, MARKS, SHOES, SKINS, STARTERS, TOPS } from '../../content/looks.ts';
import { GEAR_LOOKS } from '../../content/gear.ts';
import type { Rng } from '../../core/rng.ts';

/** A place in one of the lists of `content/looks.ts`. Past the end of the list, the first is drawn. */
const Choice = z.number().int().min(0);

/** How a person looks. The pixel person and, later, the drawn portrait are both made from this one description. */
export const LookSchema = z.object({
  gender: z.enum(GENDERS),
  build: Choice,
  skin: Choice,
  faceShape: Choice,
  eyes: Choice,
  eyeColour: Choice,
  brows: Choice,
  nose: Choice,
  mouth: Choice,
  hair: Choice,
  hairColour: Choice,
  marks: z.array(Choice),
  top: Choice,
  topColour: Choice,
  bottom: Choice,
  bottomColour: Choice,
  shoes: Choice,
  carried: z.array(Choice),
  /** What they wear over all that, once it was found: only on whoever wears any (`content/gear.ts`). */
  gear: z.array(z.enum(GEAR_LOOKS)).optional(),
});

export type Look = z.infer<typeof LookSchema>;

/** Who the player is until they can make their own person: a grown man in a jacket. */
export function defaultLook(): Look {
  return {
    gender: 'male',
    build: 0,
    skin: 0,
    faceShape: 0,
    eyes: 0,
    eyeColour: 0,
    brows: 0,
    nose: 0,
    mouth: 0,
    hair: 0,
    hairColour: 0,
    marks: [],
    top: 0,
    topColour: 0,
    bottom: 0,
    bottomColour: 1,
    shoes: 0,
    carried: [],
  };
}

const HEAD = ['gender', 'skin', 'faceShape', 'eyes', 'eyeColour', 'brows', 'nose', 'mouth', 'hair', 'hairColour'] as const;
/** What can be told apart on a pixel person. */
const SEEN = ['gender', 'skin', 'hair', 'hairColour'] as const;

const same = (a: Look, b: Look, keys: readonly (keyof Look)[]): boolean => keys.every((key) => a[key] === b[key]);

/** Whether they are the same person, whatever they wear. */
export const sameFaceAndHair = (a: Look, b: Look): boolean => same(a, b, HEAD);

/** What chance puts on women only. Whoever makes their own person may wear anything. */
const WOMENS: ReadonlySet<string> = new Set<(typeof TOPS)[number] | (typeof BOTTOMS)[number]>(['blouse', 'skirt', 'leggings']);

/** How often somebody has each mark. */
const MARKED: Record<(typeof MARKS)[number], Record<(typeof GENDERS)[number], number>> = {
  glasses: { male: 0.2, female: 0.2 },
  cap: { male: 0.14, female: 0.08 },
  mask: { male: 0.07, female: 0.07 },
  scar: { male: 0.08, female: 0.05 },
  beard: { male: 0.3, female: 0 },
  earrings: { male: 0.05, female: 0.35 },
};

/** Someone new. Never with the head of `avoid`, not even at the size of a pixel person, where a face hardly shows. */
export function randomLook(rng: Rng, avoid?: Look): Look {
  const one = (list: { length: number }): number => rng.int(0, list.length - 1);
  for (;;) {
    const gender = rng.pick(GENDERS);
    const face = FACES[gender];
    const worn = (list: readonly string[]): number => rng.pick(list.flatMap((what, at) => (gender === 'male' && WOMENS.has(what) ? [] : [at])));
    const look: Look = {
      gender,
      build: one(BUILDS[gender]),
      skin: one(SKINS),
      faceShape: rng.int(0, face.faceShape - 1),
      eyes: rng.int(0, face.eyes - 1),
      eyeColour: one(EYE_COLOURS),
      brows: rng.int(0, face.brows - 1),
      nose: rng.int(0, face.nose - 1),
      mouth: rng.int(0, face.mouth - 1),
      hair: one(HAIRS[gender]),
      hairColour: one(HAIR_COLOURS),
      marks: MARKS.flatMap((mark, at) => (rng.next() < MARKED[mark][gender] ? [at] : [])),
      top: worn(TOPS),
      topColour: one(CLOTH_COLOURS),
      bottom: worn(BOTTOMS),
      bottomColour: one(CLOTH_COLOURS),
      shoes: one(SHOES),
      carried: rng.next() < 0.35 ? [rng.int(0, STARTERS - 1)] : [],
    };
    if (avoid === undefined || !same(look, avoid, SEEN)) return look;
  }
}
