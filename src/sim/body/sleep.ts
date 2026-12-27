import { REST, SLEEP } from '../../content/body.ts';
import { type Body, isWorse, stagesOf } from './body.ts';

/** Somebody who sleeps: since when, until when at the latest, how well, and whether what they lie behind is closed. */
export interface Sleep {
  from: number;
  /** For a nap or a fall; null for as long as they need. */
  until: number | null;
  soft: number;
  closed: boolean;
  /** They fell down for want of sleep: nothing wakes them but a noise, and nobody steers them. */
  fell?: boolean;
}

const HOUR = 60;
const hourOf = (minute: number): number => (minute % 1440) / HOUR;
const isNight = (hour: number): boolean => hour >= SLEEP.night[0] || hour < SLEEP.night[1];

/** How well somebody sleeps where they lie. `soft` is what the bed gives. */
export function softness(soft: number, body: Body, { closed, lit, extras }: { closed: boolean; lit: boolean; extras: number }): number {
  const { food, water } = stagesOf(body);
  const needy = isWorse(food, 'low') || isWorse(water, 'low');
  return Math.min(1.1, soft + extras * SLEEP.extra) * (closed ? 1 : SLEEP.open) * (lit ? SLEEP.lit : 1) * (needy ? SLEEP.needy : 1);
}

/** Whether they could fall asleep for the night, and not only for a nap. */
export const isTired = ({ rest }: Pick<Body, 'rest'>): boolean => rest < SLEEP.wideAwake;

export type Woken = 'rested' | 'nap' | 'thirsty' | 'hungry' | 'long';
/** Why they wake at a minute, or null while they sleep on. Step 3's `wakes()` and step 4's fever and pain are asked beside this. */
export function wokenBy(body: Body, { from, until }: Sleep, minute: number): Woken | null {
  const slept = (minute - from) / HOUR;
  if (until !== null) return minute >= until ? 'nap' : null;
  if (slept >= SLEEP.longest) return 'long';
  const { food, water } = stagesOf(body);
  if (slept >= SLEEP.least && isWorse(water, 'bad')) return 'thirsty';
  if (slept >= SLEEP.least && isWorse(food, 'worst')) return 'hungry';
  if (body.rest < REST.most - 0.02) return null;
  // Nobody gets up in the middle of the night because they went to bed early.
  return isNight(hourOf(minute)) ? null : 'rested';
}

/** Whether this sleep makes the day safe: the game can go back to where it ended. */
export const counts = ({ from, closed }: Sleep, minute: number): boolean => closed && minute - from >= SLEEP.counts * HOUR - 0.5;
