import { POWER, WATER_FAILS } from '../../content/utilities.ts';
import { createRng, type Rng } from '../../core/rng.ts';

/** The calendar of what fails, from the seed alone. Minutes are counted from the first midnight. Nothing that anybody does changes it. */
export interface Utilities {
  power: { fails: number; warns: number; cuts: readonly (readonly [from: number, to: number])[] };
  water: { fails: number; brown: number };
}

const DAY = 1440;
const between = (luck: Rng, [a, b]: readonly [number, number]): number => a + (b - a) * luck.next();

const known = new Map<number, Utilities>();
export function utilitiesOf(seed: number): Utilities {
  const had = known.get(seed);
  if (had) return had;
  const luck = createRng(seed).fork('utilities');
  const day = luck.int(...POWER.fails);
  const fails = Math.round((day - 1) * DAY + between(luck, POWER.hour) * 60);
  const warns = Math.max(DAY, Math.round(fails - between(luck, POWER.warns) * 60));
  const cuts: [number, number][] = [];
  for (let at = warns; ; ) {
    // The nearer the end the sooner the next one comes, and the longer it lasts.
    const near = (at - warns) / (fails - warns);
    const [least, most] = POWER.between;
    at += Math.round(least + (most - least) * (1 - near) * luck.next());
    const long = Math.round(POWER.cut[0] + (POWER.cut[1] - POWER.cut[0]) * luck.next() * (0.4 + 0.6 * near));
    if (at + long >= fails) break;
    cuts.push([at, at + long]);
    at += long;
  }
  const [first, last] = WATER_FAILS.fails;
  const dry = Math.max(first, Math.min(last, day + luck.int(...WATER_FAILS.after)));
  const end = Math.round((dry - 1) * DAY + between(luck, POWER.hour) * 60);
  const out: Utilities = { power: { fails, warns, cuts }, water: { fails: end, brown: Math.round(end - between(luck, WATER_FAILS.brown) * 60) } };
  known.set(seed, out);
  return out;
}

/** Whether there is power at a minute. */
export const hasPower = ({ power }: Utilities, minute: number): boolean => minute < power.fails && !power.cuts.some(([from, to]) => minute >= from && minute < to);
/** Whether it is failing: lamps flicker. */
export const isFailing = ({ power }: Utilities, minute: number): boolean => minute >= power.warns && minute < power.fails;
/** What comes out of a tap. */
export type Tap = 'clean' | 'brown' | 'dry';
export const tapAt = ({ water }: Utilities, minute: number): Tap => (minute >= water.fails ? 'dry' : minute >= water.brown ? 'brown' : 'clean');
