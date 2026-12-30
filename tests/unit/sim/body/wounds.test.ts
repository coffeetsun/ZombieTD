import { describe, expect, test } from 'vitest';
import { FRESH } from '../../../../src/content/body.ts';
import { FEVER, HEALS, INFECTION, MOST_WOUNDS, type Place, WOUND_KINDS, type WoundKind, WOUNDS } from '../../../../src/content/wounds.ts';
import { type Act, type Body, BodySchema, diedOf, effectsOf, feverOf, freshBody, isDead, passed, stagesOf } from '../../../../src/sim/body/body.ts';
import { softness, wokenBy } from '../../../../src/sim/body/sleep.ts';
import { bind, bleeding, bleedsOf, canHold, clean, ease, gripOf, medicate, painOf, sew, splint, stageOf, type Wound, wounded } from '../../../../src/sim/body/wounds.ts';

const EIGHT = 8 * 60;
const [HOUR, DAY] = [60, 1440];
const give = (kind: WoundKind, place: Place = 'arm-left', deep = 0.5, luck: readonly [number, number] = [0.999, 0.999], body: Body = freshBody(), minute = EIGHT): Body => wounded(body, { kind, place, deep, luck }, minute);
/** They eat and drink enough all the while. */
const fed = (body: Body): Body => ({ ...body, food: 2000, water: 1700, rest: 12 });
function later(body: Body, hours: number, act: Act = { doing: 'stand' }, from = EIGHT): Body {
  let now = body;
  for (let h = 0; h < hours && !isDead(now); h += 0.5) now = passed(fed(now), 30, act, from + h * HOUR);
  return now;
}
const first = (body: Body): Wound => body.wounds[0] as Wound;
/** Days until a wound is gone. */
function heals(body: Body, act: Act = { doing: 'stand' }, each: (body: Body, hour: number) => Body = (b) => b): number {
  let now = body;
  for (let h = 0; h < 80 * 24; h++) {
    if (now.wounds.length === 0) return h / 24;
    now = each(later(now, 1, act, EIGHT + h * HOUR), h);
  }
  return Infinity;
}

describe('a wound', () => {
  test('takes some health at once, by its kind and how deep it is, and a body with one can be kept', () => {
    const lost = (kind: WoundKind, deep: number): number => 1 - give(kind, 'arm-left', deep).health;
    for (const kind of WOUND_KINDS) expect(lost(kind, 1)).toBeGreaterThan(lost(kind, 0));
    expect(lost('deep', 0.5)).toBeGreaterThan(lost('bite', 0.5));
    // Three times as much until step 8, which made the bite itself lighter (its fever is what kills).
    expect(lost('bite', 0.5)).toBeGreaterThan(lost('scratch', 0.5) * 2.5);
    const body = give('bite');
    expect(BodySchema.parse(JSON.parse(JSON.stringify(body)))).toEqual(body);
  });

  test('of a leg slows and stops running, of an arm weakens blows, of the chest shortens breath, of a hand slows hands', () => {
    const of = (place: Place) => effectsOf(give('deep', place, 0.8), EIGHT);
    const well = effectsOf(freshBody(), EIGHT);
    expect(of('leg-left').pace).toBeLessThan(0.75);
    expect([of('leg-left').runs, of('arm-left').runs]).toEqual([false, true]);
    expect(of('arm-left').blows).toBeLessThan(0.75);
    expect(of('arm-left').pace).toBe(well.pace);
    expect(of('chest').breath).toBeGreaterThan(1.5);
    expect(of('hand-right').hands).toBeGreaterThan(1.3);
    // A bruise hardly matters.
    expect(effectsOf(give('bruise', 'leg-left', 0.5), EIGHT).pace).toBeGreaterThan(0.92);
  });

  test('of a hand says what it can still hold', () => {
    expect(gripOf(freshBody())).toEqual({ both: true, any: true });
    expect(gripOf(give('scratch', 'hand-left', 1))).toEqual({ both: true, any: true });
    expect(gripOf(give('bite', 'hand-left', 0.7))).toEqual({ both: false, any: true });
    expect(gripOf(give('deep', 'hand-right', 1, [1, 1], give('deep', 'hand-left', 1)))).toEqual({ both: false, any: false });
    // What wants both of them goes first.
    const both = { both: true };
    expect([canHold(freshBody(), both), canHold(freshBody(), {})]).toEqual([true, true]);
    expect([canHold(give('bite', 'hand-left', 0.7), both), canHold(give('bite', 'hand-left', 0.7), {})]).toEqual([false, true]);
    expect(canHold(give('deep', 'hand-right', 1, [1, 1], give('deep', 'hand-left', 1)), {})).toBe(false);
  });

  test('one more than there is room for makes the nearest worse', () => {
    let body = freshBody();
    const places: Place[] = ['head', 'chest', 'belly', 'leg-left', 'leg-right', 'arm-left'];
    for (const place of places) body = give('scratch', place, 0.3, [0.9, 0.9], body);
    expect(body.wounds.length).toBe(MOST_WOUNDS);
    const next = give('bite', 'hand-left', 0.6, [0.2, 0.9], body);
    expect(next.wounds.length).toBe(MOST_WOUNDS);
    const worse = next.wounds.filter((w, i) => JSON.stringify(w) !== JSON.stringify(body.wounds[i]));
    expect(worse.map((w) => [w.place, w.kind, w.deep > 0.3, w.luck[0]])).toEqual([['arm-left', 'bite', true, 0.2]]);
  });
});

describe('blood', () => {
  test('runs until it is bound or stops by itself, and a deep wound that nobody binds costs a life within a day', () => {
    const scratch = later(give('scratch'), 4);
    expect(bleeding(scratch)).toBe(0);
    expect(scratch.health).toBeGreaterThan(0.95);
    expect(isDead(later(give('bite', 'arm-left', 1), 30))).toBe(false);
    const deep = later(give('deep', 'leg-left', 1), 30);
    expect(isDead(deep)).toBe(true);
    expect(diedOf(later(give('deep', 'leg-left', 1), 40))).toBe('blood');
    const at = EIGHT + 20;
    const saved = later(bind(passed(give('deep', 'leg-left', 1), 20, { doing: 'stand' }, EIGHT), 0, 'bandage', at), 30, { doing: 'stand' }, at);
    expect(isDead(saved)).toBe(false);
  });

  test('a bandage stops more of it than a rag', () => {
    const [bare, rag, bandage] = [give('deep'), bind(give('deep'), 0, 'rag', EIGHT), bind(give('deep'), 0, 'bandage', EIGHT)].map((b) => bleedsOf(first(b), EIGHT)) as [number, number, number];
    expect(rag).toBeLessThan(bare * 0.5);
    expect(bandage).toBeLessThan(rag);
  });

  test('it wakes a sleeper, and health does not come back while it runs', () => {
    const body = { ...give('deep'), rest: 5 };
    expect(wokenBy(body, { from: EIGHT, until: null, soft: 1, closed: true }, EIGHT + 20)).toBe('bleeding');
    expect(wokenBy({ ...bind(body, 0, 'bandage', EIGHT), rest: 5 }, { from: EIGHT, until: null, soft: 1, closed: true }, EIGHT + 20)).toBeNull();
    expect(later({ ...give('cut'), health: 0.5 }, 1).health).toBeLessThan(0.5);
  });
});

describe('healing', () => {
  test('goes by days and through named stages, and what it takes becomes less with them', () => {
    const [least, most] = WOUNDS.bite.days;
    const days = heals(give('bite'));
    expect(days).toBeGreaterThan(least);
    expect(days).toBeLessThan(most * 1.1);
    const seen = new Set<string>();
    const paces: number[] = [];
    heals(give('bite', 'leg-left'), { doing: 'stand' }, (b, hour) => {
      if (b.wounds[0]) seen.add(stageOf(b.wounds[0]));
      if (hour % 24 === 0) paces.push(effectsOf(fed(b), EIGHT + hour * HOUR).pace);
      return b;
    });
    expect([...seen]).toEqual(['fresh', 'closing', 'mending']);
    expect(paces.every((p, i) => i === 0 || p >= (paces[i - 1] as number) - 1e-9)).toBe(true);
  });

  test('is faster bound, sewn and asleep, and slower for somebody who starves or runs about', () => {
    const plain = heals(give('cut'));
    const again = (b: Body, hour: number): Body => (hour % 36 === 0 && b.wounds.length > 0 ? bind(b, 0, 'bandage', EIGHT + (hour + 1) * HOUR) : b);
    expect(heals(give('cut'), { doing: 'stand' }, again)).toBeLessThan(plain / (HEALS.bandage * 0.9));
    expect(heals(give('cut'), { doing: 'sleep' })).toBeLessThan(plain * 0.7);
    expect(heals(give('cut'), { doing: 'walk' })).toBeGreaterThan(plain * 1.2);
    const deep = bind(give('deep'), 0, 'bandage', EIGHT);
    expect(heals(sew(deep, 0, true, EIGHT))).toBeLessThan(heals(deep) * 0.75);
    const starved = passed({ ...give('cut'), food: -3000, water: 1700 }, 12 * HOUR, { doing: 'stand' }, EIGHT);
    expect(first(starved).left).toBeGreaterThan(first(later(give('cut'), 12)).left);
  });

  test('a sprain is held still by a splint, and nothing else helps it', () => {
    const plain = heals(give('sprain', 'foot-left'));
    expect(heals(splint(give('sprain', 'foot-left'), 0, EIGHT))).toBeLessThan(plain * 0.75);
    expect(clean(give('sprain', 'foot-left'), 0, 1, EIGHT)).toEqual(give('sprain', 'foot-left'));
  });

  test('a bad stitch makes it worse', () => {
    const before = give('deep', 'arm-left', 0.5);
    const after = sew(before, 0, false, EIGHT);
    expect(after.health).toBeLessThan(before.health);
    expect(first(after).sewn).toBe(false);
  });
});

describe('festering', () => {
  const unlucky = [0.999, 0.01] as const;
  test('a cut that nobody treats may fester after a day or two: it stops healing and takes health until it is treated', () => {
    const body = { ...later(give('cut', 'arm-left', 0.6, unlucky), 48), health: 0.4 };
    expect(body.ill.map((i) => i.kind)).toEqual(['fester']);
    const at = EIGHT + 2 * DAY;
    const mended = bind(clean(body, 0, 1, at), 0, 'bandage', at);
    const [untreated, treated] = [body, mended].map((o) => later(o, 16, { doing: 'stand' }, at)) as [Body, Body];
    expect(untreated.health).toBeLessThan(0.4);
    expect(first(untreated).left).toBe(first(body).left);
    const well = later(mended, 60, { doing: 'stand' }, at);
    expect(treated.health).toBeGreaterThanOrEqual(untreated.health);
    expect(well.ill).toEqual([]);
    expect(later(well, 24 * 12, { doing: 'stand' }, EIGHT + 5 * DAY).wounds).toEqual([]);
  });

  test('cleaned and bound at once it does not, for nearly everybody', () => {
    const treated = later(bind(clean(give('cut', 'arm-left', 0.6, [0.999, 0.1]), 0, 1, EIGHT), 0, 'bandage', EIGHT), 72);
    expect(treated.ill).toEqual([]);
  });
});

describe('a bite', () => {
  /** Of so many people, bitten each with luck of their own, how many get the fever. */
  const feverish = (deep: number, treat: (b: Body) => Body = (b) => b, wait = 0): number => {
    let n = 0;
    for (let i = 0; i < 60; i++) {
      let body = give('bite', 'arm-left', deep, [(i + 0.5) / 60, 0.999]);
      if (wait > 0) body = later(body, wait);
      body = treat(body);
      body = later(body, 30, { doing: 'stand' }, EIGHT + wait * HOUR);
      if (feverOf(body, EIGHT + (30 + wait) * HOUR) > 0 || body.ill.some((o) => o.kind === 'fever')) n++;
    }
    return n / 60;
  };

  test('may infect, more likely the deeper it is, and much less when it was cleaned within the hour', () => {
    const [shallow, deep] = [feverish(0), feverish(1)];
    expect(shallow).toBeCloseTo(INFECTION.often[0], 1);
    expect(deep).toBeCloseTo(INFECTION.often[1], 1);
    expect(feverish(1, (b) => clean(b, 0, 1, EIGHT + 30))).toBeLessThan(deep * 0.35);
    const late = feverish(1, (b) => clean(b, 0, 1, EIGHT + 5 * HOUR), 5);
    expect(late).toBeLessThan(deep);
    expect(late).toBeGreaterThan(deep * 0.5);
  });

  test('the right medicine within a day stops it', () => {
    expect(feverish(1, (b) => medicate(b, EIGHT + 6 * HOUR), 6)).toBe(0);
  });

  test('also when the fever has begun already: it is over within hours, and after the first day the medicine only shortens it', () => {
    // The bite infects, and its fever comes as soon as one can.
    const ill = later(give('bite', 'arm-left', 1, [0.0001, 0.999]), 22);
    const at = EIGHT + 22 * HOUR;
    expect(feverOf(ill, at)).toBeGreaterThan(0);
    const cured = medicate(ill, at);
    expect(feverOf(cured, at + INFECTION.stops * HOUR)).toBe(0);
    expect(feverOf(ill, at + INFECTION.stops * HOUR)).toBeGreaterThan(0.5);
    const late = EIGHT + 30 * HOUR;
    expect(feverOf(medicate(later(ill, 8, { doing: 'stand' }, at), late), late + INFECTION.stops * HOUR)).toBeGreaterThan(0.5);
    // One of a few days ago is not stopped because of a new bite.
    const again = give('bite', 'leg-left', 0.5, [0.999, 0.999], later(ill, 20, { doing: 'stand' }, at), EIGHT + 42 * HOUR);
    expect(feverOf(medicate(again, EIGHT + 43 * HOUR), EIGHT + (43 + INFECTION.stops) * HOUR)).toBeGreaterThan(0.5);
  });

  test('the fever lasts three to five days, is slow, weak, thirsty and tired, dims what they see, and neither kills nor turns', () => {
    const bitten = give('bite', 'arm-left', 1, [0.01, 0.999]);
    let [from, until, worst] = [Infinity, 0, 0];
    let now = bitten;
    for (let h = 0; h < 24 * 9; h++) {
      now = later(now, 1, { doing: 'stand' }, EIGHT + h * HOUR);
      const fever = feverOf(now, EIGHT + (h + 1) * HOUR);
      worst = Math.max(worst, fever);
      if (fever > 0) [from, until] = [Math.min(from, h), h];
    }
    expect(isDead(now)).toBe(false);
    expect(until - from).toBeGreaterThan(INFECTION.lasts[0] - 3);
    expect(until - from).toBeLessThan(INFECTION.lasts[1] + 3);
    expect(worst).toBe(1);
    const at = EIGHT + 40 * HOUR;
    const ill = { ...later(bitten, 40), wounds: [] };
    const well = { ...ill, ill: [] };
    expect(effectsOf(ill, at).pace).toBeCloseTo(effectsOf(well, at).pace * FEVER.pace);
    expect(effectsOf(ill, at).runs).toBe(false);
    expect(effectsOf(ill, at).blows).toBeLessThan(0.7);
    const [a, b] = [ill, well].map((o) => passed(o, HOUR, { doing: 'stand' }, at)) as [Body, Body];
    expect(a.water).toBeLessThan(b.water);
    expect(a.rest).toBeLessThan(b.rest);
    expect(a.health).toBeGreaterThanOrEqual(ill.health);
    // A night gives less.
    const slept = (o: Body): number => passed({ ...o, rest: 4 }, 4 * HOUR, { doing: 'sleep' }, at).rest;
    expect(slept(ill)).toBeLessThan(slept(well));
  });

  test('pills take some of the fever and of the pain away for some hours, and medicine shortens it', () => {
    const at = EIGHT + 40 * HOUR;
    const ill = later(give('bite', 'arm-left', 1, [0.01, 0.999]), 40);
    const eased = ease(ill, { pain: true, fever: true }, at);
    expect(effectsOf(eased, at).pace).toBeGreaterThan(effectsOf(ill, at).pace);
    expect(painOf(eased, at)).toBeLessThan(painOf(ill, at));
    expect(effectsOf(eased, at + 8 * HOUR).pace).toBe(effectsOf(ill, at + 8 * HOUR).pace);
    const until = (b: Body): number => b.ill.find((o) => o.kind === 'fever')?.until as number;
    expect(until(medicate(ill, at)) - at).toBeLessThan((until(ill) - at) * 0.6);
  });
});

test('pain makes sleep give less', () => {
  const lies = { closed: true, lit: false, extras: 0 };
  expect(softness(1, give('deep', 'belly', 1), lies, EIGHT)).toBeLessThan(softness(1, freshBody(), lies, EIGHT) * 0.75);
  expect(softness(1, freshBody(), lies)).toBe(softness(1, freshBody(), lies, EIGHT));
});

test('the same wounds and the same acts give the same body, in whatever steps the time goes by', () => {
  const start = give('bite', 'leg-left', 0.8, [0.2, 0.2], give('deep', 'chest', 0.4));
  const whole = passed(start, 30 * HOUR, { doing: 'stand' }, EIGHT);
  let small = start;
  for (let m = 0; m < 30 * HOUR; m += 0.5) small = passed(small, 0.5, { doing: 'stand' }, EIGHT + m);
  expect(small.health).toBeCloseTo(whole.health, 2);
  expect(small.ill.map((i) => i.kind)).toEqual(whole.ill.map((i) => i.kind));
  expect(small.wounds.map((w) => Math.round(w.left * 100))).toEqual(whole.wounds.map((w) => Math.round(w.left * 100)));
});

test('somebody who is well has no wounds, and dies of what they did before', () => {
  expect([freshBody().wounds, freshBody().ill, FRESH.health]).toEqual([[], [], 1]);
  expect(stagesOf(freshBody()).food).toBe('fine');
  expect(diedOf({ ...freshBody(), water: -3000 })).toBe('thirst');
  expect(diedOf({ ...freshBody(), food: -20000 })).toBe('hunger');
  expect(diedOf(give('bruise'))).toBe('wounds');
  expect(diedOf(give('bite'), true)).toBe('mauled');
});
