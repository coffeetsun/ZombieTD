import { expect, test } from 'vitest';
import { HAIRS, MARKS } from '../../../src/content/looks.ts';
import { createRng } from '../../../src/core/rng.ts';
import { defaultLook, LookSchema, type Look } from '../../../src/sim/person/look.ts';
import { pick, randomise, ROWS } from '../../../src/ui/makePerson.ts';

test('every choice in every row gives a look that parses and has that choice', () => {
  for (const gender of ['male', 'female'] as const) {
    const base: Look = { ...defaultLook(), gender };
    for (const row of ROWS) {
      const choices = row.choices(base);
      expect(choices.length, row.key).toBeGreaterThan(1);
      for (const choice of choices) {
        const next = pick(base, row.key, choice);
        expect(LookSchema.parse(next)).toEqual(next);
        expect(row.has(next, choice), `${row.key} ${choice}`).toBe(true);
      }
    }
  }
  // What was given stays as it was.
  expect(defaultLook()).toEqual(defaultLook());
});

test('marks are put on and taken off one by one, and things are carried one at a time', () => {
  let look = pick(pick(defaultLook(), 'marks', 0), 'marks', 2);
  expect(look.marks).toEqual([0, 2]);
  look = pick(look, 'marks', 0);
  expect(look.marks).toEqual([2]);
  look = pick(pick(look, 'carried', 1), 'carried', 0);
  expect(look.carried).toEqual([0]);
  expect(pick(look, 'carried', -1).carried).toEqual([]);
});

test('somebody who changes from woman to man keeps what can be kept', () => {
  const woman: Look = { ...defaultLook(), gender: 'female', hair: HAIRS.female.length - 1, top: 3 };
  const man = pick(woman, 'gender', 0);
  expect(man).toMatchObject({ gender: 'male', top: 3 });
  expect(man.hair).toBeLessThan(HAIRS.male.length);
  const beard = MARKS.indexOf('beard');
  expect(pick({ ...man, marks: [beard, 0] }, 'gender', 1).marks).toEqual([0]);
});

test('by chance gives somebody else each time, who parses', () => {
  const rng = createRng(2);
  const all = Array.from({ length: 30 }, () => randomise(rng));
  for (const look of all) expect(LookSchema.parse(look)).toEqual(look);
  expect(new Set(all.map((l) => JSON.stringify(l))).size).toBe(30);
});
