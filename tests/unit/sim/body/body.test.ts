import { describe, expect, test } from 'vitest';
import { FOOD, REST, WATER } from '../../../../src/content/body.ts';
import { type Act, type Body, BodySchema, diedOf, effectsOf, freshBody, hurt, isDead, isIll, passed, roomForFood, stagesOf, swallow } from '../../../../src/sim/body/body.ts';
import { liveDays, routineOf } from '../../../../src/sim/body/routine.ts';

const EIGHT = 8 * 60;
const pass = (body: Body, hours: number, act: Act, from = EIGHT): Body => passed(body, hours * 60, act, from);

describe('fourteen days', () => {
  test('two meals, two litres and a night of sleep a day keep somebody fine', () => {
    const days = liveDays(routineOf({}), 14);
    expect(days).toHaveLength(14);
    for (const { morning, worst } of days) {
      expect(Object.values(stagesOf(morning)).every((s) => s === 'fine' || s === 'low')).toBe(true);
      expect(['fine', 'low']).toContain(worst.food);
      expect(['fine', 'low']).toContain(worst.water);
    }
    expect(days.at(-1)?.morning.health).toBe(1);
  });

  test('without food: peckish the next morning, hungry after a day and a bit, slow on the third day, in danger after a week and not dead', () => {
    const days = liveDays(routineOf({ meals: 0 }), 8);
    const at = (day: number): Body => (days[day - 1] as (typeof days)[number]).morning;
    expect(stagesOf(at(2)).food).toBe('low');
    expect(stagesOf(swallow(at(3), { kcal: 100, ml: 0 }, 0, 1)).food).toBe('bad');
    expect(stagesOf(at(3)).food).toBe('worst');
    expect(effectsOf(at(3), 0).pace).toBeLessThan(0.9);
    expect(at(8).health).toBeLessThan(0.75);
    expect(isDead(at(8))).toBe(false);
  });

  test('without water: bad after a day, and dead on the fourth', () => {
    const days = liveDays(routineOf({ water: 0 }), 6);
    expect(stagesOf((days[1] as (typeof days)[number]).morning).water).toBe('bad');
    expect(days.at(-1)?.died).not.toBeNull();
    expect(days.at(-1)?.day).toBe(4);
    expect(diedOf(days.at(-1)?.evening as Body)).toBe('thirst');
  });

  test('somebody who never lies down is worn out the next day and falls asleep before the second night is over', () => {
    const next = pass(freshBody(), 24, { doing: 'stand' });
    expect(['bad', 'worst']).toContain(stagesOf(next).rest);
    expect(effectsOf(next, 0).pace).toBeLessThan(1);
    const second = pass(freshBody(), 46, { doing: 'stand' });
    expect(second.rest).toBe(REST.least);
  });

  test('the same acts give the same body, in whatever steps the time goes by', () => {
    const [whole, small] = [pass(freshBody(), 30, { doing: 'walk' }), Array.from({ length: 30 * 60 * 4 }).reduce<Body>((b, _, i) => passed(b, 0.25, { doing: 'walk' }, EIGHT + i / 4), freshBody())];
    expect(small.food).toBeCloseTo(whole.food, 0);
    expect(small.water).toBeCloseTo(whole.water, 0);
    expect(small.health).toBeCloseTo(whole.health, 2);
    expect(liveDays(routineOf({}), 5)).toEqual(liveDays(routineOf({}), 5));
  });
});

describe('breath', () => {
  test('a run lasts about a hundred seconds of play, and then they only walk until some of it is back', () => {
    let body = freshBody();
    let seconds = 0;
    while (!body.winded && seconds < 1000) {
      body = passed(body, 0.6, { doing: 'run' }, EIGHT);
      seconds++;
    }
    expect(seconds).toBeGreaterThan(80);
    expect(seconds).toBeLessThan(130);
    expect(effectsOf(body, 0).runs).toBe(false);
    const rests = (doing: 'stand' | 'sit' | 'walk'): number => {
      let [b, n] = [body, 0];
      while (b.stamina < 1 && n < 1000) [b, n] = [passed(b, 0.6, { doing }, EIGHT), n + 1];
      return n;
    };
    expect(rests('sit')).toBeLessThan(rests('stand'));
    expect(rests('stand')).toBeLessThan(rests('walk'));
    expect(effectsOf(passed(body, 15, { doing: 'stand' }, EIGHT), 0).runs).toBe(true);
  });

  test('weight, hunger and thirst shorten it', () => {
    const lasts = (body: Body, load: number): number => passed(body, 20, { doing: 'run', load }, EIGHT).stamina;
    expect(lasts(freshBody(), 20000)).toBeLessThan(lasts(freshBody(), 0));
    expect(lasts({ ...freshBody(), water: -500 }, 0)).toBeLessThan(lasts(freshBody(), 0));
  });
});

describe('eating and drinking', () => {
  test('nothing goes in beyond the brim, and whoever is behind is well again with less', () => {
    const full = swallow(freshBody(), { kcal: 9000, ml: 9000 }, EIGHT, 1);
    expect([full.food, full.water]).toEqual([FOOD.most, WATER.most]);
    const starved = { ...freshBody(), food: -6000 };
    expect(roomForFood(starved)).toBe(FOOD.most + 2000);
    expect(swallow(starved, { kcal: 2000, ml: 0 }, EIGHT, 1).food).toBe(0);
    expect(swallow(starved, { kcal: 2900, ml: 0 }, EIGHT, 1).food).toBe(900);
  });

  test('bad food makes some of them weak for a day, a few hours later, and nobody dies of it', () => {
    const ill = Array.from({ length: 200 }, (_, i) => swallow(freshBody(), { kcal: 500, ml: 0, bad: 'spoiled' }, EIGHT + i, 7)).filter((b) => b.ill.length > 0);
    expect(ill.length).toBeGreaterThan(90);
    expect(ill.length).toBeLessThan(150);
    const body = ill[0] as Body;
    const from = (body.ill[0] as Body['ill'][number]).from;
    expect(isIll(body, from - 1)).toBe(false);
    expect(effectsOf(body, from + 1).runs).toBe(false);
    expect(passed(body, 48 * 60, { doing: 'stand' }, EIGHT).ill).toEqual([]);
    expect(isDead(passed({ ...body, food: 2600, water: 2100 }, 24 * 60, { doing: 'stand' }, from))).toBe(false);
    expect(swallow(freshBody(), { kcal: 500, ml: 0, bad: 'spoiled' }, EIGHT, 7)).toEqual(swallow(freshBody(), { kcal: 500, ml: 0, bad: 'spoiled' }, EIGHT, 7));
  });
});

test('what a save keeps of a body is read back, and health is never less than nothing', () => {
  expect(BodySchema.parse(JSON.parse(JSON.stringify(freshBody())))).toEqual(freshBody());
  expect(isDead(hurt(freshBody(), 2))).toBe(true);
  expect(hurt(freshBody(), 2).health).toBe(0);
});
