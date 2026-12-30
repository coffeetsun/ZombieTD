import { AROUND, COUNTED_AT, CROWDED_FROM, type Crowding, GRADES } from '../../content/crowding.ts';
import { contains, distanceToRing } from '../../core/poly.ts';
import { runAll } from '../../core/steps.ts';
import type { PlaceFile } from '../place/shape.ts';
import { censusSteps } from './census.ts';

/**
 * How crowded it is where a new game begins: said before the start, because hardly anybody lives through two weeks in
 * the middle of a large city. It only reads what the census says, and changes nothing about the game.
 */

/** Grown people in the buildings around the pin on the first morning, on each hectare. */
export function peopleAround(place: PlaceFile, seed: number): number {
  const { lots } = runAll(censusSteps(place, seed, COUNTED_AT));
  let people = 0;
  for (const { building, grown } of lots) {
    const rings = place.buildings[building]?.rings ?? [];
    if (contains(rings, 0, 0) || distanceToRing(rings[0] ?? [], 0, 0) < AROUND) people += grown;
  }
  return people / ((Math.PI * AROUND ** 2) / 10_000);
}

/** The grade of so many people on a hectare, or null where there is nothing to warn of. */
export const crowdingOf = (people: number): Crowding | null => GRADES.find((grade) => people >= CROWDED_FROM[grade]) ?? null;
