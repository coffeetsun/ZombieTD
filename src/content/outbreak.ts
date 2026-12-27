import type { Kind } from './kinds.ts';

/**
 * How it spreads, as numbers. The rule that uses them is `src/sim/outbreak/spread.ts`. All rates are for an hour: with
 * 0.5 about four of ten do it within the hour.
 */

/** It begins between these minutes of the first morning, in so many places at most and at least; one more for each so many people. `crowd` is how many make one. */
export const BEGINS_AT = [8 * 60 + 30, 10 * 60 + 30] as const;
export const STARTS = { least: 2, most: 5, each: 9000, apart: 70, crowd: 60 } as const;
/** How much a kind of building is a crowded public place, for each person in it. */
export const CROWDED: Readonly<Record<Kind, number>> = {
  station: 7, mall: 3, hospital: 4, supermarket: 1.6, public: 1, hotel: 0.7, school: 0.9, office: 0.35, shop: 0.4, food: 0.4, police_fire: 0.1, industrial: 0.15, parking: 0.1, misc: 0.1, flats: 0.01, house: 0.01,
};
/** Of the people of such a place, the shares that have turned and that are bitten when it begins, and how many at least. */
export const FIRST = { turned: 0.012, bitten: 0.03, least: 2 } as const;

/** Minutes of one step of the rule, up to so many hours after it began. */
export const STEPS_OF: readonly (readonly [until: number, minutes: number])[] = [[12, 5], [72, 15], [Infinity, 60]];
/** Hours after which it has spread, and from then on only day and night move them. */
export const SPREAD_IN = 72;

export interface KindRates {
  /** People that one of them bites in an hour where there are many. */
  bites: number;
  /** How fast those inside get out once it is there or they have heard of it. */
  flees: number;
  /** How fast the turned find a way out into the street, and in from it. */
  leaks: number;
  enters: number;
}
const rates = (bites: number, flees: number, leaks: number, enters: number): KindRates => ({ bites, flees, leaks, enters });
export const RATES: Readonly<Record<Kind, KindRates>> = {
  station: rates(1.9, 1.1, 0.12, 0.26),
  mall: rates(1.8, 0.7, 0.04, 0.3),
  hospital: rates(1.6, 0.45, 0.04, 0.24),
  supermarket: rates(1.6, 1, 0.07, 0.3),
  shop: rates(1.5, 0.7, 0.06, 0.16),
  food: rates(1.4, 1, 0.09, 0.15),
  office: rates(1.2, 0.36, 0.03, 0.12),
  school: rates(1.1, 0.7, 0.05, 0.09),
  hotel: rates(0.8, 0.45, 0.04, 0.08),
  public: rates(1, 1.2, 0.09, 0.09),
  police_fire: rates(0.6, 0.3, 0.05, 0.06),
  industrial: rates(0.8, 0.9, 0.06, 0.05),
  parking: rates(0.6, 1.4, 0.1, 0.05),
  misc: rates(0.5, 1.4, 0.1, 0.01),
  // Behind doors that are shut. What happens in homes is below.
  flats: rates(0, 0, 0.0015, 0.0015),
  house: rates(0, 0, 0.003, 0.0015),
};
/**
 * A train at a platform: they stand close, and get out as soon as somebody finds how a door opens. Nobody comes into one
 * later. Now and then one was bitten further up the line: how often, and how many then at most.
 */
export const TRAIN = { bites: 1.7, flees: 1.7, leaks: 0.006, enters: 0, bitten: { often: 0.55, most: 3 } } as const satisfies KindRates & { bitten: unknown };
export const STREET = { bites: 1.3, flees: 1.1, /** How fast they go on to the next stretch while there is somebody to follow, and later. */ moves: 0.9, wanders: 0.16 } as const;

/** So many people around one of them are enough for it to bite as often as it can. */
export const CROWD = 14;
/** Of those bitten the share that dies of it and stays dead, and hours until one who is bitten turns. */
export const DIES = 0.14;
export const TURNS_IN = 1.4;

/** People hear of it: hours until all have, and how fast they leave where nothing has happened yet, beside where it has. */
export const NEWS = { hours: 2.5, share: 0.55 } as const;

/** On the way: how much one of them on 100 m² of street adds to the risk, how much there is of it anyway, and what becomes of whoever is bitten there. */
export const ON_THE_WAY = { each: 0.16, least: 0.05, most: 0.6, falls: 0.5, dies: 0.12 } as const;
/** Of those who live there and were elsewhere: the share that comes home, how fast, and how many of them are bitten on the way. */
export const COMES_HOME = { share: 0.7, rate: 0.16, bitten: 0.29 } as const;
/** In a home: how often one who turns there gets another of the family, how fast families leave the place for good, and how much of the danger of the streets they meet. */
export const AT_HOME_RULES = { bites: 0.42, leaves: 0.022, risk: 0.4 } as const;

/** Once it has spread: what day and night do to them. How fast they come out into the street, and go in, as a share of the numbers of their kind. */
export const DAILY = { day: { leaks: 0.35, enters: 2.4, moves: 0.3 }, night: { leaks: 3.4, enters: 0.5, moves: 1 }, nightFrom: 19, nightTo: 6 } as const;
/** They stay where people were: how much more a street with shops and stations draws them than one without, and how fast they find a way into the buildings along it. */
export const PULL = { each: 0.22, most: 4, enters: 0.2 } as const;
/** Square metres of street for each of them, below which no more come. */
export const PACKED = 7;

/** What an outbreak did to a building, by what came of its people. Homes have a story each. */
export const STORIES = ['none', 'hurry', 'shut', 'turned', 'early', 'died'] as const;
export type Story = (typeof STORIES)[number];
