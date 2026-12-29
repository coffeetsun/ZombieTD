import type { Slot, ThingId } from './things.ts';

/**
 * What can be worn over the clothes that a look has: gloves, helmets, pads and masks. The look of a person is a list of
 * garments, and none of these is among the clothes that people wear by chance, so they have a table of their own. What
 * they turn is in `guards.ts`. Things that a cupboard gives are made by the rule for things, which knows only garments
 * (`garment` in `things/kit.ts`): nothing here may be put there, or what is in every cupboard would change.
 */
export type WornSlot = Slot | 'hands' | 'knees';
/** How it is drawn on somebody. */
export const GEAR_LOOKS = ['workGloves', 'woolGloves', 'bikeHelmet', 'fullHelmet', 'hardHat', 'woollyHat', 'gasMask', 'kneePads'] as const;
export type GearLook = (typeof GEAR_LOOKS)[number];

/** What wearing something takes: the share of the pace that is left, how much more breath everything costs, and how much longer hands take. */
export interface Cost {
  pace: number;
  breath: number;
  hands: number;
}
export interface Gear {
  slot: WornSlot;
  shows?: GearLook;
  /** One that is a garment to whoever draws it: a cut in the list of its slot in `looks.ts`, and the place of its colour. */
  as?: { style: string; colour: number };
}
export const GEAR: Readonly<Partial<Record<ThingId, Gear>>> = {
  'work-gloves': { slot: 'hands', shows: 'workGloves' },
  'wool-gloves': { slot: 'hands', shows: 'woolGloves' },
  'bike-helmet': { slot: 'head', shows: 'bikeHelmet' },
  'motorcycle-helmet': { slot: 'head', shows: 'fullHelmet' },
  'hard-hat': { slot: 'head', shows: 'hardHat' },
  'woolly-hat': { slot: 'head', shows: 'woollyHat' },
  'gas-mask': { slot: 'mouth', shows: 'gasMask' },
  'knee-pads': { slot: 'knees', shows: 'kneePads' },
  'firefighter-jacket': { slot: 'top', as: { style: 'coat', colour: 0 } },
};

const cost = (pace: number, breath: number, hands = 1): Cost => ({ pace, breath, hands });
/**
 * What is heavy, stiff or close costs a little of everything. What is not here costs nothing, and nothing is here that
 * somebody can set out in: whoever walked in that before clothes cost anything walks as they did.
 */
export const COSTS: Readonly<Partial<Record<ThingId, Cost>>> = {
  'leather-jacket': cost(0.99, 1.03),
  'police-vest': cost(0.97, 1.07),
  'firefighter-jacket': cost(0.95, 1.12, 1.05),
  'work-boots': cost(0.975, 1.04),
  'work-gloves': cost(1, 1, 1.12),
  'wool-gloves': cost(1, 1, 1.06),
  'motorcycle-helmet': cost(0.985, 1.09),
  'hard-hat': cost(1, 1.01),
  'gas-mask': cost(0.97, 1.22),
  'knee-pads': cost(0.985, 1.02),
};
