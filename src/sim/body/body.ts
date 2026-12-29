import { z } from 'zod';
import { FESTER, FEVER } from '../../content/wounds.ts';
import { type Doing, type Effect, EFFECTS, FOOD, FRESH, HEALTH, ILL, type Need, PORTION, REST, RISKS, SLOWEST, type Stage, STAGES, STAMINA, WATER } from '../../content/body.ts';
import { createRng } from '../../core/rng.ts';
import { bleeding, effectsOfWounds, feltFever, type Ill, ILLS, NO_PILLS, type Pills, withIll, type Wound, WoundSchema, woundsPassed } from './wounds.ts';

/**
 * The body of the person: a few numbers that move slowly. It is moved by game minutes and by what they do, takes the same
 * way for the same acts, and knows nothing of a screen. Nothing here changes what it is given.
 *
 * Wounds are a file of their own (`wounds.ts`): each adds an `Effect` to `effectsOf`, what they bleed goes off `health`,
 * and fever is another kind of `ill`. Whoever has none lives as if there were none.
 */
export interface Body {
  /** Kilocalories and millilitres that they still have, below zero what they are behind. */
  food: number;
  water: number;
  /** Hours until they would be worn out, below zero for longer than that. */
  rest: number;
  /** Breath and health, from 0 to 1. */
  stamina: number;
  health: number;
  /** Out of breath, until enough of it is back. */
  winded: boolean;
  /** What makes them weak, from one minute to another, counted from the first midnight. */
  ill: Ill[];
  wounds: Wound[];
  pills: Pills;
}

export const BodySchema: z.ZodType<Body> = z.object({
  food: z.number().min(FOOD.least).max(FOOD.most),
  water: z.number().min(WATER.least).max(WATER.most),
  rest: z.number().min(REST.least).max(REST.most),
  stamina: z.number().min(0).max(1),
  health: z.number().min(0).max(1),
  winded: z.boolean(),
  ill: z.array(z.object({ kind: z.enum(ILLS), from: z.number(), until: z.number() })),
  wounds: z.array(WoundSchema),
  pills: z.object({ pain: z.number(), fever: z.number(), medicine: z.number().nullable() }),
});

/** Somebody who slept and has had breakfast. */
export const freshBody = (): Body => ({ ...FRESH, winded: false, ill: [], wounds: [], pills: { ...NO_PILLS } });

/** What somebody does while time goes by: how hard, with what weight on them in grams, and on what they sleep. */
export interface Act {
  doing: Doing;
  /** Grams as they are felt. */
  load?: number;
  /** How well they sleep there, 1 in a good bed. */
  soft?: number;
  /** How much more breath it takes in what they wear. */
  stifles?: number;
}

/** The numbers that are needed for a while behave alike only for so many minutes: longer times are gone through in such steps. */
const STEP = 5;
const HOUR = 60;
const within = (v: number, least: number, most: number): number => Math.max(least, Math.min(most, v));

const stageBy = (value: number, below: readonly number[]): Stage => STAGES[below.filter((b) => value < b).length] as Stage;
export type NeedName = 'food' | 'water' | 'rest';
/** How it stands with each need. */
export const stagesOf = ({ food, water, rest }: Pick<Body, NeedName>): Record<NeedName, Stage> => ({ food: stageBy(food, FOOD.below), water: stageBy(water, WATER.below), rest: stageBy(rest, REST.below) });
export const isWorse = (a: Stage, than: Stage): boolean => STAGES.indexOf(a) > STAGES.indexOf(than);
export const isIll = ({ ill }: Pick<Body, 'ill'>, minute: number, kind: Ill['kind'] = 'stomach'): boolean => ill.some((i) => i.kind === kind && minute >= i.from && minute < i.until);

/** What a fever does that is only so far on. */
const ofFever = (on: number): Effect => ({ pace: 1 - (1 - FEVER.pace) * on, runs: on < FEVER.noRun, breath: 1 + (FEVER.breath - 1) * on, hands: 1 + (FEVER.hands - 1) * on, blows: 1 - (1 - FEVER.blows) * on });

/** All that slows somebody down just now, taken together. */
export function effectsOf(body: Body, minute: number): Effect {
  const stages = stagesOf(body);
  const fever = feltFever(body, minute);
  const all: Effect[] = [EFFECTS.food[stages.food], EFFECTS.water[stages.water], EFFECTS.rest[stages.rest], ...(isIll(body, minute) ? [ILL.does] : []), ...effectsOfWounds(body, minute), ...(fever > 0 ? [ofFever(fever)] : []), ...(isIll(body, minute, 'fester') ? [FESTER.does] : [])];
  return {
    pace: Math.max(SLOWEST, all.reduce((p, e) => p * e.pace, 1)),
    runs: !body.winded && all.every((e) => e.runs),
    breath: all.reduce((p, e) => p * e.breath, 1),
    hands: all.reduce((p, e) => p * e.hands, 1),
    blows: all.reduce((p, e) => p * e.blows, 1),
  };
}

const spent = (need: Need, doing: Doing): number => (doing === 'sleep' ? need.asleep : need.awake * (doing === 'run' || doing === 'fight' ? need.running : 1));

/** The body so many minutes later, `minute` being now. */
export function passed(body: Body, minutes: number, act: Act, minute: number): Body {
  let now = body;
  let at = minute;
  for (let left = minutes; left > 1e-9; ) {
    const step = Math.min(STEP, left);
    now = stepped(now, step / HOUR, act, at);
    at += step;
    left -= step;
  }
  return now;
}

function stepped(body: Body, hours: number, { doing, load = 0, soft = 1, stifles = 1 }: Act, minute: number): Body {
  const { food: hungry, water: thirsty } = stagesOf(body);
  const breath = effectsOf(body, minute).breath * stifles;
  const sleeps = doing === 'sleep';
  const fever = feltFever(body, minute);
  const food = within(body.food - spent(FOOD, doing) * hours, FOOD.least, FOOD.most);
  const water = within(body.water - spent(WATER, doing) * (isIll(body, minute) ? ILL.water : 1) * (1 + (FEVER.water - 1) * fever) * hours, WATER.least, WATER.most);
  const rest = within(body.rest + (sleeps ? (REST.sleep * soft) / (1 + (FEVER.rest - 1) * fever) : doing === 'sit' || doing === 'lie' ? -REST.awake * REST.sitting : -REST.awake) * (sleeps ? 1 : 1 + (FEVER.rest - 1) * fever) * hours, REST.least, REST.most);

  const heavy = load >= STAMINA.heavy;
  const gives = doing === 'run' ? -STAMINA.takes.run * breath * (1 + STAMINA.loaded * Math.min(1, load / STAMINA.heavy)) : doing === 'ride' ? -STAMINA.takes.ride * breath : doing === 'walk' && heavy ? -STAMINA.heavyWalk * breath : STAMINA.gives[doing] / Math.sqrt(breath);
  const stamina = within(body.stamina + gives * hours, 0, 1);
  const winded = stamina <= 0 || (body.winded && stamina < STAMINA.again);

  const starves = (hungry === 'dying' ? HEALTH.starving : 0) + (thirsty === 'dying' ? HEALTH.parching : 0);
  const isFed = !isWorse(hungry, 'low') && !isWorse(thirsty, 'low');
  const hurts = woundsPassed(body, { hours, minute, asleep: sleeps, exerts: doing === 'walk' || doing === 'run' || doing === 'ride' || doing === 'fight', needy: !isFed || isWorse(stagesOf(body).rest, 'bad') });
  const mends = starves === 0 && isFed ? HEALTH.heals * (sleeps ? HEALTH.asleep : 1) * hurts.mends : 0;
  const health = within(body.health + (mends - starves) * hours - hurts.lost, 0, 1);
  return { food, water, rest, stamina, health, winded, ill: hurts.ill, wounds: hurts.wounds, pills: hurts.pills };
}

/** Health goes down by a share of it all. Hunger, thirst and blood do it by the hour. */
export const hurt = (body: Body, by: number): Body => ({ ...body, health: within(body.health - by, 0, 1) });
export const isDead = ({ health }: Pick<Body, 'health'>): boolean => health <= 0;
/** Breath that is spent at once, as a share of it all: a blow, or a second in somebody's hands. */
export function spend(body: Body, by: number): Body {
  const stamina = within(body.stamina - by, 0, 1);
  return { ...body, stamina, winded: body.winded || stamina <= 0 };
}

/** What somebody can die of. */
export const DEATHS = ['thirst', 'hunger', 'blood', 'wounds', 'mauled'] as const;
export type Death = (typeof DEATHS)[number];
/** What they died of, for whoever says it: what took the most of them in the end. `held` while the turned had their hands on them. */
export function diedOf(body: Body, held = false, minute = 0): Death {
  if (held) return 'mauled';
  const { food, water } = stagesOf(body);
  const took: [Death, number][] = [['blood', bleeding(body, minute)], ['thirst', water === 'dying' ? HEALTH.parching : 0], ['hunger', food === 'dying' ? HEALTH.starving : 0]];
  const [of, most] = took.reduce((a, b) => (b[1] > a[1] ? b : a));
  return most > 0 ? of : 'wounds';
}

/** How much more goes into them of a need: what they are behind counts more, so less is needed to be well again. */
function roomFor(value: number, { most, makesUp }: Need): number {
  return value >= 0 ? most - value : most - value / makesUp;
}
export const roomForFood = ({ food }: Pick<Body, 'food'>): number => roomFor(food, FOOD);
export const roomForWater = ({ water }: Pick<Body, 'water'>): number => roomFor(water, WATER);
/** The value once so much more has gone in. */
function filled(value: number, more: number, need: Need): number {
  if (value >= 0) return Math.min(need.most, value + more);
  const behind = -value / need.makesUp;
  return more <= behind ? value + more * need.makesUp : Math.min(need.most, more - behind);
}

/** What goes in at once, and what may be wrong with it. */
export interface Swallowed {
  kcal: number;
  ml: number;
  bad?: 'going' | 'spoiled' | 'raw' | 'water' | null;
}

/** Eats and drinks. Whether bad things make them ill follows from the seed and the minute, so the same acts have the same end. */
export function swallow(body: Body, { kcal, ml, bad = null }: Swallowed, minute: number, seed: number): Body {
  const next = { ...body, food: filled(body.food, kcal, FOOD), water: filled(body.water, ml, WATER) };
  if (!bad) return next;
  const luck = createRng(seed).fork('ill', Math.round(minute));
  const share = Math.min(1, bad === 'water' ? ml / PORTION.water : kcal / PORTION.food);
  if (luck.next() >= RISKS[bad] * share) return next;
  const between = ([a, b]: readonly [number, number]): number => (a + (b - a) * luck.next()) * HOUR;
  const from = isIll(body, minute) ? minute : minute + between(ILL.after);
  const had = body.ill.find((i) => i.kind === 'stomach');
  return { ...next, ill: withIll(body.ill.filter((i) => i !== had), { kind: 'stomach', from: Math.min(from, had?.from ?? Infinity), until: from + between(ILL.lasts) }) };
}

export { feverOf } from './wounds.ts';
