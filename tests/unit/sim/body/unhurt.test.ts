import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { effectsOf } from '../../../../src/sim/body/body.ts';
import { liveDays, routineOf } from '../../../../src/sim/body/routine.ts';

/** The body as it was before anybody could be hurt (recorded at the end of step 2 of part 2): whoever is in no fight must not notice that there are any. */
const BEFORE = JSON.parse(readFileSync(new URL('./fixtures/days-without-a-fight.json', import.meta.url), 'utf8')) as Record<string, number[][]>;
const LIVES = { well: routineOf({}), oneMeal: routineOf({ meals: 1 }), oneLitre: routineOf({ water: 1000 }), noFood: routineOf({ meals: 0 }), noWater: routineOf({ water: 0 }), noSleep: routineOf({ sleeps: false }), sofa: routineOf({ soft: 0.8 }), loaded: routineOf({ load: 30000 }) };

test.each(Object.entries(LIVES))('fourteen days of somebody in no fight are as they were: %s', (name, routine) => {
  const now = liveDays(routine, 14).map(({ evening: e, died }) => {
    const { pace, breath, hands } = effectsOf(e, 0);
    return [e.food, e.water, e.rest, e.stamina, e.health, pace, breath, hands, died ?? -1].map((v) => Math.round(v * 1e6) / 1e6);
  });
  expect(now).toEqual(BEFORE[name]);
});
