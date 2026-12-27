import { type Cold, SOLD_FROZEN } from '../../content/cold.ts';
import { COLD_TIMES, COOKED_KEEPS, GOING, IN_THE_COLD, OPENED } from '../../content/keeping.ts';
import { THINGS } from '../../content/things.ts';
import type { Stack } from './stack.ts';

/**
 * How old food is. Nothing is counted on: a stack says when its age began (`b`), on the clock of the place where it lies,
 * and one without it has lain there since the first morning. The clock of a fridge goes slowly while there is power and like any
 * other from then on, so a fridge that stopped is a cupboard. Whoever moves food between the two sets its `b` anew.
 */
export interface Ages {
  /** Minutes from the first midnight: now, and when the power fails for good. */
  now: number;
  fails: number;
}
/** When nobody says what time it is, nothing grows old. */
export const NO_AGES: Ages = { now: 480, fails: Infinity };
/** Everything was fresh at eight on the first morning. */
const EPOCH = 480;
const DAY = 1440;
/** Minutes that make no difference. */
const NEAR = 45;
/** Days from which on nobody asks whether it lay in a fridge. */
const LONG = 90;

/** Days that it keeps in a room as it is now, or null for ever. */
export function keepsFor({ id, q, c }: Stack): number | null {
  const { keeps } = THINGS[id];
  const now = q !== undefined && q < 1000 ? (OPENED[id] ?? keeps) : keeps;
  return c && keeps !== null ? Math.min(COOKED_KEEPS, now ?? COOKED_KEEPS) : now;
}

/** What a place does to a thing in it: a fridge has a part that freezes, for what was sold frozen. */
const kept = ({ id }: Stack, cold: Cold | null): Cold | null => (cold === 'cold' && SOLD_FROZEN.has(id) ? 'frozen' : cold);

/** How fast its clock goes there while there is power. */
function pace(s: Stack, cold: Cold | null): number {
  const where = kept(s, cold);
  const warm = keepsFor(s);
  if (!where || warm === null || warm >= LONG) return 1;
  const days = s.c || (s.q !== undefined && OPENED[s.id] !== undefined) ? undefined : IN_THE_COLD[s.id];
  return Math.min(1, warm / (days ? (days[where === 'cold' ? 0 : 1] as number) : warm * COLD_TIMES[where]));
}

/** What the clock of that place shows. */
const clockOf = (s: Stack, cold: Cold | null, { fails }: Ages, at: number): number => Math.min(at, fails) * pace(s, cold) + Math.max(0, at - fails);

/** Minutes in a room that it is worth of. */
export const ageOf = (s: Stack, cold: Cold | null, ages: Ages): number => Math.max(0, clockOf(s, cold, ages, ages.now) - (s.b ?? clockOf(s, cold, ages, EPOCH)));

export type Freshness = 'fresh' | 'going' | 'spoiled';
/** The share of its time that is gone. */
export function wornBy(s: Stack, cold: Cold | null, ages: Ages): number {
  const keeps = keepsFor(s);
  return keeps === null ? 0 : ageOf(s, cold, ages) / (keeps * DAY);
}
/** How it is, or null for what nobody eats or what never spoils. */
export function freshnessOf(s: Stack, cold: Cold | null, ages: Ages): Freshness | null {
  const { tags } = THINGS[s.id];
  if (keepsFor(s) === null || !tags.some((t) => t === 'eat' || t === 'drink' || t === 'cook')) return null;
  const share = wornBy(s, cold, ages);
  return share >= 1 ? 'spoiled' : share >= GOING ? 'going' : 'fresh';
}
/** Hours that are left until it is spoiled, where it is now. */
export function hoursLeft(s: Stack, cold: Cold | null, ages: Ages): number | null {
  const keeps = keepsFor(s);
  if (keeps === null) return null;
  const left = keeps * DAY - ageOf(s, cold, ages);
  if (left <= 0) return 0;
  const [slow, until] = [pace(s, cold), Math.max(0, ages.fails - ages.now)];
  return (left <= until * slow ? left / slow : until + (left - until * slow)) / 60;
}

/** The same with such an age, lying there. */
export function aged(s: Stack, cold: Cold | null, ages: Ages, age: number): Stack {
  const { b: _, ...rest } = s;
  if (keepsFor(s) === null) return rest;
  const b = Math.round(clockOf(s, cold, ages, ages.now) - age);
  return Math.abs(b - clockOf(s, cold, ages, EPOCH)) < NEAR ? rest : { ...rest, b };
}
/** Out of one place and into another. */
export function moved(s: Stack, from: Cold | null, to: Cold | null, ages: Ages): Stack {
  if (kept(s, from) === kept(s, to) || (keepsFor(s) ?? LONG) >= LONG) return s;
  return aged(s, to, ages, ageOf(s, from, ages));
}
/** What becomes of it by opening or cooking it: the share of its time that is gone stays as it was, so nobody makes old milk new. Cooked it is as good as new unless it was spoiled. */
export function changedTo(before: Stack, after: Stack, cold: Cold | null, ages: Ages, renewed = false): Stack {
  const keeps = keepsFor(after);
  if (keeps === null) return after;
  const share = wornBy(before, cold, ages);
  return aged(after, cold, ages, (renewed && share < 1 ? 0 : share) * keeps * DAY);
}
