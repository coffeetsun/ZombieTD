import type { Colour } from '../core/colour.ts';
import type { Region } from './regions.ts';

/**
 * The trains that stand at platforms. There is one model of a car (`src/art/trains/`), and everything that walks or
 * looks counts by these sizes: metres along a car from its middle, and across it.
 */
export const CAR = {
  /** Its body, and from the middle of one to the middle of the next. */
  long: 19.6,
  pitch: 20.2,
  /** Half as wide, outside and inside. */
  half: 1.45,
  within: 1.33,
  /** Over its floor: the ceiling, and the top of its roof. */
  ceiling: 2.25,
  high: 2.62,
  /** The middles of its doors, how wide and how high each is. */
  doors: [-7.35, -2.45, 2.45, 7.35],
  door: 1.3,
  doorHigh: 1.95,
  /** How deep a bench along a side is, and what stays free between it and a door. */
  seat: 0.5,
  beside: 0.28,
  /** The wall of a driver's cab, half of the width of the gap in it, and half of a way from car to car. */
  cab: 8.2,
  cabDoor: 0.42,
  /** From its middle to the chair in a cab, that is let down for whoever drives. */
  chair: 8.72,
  gangway: 0.5,
} as const;

/** How many cars a train has, by the length of its platform. */
export const CARS = { least: 2, most: 8 } as const;
/** The share of the edges of a place's platforms that have a train. */
export const TRAINS = 0.5;

/** What a car wears: its body, the band under its windows, its doors and its seats. Nobody's own colours. */
export interface Livery {
  body: Colour;
  band: Colour;
  doors: Colour;
  seats: Colour;
}
const livery = (body: Colour, band: Colour, doors: Colour, seats: Colour): Livery => ({ body, band, doors, seats });
const [CREAM, SILVER, PALE, SAND]: readonly [Colour, Colour, Colour, Colour] = [[234, 226, 206], [198, 202, 206], [226, 230, 230], [214, 200, 172]];
/** Two or three for each part of the world, and those that everywhere else has. */
export const LIVERIES: Readonly<Partial<Record<Region, readonly Livery[]>>> & { elsewhere: readonly Livery[] } = {
  japan: [livery(SILVER, [96, 142, 118], [206, 210, 212], [92, 122, 116]), livery(CREAM, [150, 78, 74], CREAM, [122, 84, 92]), livery(SILVER, [204, 158, 88], [206, 210, 212], [104, 98, 132])],
  singapore: [livery(PALE, [92, 104, 142], [88, 92, 104], [104, 138, 146]), livery(PALE, [168, 116, 84], [88, 92, 104], [120, 132, 158])],
  'north-america': [livery(SILVER, [112, 88, 122], SILVER, [178, 136, 92]), livery([174, 178, 180], [186, 142, 78], [92, 98, 104], [86, 102, 128])],
  elsewhere: [livery([98, 124, 138], CREAM, [206, 160, 92], [116, 74, 78]), livery([138, 82, 76], CREAM, CREAM, [90, 112, 100]), livery(SAND, [92, 122, 104], [92, 122, 104], [98, 102, 136])],
};
export const liveriesOf = (region: Region): readonly Livery[] => LIVERIES[region] ?? LIVERIES.elsewhere;
