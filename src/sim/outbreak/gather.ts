import type { Kind } from '../../content/kinds.ts';
import type { Part } from '../../content/people.ts';
import { WARDROBE_OF } from '../../content/wear.ts';
import { contains } from '../../core/poly.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import type { Frame } from '../building/frame.ts';
import type { FloorPlan } from '../building/plan.ts';
import { CAR } from '../../content/trains.ts';
import { chartOf } from '../city/chart.ts';
import { inCar, type Train } from '../city/trains.ts';
import type { Spot } from '../city/levels.ts';
import { indexAt, isFree, type WalkMap } from '../city/walk.ts';
import type { Who } from '../zombie/body.ts';
import { livedOn } from './homes.ts';
import { type Person, personsOn } from './persons.ts';
import type { Spread } from './spread.ts';
import type { Stretch } from './streets.ts';

/** Who exactly the turned of a count are, and where they stand: the same ones on the same spots whenever one comes there. */

/** One of a count with where they stand. */
export interface Found {
  who: Who;
  part: Part;
  at: Spot;
  /** The home of their floor that they stand in, or null. */
  home: number | null;
}

export const stretchName = ({ col, row }: Pick<Stretch, 'col' | 'row'>): string => `s${col},${row}`;
export const trainName = ({ id }: Pick<Train, 'id'>): string => `t${id}`;
export const floorNameOf = (building: string, floor: number): string => `b${building}/${floor}`;

/** Which floor of a building each of its turned is on: the more people were there, the more of them, and those who came in from the street are low down. */
export function floorsOf(spread: Spread, building: number, count: number): Map<number, number> {
  const lot = spread.census.lots[building];
  const out = new Map<number, number>();
  if (!lot || lot.floors.length === 0) return out;
  const luck = createRng(spread.seed).fork('floor of', spread.place.buildings[building]?.id ?? building);
  const weights = lot.floors.map((f) => (lot.homes > 0 ? f.live.grown : f.grown) + (f.floor === 0 ? lot.grown * CAME_IN + 0.4 : 0));
  const all = weights.reduce((a, b) => a + b, 0);
  for (let k = 0; k < count; k++) {
    let left = luck.next() * all;
    const at = weights.findIndex((w) => (left -= w) < 0);
    const { floor } = lot.floors[at < 0 ? 0 : at] as { floor: number };
    out.set(floor, (out.get(floor) ?? 0) + 1);
  }
  return out;
}
/** The share of a building's people that stands on its ground floor besides those who belong there. */
const CAME_IN = 0.05;

/** Why people are in a street, by what stands along it. */
const PASSING: Readonly<Partial<Record<Kind, readonly Part[]>>> = {
  flats: ['resident', 'resident', 'passer'], house: ['resident', 'passer'], office: ['worker', 'worker', 'passer'], school: ['teacher', 'passer'], hospital: ['patient', 'nurse', 'visitor'], hotel: ['guest', 'passer'],
  station: ['traveller', 'traveller', 'worker'], industrial: ['mechanic', 'passer'], police_fire: ['officer', 'passer'], mall: ['customer', 'customer', 'staff', 'passer'], shop: ['customer', 'staff', 'passer', 'worker'], food: ['customer', 'staff', 'passer'],
};
const ANYBODY: readonly Part[] = ['passer', 'customer', 'worker'];

/** Spots tried for each of them, and metres from the next. */
const [TRIES, APART] = [9, 0.75];
/** Of those in a street, the share that stands near a wall by day and in shade. */
const IN_SHADE = 0.7;

/** The first `count` of the turned on a stretch of street. One that finds no free ground is left out. */
export function inStreet(spread: Spread, stretch: number, count: number, map: WalkMap): (Found | null)[] {
  const s = spread.streets.stretches[stretch];
  if (!s || s.spots.length === 0) return Array.from({ length: count }, () => null);
  const chart = chartOf(map);
  const luck = createRng(spread.seed).fork('in street', s.col, s.row);
  const kinds = s.buildings.map((i) => ({ kind: spread.place.buildings[i]?.kind ?? 'misc', people: 1 + (spread.census.lots[i]?.grown ?? 0) }));
  const all = kinds.reduce((sum, k) => sum + k.people, 0);
  const taken: { x: number; z: number }[] = [];
  return Array.from({ length: count }, (_, n): Found | null => {
    const own = luck.fork(n);
    let left = own.next() * all;
    const from = kinds.find((k) => (left -= k.people) < 0)?.kind;
    const part = own.pick((from && PASSING[from]) ?? ANYBODY);
    const shade = own.next() < IN_SHADE;
    let best: { x: number; z: number; room: number } | null = null;
    for (let tries = 0; tries < TRIES; tries++) {
      const k = own.int(0, s.half.length - 1);
      const [a, r] = [own.next() * Math.PI * 2, (own.next() * 1.3 + 0.1) * (s.half[k] as number)];
      const [x, z] = [(s.spots[k * 2] as number) + Math.cos(a) * r, (s.spots[k * 2 + 1] as number) + Math.sin(a) * r];
      const i = indexAt(map, x, z);
      if (i < 0 || !isFree(map, x, z, 0.3) || chart.regionAt(i, 0) !== chart.largest || taken.some((t) => Math.hypot(t.x - x, t.z - z) < APART)) continue;
      const room = map.clear[i] as number;
      // In the shade is close to something. Whoever does not care stands on the first spot there is.
      if (best === null || (shade && room < best.room)) best = { x, z, room };
      if (!shade || room < 80) break;
    }
    if (!best) return null;
    taken.push(best);
    return { who: { id: `${stretchName(s)}/${n}`, wardrobe: WARDROBE_OF[part], old: own.next() < 0.14 }, part, at: { x: best.x, z: best.z, level: 0 }, home: null };
  });
}

/** Who goes by train in the morning. */
const ABOARD: readonly Part[] = ['traveller', 'traveller', 'worker', 'worker', 'student', 'customer', 'visitor'];

/** The first `count` of the turned in a train, through all of its cars. `map` is the one that it stands on. */
export function inTrain(spread: Spread, train: Train, count: number, map: WalkMap): (Found | null)[] {
  const luck = createRng(spread.seed).fork('in train', train.id);
  const level = train.building === null ? 1 : 0;
  const inside = train.building === null ? {} : { inside: { building: train.building, floor: BELOW_GROUND, stair: null } };
  const taken: { x: number; z: number }[] = [];
  return Array.from({ length: count }, (_, n): Found | null => {
    const own = luck.fork(n);
    const part = own.pick(ABOARD);
    const old = own.next() < 0.14;
    for (let tries = 0; tries < TRIES * 3; tries++) {
      const car = own.pick(train.cars);
      const [x, z] = inCar(car, (own.next() - 0.5) * CAR.long, (own.next() - 0.5) * 2 * CAR.within);
      if (!isFree(map, x, z, 0.26, level) || taken.some((t) => Math.hypot(t.x - x, t.z - z) < APART)) continue;
      taken.push({ x, z });
      return { who: { id: `${trainName(train)}/${n}`, wardrobe: WARDROBE_OF[part], old }, part, at: { x, z, level, ...inside }, home: null };
    }
    return null;
  });
}
/** The floor of a station that its trains below ground stand on. */
export const BELOW_GROUND = -2;

/** A free spot of a room, or null when there is none that others can be got to from. */
function spotIn(plan: FloorPlan, map: WalkMap, id: number, luck: Rng, taken: readonly { x: number; z: number }[]): { x: number; z: number } | null {
  const room = plan.rooms[id];
  if (!room) return null;
  const chart = chartOf(map);
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < room.ring.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, room.ring[i] as number), Math.min(z0, room.ring[i + 1] as number), Math.max(x1, room.ring[i] as number), Math.max(z1, room.ring[i + 1] as number)];
  for (let tries = 0; tries < 40; tries++) {
    const [x, z] = [x0 + (x1 - x0) * luck.next(), z0 + (z1 - z0) * luck.next()];
    const i = indexAt(map, x, z);
    if (i < 0 || !isFree(map, x, z, 0.28) || (chart.size[chart.regionAt(i, 0)] ?? 0) < 25 || taken.some((t) => Math.hypot(t.x - x, t.z - z) < APART) || !contains([room.ring, ...room.holes], x, z)) continue;
    return { x, z };
  }
  return null;
}

/** The first `count` of the turned on a floor that is planned, in its rooms between the furniture. */
export function onFloor(spread: Spread, plan: FloorPlan, frame: Frame, count: number, map: WalkMap): (Found | null)[] {
  const luck = createRng(spread.seed).fork('on floor', frame.id, plan.floor);
  const taken: { x: number; z: number }[] = [];
  const inside = { building: plan.building, floor: plan.floor, stair: null };
  const { of } = livedOn(plan, frame);
  return personsOn(plan, frame, spread.seed, count).map((p: Person, n): Found | null => {
    const spot = spotIn(plan, map, p.room, luck.fork(n), taken);
    if (!spot) return null;
    taken.push(spot);
    return { who: { id: p.id, wardrobe: p.wardrobe, old: p.old }, part: p.part, at: { ...spot, level: 0, inside }, home: of.get(p.room) ?? null };
  });
}
