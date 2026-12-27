import { z } from 'zod';
import { type Doing, type Effect, EFFECTS, FOOD, FRESH, HEALTH, ILL, type Need, PORTION, REST, RISKS, SLOWEST, type Stage, STAGES, STAMINA, WATER } from '../../content/body.ts';
import { createRng } from '../../core/rng.ts';

/**
 * The body of the person: a few numbers that move slowly. It is moved by game minutes and by what they do, takes the same
 * way for the same acts, and knows nothing of a screen. Nothing here changes what it is given.
 *
 * Step 4 joins here: wounds lower `health` through `hurt` and add an `Effect` to `effectsOf`; fever is another `kind` of `ill`.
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
  ill: { kind: 'stomach'; from: number; until: number } | null;
}

export const BodySchema: z.ZodType<Body> = z.object({
  food: z.number().min(FOOD.least).max(FOOD.most),
  water: z.number().min(WATER.least).max(WATER.most),
  rest: z.number().min(REST.least).max(REST.most),
  stamina: z.number().min(0).max(1),
  health: z.number().min(0).max(1),
  winded: z.boolean(),
  ill: z.object({ kind: z.literal('stomach'), from: z.number(), until: z.number() }).nullable(),
});

/** Somebody who slept and has had breakfast. */
export const freshBody = (): Body => ({ ...FRESH, winded: false, ill: null });

/** What somebody does while time goes by: how hard, with what weight on them in grams, and on what they sleep. */
export interface Act {
  doing: Doing;
  /** Grams as they are felt. */
  load?: number;
  /** How well they sleep there, 1 in a good bed. */
  soft?: number;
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
export const isIll = ({ ill }: Pick<Body, 'ill'>, minute: number): boolean => ill !== null && minute >= ill.from && minute < ill.until;

/** All that slows somebody down just now, taken together. */
export function effectsOf(body: Body, minute: number): Effect {
  const stages = stagesOf(body);
  const all: Effect[] = [EFFECTS.food[stages.food], EFFECTS.water[stages.water], EFFECTS.rest[stages.rest], ...(isIll(body, minute) ? [ILL.does] : [])];
  return {
    pace: Math.max(SLOWEST, all.reduce((p, e) => p * e.pace, 1)),
    runs: !body.winded && all.every((e) => e.runs),
    breath: all.reduce((p, e) => p * e.breath, 1),
    hands: all.reduce((p, e) => p * e.hands, 1),
  };
}

const spent = (need: Need, doing: Doing): number => (doing === 'sleep' ? need.asleep : need.awake * (doing === 'run' ? need.running : 1));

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

function stepped(body: Body, hours: number, { doing, load = 0, soft = 1 }: Act, minute: number): Body {
  const { food: hungry, water: thirsty } = stagesOf(body);
  const { breath } = effectsOf(body, minute);
  const sleeps = doing === 'sleep';
  const food = within(body.food - spent(FOOD, doing) * hours, FOOD.least, FOOD.most);
  const water = within(body.water - spent(WATER, doing) * (isIll(body, minute) ? ILL.water : 1) * hours, WATER.least, WATER.most);
  const rest = within(body.rest + (sleeps ? REST.sleep * soft : doing === 'sit' || doing === 'lie' ? -REST.awake * REST.sitting : -REST.awake) * hours, REST.least, REST.most);

  const heavy = load >= STAMINA.heavy;
  const gives = doing === 'run' ? -STAMINA.takes.run * breath * (1 + STAMINA.loaded * Math.min(1, load / STAMINA.heavy)) : doing === 'walk' && heavy ? -STAMINA.heavyWalk * breath : STAMINA.gives[doing] / Math.sqrt(breath);
  const stamina = within(body.stamina + gives * hours, 0, 1);
  const winded = stamina <= 0 || (body.winded && stamina < STAMINA.again);

  const starves = (hungry === 'dying' ? HEALTH.starving : 0) + (thirsty === 'dying' ? HEALTH.parching : 0);
  const mends = starves === 0 && !isWorse(hungry, 'low') && !isWorse(thirsty, 'low') ? HEALTH.heals * (sleeps ? HEALTH.asleep : 1) : 0;
  const health = within(body.health + (mends - starves) * hours, 0, 1);
  return { food, water, rest, stamina, health, winded, ill: body.ill && minute >= body.ill.until ? null : body.ill };
}

/** Health goes down by a share of it all. Hunger and thirst do it by the hour; blows, bleeding and fever come with step 4. */
export const hurt = (body: Body, by: number): Body => ({ ...body, health: within(body.health - by, 0, 1) });
export const isDead = ({ health }: Pick<Body, 'health'>): boolean => health <= 0;
/** What they died of, for whoever says it. */
export const diedOf = (body: Body): 'thirst' | 'hunger' => (stagesOf(body).water === 'dying' ? 'thirst' : 'hunger');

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
  return { ...next, ill: { kind: 'stomach', from: Math.min(from, body.ill?.from ?? Infinity), until: from + between(ILL.lasts) } };
}
