/**
 * How the body of the person moves, as numbers. The rules in `src/sim/body/` only use them. Rates are for an hour of the
 * game, which is a hundred seconds of play. When in doubt a need is slower and its warning earlier: they are a reason to go
 * out, not a chore.
 */

/** What somebody does just now, as the body counts it. */
export type Doing = 'stand' | 'walk' | 'run' | 'ride' | 'sit' | 'lie' | 'sleep' | 'fight';

/** Stages of a need, from well to bad. */
export const STAGES = ['fine', 'low', 'bad', 'worst', 'dying'] as const;
export type Stage = (typeof STAGES)[number];

export interface Need {
  /** As much as goes in: nobody eats or drinks beyond it. */
  most: number;
  /** What an hour takes, awake and asleep, and how much more running takes. */
  awake: number;
  asleep: number;
  running: number;
  /** Below each of these the next stage begins: low, bad, worst, dying. */
  below: readonly [low: number, bad: number, worst: number, dying: number];
  /** Nobody owes more than this. */
  least: number;
  /** While somebody is behind, what goes in counts so many times: a body that starved does not need all of the missed days again. */
  makesUp: number;
}

/** Kilocalories. Full at eight, somebody is peckish the next morning, hungry after a day and a bit, weak on the third day, and in danger after five. */
export const FOOD: Need = { most: 2600, awake: 100, asleep: 70, running: 2, below: [1000, 0, -2100, -8000], least: -26000, makesUp: 3 };
/** Millilitres, of which a day takes some two litres. Thirsty by the evening, parched after a day, in danger on the third. */
export const WATER: Need = { most: 2100, awake: 100, asleep: 45, running: 2.2, below: [900, 0, -1300, -2000], least: -6000, makesUp: 2 };

/** Hours of rest that are left. Somebody who slept well is tired after fourteen hours, worn out after a night without sleep, and falls asleep where they are before the second one is over. */
export const REST = { most: 16, awake: 1, sitting: 0.6, below: [2, -4, -14], /** Here they fall asleep on the spot. */ least: -27, /** What an hour of sleep in a good bed gives. */ sleep: 2.1 } as const;

/** Health, from 0 to 1. Hunger and thirst take of it: so much an hour in the stage of dying, by need. What wounds take is in `wounds.ts`. */
export const HEALTH = { starving: 0.0058, parching: 0.03, /** What comes back in an hour while nothing is worse than low. */ heals: 0.018, asleep: 1.8, /** From here down it is said. */ low: 0.6, bad: 0.3 } as const;

/** Breath, from 0 to 1, by the hour of the game: a run from full lasts some hundred seconds of play, and it is back within a minute. */
export const STAMINA = {
  takes: { run: 1, walk: 0, /** On a bicycle that goes faster than anybody runs. */ ride: 0.4 },
  /** In a fight nobody gets any back: each blow says itself what it costs. */
  gives: { stand: 2.6, walk: 1.7, ride: 0, sit: 3.2, lie: 3.6, sleep: 4, fight: 0 },
  /** Out of breath they only walk, until it is back so far. */
  again: 0.35,
  /** Running with a weight that slows them takes so much more at the most that lets them run. */
  loaded: 1.2,
  /** A heavy load takes it even at a walk, and nothing comes back but by standing: grams from which on, and how much. */
  heavy: 26000,
  heavyWalk: 0.55,
} as const;

/** What each stage does: the share of the pace that is left, whether they still run, how much sooner they are out of breath, and how much longer their hands take. */
export interface Effect {
  pace: number;
  runs: boolean;
  breath: number;
  hands: number;
  /** What is left of how quick, sure and hard their blows are. */
  blows: number;
}
/** Whoever is slow with their hands strikes less well too, but not by as much. */
const does = (pace: number, runs: boolean, breath: number, hands: number): Effect => ({ pace, runs, breath, hands, blows: 1 / Math.sqrt(hands) });
const NOTHING = does(1, true, 1, 1);
export const EFFECTS: Readonly<Record<'food' | 'water' | 'rest', Readonly<Record<Stage, Effect>>>> = {
  food: { fine: NOTHING, low: NOTHING, bad: does(0.96, true, 1.25, 1.1), worst: does(0.84, true, 1.8, 1.3), dying: does(0.7, false, 2.5, 1.6) },
  water: { fine: NOTHING, low: NOTHING, bad: does(0.94, true, 1.4, 1.15), worst: does(0.82, true, 2, 1.35), dying: does(0.66, false, 2.6, 1.7) },
  rest: { fine: NOTHING, low: does(1, true, 1.15, 1.05), bad: does(0.94, true, 1.4, 1.2), worst: does(0.82, true, 2, 1.5), dying: does(0.7, false, 2.5, 1.8) },
};
/** Nobody gets slower than this by needs. */
export const SLOWEST = 0.5;

/** Bad food and bad water: hours until it is felt, how long it lasts, what it does, and how much more water it takes. A day of weakness and nothing worse. Fever is in `wounds.ts`. */
export const ILL = { after: [1, 4], lasts: [16, 26], does: does(0.8, false, 1.8, 1.35), water: 1.4 } as const;
/** How likely each of them makes somebody ill. */
export const RISKS = { going: 0.06, spoiled: 0.6, raw: 0.4, water: 0.38 } as const;
/** How much smaller the risk is for only a mouthful, by the kilocalories or millilitres of a whole portion. */
export const PORTION = { food: 500, water: 600 } as const;

/** One meal is no larger than this, in kilocalories, and one drink, in millilitres. */
export const [MEAL, DRAUGHT] = [900, 700] as const;
/** Real seconds that eating and drinking take: at least, for each hundred kilocalories or millilitres, and at most. */
export const TAKES = { eat: [1.6, 0.35, 5], drink: [1.2, 0.2, 3] } as const;

/** Somebody is this well when a game begins at eight in the morning. */
export const FRESH = { food: 2200, water: 1800, rest: 15, stamina: 1, health: 1 } as const;

/** Sleep: what makes it worse or better, and when it ends. Hours, and shares of what an hour gives. */
export const SLEEP = {
  /** A door that stands open, a lamp that burns, a need that presses, lying on the bare floor. */
  open: 0.7, /** And behind a door that is locked they sleep deeper than behind one that is only shut. */ locked: 1.08, lit: 0.93, needy: 0.88, floor: 0.6,
  /** A sleeping bag on the floor; a pillow and a blanket that they carry add so much each. */
  bag: 0.88, extra: 0.04,
  /** Somebody this rested does not fall asleep for the night, only for a nap. */
  wideAwake: 12.5,
  nap: 1,
  /** Who lies down after the first of these hours sleeps until the second even when they are rested sooner. */
  night: [20, 6],
  longest: 13,
  /** Hunger and thirst wake nobody sooner than this. */
  least: 2.5,
  /** From so much on it makes the day safe: hours behind a closed door. */
  counts: 1,
  /** Whoever falls down for want of sleep lies there so long at least. */
  falls: 4,
} as const;
/** Real seconds in which a night of eight hours goes by, and a nap of one. */
export const NIGHT_TAKES = 9;
export const NAP_TAKES = 3;
