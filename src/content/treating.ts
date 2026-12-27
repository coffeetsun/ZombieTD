import type { ThingId } from './things.ts';

/**
 * What each thing does for a wound: how well, from 0 to 1, and how many times one of it does it. Only these numbers
 * decide; the tags in `things.ts` say the same in words. Seconds are of play, and one of them is 0.6 minutes of the game.
 */
export interface Remedy {
  good: number;
  /** One of it is used up after so many times. */
  uses: number;
}
type Remedies = Readonly<Partial<Record<ThingId, Remedy>>>;
const r = (good: number, uses: number): Remedy => ({ good, uses });

/** Cleans it. Plain water does so as well, only half as good: `WATER_CLEANS`. */
export const CLEANS: Remedies = {
  disinfectant: r(1, 10),
  'rubbing-alcohol': r(1, 12),
  'first-aid-kit': r(1, 6),
  ointment: r(0.85, 8),
  'spirits-bottle': r(0.8, 6),
  soap: r(0.8, 30),
  vinegar: r(0.6, 8),
};
/** Soap wants water beside it. Millilitres that washing takes, and how good water alone is. */
export const WASHES: ReadonlySet<ThingId> = new Set<ThingId>(['soap']);
export const WATER_CLEANS = { ml: 250, good: 0.5 } as const;
/** From so good on it is clean at once. Below, it is as if it had been done after the first hour. */
export const CLEAN = 0.75;

/** Binds it: from 0.6 on it is a real bandage, below that a rag. A plaster is only for what is shallow. */
export const BINDS: Remedies = {
  'bandage-roll': r(1, 3),
  'gauze-pack': r(0.95, 3),
  'first-aid-kit': r(1, 6),
  'plaster-box': r(0.7, 8),
  'sanitary-pads': r(0.6, 6),
  'medical-tape': r(0.4, 6),
  'cotton-wool': r(0.35, 6),
  towel: r(0.45, 2),
  scarf: r(0.4, 1),
  socks: r(0.25, 1),
  't-shirt': r(0.4, 2),
  shirt: r(0.4, 2),
  underwear: r(0.25, 1),
  dress: r(0.4, 3),
};
export const REAL_BANDAGE = 0.6;
/** Only for wounds that are no deeper than this, and not for deep ones at all. */
export const SHALLOW: Readonly<Partial<Record<ThingId, number>>> = { 'plaster-box': 0.5 };

/** Sews it: how often it goes well for somebody who never did it, and what practice adds. */
export const SEWS: Remedies = { 'suture-kit': r(0.72, 3), 'first-aid-kit': r(0.6, 6), 'sewing-kit': r(0.45, 8) };
export const SEWN = { skill: 0.4, inPain: 0.8, /** From so much pain on. */ pain: 0.5, /** What one that goes wrong makes it deeper by, and the health it costs. */ wrong: { deeper: 0.08, hurts: 0.02 } } as const;

/** Holds a sprain or a break still. */
export const SPLINTS: Remedies = { splint: r(1, 1), 'table-leg': r(0.6, 1), umbrella: r(0.5, 1), crutch: r(0.6, 1) };

/** Taken with nothing else. */
export type Pill = 'pain' | 'fever' | 'medicine';
export const PILLS: Readonly<Partial<Record<ThingId, { against: readonly Pill[]; uses: number }>>> = {
  painkillers: { against: ['pain', 'fever'], uses: 8 },
  'fever-pills': { against: ['fever'], uses: 8 },
  antibiotics: { against: ['medicine'], uses: 2 },
};

/** Seconds of play that each takes with well hands, and what practice takes off. */
export const TREATS = { clean: 5, bind: 6, sew: 16, splint: 8, pill: 2, skilled: 0.35 } as const;
/** What treating one wound adds to practice, of what is still missing. Sewing counts three times. */
export const LEARNS = { each: 0.03, sew: 3 } as const;
