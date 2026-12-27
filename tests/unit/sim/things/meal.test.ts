import { describe, expect, test } from 'vitest';
import { COOKS, HARD, LAMPS, LEAVES, VESSELS, WETS } from '../../../../src/content/keeping.ts';
import { THING_IDS, THINGS } from '../../../../src/content/things.ts';
import { type Body, freshBody } from '../../../../src/sim/body/body.ts';
import type { Ages } from '../../../../src/sim/things/ageing.ts';
import { cookedOf, feeds, filled, type Helping, helpingOf, mealOf, waterIn } from '../../../../src/sim/things/meal.ts';
import { type Stack, weightOf } from '../../../../src/sim/things/stack.ts';

const DAY1: Ages = { now: 600, fails: 9000 };
const hungry: Body = { ...freshBody(), food: 200, water: 0 };
const eat = (s: Stack, many = s.n, body = hungry, ages = DAY1): Helping => helpingOf(s, many, body, 'opener', null, ages) as Helping;

describe('a helping', () => {
  test('small things whole and as many as make a meal, large ones a part, and nothing goes to waste when somebody is full', () => {
    expect(eat({ id: 'apple', n: 12 })).toMatchObject({ does: 'eat', n: 10, left: [], kcal: 900, bad: null });
    expect(eat({ id: 'apple', n: 12 }, 1)).toMatchObject({ n: 1, kcal: 90 });
    const bread = eat({ id: 'jar-peanut-butter', n: 2 });
    expect(bread.n).toBe(1);
    expect(bread.left).toEqual([{ id: 'jar-peanut-butter', n: 1, q: 700, b: expect.any(Number) }].map(({ b: _, ...s }) => expect.objectContaining(s)));
    expect(helpingOf({ id: 'apple', n: 1 }, 1, { ...freshBody(), food: 2550 }, null, null, DAY1)).toBe('full');
  });

  test('a large bottle lasts a day, and the empty one stays', () => {
    let [s, body, drinks]: [Stack, Body, number] = [{ id: 'water-bottle-large', n: 1 }, hungry, 0];
    while ((waterIn(s) ?? 0) > 0) {
      const h = eat(s, 1, body);
      drinks += h.ml;
      s = h.left[0] as Stack;
      body = hungry;
    }
    expect(drinks).toBeCloseTo(2000, 0);
    expect(s).toEqual({ id: 'water-bottle-large', n: 1, q: 0 });
    expect(helpingOf(s, 1, hungry, null, null, DAY1)).toBe('empty');
    expect(weightOf(s)).toBe(50);
    expect(eat({ id: 'tea-bottle', n: 1 }).left).toEqual([{ id: 'water-bottle-small', n: 1, q: 0 }]);
  });

  test('a tin wants an opener or a knife, dry rice a pot, and what is wrong with food is said', () => {
    const beans: Stack = { id: 'tin-beans', n: 1 };
    expect(helpingOf(beans, 1, hungry, null, null, DAY1)).toBe('closed');
    expect((helpingOf(beans, 1, hungry, 'knife', null, DAY1) as Helping).seconds).toBeGreaterThan(eat(beans).seconds);
    expect(helpingOf({ id: 'rice-bag', n: 1 }, 1, hungry, 'opener', null, DAY1)).toBe('hard');
    expect(eat({ id: 'raw-meat-pack', n: 1 }).bad).toBe('raw');
    expect(eat({ id: 'milk-carton', n: 1 }, 1, hungry, { now: 9000, fails: 9000 }).bad).toBe('spoiled');
    expect(eat({ id: 'water-bottle-small', n: 1, q: 1000, w: 1 }).bad).toBe('water');
  });
});

test('old milk is not made new by opening it', () => {
  const ages: Ages = { now: 480 + 1.8 * 1440, fails: 99999 };
  const h = eat({ id: 'milk-carton', n: 1 }, 1, { ...hungry, water: 1600 }, ages);
  expect(h.left).toHaveLength(1);
  expect(eat(h.left[0] as Stack, 1, hungry, { ...ages, now: ages.now + 600 }).bad).toBe('spoiled');
});

test('cooking makes raw things safe, rice of rice, and nothing good of what is spoiled', () => {
  const meat = cookedOf({ id: 'raw-meat-pack', n: 3 }, 3, null, DAY1);
  expect(meat).toMatchObject({ n: 1, into: [{ id: 'raw-meat-pack', n: 1, c: 1 }], ml: 0 });
  expect(eat(meat?.into[0] as Stack).bad).toBeNull();
  const rice = cookedOf({ id: 'rice-bag', n: 1 }, 1, null, DAY1);
  expect(rice).toMatchObject({ n: 1, ml: 400, into: [{ id: 'rice-bag', q: 941 }, { id: 'cooked-rice-box', n: 2, c: 1 }] });
  const kcal = (s: Stack): number => (feeds(s.id) * s.n * (s.q ?? 1000)) / 1000;
  expect((rice?.into ?? []).reduce((a, s) => a + kcal(s), 0)).toBeCloseTo(17500, -2);
  const old = cookedOf({ id: 'raw-meat-pack', n: 1 }, 1, null, { now: 9000, fails: 0 });
  expect(eat(old?.into[0] as Stack, 1, hungry, { now: 9000, fails: 0 }).bad).toBe('spoiled');
  expect(cookedOf({ id: 'tin-beans', n: 1 }, 1, null, DAY1)).toBeNull();
});

test('a vessel that is filled again is what it was, and bad water is said', () => {
  expect(filled({ id: 'water-bottle-small', n: 1, q: 0 }, 500, false)).toEqual({ id: 'water-bottle-small', n: 1 });
  expect(filled({ id: 'bucket', n: 1 }, 4500, true)).toEqual({ id: 'bucket', n: 1, q: 500, w: 1 });
  expect(filled({ id: 'bucket', n: 1, q: 500, w: 1 }, 0, true)).toEqual({ id: 'bucket', n: 1 });
  expect(weightOf({ id: 'bucket', n: 1, q: 1000 })).toBe(9600);
});

test('the tables name real things, and everything that can be eaten or drunk gives something', () => {
  for (const table of [VESSELS, LEAVES, WETS, COOKS, LAMPS]) for (const id of Object.keys(table)) expect(THING_IDS).toContain(id);
  for (const id of THING_IDS) {
    const { tags } = THINGS[id];
    if (tags.includes('eat')) expect(mealOf({ id }), id).not.toBeNull();
    if (tags.includes('drink') && id !== 'spirits-bottle') expect(mealOf({ id }), id).toBe('drink');
    if (HARD.has(id)) expect(COOKS[id], id).toBeDefined();
  }
});
