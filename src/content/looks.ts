/**
 * What a person can look like. A look is a list of places in these lists, so new choices go at the end and none is
 * ever taken out. There is room for about 30 of each.
 */
export const GENDERS = ['male', 'female'] as const;
export type Gender = (typeof GENDERS)[number];

/** Half widths in pixels of the drawn person, and how thick the limbs are. */
export interface BuildShape {
  shoulder: number;
  waist: number;
  hip: number;
  limb: number;
}

export const BUILDS: Record<Gender, readonly BuildShape[]> = {
  male: [
    { shoulder: 10, waist: 8.5, hip: 9, limb: 1 },
    { shoulder: 11.5, waist: 10.5, hip: 10.5, limb: 1.14 },
  ],
  female: [
    { shoulder: 8.6, waist: 6.6, hip: 8.8, limb: 0.86 },
    { shoulder: 9.6, waist: 8.4, hip: 10.2, limb: 0.98 },
  ],
};

export const SKINS = ['#e6aa86', '#f3c9a8', '#d29468', '#b3764c', '#8a5636', '#613a26'] as const;

export const HAIR_COLOURS = ['#46313a', '#1f1d26', '#6b4430', '#94603a', '#c79a56', '#8f8d92', '#8a3b2c', '#3b4a6b'] as const;

/** A head of hair, in pixels of the drawn person. Heights are measured from the top of the head. */
export interface HairShape {
  /** How far it stands out from the skull. */
  volume: number;
  /** Where the fringe ends across the face, from the right temple to the left. */
  fringe: 'tousled' | 'high' | 'parted' | 'straight' | 'swept';
  /** How far down it hangs behind. */
  back: number;
  /** How far down it hangs beside the face. */
  sides: number;
  tied: 'loose' | 'pony' | 'twin' | 'bun';
}

const hair = (volume: number, fringe: HairShape['fringe'], back: number, sides: number, tied: HairShape['tied'] = 'loose'): HairShape => ({ volume, fringe, back, sides, tied });

export const HAIRS: Record<Gender, readonly HairShape[]> = {
  male: [
    hair(1, 'tousled', 21, 15),
    hair(-0.4, 'high', 17, 11),
    hair(0.8, 'parted', 19, 13),
    hair(0.4, 'high', 23, 14),
    hair(1.4, 'parted', 28, 24),
    hair(1.8, 'straight', 20, 15),
  ],
  female: [
    hair(1, 'swept', 38, 34),
    hair(1.4, 'straight', 25, 23),
    hair(0.6, 'swept', 19, 17, 'pony'),
    hair(0.9, 'tousled', 20, 16),
    hair(0.8, 'straight', 19, 17, 'twin'),
    hair(0.5, 'parted', 18, 17, 'bun'),
  ],
};

export const TOPS = ['jacket', 'hoodie', 'tee', 'coat'] as const;
export const BOTTOMS = ['trousers', 'shorts', 'cargo'] as const;
export const SHOES = ['boots', 'trainers'] as const;
export const CARRIED = ['backpack'] as const;
export const CLOTH_COLOURS = ['#a95a24', '#303c5a', '#465636', '#7a2f35', '#565a63', '#b9ae97', '#2c2c33', '#3f7c80'] as const;

/** Only the drawn portrait shows these, and it is not made yet. Women get three times the choices of men. */
export const FACES: Record<Gender, Record<'faceShape' | 'eyes' | 'brows' | 'nose' | 'mouth', number>> = {
  male: { faceShape: 3, eyes: 4, brows: 3, nose: 3, mouth: 3 },
  female: { faceShape: 9, eyes: 12, brows: 9, nose: 9, mouth: 9 },
};
export const EYE_COLOURS = ['#3a2a22', '#5b4030', '#6f7a55', '#55708c'] as const;
