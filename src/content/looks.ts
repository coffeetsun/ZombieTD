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
    { shoulder: 9.2, waist: 7.4, hip: 8, limb: 0.88 },
  ],
  female: [
    { shoulder: 8.6, waist: 6.6, hip: 8.8, limb: 0.86 },
    { shoulder: 9.6, waist: 8.4, hip: 10.2, limb: 0.98 },
    { shoulder: 9.2, waist: 7, hip: 8.2, limb: 0.92 },
  ],
};

export const SKINS = ['#e6aa86', '#f3c9a8', '#d29468', '#b3764c', '#8a5636', '#613a26', '#fbdcc6', '#50332a'] as const;

export const HAIR_COLOURS = ['#46313a', '#1f1d26', '#6b4430', '#94603a', '#c79a56', '#8f8d92', '#8a3b2c', '#3b4a6b', '#dccba6', '#b4634a'] as const;

/** A head of hair, in pixels of the drawn person. Heights are measured from the top of the head. */
export interface HairShape {
  /** How far it stands out from the skull. */
  volume: number;
  /** Where the fringe ends across the face, from the right temple to the left. */
  fringe: 'tousled' | 'high' | 'parted' | 'straight' | 'swept' | 'curtain' | 'heavy' | 'low';
  /** How far down it hangs behind. */
  back: number;
  /** How far down it hangs beside the face. */
  sides: number;
  tied: 'loose' | 'pony' | 'twin' | 'bun' | 'braid' | 'buns' | 'half';
  /** What the top of it does. Plain when left out. */
  crown?: 'bald' | 'buzz' | 'spikes' | 'quiff' | 'curls' | 'waves' | 'crest';
}

const hair = (volume: number, fringe: HairShape['fringe'], back: number, sides: number, tied: HairShape['tied'] = 'loose', crown?: HairShape['crown']): HairShape => ({ volume, fringe, back, sides, tied, ...(crown ? { crown } : {}) });

export const HAIRS: Record<Gender, readonly HairShape[]> = {
  male: [
    hair(1, 'tousled', 21, 15),
    hair(-0.4, 'high', 17, 11),
    hair(0.8, 'parted', 19, 13),
    hair(0.4, 'high', 23, 14),
    hair(1.4, 'parted', 28, 24),
    hair(1.8, 'straight', 20, 15),
    hair(-0.6, 'high', 18, 13, 'loose', 'bald'),
    hair(-1, 'high', 17, 10, 'loose', 'buzz'),
    hair(0.6, 'high', 19, 12, 'loose', 'spikes'),
    hair(0, 'high', 18, 11, 'loose', 'quiff'),
    hair(3, 'high', 20, 17, 'loose', 'curls'),
    hair(0.9, 'curtain', 36, 32),
    hair(-0.1, 'high', 18, 13, 'bun'),
    hair(1.2, 'heavy', 23, 18),
    hair(-0.6, 'high', 18, 11, 'loose', 'crest'),
  ],
  female: [
    hair(1, 'swept', 38, 34),
    hair(1.4, 'straight', 25, 23),
    hair(0.6, 'swept', 19, 17, 'pony'),
    hair(0.9, 'tousled', 20, 16),
    hair(0.8, 'straight', 19, 17, 'twin'),
    hair(0.5, 'parted', 18, 17, 'bun'),
    hair(1.2, 'straight', 42, 40),
    hair(0.3, 'heavy', 18, 14),
    hair(0.7, 'swept', 20, 18, 'braid'),
    hair(3.4, 'straight', 25, 23, 'loose', 'curls'),
    hair(0.6, 'curtain', 19, 18, 'buns'),
    hair(1.6, 'curtain', 26, 25),
    hair(0.7, 'tousled', 18, 21, 'pony'),
    hair(1.8, 'parted', 43, 41, 'loose', 'waves'),
    hair(0.9, 'curtain', 39, 36, 'half'),
    hair(1, 'heavy', 35, 30),
    hair(0.6, 'low', 19, 20, 'bun'),
    hair(2, 'tousled', 21, 19, 'loose', 'curls'),
  ],
};

export const TOPS = ['jacket', 'hoodie', 'tee', 'coat', 'shirt', 'vest', 'uniform', 'overall', 'sweater', 'blouse'] as const;
export const BOTTOMS = ['trousers', 'shorts', 'cargo', 'jeans', 'skirt', 'leggings'] as const;
export const SHOES = ['boots', 'trainers', 'loafers', 'tallBoots'] as const;
/** Somebody may carry nothing. Only the first two can be chosen when a person is made: the others are bags that are found. */
export const CARRIED = ['backpack', 'shoulderBag', 'bigPack', 'carrier', 'holdall', 'suitcase'] as const;
export const STARTERS = 2;
/** What is on a face or a head. Somebody may have several or none; only men have a beard. */
export const MARKS = ['glasses', 'cap', 'mask', 'scar', 'beard', 'earrings'] as const;
export const CLOTH_COLOURS = ['#a95a24', '#303c5a', '#465636', '#7a2f35', '#565a63', '#b9ae97', '#2c2c33', '#3f7c80', '#8b6187', '#d3a03f', '#dfe0dc', '#86a9c2'] as const;

/** How many of each there are. Only the drawn portrait shows them, and it is not made yet. Women get three times the choices of men. */
export const FACES: Record<Gender, Record<'faceShape' | 'eyes' | 'brows' | 'nose' | 'mouth', number>> = {
  male: { faceShape: 10, eyes: 10, brows: 10, nose: 10, mouth: 10 },
  female: { faceShape: 30, eyes: 30, brows: 30, nose: 30, mouth: 30 },
};
/** What of a face's shape shows on the pixel person: half its width at the cheeks and at the jaw, how long it is, and how pointed its chin, in pixels. The longer lists of the portrait go through these by turns. */
export const FACE_SHAPES = [
  { name: 'oval', cheek: 0, jaw: 0, long: 0 },
  { name: 'round', cheek: 0.5, jaw: 0.7, long: -0.7 },
  { name: 'square', cheek: 0, jaw: 1.3, long: 0 },
  { name: 'long', cheek: -0.6, jaw: -0.2, long: 1 },
  { name: 'heart', cheek: 0.3, jaw: -1.5, long: 0.4 },
] as const;
export const EYE_COLOURS = ['#3a2a22', '#5b4030', '#6f7a55', '#55708c', '#3f6b52', '#8b8f96'] as const;
