import type { Goods } from '../goods.ts';
import type { Region } from '../regions.ts';

/**
 * What a thing will be good for once later steps of the game ask. `tin` needs an opener, `raw` a fire before it is eaten,
 * `cook` water and a fire. `hit`, `cut` and `pry` are what a tool can do to a zombie or a door. Add at the end.
 */
export const TAGS = [
  'eat', 'drink', 'tin', 'raw', 'cook', 'baby', 'pet', 'water',
  'bandage', 'clean', 'infection', 'pain', 'fever', 'splint', 'stitch', 'medicine', 'wash',
  'hit', 'cut', 'pry', 'saw', 'dig', 'fix', 'fasten', 'open', 'pick', 'build', 'cover',
  'shoot', 'ammo', 'throw', 'stun', 'shield',
  'wear', 'warm', 'rain', 'protect', 'carry', 'roll',
  'light', 'power', 'needs-power', 'call', 'fire', 'burn', 'engine', 'fuel',
  'trade', 'drug', 'key', 'story', 'read', 'play', 'sleep', 'cooking', 'grow', 'see', 'find',
] as const;
export type Tag = (typeof TAGS)[number];

/** Where a garment goes on the body. */
export const SLOTS = ['top', 'bottom', 'shoes', 'head', 'eyes', 'mouth'] as const;
export type Slot = (typeof SLOTS)[number];

/** A garment that the drawn person can wear: which places in the list of its slot in `looks.ts` it may be, the likeliest first. */
export interface Garment {
  slot: Slot;
  /** Names in `TOPS`, `BOTTOMS`, `SHOES` or `MARKS`. */
  styles: readonly string[];
  /** Places in `CLOTH_COLOURS` that it comes in. All of them when left out. */
  colours?: readonly number[];
  /** Litres that go into its pockets. */
  pockets: number;
}

/** A thing that things go into. */
export interface Bag {
  /** Litres that go in. */
  holds: number;
  /** Where it is carried. */
  on: 'back' | 'shoulder' | 'hand';
  /** What of it shows on the drawn person: a name in `CARRIED`. */
  shows: string;
  /** The share of what is in it that somebody feels: less for good straps, and least for wheels. */
  bears: number;
}

export interface Thing {
  /** Grams, with what is in it. */
  weight: number;
  /** Litres that it takes up in a bag. */
  bulk: number;
  /** How many of it lie on one pile. */
  pile: number;
  /** Which cupboards and shelves it belongs to. */
  goods: Goods;
  /** Days that it keeps without cold, or null for what does not spoil. */
  keeps: number | null;
  tags: readonly Tag[];
  /** How much commoner it is somewhere than elsewhere: 1 when left out, and 0 where there is none. */
  where?: Readonly<Partial<Record<Region, number>>>;
  garment?: Garment;
  bag?: Bag;
}

type More = Pick<Thing, 'where' | 'garment' | 'bag'>;
export const thing = (weight: number, bulk: number, pile: number, goods: Goods, keeps: number | null, tags: string, more: More = {}): Thing =>
  ({ weight, bulk, pile, goods, keeps, tags: tags === '' ? [] : (tags.split(' ') as Tag[]), ...more });

/** The same share for several regions. */
export const mostly = (share: number, ...regions: Region[]): Partial<Record<Region, number>> => Object.fromEntries(regions.map((r) => [r, share]));
export const EAST = ['singapore', 'malaysia', 'hongkong', 'taiwan', 'china', 'korea', 'japan', 'southeast-asia'] as const satisfies readonly Region[];
export const WEST = ['europe', 'north-america', 'oceania'] as const satisfies readonly Region[];
/** Where hardly anybody may own a gun, where some do, and where many do. Step 5 goes by country. */
export const GUNS: Partial<Record<Region, number>> = {
  ...mostly(0, 'singapore', 'japan', 'korea', 'hongkong', 'taiwan', 'china'),
  ...mostly(0.05, 'malaysia'),
  ...mostly(0.3, 'europe', 'oceania', 'southeast-asia', 'south-asia', 'middle-east', 'africa', 'elsewhere'),
  ...mostly(1, 'latin-america'),
  ...mostly(6, 'north-america'),
};
