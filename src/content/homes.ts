import { TRADES } from './trades.ts';
import { BACK_ROOMS } from './units.ts';
import { HALL_USES, WING_ROOMS } from './wings.ts';

/**
 * What the rooms of homes are, as rules: how large each may be, whether it needs a window, and which leads on to which.
 * `core`, `lift`, `corridor`, `lobby` and `store` belong to a whole block and to no home.
 */
export interface HomeRoom {
  /** Square metres: never less than the first or more than the last, best between the two in the middle. */
  size: readonly [least: number, from: number, to: number, most: number];
  /** Metres that it is across at least. */
  across: number;
  /** A room without a window is no room for this. */
  light: boolean;
}
const room = (least: number, from: number, to: number, most: number, across: number, light = false): HomeRoom => ({ size: [least, from, to, most], across, light });

export const HOME_ROOMS: Readonly<Record<string, HomeRoom>> = {
  /** Behind the front door. */
  entry: room(1.4, 2, 9, 21, 1),
  /** At a stair of a house, on every floor. */
  landing: room(3, 4, 14, 26, 1),
  living: room(9.5, 13, 30, 46, 2.7, true),
  kitchen: room(3.9, 5, 13, 20, 1.9),
  /** Living room and kitchen in one. */
  open: room(14.5, 19, 42, 62, 3, true),
  /** One room for everything, and the same without a cooker. */
  studio: room(8, 14, 34, 66, 2.4, true),
  bedsit: room(8.5, 10, 24, 34, 2.4, true),
  bedroom: room(6.8, 9, 18, 27, 2.4, true),
  bath: room(3.4, 3.9, 7.5, 15, 1.9),
  /** A small room with a toilet alone. */
  wc: room(3.2, 3.3, 4.5, 6.5, 1.85),
  dining: room(6.5, 8, 17, 26, 2.3),
  study: room(5, 6, 13, 18, 2, true),
  utility: room(3.4, 4, 9, 15, 1.9),
  closet: room(1, 1.4, 6, 11, 0.8),
  /** All of a floor below ground. */
  cellar: room(4, 10, 80, 400, 1),
  balcony: room(1.5, 2, 9, 14, 1),
};

/** What a door from one room to another is worth, the least first. What is not here is never done. */
export const LEADS: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  entry: { living: 1, open: 1, landing: 1, kitchen: 2, bath: 1, wc: 1, bedroom: 2, bedsit: 1, studio: 1, dining: 2, study: 2, utility: 2, closet: 2 },
  landing: { bedroom: 1, bath: 1, wc: 1, study: 1, living: 1, open: 1, kitchen: 2, dining: 2, utility: 2, closet: 2, entry: 1, studio: 1, bedsit: 1 },
  living: { entry: 2, landing: 2, kitchen: 3, dining: 2, bedroom: 4, bath: 5, wc: 5, study: 4, utility: 6, closet: 5, balcony: 1 },
  open: { entry: 2, landing: 2, dining: 2, bedroom: 4, bath: 5, wc: 5, study: 4, utility: 3, closet: 5, balcony: 1 },
  studio: { entry: 2, landing: 2, bath: 2, wc: 2, closet: 3, balcony: 1 },
  bedsit: { bath: 3, closet: 3, balcony: 1 },
  dining: { landing: 3, kitchen: 2, living: 3, utility: 4, closet: 5, wc: 6 },
  kitchen: { landing: 4, living: 4, bedsit: 2, dining: 3, utility: 2, bath: 5, wc: 6, closet: 5, balcony: 4 },
  utility: { wc: 5, closet: 5 },
  bedroom: { bath: 9, closet: 6, balcony: 6 },
  study: { closet: 7 },
};

/**
 * What a block makes of floor that no window reaches: rooms for everybody who lives there. Square metres, from and to.
 * Which of them is where is another matter on every floor. `store` comes last: nobody wants to see it twice.
 */
export const COMMON: Readonly<Record<string, readonly [from: number, to: number]>> = {
  residents: [22, 170],
  cycles: [13, 130],
  washing: [9, 75],
  lockers: [9, 130],
  plant: [8, 130],
  refuse: [3, 15],
  store: [0, 36],
};

/** Rooms that are no part of a home: halls and stairs, what a block shares, and all of shops, hospitals and stations. */
export const SHARED: ReadonlySet<string> = new Set(['corridor', 'lobby', 'core', 'lift', 'unit', 'hall', ...Object.keys(COMMON), ...TRADES, ...Object.keys(BACK_ROOMS), ...Object.keys(WING_ROOMS), ...HALL_USES]);
