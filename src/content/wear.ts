import type { Part } from './people.ts';
import type { Trade } from './trades.ts';
import type { BOTTOMS, CARRIED, MARKS, SHOES, TOPS } from './looks.ts';

/**
 * What people had on that morning. Everybody belongs to a wardrobe: those of one share a number of figures (body, hair
 * and cut of their clothes), and colours tell them apart. A crowd is drawn from few figures that way, and no two are the same.
 */
export const WARDROBES = ['home', 'street', 'desk', 'shop', 'kitchen', 'nurse', 'patient', 'uniform', 'works', 'student'] as const;
export type Wardrobe = (typeof WARDROBES)[number];

type Of<L extends readonly string[]> = readonly L[number][];
export interface Clothes {
  tops: Of<typeof TOPS>;
  bottoms: Of<typeof BOTTOMS>;
  shoes: Of<typeof SHOES>;
  /** Places in the list of cloth colours that the whole of a house wears, or null where everybody chose for themselves. */
  topColours: readonly number[] | null;
  bottomColours: readonly number[] | null;
  /** How often somebody carries something, and what. */
  carries: number;
  carried: Of<typeof CARRIED>;
  /** Marks that chance does not give them here: nobody sleeps in a cap. */
  never: Of<typeof MARKS>;
  /** So many figures there are of it, half of them women. */
  figures: number;
}
const clothes = (tops: Clothes['tops'], bottoms: Clothes['bottoms'], shoes: Clothes['shoes'], figures: number, more: Partial<Clothes> = {}): Clothes => ({ tops, bottoms, shoes, figures, topColours: null, bottomColours: null, carries: 0, carried: ['backpack', 'shoulderBag'], never: [], ...more });

export const CLOTHES: Readonly<Record<Wardrobe, Clothes>> = {
  home: clothes(['tee', 'tee', 'sweater', 'hoodie', 'shirt', 'blouse'], ['shorts', 'leggings', 'trousers', 'jeans', 'shorts'], ['trainers', 'loafers'], 18, { never: ['cap', 'mask'] }),
  street: clothes(['jacket', 'hoodie', 'coat', 'tee', 'shirt', 'sweater', 'blouse', 'vest'], ['jeans', 'trousers', 'skirt', 'cargo', 'leggings', 'shorts'], ['trainers', 'boots', 'loafers', 'tallBoots'], 26, { carries: 0.4 }),
  desk: clothes(['shirt', 'blouse', 'jacket', 'vest', 'sweater'], ['trousers', 'skirt', 'trousers', 'jeans'], ['loafers', 'loafers', 'trainers'], 18, { topColours: [10, 11, 5, 4, 1, 10], bottomColours: [6, 1, 4, 5], never: ['cap'] }),
  shop: clothes(['shirt', 'vest', 'tee', 'blouse'], ['trousers', 'jeans', 'skirt'], ['trainers', 'loafers'], 12, { never: ['cap'] }),
  kitchen: clothes(['shirt', 'overall', 'tee'], ['trousers', 'jeans'], ['trainers', 'boots'], 8, { topColours: [10, 10, 5], bottomColours: [6, 4], never: ['earrings'] }),
  nurse: clothes(['uniform', 'shirt', 'tee'], ['trousers'], ['trainers', 'loafers'], 10, { topColours: [11, 10, 7], bottomColours: [11, 10, 7], never: ['cap'] }),
  patient: clothes(['tee', 'shirt', 'sweater'], ['shorts', 'trousers'], ['loafers', 'trainers'], 10, { topColours: [11, 10, 5], bottomColours: [11, 10, 4], never: ['cap'] }),
  uniform: clothes(['uniform', 'vest'], ['cargo', 'trousers'], ['boots'], 8, { topColours: [1, 6], bottomColours: [1, 6], never: ['earrings', 'mask'] }),
  works: clothes(['overall', 'vest', 'hoodie'], ['cargo', 'trousers', 'jeans'], ['boots'], 10, { topColours: [1, 9, 0, 4], bottomColours: [1, 4, 6], never: ['earrings'] }),
  student: clothes(['hoodie', 'tee', 'sweater', 'jacket', 'blouse'], ['jeans', 'leggings', 'skirt', 'shorts', 'trousers'], ['trainers', 'boots'], 14, { carries: 0.55, carried: ['backpack', 'backpack', 'shoulderBag'] }),
};

export const WARDROBE_OF: Readonly<Record<Part, Wardrobe>> = {
  resident: 'home', worker: 'desk', staff: 'shop', customer: 'street', patient: 'patient', nurse: 'nurse', teacher: 'desk', student: 'student', guest: 'street',
  traveller: 'street', visitor: 'street', officer: 'uniform', firefighter: 'uniform', mechanic: 'works', passer: 'street',
};
/** Whoever works in one of these wears something else than shop clothes. */
export const STAFF_OF: Readonly<Partial<Record<Trade, Wardrobe>>> = {
  restaurant: 'kitchen', noodles: 'kitchen', cafe: 'kitchen', bar: 'kitchen', fast_food: 'kitchen', bakery: 'kitchen', clinic: 'nurse', hospital: 'nurse', pharmacy: 'nurse', police: 'uniform', fire: 'uniform', office: 'desk', bank: 'desk', hardware: 'works',
};
/** The parts of those who came to buy or to be looked after, by who works there. */
export const COMES_TO: Readonly<Partial<Record<Trade, Part>>> = { hospital: 'patient', clinic: 'patient', police: 'visitor', fire: 'visitor' };
