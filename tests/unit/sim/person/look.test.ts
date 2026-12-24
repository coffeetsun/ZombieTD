import { expect, test } from 'vitest';
import { FACES, HAIR_COLOURS, HAIRS } from '../../../../src/content/looks.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { defaultLook, LookSchema, randomLook, sameFaceAndHair } from '../../../../src/sim/person/look.ts';

test('the first look is a man in a jacket', () => {
  const look = defaultLook();
  expect(LookSchema.parse(look)).toEqual(look);
  expect(look).toMatchObject({ gender: 'male', top: 0 });
  // Each caller gets one of its own to change.
  look.marks.push(1);
  expect(defaultLook().marks).toEqual([]);
});

test('a seed always gives the same look, and another seed another', () => {
  expect(randomLook(createRng(7))).toEqual(randomLook(createRng(7)));
  expect(randomLook(createRng(7))).not.toEqual(randomLook(createRng(8)));
});

test('nobody has the face and hair of the player, nor looks the same in pixels', () => {
  const player = defaultLook();
  const rng = createRng(1);
  for (let i = 0; i < 2000; i++) {
    const look = randomLook(rng, player);
    expect(LookSchema.safeParse(look).success).toBe(true);
    expect(sameFaceAndHair(look, player)).toBe(false);
    const alike = look.gender === player.gender && look.skin === player.skin && look.hair === player.hair && look.hairColour === player.hairColour;
    expect(alike).toBe(false);
  }
});

test('the same face and hair in other clothes is still the same person', () => {
  const player = defaultLook();
  expect(sameFaceAndHair(player, { ...player, top: 2, topColour: 5, shoes: 1, build: 1 })).toBe(true);
  expect(sameFaceAndHair(player, { ...player, hairColour: player.hairColour + 1 })).toBe(false);
  expect(sameFaceAndHair(player, { ...player, eyes: player.eyes + 1 })).toBe(false);
});

test('men and women are about as many, and every choice is within its list', () => {
  const rng = createRng(3);
  const looks = Array.from({ length: 2000 }, () => randomLook(rng));
  const women = looks.filter((l) => l.gender === 'female').length;
  expect(women).toBeGreaterThan(900);
  expect(women).toBeLessThan(1100);
  for (const l of looks) {
    expect(l.hair).toBeLessThan(HAIRS[l.gender].length);
    expect(l.hairColour).toBeLessThan(HAIR_COLOURS.length);
    expect(l.eyes).toBeLessThan(FACES[l.gender].eyes);
  }
  expect(new Set(looks.map((l) => `${l.gender}${l.hair}`)).size).toBe(12);
});

test('women have about three times the faces of men', () => {
  for (const feature of ['faceShape', 'eyes', 'brows', 'nose', 'mouth'] as const) expect(FACES.female[feature]).toBe(FACES.male[feature] * 3);
});
