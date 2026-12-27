import { GUARDS } from '../../content/guards.ts';
import { partOf, type Place } from '../../content/wounds.ts';
import type { Look } from '../person/look.ts';
import { type Carry, wornIn } from './carry.ts';

/** The share of bites on a part of the body that what somebody wears turns into a bruise. Two garments over one part help each other. */
export function guardOf(look: Look, worn: Carry['worn']): (place: Place) => number {
  const all = Object.values(wornIn(look, worn)).flatMap((s) => GUARDS[s.id] ?? []);
  return (place) => 1 - all.reduce((open, g) => open * (1 - (g[partOf(place)] ?? 0)), 1);
}
