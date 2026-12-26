import { type Frame, frameOf } from '../../src/sim/building/frame.ts';
import { allDoors, type Door, DOORS_RULE, type DoorsRule } from '../../src/sim/building/doors.ts';
import { openBlocks } from '../../src/sim/building/ground.ts';
import { propsAndMap } from '../../src/sim/city/props.ts';
import { buildWalkMap } from '../../src/sim/city/walk.ts';
import type { PlaceFile } from '../../src/sim/place/shape.ts';
import type { Landmark } from './landmarks.ts';
import { placeOf } from './places.ts';

/**
 * The cities of the landmarks, made once for each worker and shared by all tests that it runs: making them again and
 * again was a good part of the time that all tests take. Nobody may change what they get here.
 */
const known = new Map<string, unknown>();
function once<T>(name: string, make: () => T): T {
  if (!known.has(name)) known.set(name, make());
  return known.get(name) as T;
}

/** Everything that stands about in a landmark, its doors and its walk map. */
export const cityOf = (name: Landmark, seed = 1): ReturnType<typeof propsAndMap> => once(`city ${name} ${seed}`, () => propsAndMap(placeOf(name, seed), seed));

/** The place of a building in the list of a landmark, by its id: places in the list change when a way of making it does. */
export function numberOf(name: Landmark, id: string): number {
  const i = placeOf(name).buildings.findIndex((b) => b.id === id);
  if (i < 0) throw new Error(`${name} has no building ${id}`);
  return i;
}

/** The frame of one of its buildings, by its place in the list or its id. */
export const frameIn = (name: Landmark, which: number | string, seed = 1): Frame | null => frameAt(name, typeof which === 'string' ? numberOf(name, which) : which, seed);
const frameAt = (name: Landmark, building: number, seed: number): Frame | null => once(`frame ${name} ${seed} ${building}`, () => frameOf(placeOf(name, seed), building, seed, doorsOn(placeOf(name, seed), seed)));

/** The doors of a place, worked out once: they are there before anything else is put into its streets, which takes three times as long. */
export function doorsOn(place: PlaceFile, seed: number, rule?: DoorsRule): readonly Door[] {
  const own = doors.get(place) ?? new Map<string, readonly Door[]>();
  doors.set(place, own);
  const found = own.get(`${seed} ${rule}`) ?? allDoors(place, seed, buildWalkMap(place, openBlocks(place, seed, rule ?? DOORS_RULE)), rule);
  own.set(`${seed} ${rule}`, found);
  return found;
}
const doors = new WeakMap<PlaceFile, Map<string, readonly Door[]>>();
