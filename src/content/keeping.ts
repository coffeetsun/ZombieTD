import type { ThingId } from './things.ts';

/**
 * How long food keeps, what is in bottles, what becomes of things that are cooked, and what lamps use. How long a thing
 * keeps in a room is `keeps` in `things.ts`; the rest is here. None of it says what lies where: that is fixed by the save.
 */

/** Days that it keeps in a fridge, and in a freezer. */
export const IN_THE_COLD: Readonly<Partial<Record<ThingId, readonly [cold: number, frozen: number]>>> = {
  'bread-loaf': [14, 90], 'eggs-box': [45, 90], 'milk-carton': [8, 60], butter: [90, 300], cheese: [45, 180], yoghurt: [20, 60], tofu: [10, 90],
  apple: [90, 90], banana: [10, 60], orange: [60, 60], potato: [90, 90], onion: [90, 90], carrot: [40, 120], cabbage: [40, 90], tomato: [18, 60],
  'raw-meat-pack': [4, 200], 'raw-chicken': [3, 200], 'raw-fish': [2.5, 150], 'sausage-pack': [12, 150],
  'sandwich-pack': [5, 60], 'rice-ball': [3, 60], 'leftovers-box': [4, 90], 'cooked-rice-box': [4, 90],
  'frozen-meal': [3, 300], 'frozen-veg': [4, 300], 'ice-cream-tub': [0.5, 300],
};
/** For all others, how many times as long as in a room. */
export const COLD_TIMES = { cold: 3, frozen: 40 } as const;

/** Days that it keeps once it is open. What is not here keeps as before. */
const TIN = 2;
export const OPENED: Readonly<Partial<Record<ThingId, number>>> = {
  'tin-beans': TIN, 'tin-fish': TIN, 'tin-meat': TIN, 'tin-soup': TIN, 'tin-fruit': 3, 'tin-corn': TIN, 'tin-tomato': TIN, 'tin-milk': 3, 'pet-food-tin': TIN,
  'jar-jam': 40, 'jar-pickles': 40, 'jar-peanut-butter': 90, 'milk-carton': 1.5, 'juice-carton': 4, 'soda-bottle': 20, 'wine-bottle': 10,
};
/** Days that anything keeps which was cooked, in a room. */
export const COOKED_KEEPS = 1.5;

/** Up to this share of its time a food is fresh, and after all of it it is spoiled. */
export const GOING = 0.62;

/** Things that water goes into: how much, what they weigh empty, and whether they are found full. */
export interface Vessel { ml: number; tare: number; full: boolean; /** Rain falls into it where it stands outside: litres an hour in the heaviest. */ rain?: number }
export const VESSELS: Readonly<Partial<Record<ThingId, Vessel>>> = {
  'water-bottle-small': { ml: 500, tare: 20, full: true },
  'water-bottle-large': { ml: 2000, tare: 50, full: true },
  'water-drum': { ml: 18900, tare: 700, full: true },
  'water-container': { ml: 20000, tare: 900, full: false },
  thermos: { ml: 600, tare: 450, full: false },
  bucket: { ml: 9000, tare: 600, full: false, rain: 0.9 },
};
/** What is left when these are drunk up. */
export const LEAVES: Readonly<Partial<Record<ThingId, ThingId>>> = { 'soda-bottle': 'water-bottle-large', 'tea-bottle': 'water-bottle-small', 'sports-drink': 'water-bottle-small' };

/** Millilitres of drink in one of a thing, or of water in a food. */
export const WETS: Readonly<Partial<Record<ThingId, number>>> = {
  'soda-can': 330, 'soda-bottle': 1500, 'juice-carton': 1000, 'sports-drink': 500, 'energy-drink': 250, 'canned-coffee': 185, 'tea-bottle': 500, 'beer-can': 230, 'beer-bottle': 230, 'wine-bottle': 300, 'milk-carton': 950,
  'tin-soup': 340, 'tin-fruit': 240, 'tin-tomato': 280, 'tin-corn': 60, yoghurt: 110, apple: 130, banana: 90, orange: 150, tomato: 300, carrot: 200, cabbage: 500, 'ice-cream-tub': 250, 'cup-noodles': 0,
};

/** Nobody can eat these as they are: they want fire and water. */
export const HARD: ReadonlySet<ThingId> = new Set<ThingId>(['rice-bag', 'pasta', 'flour-bag']);
/** What a pot makes of a thing: it is the same thing cooked, or so many of another, with so much water. */
export interface Cooks { into: ThingId | null; n: number; ml: number }
const itself: Cooks = { into: null, n: 1, ml: 0 };
export const COOKS: Readonly<Partial<Record<ThingId, Cooks>>> = {
  'raw-meat-pack': itself, 'raw-chicken': itself, 'raw-fish': itself, 'sausage-pack': itself, 'eggs-box': itself, potato: { into: null, n: 1, ml: 0 }, onion: itself, 'frozen-meal': itself, 'frozen-veg': itself,
  'rice-bag': { into: 'cooked-rice-box', n: 2, ml: 400 },
  pasta: { into: 'leftovers-box', n: 2, ml: 500 },
  'flour-bag': { into: 'leftovers-box', n: 2, ml: 300 },
};
/** Real seconds that cooking takes, and boiling water, at a stove and on a small one. */
export const COOKING = { cook: 7, boil: 6, small: 1.5 } as const;
/** The share of a gas canister that one meal takes, in thousandths. */
export const GAS = 90;
/** The share of a bottle of bleach that makes the water in one vessel safe, in thousandths; and what a filter has no end of. */
export const BLEACH = 25;

/** Lamps that somebody carries: hours of the game that they shine, metres, how bright, which batteries they take, and how full they are found, in thousandths. */
export interface Lamp { hours: number; reach: number; bright: number; takes: ThingId | null; found: number; /** It shines ahead, or all around. */ ahead: boolean }
export const LAMPS: Readonly<Partial<Record<ThingId, Lamp>>> = {
  torch: { hours: 26, reach: 16, bright: 1, takes: 'batteries-small', found: 700, ahead: true },
  'head-torch': { hours: 22, reach: 13, bright: 0.9, takes: 'batteries-small', found: 700, ahead: true },
  lantern: { hours: 50, reach: 9, bright: 0.85, takes: 'batteries-large', found: 700, ahead: false },
  phone: { hours: 6, reach: 6, bright: 0.55, takes: null, found: 500, ahead: true },
};
