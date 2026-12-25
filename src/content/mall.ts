import type { Trade } from './trades.ts';
import { backsOf, type BackUse } from './units.ts';

/** What a mall lets, and to whom: which trades suit it, on which floor, and how much room each likes. */

/** Floors of shops end here. What a building has over them is offices. */
export const SHOPS_TO = 8;

/** What the most of a floor is about. The food court is on the floor for eating. */
export const MALL_FLOORS = {
  street: ['clothes', 'beauty', 'cafe', 'gifts', 'pharmacy', 'clothes', 'bakery', 'electronics', 'beauty', 'books', 'convenience', 'bank'],
  dress: ['clothes', 'clothes', 'sports', 'beauty', 'gifts', 'clothes', 'cafe', 'salon', 'homeware'],
  live: ['homeware', 'electronics', 'hobby', 'books', 'sports', 'homeware', 'gifts', 'cafe', 'pet', 'clothes'],
  eat: ['restaurant', 'noodles', 'cafe', 'restaurant', 'fast_food', 'bakery', 'bar', 'gifts', 'hobby'],
  care: ['salon', 'gym', 'clinic', 'books', 'cafe', 'salon', 'hobby', 'homeware', 'bank'],
  below: ['bakery', 'fast_food', 'convenience', 'pharmacy', 'noodles', 'laundry', 'cafe', 'pet', 'gifts', 'homeware'],
} as const satisfies Record<string, readonly Trade[]>;
export type MallFloor = keyof typeof MALL_FLOORS;

/** Who fills a very large one. */
export const FOR_LARGE: readonly Trade[] = ['homeware', 'sports', 'clothes', 'electronics', 'gym', 'books', 'hobby'];

/** Square metres that a trade is glad of, where it is not the usual. */
export const LIKES: Readonly<Partial<Record<Trade, number>>> = {
  grocery: 320, gym: 240, homeware: 170, sports: 170, electronics: 150, books: 150, restaurant: 150, clothes: 120, bar: 110, office: 90, clinic: 90, bank: 85, hobby: 85, second_hand: 80, pharmacy: 80, noodles: 75, fast_food: 75, salon: 60, beauty: 60, pet: 60, cafe: 60, convenience: 60, gifts: 45, laundry: 45, bakery: 45, post: 45,
};
export const USUAL = 90;

/** These have a door to the concourse. All others stand open to it along most of their front. */
export const BEHIND_DOORS: ReadonlySet<Trade> = new Set<Trade>(['salon', 'clinic', 'hospital', 'bank', 'office', 'bar', 'gym', 'police', 'fire', 'post']);

/** How a mall is laid out by the square metres of a floor: metres of a concourse, how deep its shops are, and how wide. */
export const LAY_OUTS: readonly { from: number; wide: number; deep: number; front: readonly [number, number] }[] = [
  { from: 6000, wide: 8, deep: 17, front: [5, 12] },
  { from: 2500, wide: 7.2, deep: 14, front: [4.5, 11] },
  { from: 1000, wide: 5.4, deep: 13, front: [4, 9] },
  { from: 500, wide: 5, deep: 11, front: [4, 8] },
  { from: 0, wide: 2.8, deep: 8, front: [4, 7] },
];

/** Behind a shop of a mall lies what others have too, but for the toilets: the house has those. Large ones have some of their own, and more than one store. */
export function backsInMall(trade: Trade, size: number): readonly BackUse[] {
  if (size >= 480) return trade === 'grocery' ? ['stock', 'cold', 'stock', 'staffroom', 'back-office', 'toilet'] : trade === 'department' ? ['stock', 'changing', 'stock', 'staffroom', 'back-office', 'toilet'] : backsOf(trade, size);
  return backsOf(trade, size).filter((u) => u !== 'toilet');
}
