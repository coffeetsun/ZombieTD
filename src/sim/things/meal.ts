import { DRAUGHT, FOOD, MEAL, TAKES, WATER } from '../../content/body.ts';
import type { Cold } from '../../content/cold.ts';
import { COOKS, HARD, LAMPS, LEAVES, VESSELS, WETS } from '../../content/keeping.ts';
import { FEEDS } from '../../content/things/food.ts';
import { type ThingId, THINGS } from '../../content/things.ts';
import { type Body, roomForFood, roomForWater, type Swallowed } from '../body/body.ts';
import { type Ages, changedTo, freshnessOf } from './ageing.ts';
import { bare, type Stack } from './stack.ts';

/** What is eaten, drunk, cooked and filled: how much of a thing goes in, and what is left of it. */

export const feeds = (id: ThingId): number => FEEDS[id as keyof typeof FEEDS] ?? 0;
/** Millilitres of water that are in one of it now, for what water goes into. Null for all else. */
export function waterIn({ id, q }: Pick<Stack, 'id' | 'q'>): number | null {
  const vessel = VESSELS[id];
  return vessel ? (vessel.ml * (q ?? (vessel.full ? 1000 : 0))) / 1000 : null;
}
/** The same vessel with so much in it. A full bottle is again what it was in the shop. */
export function filled(s: Stack, ml: number, bad: boolean): Stack {
  const vessel = VESSELS[s.id];
  if (!vessel) return s;
  const q = Math.max(0, Math.min(1000, Math.round((ml / vessel.ml) * 1000)));
  const { q: _, w: __, b: ___, ...rest } = s;
  const dirty = bad && q > 0;
  return { ...rest, ...((vessel.full ? q === 1000 : q === 0) && !dirty ? {} : { q }), ...(dirty ? { w: 1 as const } : {}) };
}

export type Refused = 'nothing' | 'empty' | 'full' | 'hard' | 'closed';
/** One helping: how many of a pile are used up, what is left of the last, and what goes into the body. */
export interface Helping extends Swallowed {
  does: 'eat' | 'drink';
  n: number;
  left: Stack[];
  /** Real seconds that it takes. */
  seconds: number;
}

/** Whether somebody could eat or drink of a thing at all, and which of the two. */
export function mealOf({ id }: Pick<Stack, 'id'>): 'eat' | 'drink' | null {
  const { tags } = THINGS[id];
  if (VESSELS[id] || (tags.includes('drink') && (WETS[id] ?? 0) > 0)) return 'drink';
  return tags.includes('eat') && feeds(id) > 0 ? 'eat' : null;
}

/** Less than this share of a helping is not left over, and with less room than this share of all that goes in nothing more does. */
const [CRUMBS, SOME] = [0.18, 0.06];

/** What one meal takes of a pile, at most so many of it. `opens` says what they have for tins: an opener, a knife, or nothing. */
export function helpingOf(s: Stack, many: number, body: Body, opens: 'opener' | 'knife' | null, cold: Cold | null, ages: Ages): Helping | Refused {
  const does = mealOf(s);
  if (!does) return 'nothing';
  const { tags } = THINGS[s.id];
  const water = waterIn(s);
  if (water === 0) return 'empty';
  if (HARD.has(s.id) && !s.c) return 'hard';
  const isClosed = tags.includes('tin') && s.q === undefined;
  if (isClosed && !opens) return 'closed';
  const whole = water !== null ? { kcal: 0, ml: VESSELS[s.id]?.ml ?? 0 } : { kcal: feeds(s.id), ml: WETS[s.id] ?? 0 };
  const own = does === 'eat' ? whole.kcal : whole.ml;
  const room = does === 'eat' ? roomForFood(body) : roomForWater(body);
  if (room < (does === 'eat' ? FOOD.most : WATER.most) * SOME) return 'full';
  const most = does === 'eat' ? MEAL : DRAUGHT;
  const wants = Math.min(room, most);
  const has = (water !== null ? water / (VESSELS[s.id]?.ml ?? 1) : (s.q ?? 1000) / 1000) * own;
  let [n, share] = [1, 1];
  let left: Stack[] = [];
  if (has <= most * 1.15) {
    // Small things whole, and as many of them as make a meal.
    n = s.q === undefined ? Math.max(1, Math.min(many, s.n, Math.round(wants / own))) : 1;
    share = has / own;
  } else {
    const eats = has - wants < most * CRUMBS ? has : wants;
    share = eats / own;
    const rest = Math.round(((has - eats) / own) * 1000);
    if (rest > 0) left = [water !== null ? filled({ ...bare(s), n: 1 }, has - eats, s.w === 1) : changedTo(s, { ...bare(s), n: 1, q: rest }, cold, ages)];
  }
  if (left.length === 0 && water !== null) left = [{ ...filled({ ...bare(s), n: 1 }, 0, false), n }];
  const empties = LEAVES[s.id];
  if (left.length === 0 && empties) left = [{ ...filled({ id: empties, n: 1 }, 0, false), n }];
  const [kcal, ml] = [whole.kcal * share * n, whole.ml * share * n];
  const is = freshnessOf(s, cold, ages);
  const bad = s.w ? 'water' : is === 'spoiled' ? 'spoiled' : tags.includes('raw') && !s.c ? 'raw' : is === 'going' ? 'going' : null;
  const [least, each, longest] = TAKES[does];
  return { does, n, left, kcal, ml, bad, seconds: Math.min(longest, least + (each * (does === 'eat' ? kcal : ml)) / 100) + (isClosed ? (opens === 'opener' ? 1 : 3) : 0) };
}

/** What cooking makes of so many of a pile, how many go into the pot and how much water that wants. Null for what nobody cooks. */
export function cookedOf(s: Stack, many: number, cold: Cold | null, ages: Ages): { n: number; into: Stack[]; ml: number; kcal: number } | null {
  const how = COOKS[s.id];
  if (!how || s.c) return null;
  if (!how.into) {
    // As much as goes into a pan at once.
    const n = Math.max(1, Math.min(many, s.n, Math.max(1, Math.floor(1500 / Math.max(1, feeds(s.id))))));
    return { n, into: [changedTo(s, { ...bare(s), n, c: 1 }, cold, ages, true)], ml: how.ml * n, kcal: feeds(s.id) * n };
  }
  const each = feeds(how.into);
  const has = (feeds(s.id) * (s.q ?? 1000)) / 1000;
  const n = Math.max(1, Math.min(how.n, Math.round(has / each)));
  const rest = Math.round((1000 * (has - n * each)) / feeds(s.id));
  const made: Stack = changedTo({ id: how.into, n: 1, b: ages.now }, { id: how.into, n, c: 1 }, null, ages, true);
  return { n: 1, into: [...(rest > 20 ? [changedTo(s, { ...bare(s), n: 1, q: rest }, cold, ages)] : []), made], ml: Math.round((how.ml * n) / how.n), kcal: n * each };
}

/** Hours of light in a lamp. */
export const lightIn = ({ id, q }: Pick<Stack, 'id' | 'q'>): number => {
  const lamp = LAMPS[id];
  return lamp ? (lamp.hours * (q ?? lamp.found)) / 1000 : 0;
};
