import { type Act, type Body, freshBody, isDead, isWorse, type NeedName, passed, stagesOf, swallow } from './body.ts';
import type { Doing, Stage } from '../../content/body.ts';

/** How somebody spends a day, by the hour, for living whole weeks with no screen: tests and `scripts/days.ts` do. */
export interface Routine {
  /** What they do from an hour on. */
  does: readonly (readonly [hour: number, doing: Doing])[];
  /** Kilocalories and millilitres at an hour. */
  eats: readonly (readonly [hour: number, kcal: number])[];
  drinks: readonly (readonly [hour: number, ml: number])[];
  load: number;
  soft: number;
  /** What they do about their wounds, asked each morning at eight. */
  tends?: (body: Body, minute: number) => Body;
}

/** A plain day: up at seven, out in the morning and the afternoon, two meals, and to bed at eleven. */
export function routineOf({ meals = 2, water = 2000, sleeps = true, load = 6000, soft = 1 }: { meals?: number; water?: number; sleeps?: boolean; load?: number; soft?: number }): Routine {
  const at = { 0: [], 1: [18], 2: [8, 19], 3: [8, 13, 19] }[Math.min(3, meals)] as number[];
  const gulps = [8, 11, 14, 17, 20];
  return {
    does: [[0, sleeps ? 'sleep' : 'stand'], [7, 'stand'], [9, 'walk'], [12, 'sit'], [14, 'walk'], [17.75, 'run'], [18, 'stand'], [20, 'sit'], [23, sleeps ? 'sleep' : 'stand']],
    eats: at.map((hour) => [hour, 2200 / meals]),
    drinks: water > 0 ? gulps.map((hour) => [hour, water / gulps.length]) : [],
    load,
    soft,
  };
}

export interface Day {
  day: number;
  /** The body at eight in the morning, and at the end of the day or of them. */
  morning: Body;
  evening: Body;
  /** The worst stage of each need in the day. */
  worst: Record<NeedName, Stage>;
  /** The hour at which they died, or null. */
  died: number | null;
}

/** Lives so many days from eight in the morning of the first. It ends with them. */
export function liveDays(routine: Routine, days: number, body: Body = freshBody(), seed = 1): Day[] {
  const out: Day[] = [];
  const STEP = 5;
  let now = body;
  for (let day = 1; day <= days; day++) {
    const morning = now;
    const worst = stagesOf(now);
    let died: number | null = null;
    for (let m = 0; m < 1440 && died === null; m += STEP) {
      const minute = (day - 1) * 1440 + 480 + m;
      const hour = ((480 + m) % 1440) / 60;
      if (m === 0 && routine.tends) now = routine.tends(now, minute);
      const isAt = ([h]: readonly [number, number]): boolean => h >= hour && h < hour + STEP / 60;
      for (const e of routine.eats.filter(isAt)) now = swallow(now, { kcal: e[1], ml: 0 }, minute, seed);
      for (const e of routine.drinks.filter(isAt)) now = swallow(now, { kcal: 0, ml: e[1] }, minute, seed);
      const act: Act = { doing: routine.does.findLast(([h]) => h <= hour)?.[1] ?? 'stand', load: routine.load, soft: routine.soft };
      now = passed(now, STEP, act, minute);
      const stages = stagesOf(now);
      for (const need of ['food', 'water', 'rest'] as const) if (isWorse(stages[need], worst[need])) worst[need] = stages[need];
      if (isDead(now)) died = hour;
    }
    out.push({ day, morning, evening: now, worst, died });
    if (died !== null) break;
  }
  return out;
}
