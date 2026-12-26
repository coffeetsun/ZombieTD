import type { Region } from './regions.ts';

/**
 * What people do at home in one part of the world, as shares of homes: never none and never all, because no place is
 * only what is told of it. A home that has a habit has the things of it; one that has not does without them.
 */
export interface Shares {
  /** Shoes stay at the door. */
  shoes: number;
  /** They sit on the floor around a low table. */
  low: number;
  /** They sleep on the floor. */
  mats: number;
  rice: number;
  /** A small altar in the living room. */
  altar: number;
  fan: number;
  cool: number;
  radiator: number;
  /** A stove that burns wood, or one that burns oil. */
  wood: number;
  oil: number;
  /** A woven rug, and cushions to sit on beside the sofa. */
  woven: number;
  /** A flask of tea that is always full. */
  flask: number;
}
export type Habit = keyof Shares;

const share = (shoes: number, low: number, mats: number, rice: number, altar: number, fan: number, cool: number, radiator: number, wood: number, oil: number, woven: number, flask: number): Shares => ({ shoes, low, mats, rice, altar, fan, cool, radiator, wood, oil, woven, flask });

export const HABITS: Readonly<Record<Region, Shares>> = {
  //                       shoes  low  mats  rice altar  fan  cool  rad. wood  oil woven flask
  singapore: /*         */ share(0.9, 0.06, 0.06, 0.9, 0.3, 0.8, 0.8, 0, 0, 0, 0.12, 0.35),
  malaysia: /*          */ share(0.9, 0.15, 0.1, 0.9, 0.22, 0.88, 0.6, 0, 0, 0, 0.25, 0.4),
  hongkong: /*          */ share(0.75, 0.05, 0.05, 0.9, 0.3, 0.5, 0.88, 0, 0, 0.03, 0.08, 0.5),
  taiwan: /*            */ share(0.9, 0.1, 0.1, 0.9, 0.3, 0.6, 0.8, 0, 0, 0.05, 0.08, 0.5),
  china: /*             */ share(0.8, 0.06, 0.05, 0.88, 0.08, 0.4, 0.7, 0.4, 0.02, 0.04, 0.08, 0.7),
  korea: /*             */ share(0.95, 0.32, 0.3, 0.93, 0.03, 0.45, 0.65, 0.05, 0, 0.06, 0.08, 0.3),
  japan: /*             */ share(0.95, 0.38, 0.38, 0.93, 0.25, 0.45, 0.8, 0.03, 0, 0.35, 0.06, 0.4),
  'southeast-asia': /*  */ share(0.88, 0.28, 0.25, 0.88, 0.3, 0.9, 0.35, 0, 0.02, 0, 0.25, 0.35),
  'south-asia': /*      */ share(0.8, 0.22, 0.18, 0.5, 0.35, 0.92, 0.35, 0, 0.04, 0.02, 0.4, 0.45),
  'middle-east': /*     */ share(0.82, 0.35, 0.12, 0.35, 0, 0.45, 0.6, 0.25, 0.05, 0.12, 0.75, 0.6),
  africa: /*            */ share(0.45, 0.1, 0.1, 0.35, 0.02, 0.55, 0.25, 0.02, 0.15, 0.05, 0.4, 0.4),
  europe: /*            */ share(0.5, 0.03, 0.03, 0.12, 0.02, 0.2, 0.06, 0.9, 0.16, 0.02, 0.2, 0.2),
  'north-america': /*   */ share(0.4, 0.03, 0.04, 0.2, 0.01, 0.4, 0.45, 0.35, 0.14, 0.04, 0.15, 0.15),
  'latin-america': /*   */ share(0.15, 0.03, 0.04, 0.45, 0.14, 0.6, 0.3, 0.04, 0.1, 0.04, 0.25, 0.3),
  oceania: /*           */ share(0.4, 0.04, 0.04, 0.3, 0.02, 0.45, 0.5, 0.08, 0.28, 0.04, 0.15, 0.2),
  elsewhere: /*         */ share(0.5, 0.1, 0.1, 0.4, 0.06, 0.4, 0.35, 0.35, 0.12, 0.08, 0.2, 0.3),
};

/** The habits of one home. `luck` answers for each habit with a number from 0 to 1. */
export const habitsIn = (region: Region, luck: (habit: Habit) => number): ReadonlySet<Habit> => new Set((Object.entries(HABITS[region]) as [Habit, number][]).filter(([habit, of]) => luck(habit) < of).map(([habit]) => habit));

/** What only stands in a home that has the habit. */
export const HABIT_OF: Readonly<Record<string, Habit>> = {
  'rice-cooker': 'rice', 'table-heated': 'low', 'seat-low': 'low', futon: 'mats', 'mat-straw': 'mats', shrine: 'altar', 'altar-wall': 'altar',
  fan: 'fan', 'fan-ceiling': 'fan', 'fan-desk': 'fan', 'air-con': 'cool', radiator: 'radiator', 'stove-wood': 'wood', 'heater-oil': 'oil', 'rug-woven': 'woven', pouf: 'woven', 'flask-tea': 'flask',
};
