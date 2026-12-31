import { createHash } from 'node:crypto';
import type { Face } from '../../src/sim/person/face.ts';
import { makeDead, pickFace } from '../../src/sim/person/face.ts';
import { diedFace, faceOfDead, faceOfSave, shownFace } from '../../src/sim/person/faceLook.ts';
import { randomLook } from '../../src/sim/person/look.ts';
import { createRng } from '../../src/core/rng.ts';
import { WARDROBES } from '../../src/content/wear.ts';

/** What of a face is theirs, and not what they have on: clothes and hats may be drawn better later. In one fixed order, whatever the rule writes first. */
const theirs = ({ sex, parts: p, tones: t, dead: d }: Face): unknown => [
  sex, p.eyes, p.brows, p.nose, p.mouth, p.beard, p.wear, p.ornament, p.makeup, p.mark, p.hair, t.skin, t.hair, t.eyes, d ? [d.eyes, d.mouth, d.skin, d.wounds] : null];
/** All of one that is chosen by chance. */
const whole = (face: Face): unknown => [theirs(face), face.parts.clothes, face.tones.hat];
const print = (all: readonly unknown[]): string => createHash('sha256').update(JSON.stringify(all)).digest('hex').slice(0, 16);

/** Prints of faces as saves know them. Recorded before there were hats, helmets and wounds of the living: `fixtures/faces-before-worn.json`. */
export function facePrints(): Record<string, string> {
  const looks = Array.from({ length: 400 }, (_, i) => randomLook(createRng(21).fork(i)));
  const player = { look: looks[0] as (typeof looks)[number], face: faceOfSave(looks[0] as (typeof looks)[number], 1) };
  const picked = (['f', 'm'] as const).flatMap((sex) => Array.from({ length: 400 }, (_, i) => pickFace(sex, createRng(22).fork(sex, i))));
  const own = looks.map((look, i) => faceOfSave(look, i));
  const dead = Array.from({ length: 1500 }, (_, i) => faceOfDead(23, { id: `b/${i}`, wardrobe: WARDROBES[i % WARDROBES.length] as (typeof WARDROBES)[number], old: i % 6 === 0 }, player));
  return {
    picked: print(picked.map(whole)),
    pickedDead: print(picked.map((face, i) => whole(makeDead(face, createRng(24).fork(i))))),
    ofSaves: print(own.map(whole)),
    dead: print(dead.map(theirs)),
    died: print(own.map((face, i) => theirs(diedFace({ ...shownFace(face, { look: looks[i] as (typeof looks)[number] }), parts: face.parts }, i % 2 ? 'mauled' : 'thirst', createRng(i))))),
  };
}
