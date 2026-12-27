import type { ThingId } from './things.ts';

/** Which pieces of furniture keep what is in them cold while there is power, and which freeze it. In an ordinary fridge only what was sold frozen lies in the freezer. */
export type Cold = 'cold' | 'frozen';
const COLD: Readonly<Record<string, Cold>> = {
  fridge: 'cold', 'fridge-small': 'cold', 'fridge-steel': 'cold', minibar: 'cold',
  chiller: 'cold', 'chiller-open': 'cold', 'cold-rack': 'cold', 'meat-rail': 'cold', 'drinks-machine': 'cold', 'counter-meat': 'cold', 'counter-fish': 'cold',
  'freezer-chest': 'frozen', 'freezer-ice': 'frozen',
};
export const coldOf = (piece: string): Cold | null => COLD[piece] ?? null;
/** Of a fridge this lies in the part that freezes. */
export const SOLD_FROZEN: ReadonlySet<ThingId> = new Set<ThingId>(['frozen-meal', 'frozen-veg', 'ice-cream-tub']);
