import type { NoiseKind } from './zombies.ts';
import type { ThingId } from './things.ts';

/**
 * What somebody fights with: their hands and feet, whatever they grabbed, and what is made for it. Every number of a
 * blow is here, and the rules in `src/sim/fight/` only use them. Metres, seconds, and shares from 0 to 1. One of the
 * turned takes some 100 of `harm` until it lies for good (`TAKES_SO_MUCH` in `zombies.ts`).
 *
 * Things that stun, shields, bows, slingshots and guns are not here: nobody can use them yet.
 */

export const RANKS = ['hands', 'grabbed', 'proper'] as const;
export type Rank = (typeof RANKS)[number];
/** What is learned by doing it: each kind of weapon by itself. */
export const SKILLS = ['hands', 'blunt', 'blade', 'long', 'gun'] as const;
export type WeaponSkill = (typeof SKILLS)[number];
/** How it is drawn in a hand. */
export const SHAPES = ['none', 'stick', 'club', 'bar', 'knife', 'machete', 'hammer', 'axe', 'pan', 'bottle', 'pole', 'spear', 'fork', 'shovel', 'tool'] as const;
export type WeaponShape = (typeof SHAPES)[number];

export interface Weapon {
  rank: Rank;
  skill: WeaponSkill;
  /** Metres from the middle of one to the middle of the other at which it lands. They reach for somebody from 0.95. */
  reach: number;
  /** Seconds from one blow to the next, for somebody with breath. */
  takes: number;
  /** How hard it lands. */
  harm: number;
  /** How often one that lands stops them for a moment, and throws them down. */
  staggers: number;
  falls: number;
  /** The share of all breath that a blow costs. */
  tires: number;
  /** How far one is heard, by the name of a noise. */
  loud: NoiseKind;
  /** Blows that land until it is broken, or dull. Infinity for what does not wear. */
  lasts: number;
  /** Dull ones still cut a little: what is left of the harm. Without it the thing breaks and is gone. */
  dulls?: number;
  /** It takes both hands. */
  both: boolean;
  shape: WeaponShape;
}

type More = Partial<Pick<Weapon, 'loud' | 'dulls' | 'both'>>;
const w = (rank: Rank, skill: WeaponSkill, shape: WeaponShape, reach: number, takes: number, harm: number, staggers: number, falls: number, tires: number, lasts: number, more: More = {}): Weapon =>
  ({ rank, skill, shape, reach, takes, harm, staggers, falls, tires, lasts, loud: 'blow', both: false, ...more });

/** Bare hands: a shove at one that stands, which always makes room, and a kick at one that lies, which is how they finish it. */
export const SHOVE = w('hands', 'hands', 'none', 0.98, 1.3, 1, 1, 0.2, 0.034, Infinity, { loud: 'scuffle' });
export const KICK = w('hands', 'hands', 'none', 0.95, 1.05, 4.2, 0, 0, 0.022, Infinity, { loud: 'scuffle' });

const both: More = { both: true };
const loud: More = { loud: 'clang' };
/** Of the 349 things, those that one could hold up to somebody. What is not here is no weapon. */
export const WEAPONS_BY_ID: Readonly<Partial<Record<ThingId, Weapon>>> = {
  //                    rank       skill    shape      reach takes harm stag  falls tires lasts
  // Made for it, or as good as.
  'baseball-bat': w('proper', 'blunt', 'club', 1.25, 1.25, 31, 0.82, 0.24, 0.032, 110, both),
  'nail-bat': w('proper', 'blunt', 'club', 1.25, 1.3, 38, 0.8, 0.22, 0.035, 60, both),
  'cricket-bat': w('proper', 'blunt', 'club', 1.2, 1.35, 33, 0.84, 0.26, 0.037, 130, both),
  'golf-club': w('proper', 'blunt', 'stick', 1.25, 1.15, 25, 0.66, 0.14, 0.026, 26, both),
  'hockey-stick': w('proper', 'blunt', 'stick', 1.3, 1.2, 25, 0.72, 0.18, 0.028, 45, both),
  'metal-pipe': w('proper', 'blunt', 'bar', 1.1, 1.25, 31, 0.76, 0.2, 0.036, 400, loud),
  crowbar: w('proper', 'blunt', 'bar', 1.08, 1.25, 32, 0.76, 0.2, 0.038, 900, loud),
  hammer: w('proper', 'blunt', 'hammer', 0.92, 0.95, 26, 0.6, 0.1, 0.024, 300),
  'police-baton': w('proper', 'blunt', 'stick', 1.02, 0.9, 21, 0.68, 0.14, 0.02, 400),
  sledgehammer: w('proper', 'blunt', 'hammer', 1.25, 2.1, 62, 0.95, 0.55, 0.085, 500, both),
  'kitchen-knife': w('proper', 'blade', 'knife', 0.86, 0.85, 29, 0.34, 0.03, 0.02, 45, { dulls: 0.45, loud: 'scuffle' }),
  'hunting-knife': w('proper', 'blade', 'knife', 0.86, 0.8, 31, 0.34, 0.03, 0.019, 110, { dulls: 0.55, loud: 'scuffle' }),
  cleaver: w('proper', 'blade', 'knife', 0.88, 1, 34, 0.46, 0.06, 0.026, 80, { dulls: 0.55 }),
  machete: w('proper', 'blade', 'machete', 1.06, 1.1, 41, 0.52, 0.1, 0.031, 120, { dulls: 0.5 }),
  hatchet: w('proper', 'blade', 'axe', 0.98, 1.1, 39, 0.58, 0.12, 0.031, 160, { dulls: 0.6 }),
  axe: w('proper', 'blade', 'axe', 1.25, 1.7, 58, 0.78, 0.3, 0.062, 200, { dulls: 0.6, both: true }),
  'homemade-spear': w('proper', 'long', 'spear', 1.7, 1.25, 27, 0.55, 0.05, 0.028, 30, both),
  shovel: w('proper', 'long', 'shovel', 1.45, 1.45, 31, 0.78, 0.26, 0.044, 140, { both: true, loud: 'clang' }),
  'garden-fork': w('proper', 'long', 'fork', 1.5, 1.4, 31, 0.6, 0.1, 0.042, 120, both),
  hoe: w('proper', 'long', 'fork', 1.5, 1.45, 27, 0.64, 0.14, 0.04, 70, both),
  pickaxe: w('proper', 'long', 'axe', 1.35, 1.85, 56, 0.84, 0.36, 0.07, 260, both),
  // Grabbed: whatever was nearest.
  'frying-pan': w('grabbed', 'blunt', 'pan', 0.98, 1.1, 14, 0.62, 0.1, 0.03, 7, loud),
  'cooking-pot': w('grabbed', 'blunt', 'pan', 0.9, 1.25, 12, 0.6, 0.1, 0.034, 7, loud),
  kettle: w('grabbed', 'blunt', 'pan', 0.9, 1.15, 10, 0.5, 0.06, 0.028, 6, loud),
  // Bottles go to pieces with the first blow that lands: what the others keep of their wear is, with these, how full they are.
  'wine-bottle': w('grabbed', 'blunt', 'bottle', 0.94, 1, 15, 0.56, 0.08, 0.024, 1, loud),
  'beer-bottle': w('grabbed', 'blunt', 'bottle', 0.92, 0.95, 13, 0.5, 0.06, 0.022, 1, loud),
  'spirits-bottle': w('grabbed', 'blunt', 'bottle', 0.94, 1, 15, 0.56, 0.08, 0.024, 1, loud),
  umbrella: w('grabbed', 'long', 'pole', 1.15, 1, 8, 0.46, 0.05, 0.022, 6, { loud: 'scuffle' }),
  'table-leg': w('grabbed', 'blunt', 'club', 1.1, 1.1, 15, 0.64, 0.12, 0.028, 6),
  plank: w('grabbed', 'blunt', 'club', 1.3, 1.9, 17, 0.8, 0.3, 0.062, 7, both),
  crutch: w('grabbed', 'long', 'pole', 1.25, 1.2, 11, 0.58, 0.1, 0.028, 7),
  broom: w('grabbed', 'long', 'pole', 1.45, 1.2, 8, 0.52, 0.07, 0.025, 5, both),
  mop: w('grabbed', 'long', 'pole', 1.45, 1.3, 9, 0.52, 0.08, 0.029, 6, both),
  'fishing-rod': w('grabbed', 'long', 'pole', 1.4, 1.1, 5, 0.3, 0.02, 0.02, 3, both),
  wrench: w('grabbed', 'blunt', 'tool', 0.88, 0.95, 14, 0.48, 0.05, 0.022, 200),
  'adjustable-spanner': w('grabbed', 'blunt', 'tool', 0.88, 1, 15, 0.5, 0.06, 0.024, 200),
  'bolt-cutters': w('grabbed', 'blunt', 'bar', 1.1, 1.7, 17, 0.72, 0.18, 0.055, 90, { both: true, loud: 'clang' }),
  screwdriver: w('grabbed', 'blade', 'knife', 0.82, 0.8, 13, 0.24, 0.02, 0.018, 60, { loud: 'scuffle' }),
  scissors: w('grabbed', 'blade', 'knife', 0.8, 0.8, 12, 0.22, 0.02, 0.018, 7, { loud: 'scuffle' }),
  'medical-scissors': w('grabbed', 'blade', 'knife', 0.8, 0.8, 10, 0.2, 0.02, 0.018, 6, { loud: 'scuffle' }),
  'garden-shears': w('grabbed', 'blade', 'knife', 0.95, 1.1, 15, 0.36, 0.04, 0.026, 26, both),
  'pocket-knife': w('grabbed', 'blade', 'knife', 0.8, 0.8, 14, 0.22, 0.02, 0.018, 30, { dulls: 0.5, loud: 'scuffle' }),
  'hand-saw': w('grabbed', 'blade', 'machete', 0.95, 1.1, 11, 0.3, 0.03, 0.026, 8),
  trowel: w('grabbed', 'blade', 'knife', 0.82, 0.85, 10, 0.26, 0.02, 0.019, 40, { loud: 'scuffle' }),
};

/** Where a blow goes, how often, and what it does there: harm, and how much sooner they stagger and fall. */
export const HITS = [
  { where: 'head', often: 0.3, harm: 1.55, staggers: 1.15, falls: 1.4 },
  { where: 'body', often: 0.52, harm: 0.88, staggers: 1, falls: 0.8 },
  { where: 'leg', often: 0.18, harm: 0.6, staggers: 0.8, falls: 1.7 },
] as const;
export type HitPart = (typeof HITS)[number]['where'];

/** What makes a blow surer or not, stronger and faster. */
export const BLOWS = {
  /** How often a blow of somebody with breath lands on one that comes at them. */
  sure: { hands: 0.97, grabbed: 0.8, proper: 0.85 },
  least: 0.2,
  most: 0.98,
  /** The share of a blow after which it lands. */
  lands: 0.42,
  /** Out of breath: what is left of how sure and how hard it is, and how much longer it takes. In between it goes evenly, from the first share of breath down. */
  tired: { from: 0.45, sure: 0.68, harm: 0.72, takes: 1.75 },
  /** Each other one in reach takes the eye off this one. */
  beside: { sure: 0.1, takes: 0.07 },
  /** One that looks the other way, and one that lies. */
  unseen: { sure: 0.98, harm: 1.7 },
  lying: { sure: 0.97, harm: 1.35 },
  /** How much harder or softer than usual one lands, by chance. */
  spread: 0.22,
  /** A two-handed one with a bag in one hand. */
  handFull: 0.8,
  /** Hurt so that nothing is left of their blows (`blows` of the body): what is left of how sure and how hard one is, and the share of its pace below which it never falls. */
  hurt: { sure: 0.5, harm: 0.6, pace: 0.3 },
  /** Metres that one still reaches further than it is begun from, and seconds of the way of one that comes that are counted as near already. */
  leans: 0.16,
  comes: 0.4,
  /** Seconds that somebody takes to see a lurch coming, before they shove by themselves. */
  sees: 0.18,
} as const;

/** How somebody goes after the one that they were sent at. */
export const GOES = {
  /** Metres within which they wait for one that comes at them, and seconds that they do so at most. */
  waits: 2.7,
  patient: 2.2,
  /** From so near they go right up to it, in metres, and stand at this share of what their weapon reaches. */
  close: 4,
  stands: 0.84,
  /** Seconds between two looks at where it is by now, and after so many without a way there they give up. */
  again: 0.3,
  tries: 4,
} as const;

/** What practice does, at all of it: 1. */
export const PRACTICE = {
  /** What a blow that lands adds, of what is still missing; one that finishes adds so many times that. */
  each: 0.0045,
  finish: 3,
  /** What all of it takes off the time and the breath of a blow, and adds to how sure and how hard it is. */
  takes: 0.22,
  tires: 0.3,
  sure: 0.13,
  harm: 0.2,
} as const;
