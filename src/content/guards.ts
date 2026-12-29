import type { ThingId } from './things.ts';
import type { PartOf } from './wounds.ts';

/**
 * What clothes do against teeth and nails: the share of bites on a part of the body that a garment turns into a bruise.
 * What it costs to wear is `COSTS` in `gear.ts`.
 */
export const GUARDS: Readonly<Partial<Record<ThingId, Readonly<Partial<Record<PartOf, number>>>>>> = {
  't-shirt': { chest: 0.05, belly: 0.05 },
  shirt: { chest: 0.08, belly: 0.08, arm: 0.06 },
  jumper: { chest: 0.22, belly: 0.2, arm: 0.2 },
  hoodie: { chest: 0.24, belly: 0.22, arm: 0.2, head: 0.06 },
  jacket: { chest: 0.36, belly: 0.32, arm: 0.32 },
  raincoat: { chest: 0.18, belly: 0.16, arm: 0.15 },
  'winter-coat': { chest: 0.62, belly: 0.58, arm: 0.55, leg: 0.12, head: 0.08 },
  'leather-jacket': { chest: 0.82, belly: 0.72, arm: 0.76, head: 0.06 },
  'police-vest': { chest: 0.95, belly: 0.9 },
  jeans: { leg: 0.42 },
  trousers: { leg: 0.25 },
  skirt: { leg: 0.05 },
  trainers: { foot: 0.55 },
  boots: { foot: 0.85, leg: 0.2 },
  'work-boots': { foot: 0.96, leg: 0.25 },
  cap: { head: 0.05 },
  // What is worn over clothes. Teeth do not go through a work glove at once, and a wool one hardly stops nails.
  'work-gloves': { hand: 0.8 },
  'wool-gloves': { hand: 0.22 },
  'bike-helmet': { head: 0.5 },
  'motorcycle-helmet': { head: 0.95 },
  'hard-hat': { head: 0.42 },
  'woolly-hat': { head: 0.1 },
  'gas-mask': { head: 0.45 },
  'knee-pads': { leg: 0.3 },
  'firefighter-jacket': { chest: 0.86, belly: 0.82, arm: 0.86, head: 0.15 },
};
