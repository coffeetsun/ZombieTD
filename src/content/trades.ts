import type { Goods } from './goods.ts';

/**
 * What a shop or a service really is: finer than a building's kind. What its rooms are, what stands in them and what
 * the shelves hold follow from this. Add to the end of the list: points in saves name them.
 */
export const TRADES = [
  'convenience', 'grocery', 'pharmacy', 'hardware', 'clothes', 'electronics', 'books', 'beauty', 'sports', 'gifts', 'homeware', 'hobby', 'second_hand', 'pet',
  'salon', 'laundry', 'bank', 'gym', 'post',
  'restaurant', 'noodles', 'cafe', 'bar', 'fast_food', 'bakery',
  'clinic', 'hospital', 'police', 'fire', 'office',
  'department',
] as const;
export type Trade = (typeof TRADES)[number];

export interface TradeFacts {
  /** Somebody sells things there, cooks there, does something for people, or none of these. */
  does: 'sells' | 'cooks' | 'serves' | 'works';
  /** How far up a building it goes: 0 looks for the street, 2 is as happy near the roof. */
  up: 0 | 1 | 2;
  /** What its shelves hold, the most of it first. */
  goods: readonly Goods[];
}
const trade = (does: TradeFacts['does'], up: TradeFacts['up'], ...goods: Goods[]): TradeFacts => ({ does, up, goods });

export const TRADE_FACTS: Readonly<Record<Trade, TradeFacts>> = {
  convenience: trade('sells', 0, 'food', 'drink', 'home'),
  grocery: trade('sells', 0, 'food', 'drink', 'home'),
  pharmacy: trade('sells', 0, 'medicine', 'home'),
  hardware: trade('sells', 0, 'tools', 'home'),
  clothes: trade('sells', 0, 'clothes'),
  electronics: trade('sells', 1, 'electronics', 'tools'),
  books: trade('sells', 1, 'books'),
  beauty: trade('sells', 0, 'home'),
  sports: trade('sells', 1, 'clothes', 'home', 'tools'),
  gifts: trade('sells', 0, 'home'),
  homeware: trade('sells', 1, 'home', 'clothes'),
  hobby: trade('sells', 1, 'home', 'books', 'tools', 'electronics', 'clothes'),
  second_hand: trade('sells', 1, 'clothes', 'home', 'books'),
  pet: trade('sells', 0, 'home', 'food'),
  salon: trade('serves', 2, 'home'),
  laundry: trade('serves', 0, 'clothes', 'home'),
  bank: trade('serves', 0, 'money', 'records'),
  gym: trade('serves', 2, 'drink', 'clothes'),
  post: trade('serves', 0, 'records', 'home'),
  restaurant: trade('cooks', 1, 'food', 'drink'),
  noodles: trade('cooks', 0, 'food', 'drink'),
  cafe: trade('cooks', 0, 'food', 'drink'),
  bar: trade('cooks', 2, 'drink', 'food'),
  fast_food: trade('cooks', 0, 'food', 'drink'),
  bakery: trade('cooks', 0, 'food', 'drink'),
  clinic: trade('serves', 2, 'medicine', 'records'),
  hospital: trade('serves', 2, 'medicine', 'records'),
  police: trade('works', 0, 'weapons', 'records'),
  fire: trade('works', 0, 'tools', 'clothes'),
  office: trade('works', 2, 'records'),
  /** A whole floor of clothes, scent and things for the home: the large shop at the end of a mall. */
  department: trade('sells', 1, 'clothes', 'home'),
};
