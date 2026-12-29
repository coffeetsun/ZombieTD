import type { Story } from '../../src/content/outbreak.ts';
import { runAll } from '../../src/core/steps.ts';
import { Fleet, type KeptVehicles } from '../../src/sim/vehicle/fleet.ts';
import { wheelSteps } from '../../src/sim/vehicle/wheels.ts';
import { cityOf } from './city.ts';
import type { Landmark } from './landmarks.ts';
import { placeOf } from './places.ts';

/** The vehicles of a landmark, new each time: a fleet changes. The city under it is the shared one, which a fleet leaves alone. */
export function fleetOf(name: Landmark, { kept, story = 'none', days = 0, seed = 1 }: { kept?: KeptVehicles; story?: Story; days?: number; seed?: number } = {}): Fleet {
  const place = placeOf(name, seed);
  const { props, map, doors, under } = cityOf(name, seed);
  return new Fleet({ place, seed, map, props, under, wheels: runAll(wheelSteps(place, seed, map, doors)), story: () => story, days: () => days, kept });
}
