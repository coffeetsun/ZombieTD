import type { ThingId } from './things.ts';
import type { PartOf } from './wounds.ts';

/**
 * What clothes do against teeth and nails: the share of bites on a part of the body that a garment turns into a bruise.
 * Only what the drawn person can wear is here. Gloves, helmets, vests and pads that are carried do nothing until step 5
 * lets them be worn.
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
};
