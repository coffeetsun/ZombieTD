import type { Kind } from './kinds.ts';
import type { Region } from './regions.ts';

/** How full the car parks and kerbs are, by whose they are and by the hour. */

/** The hours that the numbers below stand for. In between they are blended, and midnight follows the last. */
const HOURS = [0, 7, 9, 13, 18, 21] as const;
type Day = readonly [number, number, number, number, number, number];
const HOME: Day = [0.9, 0.82, 0.55, 0.45, 0.72, 0.88];
const WORK: Day = [0.08, 0.3, 0.9, 0.86, 0.35, 0.12];
const TRADE: Day = [0.06, 0.16, 0.42, 0.72, 0.76, 0.3];
const FULL: Readonly<Record<Kind, Day>> = {
  flats: HOME,
  house: HOME,
  shop: TRADE,
  supermarket: [0.05, 0.22, 0.5, 0.66, 0.84, 0.34],
  food: [0.12, 0.14, 0.3, 0.74, 0.82, 0.66],
  mall: [0.05, 0.14, 0.4, 0.82, 0.9, 0.5],
  office: WORK,
  industrial: [0.14, 0.62, 0.84, 0.8, 0.34, 0.18],
  school: [0.04, 0.46, 0.86, 0.8, 0.22, 0.06],
  hospital: [0.42, 0.6, 0.92, 0.94, 0.72, 0.5],
  police_fire: [0.6, 0.66, 0.74, 0.74, 0.66, 0.6],
  hotel: [0.82, 0.74, 0.56, 0.4, 0.62, 0.8],
  station: [0.22, 0.6, 0.92, 0.94, 0.66, 0.36],
  public: [0.05, 0.14, 0.54, 0.62, 0.5, 0.24],
  parking: [0.2, 0.36, 0.8, 0.86, 0.6, 0.34],
  misc: [0.1, 0.24, 0.42, 0.42, 0.3, 0.16],
};

/** The share of its bays that have a car in them at an hour from 0 to 24. */
export function fullness(kind: Kind, hour: number): number {
  const now = ((hour % 24) + 24) % 24;
  const i = HOURS.findLastIndex((h) => h <= now);
  const [from, to] = [HOURS[i] as number, HOURS[i + 1] ?? 24];
  const day = FULL[kind];
  const [a, b] = [day[i] as number, day[(i + 1) % HOURS.length] as number];
  return a + ((b - a) * (now - from)) / (to - from);
}

/** The hour at which a new game begins. Cars stand where they stood then: from that day on nobody comes back for them. */
export const BEGINS = 8;

/** The share of streets with bays at the kerb, and of houses with a drive of their own where there is room for one. */
const KERBS: Readonly<Partial<Record<Region, number>>> = { japan: 0.06, singapore: 0.14, hongkong: 0.16, taiwan: 0.4, korea: 0.3, malaysia: 0.4, 'north-america': 0.78, europe: 0.72 };
export const kerbShare = (region: Region): number => KERBS[region] ?? 0.45;
const DRIVES: Readonly<Partial<Record<Region, number>>> = { 'north-america': 0.86, oceania: 0.82, europe: 0.5, japan: 0.6, singapore: 0.5, malaysia: 0.6 };
export const driveShare = (region: Region): number => DRIVES[region] ?? 0.2;

/** The share of drives beside a house that have a roof on posts. */
export const carports = (region: Region): number => ({ japan: 0.7, 'north-america': 0.18, oceania: 0.5, malaysia: 0.6, singapore: 0.6 } as Partial<Record<Region, number>>)[region] ?? 0.2;
