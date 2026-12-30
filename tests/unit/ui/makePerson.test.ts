import { expect, test } from 'vitest';
import { HAIRS, MARKS } from '../../../src/content/looks.ts';
import { createRng } from '../../../src/core/rng.ts';
import { defaultLook, LookSchema, type Look } from '../../../src/sim/person/look.ts';
import { sameBasics, facePlayer } from '../../../src/sim/person/faceLook.ts';
import { FaceSchema } from '../../../src/sim/person/face.ts';
import { hasPart, kindsFor, type Made, partsFor, pick, pickPart, pickTone, randomise, ROWS } from '../../../src/ui/makePerson.ts';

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

const made = (gender: Look['gender'], marks: number[] = []): Made => {
  const look: Look = { ...defaultLook(), gender, marks };
  return { look, face: facePlayer(look, createRng(4)) };
};

test('every drawn part that is offered can be chosen, shows as chosen, and keeps the two in step', () => {
  for (const gender of ['male', 'female'] as const) for (const clothes of [true, false]) for (const marks of [[], [MARKS.indexOf('glasses')]]) {
    const base = made(gender, marks);
    for (const kind of kindsFor(base.face.sex)) {
      const choices = partsFor(base, kind, clothes);
      expect(choices.filter((c) => hasPart(base, kind, c)).length, `${kind} at first`).toBe(1);
      for (const choice of choices) {
        const next = pickPart(base, kind, choice, clothes);
        expect(FaceSchema.parse(next.face)).toEqual(next.face);
        expect(LookSchema.parse(next.look)).toEqual(next.look);
        expect(sameBasics(next.look, next.face)).toBe(true);
        expect(choices.filter((c) => hasPart(next, kind, c)), `${kind} ${choice}`).toEqual([choice]);
      }
    }
    for (const [tone, n] of [['skin', 8], ['hair', 10], ['eyes', 6]] as const) for (let at = 0; at < n; at++) {
      const next = pickTone(base, tone, at);
      expect(next.face.tones[tone]).toBe(at);
      expect(sameBasics(next.look, next.face)).toBe(true);
    }
  }
});

test('in play nobody gets or loses glasses by choosing a frame', () => {
  const glasses = MARKS.indexOf('glasses');
  for (const choice of partsFor(made('female', [glasses]), 'wear', false)) expect(pickPart(made('female', [glasses]), 'wear', choice, false).look.marks).toEqual([glasses]);
  for (const choice of partsFor(made('female'), 'wear', false)) expect(pickPart(made('female'), 'wear', choice, false).look.marks).toEqual([]);
  expect(pickPart(made('female'), 'wear', 2).look.marks).toEqual([glasses]);
});
