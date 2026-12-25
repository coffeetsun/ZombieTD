import { TRADES, type Trade, TRADE_FACTS } from './trades.ts';

/**
 * What the rooms of a shop, a restaurant or a practice are: the one that customers come into is named by its trade, and
 * behind it lie these.
 */
export interface BackRoom {
  /** Square metres: the least, and as much as is wanted. */
  size: readonly [least: number, most: number];
  /** Metres across at least. */
  across: number;
}
const room = (least: number, most: number, across: number): BackRoom => ({ size: [least, most], across });

export const BACK_ROOMS = {
  /** Where goods wait for a place on the shelves. */
  stock: room(5, 400, 1.8),
  /** The kitchen of a place that serves food. */
  galley: room(7.5, 90, 2.1),
  /** Behind a thick door, for meat and milk. */
  cold: room(5, 45, 1.9),
  /** Any narrower, with its door in the middle, and no place is left for the toilet. */
  toilet: room(2.9, 9, 1.65),
  'back-office': room(5.5, 22, 2),
  staffroom: room(8, 34, 2.2),
  changing: room(8, 40, 2.2),
  meeting: room(8, 34, 2.4),
  consult: room(8, 20, 2.4),
  treat: room(9, 24, 2.6),
  /** Where a practice keeps its medicine. */
  dispensary: room(5, 16, 1.8),
  /** A tiny station has its cells in one small room. */
  cells: room(9, 26, 2.7),
  armoury: room(3.6, 9, 1.6),
} as const satisfies Record<string, BackRoom>;
export type BackUse = keyof typeof BACK_ROOMS;
/** Where many rooms share little space, as in a practice or a police post, a toilet takes less. */
export const SMALL_TOILET: BackRoom = room(2.6, 9, 1.4);

const TRADE_SET: ReadonlySet<string> = new Set(TRADES);
export const isTrade = (use: string): use is Trade => TRADE_SET.has(use);
export const backOf = (use: string): boolean => use in BACK_ROOMS;

/** What a door from one room of a unit to another is worth, the least first. `front` is the room of the trade. What is not here is never done. */
export const UNIT_LEADS: Readonly<Record<string, Readonly<Partial<Record<BackUse, number>>>>> = {
  front: { galley: 1, stock: 1, changing: 1, consult: 1, treat: 2, meeting: 2, dispensary: 2, cells: 2, armoury: 9, 'back-office': 3, toilet: 4, staffroom: 6, cold: 7 },
  stock: { stock: 2, cold: 1, staffroom: 2, 'back-office': 2, toilet: 3 },
  galley: { cold: 1, stock: 1, staffroom: 3, 'back-office': 4, toilet: 8 },
  staffroom: { toilet: 2, 'back-office': 3, stock: 4 },
  changing: { toilet: 1 },
  consult: { treat: 5, dispensary: 6 },
  treat: { dispensary: 3 },
  'back-office': { armoury: 1, toilet: 6 },
};

/** What lies behind a shop, by how large the whole of it is: the first whose size is reached, the most important room first. */
type Backs = readonly (readonly [from: number, rooms: readonly BackUse[]])[];
const SELLS: Backs = [[320, ['stock', 'cold', 'staffroom', 'back-office', 'toilet']], [150, ['stock', 'staffroom', 'toilet']], [105, ['stock', 'back-office', 'toilet']], [58, ['stock', 'toilet']], [30, ['stock']]];
const COOKS: Backs = [[240, ['galley', 'cold', 'stock', 'staffroom', 'toilet', 'toilet']], [120, ['galley', 'stock', 'toilet', 'toilet']], [46, ['galley', 'toilet']], [34, ['galley']]];
const SERVES: Backs = [[130, ['stock', 'staffroom', 'toilet']], [62, ['back-office', 'toilet']], [32, ['back-office']]];
const WORKS: Backs = [[200, ['meeting', 'meeting', 'back-office', 'toilet']], [80, ['meeting', 'back-office', 'toilet']], [40, ['meeting', 'toilet']], [30, ['meeting']]];
const HEALS: Backs = [[140, ['consult', 'consult', 'treat', 'back-office', 'toilet']], [75, ['consult', 'consult', 'treat', 'toilet']], [40, ['consult', 'treat', 'toilet']], [22, ['consult']]];
const CURES: Backs = [[190, ['consult', 'consult', 'toilet', 'treat', 'dispensary', 'consult', 'consult', 'toilet']], [120, ['consult', 'consult', 'toilet', 'treat', 'dispensary', 'consult']], [68, ['consult', 'consult', 'toilet', 'treat', 'dispensary']], [46, ['consult', 'toilet', 'treat', 'dispensary']], [30, ['consult', 'toilet']], [22, ['consult']]];
const GUARDS: Backs = [[90, ['back-office', 'cells', 'toilet', 'staffroom', 'changing', 'armoury']], [55, ['back-office', 'cells', 'toilet', 'armoury']], [30, ['back-office', 'cells', 'toilet']], [15, ['back-office', 'toilet']], [11, ['toilet']]];
const MOVES: Backs = [[90, ['changing', 'changing', 'toilet']], [40, ['changing', 'toilet']], [30, ['changing']]];

export function backsOf(trade: Trade, size: number): readonly BackUse[] {
  const { does } = TRADE_FACTS[trade];
  const list = trade === 'gym' ? MOVES : trade === 'hospital' ? CURES : trade === 'police' ? GUARDS : trade === 'clinic' ? HEALS : does === 'sells' ? SELLS : does === 'cooks' ? COOKS : does === 'serves' ? SERVES : WORKS;
  return list.find(([from]) => size >= from)?.[1] ?? [];
}
/** The share of a unit that lies behind. */
export const BEHIND: Readonly<Record<'sells' | 'cooks' | 'serves' | 'works', number>> = { sells: 0.2, cooks: 0.29, serves: 0.2, works: 0.32 };
