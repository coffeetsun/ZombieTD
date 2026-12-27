import { ABOARD, AT_HOME, BELOW, BELOW_ELSE, CROWDS, type Group, HOME_EACH, HOME_FROM, HOME_MEAN, type Morning, OFFICES_FROM, OUT_NEARBY, SCHOOLS, SORT_CROWDS } from '../../content/people.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import { groundUse } from '../building/ground.ts';
import { schoolOf } from '../building/schools.ts';
import { type Storey, storeysIn } from '../building/storeys.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import { metroOf } from '../building/metro.ts';
import { boardingOf, isBoarded } from '../city/boarding.ts';
import { regionOf } from '../../content/regions.ts';
import { type Train, trainsAt, trainsBelow } from '../city/trains.ts';
import { isRailway, sortOf } from '../place/sort.ts';
import type { Streets } from './streets.ts';

/**
 * Who is in every building when it begins: worked out from the building alone, before anybody has planned its floors.
 * A floor that is planned later shares the same numbers out (`persons.ts`), or, where people live, has the families that
 * it is furnished for (`families.ts`), and these are about as many.
 */
export interface People {
  grown: number;
  children: number;
}
export interface LotFloor extends People {
  floor: number;
  /** Square metres. */
  area: number;
  homes: number;
  /** Who lives on it, at home or not. */
  live: People;
}
/** One building with everybody who is in it. */
export interface Lot extends People {
  building: number;
  homes: number;
  live: People;
  floors: LotFloor[];
}
export interface Census {
  /** The minute of the day that is counted. */
  minute: number;
  /** One for each building of the place, in its order. */
  lots: Lot[];
  /** Of the grown people in shops and offices and on the streets, those who live in the place and are only out. */
  nearby: number;
  /** Those who live there and were elsewhere. */
  away: People;
}

/** A share at some minute of the morning, between the hours of the table. */
export function shareAt(day: Morning, minute: number): number {
  const at = Math.max(0, Math.min(3, minute / 60 - 8));
  const i = Math.min(2, Math.floor(at));
  const [a, b] = [day[i] as number, day[i + 1] as number];
  return a + (b - a) * (at - i);
}

/** A whole number that is right on average. */
const whole = (n: number, luck: Rng): number => Math.floor(n + luck.next());

const NOBODY: People = { grown: 0, children: 0 };

/** How many homes there are on a floor of flats. */
function homesIn(place: PlaceFile, building: number, seed: number, { floor, area }: Storey): number {
  const b = place.buildings[building] as Building;
  if (floor < 0) return 0;
  if (floor > 0) return area < HOME_FROM ? 0 : Math.max(1, Math.round(area / HOME_EACH.above));
  // A block of one small floor is a home all the same.
  const least = b.floors.length === 1 || area < HOME_EACH.above * 1.5 ? 1 : 0;
  return groundUse(place, building, seed) === 'flats' && b.shops.length === 0 ? Math.max(least, Math.round(area / HOME_EACH.ground)) : 0;
}

function lived(place: PlaceFile, building: number, seed: number, storeys: readonly Storey[], minute: number, luck: Rng): LotFloor[] {
  const kind = place.buildings[building]?.kind === 'house' ? 'house' : 'flats';
  const [grown, children] = HOME_MEAN[kind];
  const [stay, play] = [shareAt(AT_HOME.grown, minute), shareAt(AT_HOME.children, minute)];
  const ground = storeys.find((s) => s.floor === 0);
  return storeys.map((s): LotFloor => {
    const homes = kind === 'house' ? (s === ground ? 1 : 0) : homesIn(place, building, seed, s);
    const live = { grown: homes === 0 ? 0 : Math.max(homes, whole(homes * grown, luck)), children: whole(homes * children, luck) };
    return { floor: s.floor, area: s.area, homes, live, grown: Math.min(live.grown, whole(live.grown * stay, luck)), children: Math.min(live.children, whole(live.children * play, luck)) };
  });
}

function groupsOf(place: PlaceFile, building: number, seed: number, storeys: readonly Storey[]): { groups: readonly Group[]; more: number } {
  const b = place.buildings[building] as Building;
  if (b.kind === 'flats' || b.kind === 'house') return { groups: [], more: 1 };
  if (b.kind === 'school') return { groups: SCHOOLS[schoolOf({ storeys: [...storeys] })], more: 1 };
  const sort = sortOf(place, building, seed);
  return { groups: CROWDS[b.kind], more: (sort && SORT_CROWDS[sort]) ?? 1 };
}

function busy(place: PlaceFile, building: number, seed: number, storeys: readonly Storey[], minute: number, luck: Rng): LotFloor[] {
  const { kind } = place.buildings[building] as Building;
  const { groups, more } = groupsOf(place, building, seed, storeys);
  return storeys.map((s): LotFloor => {
    // A tower over a mall is offices.
    const own = kind === 'mall' && s.floor >= OFFICES_FROM ? CROWDS.office : groups;
    const share = more * (s.floor < 0 ? (BELOW[kind] ?? BELOW_ELSE) : 1);
    let [grown, children] = [0, 0];
    for (const { part, each, at } of own) {
      const n = (s.area / each) * shareAt(at, minute) * share;
      if (part === 'pupil') children += n;
      else grown += n;
    }
    return { floor: s.floor, area: s.area, homes: 0, live: NOBODY, grown: whole(grown, luck), children: whole(children, luck) };
  });
}

const total = (list: readonly People[]): People => list.reduce<{ grown: number; children: number }>((a, p) => ({ grown: a.grown + p.grown, children: a.children + p.children }), { grown: 0, children: 0 });

/** Everybody in the buildings of a place at a minute of the first morning. */
export function* censusSteps(place: PlaceFile, seed: number, minute: number): Steps<Census> {
  const all = place.buildings.length;
  const rng = createRng(seed).fork('census');
  const lots: Lot[] = [];
  for (let building = 0; building < all; building++) {
    if (building % 16 === 15) yield { done: building, total: all };
    const b = place.buildings[building] as Building;
    const storeys = storeysIn(b, seed);
    const luck = rng.fork(b.id);
    const floors = b.kind === 'flats' || b.kind === 'house' ? lived(place, building, seed, storeys, minute, luck) : busy(place, building, seed, storeys, minute, luck);
    lots.push({ building, floors, ...total(floors), homes: floors.reduce((n, f) => n + f.homes, 0), live: total(floors.map((f) => f.live)) });
  }
  const live = total(lots.map((l) => l.live));
  const home = total(lots.filter((l) => l.homes > 0));
  const out = live.grown - home.grown;
  // Some of them are in the shops and offices of the place itself: not more than half of who is there.
  const elsewhere = total(lots.filter((l) => l.homes === 0)).grown;
  const nearby = Math.min(Math.round(out * OUT_NEARBY), elsewhere >> 1);
  const pupils = total(lots.filter((l) => l.homes === 0)).children;
  const outChildren = live.children - home.children;
  return { minute, lots, nearby, away: { grown: out - nearby, children: Math.max(0, outChildren - pupils) } };
}

/** A train with everybody who was in it. */
export interface Aboard {
  train: Train;
  /** All of them are grown: whoever brought a child was the first to get it out. */
  people: number;
  /** The stretches of street that they get out to. */
  beside: readonly number[];
}

/** Metres from a train to the street that whoever gets off it comes out on. */
const TO_STREET = 90;

/**
 * Who was in each train that stood at a platform at a minute of the first morning. Which trains there are is known once
 * the walk map of the place was made: whoever asks before that would be told of none, and a game would not be the same
 * when it is opened again.
 */
export function aboardOf(place: PlaceFile, seed: number, minute: number, streets: Streets): Aboard[] {
  if (!isBoarded(place)) throw new Error('the walk map of a place comes before its outbreak: it says where trains stand');
  const below = place.formatVersion < 4 ? [] : place.buildings.flatMap((b, building) => (isRailway(place, building) ? trainsBelow({ metro: metroOf(place, building), id: b.id, building, region: regionOf(place.centre) }) : []));
  const rng = createRng(seed).fork('aboard');
  return [...trainsAt(place, boardingOf(place)), ...below].map((train): Aboard => {
    const luck = rng.fork(train.id);
    const full = shareAt(ABOARD.car, minute) * (1 - ABOARD.spread / 2 + ABOARD.spread * luck.next());
    // Out by the station of one below ground, and else to the streets around.
    const own = train.building === null ? [] : (streets.beside[train.building] ?? []);
    const { x, z } = train.cars[train.cars.length >> 1] as Train['cars'][number];
    const near = (within: number): number[] => streets.stretches.flatMap((s, i) => (s.area > 0 && Math.min(...train.cars.map((c) => Math.hypot(s.x - c.x, s.z - c.z))) < within ? [i] : []));
    const around = own.length > 0 ? own : near(TO_STREET);
    const nearest = around.length > 0 ? around : streets.stretches.map((s, i) => ({ i, off: s.area > 0 ? Math.hypot(s.x - x, s.z - z) : Infinity })).sort((a, b) => a.off - b.off).slice(0, 1).map(({ i }) => i);
    return { train, people: Math.round(full * train.cars.length), beside: nearest };
  });
}
