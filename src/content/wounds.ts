/**
 * Wounds: where they are, what kind, what each takes from somebody until it is healed, and what comes of one that nobody
 * treats. The rules in `src/sim/body/wounds.ts` only use these numbers. Hours and days are of the game: an hour is a
 * hundred seconds of play. `deep` of a wound is from 0, hardly anything, to 1.
 */

export const PLACES = ['head', 'chest', 'belly', 'arm-left', 'arm-right', 'hand-left', 'hand-right', 'leg-left', 'leg-right', 'foot-left', 'foot-right'] as const;
export type Place = (typeof PLACES)[number];
export const PARTS_OF = ['head', 'chest', 'belly', 'arm', 'hand', 'leg', 'foot'] as const;
export type PartOf = (typeof PARTS_OF)[number];
export const partOf = (place: Place): PartOf => place.split('-')[0] as PartOf;

export const WOUND_KINDS = ['bruise', 'scratch', 'cut', 'deep', 'bite', 'sprain', 'break'] as const;
export type WoundKind = (typeof WOUND_KINDS)[number];

/** What somebody can do about a wound, and a sprain or a break is held still. */
export type Need = 'clean' | 'bind' | 'sew' | 'splint';

export interface WoundFacts {
  /** Health that it takes at once, by how deep it is: from least to most. */
  hurts: readonly [number, number];
  /** Health that it takes in an hour while it bleeds, at its deepest, and hours until it stops by itself. */
  bleeds: number;
  stops: number;
  /** Days until it is healed, from least to most, for somebody who does nothing about it. */
  days: readonly [number, number];
  /** How much of what a part of the body loses at most (`TAKES_FROM`) it takes, from 0 to 1. */
  weighs: number;
  /** What helps. */
  wants: readonly Need[];
  /** How often it festers when nobody cleans or binds it. */
  festers: number;
}
const facts = (hurts: [number, number], bleeds: number, stops: number, days: [number, number], weighs: number, wants: Need[], festers: number): WoundFacts => ({ hurts, bleeds, stops, days, weighs, wants, festers });

export const WOUNDS: Readonly<Record<WoundKind, WoundFacts>> = {
  //              hurts at once  bleeds stops  days      weighs wants                   festers
  bruise: facts([0.01, 0.03], 0, 0, [1.5, 4], 0.3, [], 0),
  scratch: facts([0.01, 0.025], 0.008, 1, [1.5, 3], 0.22, ['clean', 'bind'], 0.1),
  cut: facts([0.03, 0.07], 0.035, 3, [4, 7], 0.55, ['clean', 'bind'], 0.28),
  /** It does not stop by itself for most of a day. */
  deep: facts([0.08, 0.16], 0.11, 20, [9, 15], 1, ['clean', 'sew', 'bind'], 0.5),
  bite: facts([0.05, 0.11], 0.05, 5, [5, 10], 0.75, ['clean', 'bind'], 0.38),
  sprain: facts([0.01, 0.02], 0, 0, [3, 6], 0.7, ['splint'], 0),
  /** Nothing gives one yet: falls come later. */
  break: facts([0.08, 0.14], 0, 0, [28, 42], 1.3, ['splint'], 0),
};

/** How much of what its kind does a wound does that is hardly deep: how much it weighs, bleeds and festers, as shares of what the deepest does. No wound weighs over `most`. */
export const DEEP = { weighs: 0.45, bleeds: 0.4, festers: [0.6, 1.4], most: 1.3 } as const;
/** What is left of the bleeding when it is sewn, or bound with what is made for it or with a rag, how much sooner it stops by itself then, and what sewing leaves of it at once. Less than `least`, health in an hour, is nothing that anybody notices. */
export const BLEEDS = { sewn: 0.1, bandage: 0.06, rag: 0.22, sooner: { bound: 6, sewn: 6 }, sews: 0.3, least: 0.004, /** So much of it wakes a sleeper. */ wakes: 0.012 } as const;
/** With as many wounds as are kept, one more makes the nearest so much deeper. */
export const DEEPER = 0.15;

/** What a wound takes from somebody at its worst, by where it is: the share of their pace that is left, whether they still run, how much sooner they are out of breath, how much longer their hands take, and what is left of their blows. */
export interface Takes {
  pace: number;
  /** From this weight on they do not run. */
  noRun: number;
  breath: number;
  hands: number;
  blows: number;
}
const takes = (pace: number, noRun: number, breath: number, hands: number, blows: number): Takes => ({ pace, noRun, breath, hands, blows });
export const TAKES_FROM: Readonly<Record<PartOf, Takes>> = {
  //            pace  no run  breath hands blows
  head: takes(0.94, Infinity, 1.2, 1.25, 0.85),
  chest: takes(0.96, Infinity, 1.9, 1.05, 0.88),
  belly: takes(0.9, 0.9, 1.5, 1.05, 0.88),
  arm: takes(1, Infinity, 1, 1.45, 0.62),
  hand: takes(1, Infinity, 1, 1.5, 0.74),
  leg: takes(0.66, 0.6, 1.25, 1, 0.92),
  foot: takes(0.74, 0.7, 1.15, 1, 0.95),
};
/** Hurt so badly, a hand holds nothing that wants both. Hurt so badly, neither does it hold anything at all to fight with. */
export const GRIP = { both: 0.38, any: 0.72 } as const;

/** Stages of healing: what is left of the wound below which each begins, and what it still takes then. */
export const HEALING = [
  { stage: 'fresh', below: 1.01, takes: 1 },
  { stage: 'closing', below: 0.7, takes: 0.7 },
  { stage: 'mending', below: 0.3, takes: 0.35 },
] as const;
export type Healing = (typeof HEALING)[number]['stage'];

/** How much faster it heals: bound with what is made for it or with a rag, sewn, held still, asleep; and how much slower for somebody who goes hungry, thirsty or without sleep, or moves about on it. */
export const HEALS = { bandage: 1.4, rag: 1.15, sewn: 1.7, splint: 1.6, asleep: 1.7, needy: 0.55, exerts: 0.75 } as const;
/** So many wounds are kept. One more makes the nearest worse. */
export const MOST_WOUNDS = 6;
/** Health comes back only at this share of the usual while a wound is open, and not at all while one bleeds. */
export const OPEN_HEALS = 0.5;

/** A bandage or a rag is soaked after so many days, and then does nothing more. */
export const SOAKED = 2;

/** Hours after which a wound that nobody cleaned or bound may fester, what it does then, and what it takes of the health an hour. */
export const FESTER = { after: [20, 44], lasts: [48, 84], takes: 0.0035, worse: 1.5, /** Cleaned and bound it is over within so many hours, and with the right medicine sooner. */ treated: 26, medicine: 10, /** How often it still does that when it was cleaned, and when it was bound. */ cleaned: 0.2, bound: 0.6, /** What it does to all of them, beside what the wound takes. */ does: { pace: 0.94, runs: true, breath: 1.2, hands: 1.1, blows: 0.94 } } as const;

/**
 * Infection by a bite: how often, from the shallowest to the deepest. Cleaned within the hour it falls to a small part,
 * later to a larger one; the right medicine within a day stops it. The fever comes after some hours and lasts for days.
 */
export const INFECTION = {
  often: [0.3, 0.75],
  cleaned: { within: 1, soon: 0.2, later: 0.75, until: 8 },
  /** Hours after the bite within which the right medicine stops it, also a fever that has begun: that one is over in so many hours. */
  medicine: 24,
  stops: 6,
  after: [9, 20],
  lasts: [72, 120],
  /** What the medicine leaves of the days of a fever that has begun. */
  shortens: 0.45,
} as const;

/** What fever does: slow, weak, out of breath, thirsty, in need of rest; and how dim the edges of what they see are. It comes and goes over its first and last hours. */
export const FEVER = { pace: 0.72, runs: false, breath: 2.1, hands: 1.5, blows: 0.62, water: 1.7, rest: 1.35, dims: 0.75, /** How far on it is when they cannot run any more, and hours that they sleep longer with it. */ noRun: 0.4, sleeps: 4, rises: 6, falls: 14, /** Pills against it take so much of that away. */ eased: 0.5 } as const;

/** Pain: how much of the good of sleep a wound takes at its worst, and how much of all that wounds take a pill leaves, for so many hours. */
export const PAIN = { sleep: 0.35, eased: 0.55, hours: 6 } as const;

/** Where they bite and scratch somebody whom they hold, from before and from behind, by how often. */
export const BITTEN: Readonly<Record<'before' | 'behind', readonly (readonly [Place, number])[]>> = {
  before: [['arm-left', 24], ['arm-right', 24], ['hand-left', 13], ['hand-right', 13], ['chest', 9], ['head', 7], ['belly', 4], ['leg-left', 3], ['leg-right', 3]],
  behind: [['head', 26], ['chest', 26], ['arm-left', 20], ['arm-right', 20], ['belly', 4], ['leg-left', 2], ['leg-right', 2]],
};
