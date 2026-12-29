import { type Cost, COSTS } from '../../content/gear.ts';
import { GUARDS } from '../../content/guards.ts';
import { partOf, type Place } from '../../content/wounds.ts';
import type { Look } from '../person/look.ts';
import { type Carry, wornIn } from './carry.ts';

/** What all that somebody wears takes: a share of their pace, more breath, and longer for whatever hands do. */
export function costOf(look: Look, worn: Carry['worn']): Cost {
  const all = Object.values(wornIn(look, worn)).flatMap((s) => COSTS[s.id] ?? []);
  return all.reduce((sum, c) => ({ pace: sum.pace * c.pace, breath: sum.breath * c.breath, hands: sum.hands * c.hands }), { pace: 1, breath: 1, hands: 1 });
}

/** The share of bites on a part of the body that what somebody wears turns into a bruise. Two garments over one part help each other. */
export function guardOf(look: Look, worn: Carry['worn']): (place: Place) => number {
  const all = Object.values(wornIn(look, worn)).flatMap((s) => GUARDS[s.id] ?? []);
  return (place) => 1 - all.reduce((open, g) => open * (1 - (g[partOf(place)] ?? 0)), 1);
}
