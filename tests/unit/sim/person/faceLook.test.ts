import { expect, test } from 'vitest';
import { CUT_OF, CUTS, CUTS_NOW, DRAWN_HAIR, DRESSINGS, HAIR_JOIN, HEAD_WOUNDS, NO_PICTURE, PIXEL_HAIR, SKIN_JOIN, WORN_PARTS } from '../../../../src/content/faceJoins.ts';
import { byChance, COUNTS, KINDS, LIVING_KINDS, nameOf, type Sex, SKINS as DRAWN_SKINS } from '../../../../src/content/faces.ts';
import { CLOTH_COLOURS, HAIR_COLOURS, HAIRS, MARKS, SKINS, TOPS } from '../../../../src/content/looks.ts';
import { WARDROBES } from '../../../../src/content/wear.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { freshLiving } from '../../../../src/sim/save/living.ts';
import { WOUND_KINDS, WOUNDS } from '../../../../src/content/wounds.ts';
import { GEAR } from '../../../../src/content/gear.ts';
import { THING_IDS, THINGS } from '../../../../src/content/things.ts';
import { facePrints } from '../../../helpers/facesBefore.ts';
import before from './fixtures/faces-before-worn.json' with { type: 'json' };
import { bind, sew, wounded } from '../../../../src/sim/body/wounds.ts';
import { type Face, FaceSchema, isBare, layersOf } from '../../../../src/sim/person/face.ts';
import { choicesOf, diedFace, drawnHairClass, faceFor, faceOfDead, faceOfSave, hairsFor, hurtsOf, lookWithFace, lookWithPart, sameBasics, sameFace, shownFace } from '../../../../src/sim/person/faceLook.ts';
import { defaultLook, type Look, randomLook } from '../../../../src/sim/person/look.ts';

const looks = (n: number): Look[] => Array.from({ length: n }, (_, i) => randomLook(createRng(11).fork(i)));
const SEXES: readonly Sex[] = ['f', 'm'];

test('the tables have a line for all that is drawn, and each length of hair is there as pixels', () => {
  for (const [sex, gender] of [['f', 'female'], ['m', 'male']] as const) {
    expect(DRAWN_HAIR[sex]).toHaveLength(COUNTS[sex].hair);
    expect(PIXEL_HAIR[sex]).toHaveLength(HAIRS[gender].length);
    for (const is of new Set(DRAWN_HAIR[sex])) if (is !== 'covered') expect(PIXEL_HAIR[sex], `${sex} ${is}`).toContain(is);
    for (const is of new Set(PIXEL_HAIR[sex])) expect(DRAWN_HAIR[sex], `${sex} ${is}`).toContain(is);
    for (const top of TOPS) for (const { n } of [...CUTS[sex][top], ...(CUTS_NOW[sex][top] ?? []), ...Object.values(CUT_OF[sex])]) expect(n >= 1 && n <= COUNTS[sex].clothes).toBe(true);
    for (const { hat, wear, mask, head } of Object.values(WORN_PARTS[sex])) {
      if (hat) expect(hat.hair >= 1 && hat.hair <= COUNTS[sex].hair).toBe(true);
      for (const n of [wear, mask, head]) if (n !== undefined) expect(n >= 1 && n <= COUNTS[sex].wear).toBe(true);
    }
  }
  expect([SKIN_JOIN.drawn.length, SKIN_JOIN.pixel.length, HAIR_JOIN.drawn.length]).toEqual([SKINS.length, DRAWN_SKINS.length, HAIR_COLOURS.length]);
});

test('somebody who has a look gets a face that agrees with it, the same each time, and the look stays as it is', () => {
  for (const [i, look] of looks(600).entries()) {
    const face = faceOfSave(look, i);
    expect(FaceSchema.parse(face)).toEqual(face);
    expect(sameBasics(look, face)).toBe(true);
    expect(lookWithFace(look, face)).toEqual(look);
    expect(face.parts.beard > 0).toBe(look.gender === 'male' && look.marks.includes(MARKS.indexOf('beard')));
    expect(faceOfSave(look, i)).toEqual(face);
    // Nobody sets out hurt, and nobody has the parts that are left out.
    for (const kind of ['eyes', 'hair', 'mark'] as const) expect([0, ...choicesOf(face.sex, kind)]).toContain(face.parts[kind]);
  }
});

test('a tone or hair that is chosen for the face moves the pixel person with it, and nothing else', () => {
  for (const [i, look] of looks(60).entries()) {
    const face = faceOfSave(look, i);
    for (let skin = 0; skin < DRAWN_SKINS.length; skin++) for (const hair of choicesOf(face.sex, 'hair')) {
      const next: Face = { ...face, tones: { ...face.tones, skin }, parts: { ...face.parts, hair } };
      const now = lookWithFace(look, next);
      expect(sameBasics(now, next)).toBe(true);
      expect(PIXEL_HAIR[face.sex][now.hair]).toBe(drawnHairClass(face.sex, hair));
      expect({ ...now, skin: 0, hair: 0 }).toEqual({ ...look, skin: 0, hair: 0 });
      // Within the same length they may have any.
      for (const other of hairsFor(next)) expect(lookWithFace({ ...now, hair: other }, next).hair).toBe(other);
    }
  }
});

test('a beard and earrings of the face show on the pixel person', () => {
  const look = defaultLook();
  const face = faceOfSave(look, 1);
  const [beard, rings] = [MARKS.indexOf('beard'), MARKS.indexOf('earrings')];
  const bearded = lookWithPart(look, { ...face, parts: { ...face.parts, beard: 2 } }, 'beard');
  expect(bearded.marks).toContain(beard);
  expect(lookWithPart(bearded, { ...face, parts: { ...face.parts, beard: 0 } }, 'beard').marks).not.toContain(beard);
  expect(lookWithPart(look, { ...face, parts: { ...face.parts, ornament: 1 } }, 'ornament').marks).toContain(rings);
});

test('nobody has the face of the player: of ten thousand none', () => {
  // The hardest case: the player has exactly the face that one of them would have had.
  let met = 0;
  for (let i = 0; i < 10_000; i++) {
    const look = randomLook(createRng(5).fork(i % 500));
    const luck = createRng(5).fork('face', i);
    const player = faceFor(look, createRng(5).fork('face', i % 7));
    const face = faceFor(look, luck, { avoid: player });
    expect(sameFace(face, player)).toBe(false);
    if (sameFace(faceFor(look, luck), player)) met++;
  }
  expect(met).toBeGreaterThan(0);
});

test('one of the dead has the same face each time, by who they were, with a bite and not the player\'s', () => {
  const player = { look: defaultLook(), face: faceOfSave(defaultLook(), 3) };
  const seen = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const who = { id: `b/1/${i}`, wardrobe: WARDROBES[i % WARDROBES.length] as (typeof WARDROBES)[number], old: i % 5 === 0 };
    const face = faceOfDead(3, who, player);
    expect(faceOfDead(3, who, player)).toEqual(face);
    expect(face.dead?.wounds.some((n) => [1, 4, 6, 9].includes(n))).toBe(true);
    expect(new Set(face.dead?.wounds).size).toBe(face.dead?.wounds.length);
    for (const n of face.dead?.wounds ?? []) expect(isBare(face.parts.clothes, nameOf(face.sex, 'dead-wound', n))).toBe(true);
    expect(face.mask).toBeUndefined();
    if (who.old) expect(face.parts.mark, 'the old have lines').toBeGreaterThan(0);
    seen.add(JSON.stringify(face));
  }
  expect(seen.size).toBe(400);
});

const isPart = (face: Face, layer: string): string[] => layersOf(face).filter((l) => l.layer === layer).map((l) => l.name);
const [GLASSES, CAP, MASK] = (['glasses', 'cap', 'mask'] as const).map((m) => MARKS.indexOf(m)) as [number, number, number];
const woman: Look = { ...defaultLook(), gender: 'female', hair: 0 };

test('what is worn shows, and what has no picture shows nothing', () => {
  const face = faceOfSave(woman, 8);
  const plain = shownFace(face, { look: woman });
  expect([plain.parts.wear, plain.mask, plain.parts.hair]).toEqual([0, undefined, face.parts.hair]);
  const both = shownFace(face, { look: { ...woman, marks: [GLASSES, MASK] } });
  expect(both.parts.wear).toBe(face.parts.wear);
  expect(isPart(both, 'wear')).toEqual(['f/wear-07', nameOf('f', 'wear', face.parts.wear)]);
  // One cap has long hair through its back, so only long and tied hair goes with it. The other is for the rest.
  expect(shownFace(face, { look: { ...woman, marks: [CAP] } }).parts.hair).toBe(33);
  const short: Face = { ...face, parts: { ...face.parts, hair: 1 } };
  const capped = shownFace(short, { look: { ...woman, hair: 3, marks: [CAP] } });
  expect([capped.parts.hair, capped.head]).toEqual([1, 11]);
  expect(shownFace(face, { look: { ...woman, marks: [CAP] } }).head).toBeUndefined();
  expect(shownFace(face, { look: woman, worn: { head: 'woolly-hat' } }).parts.hair).toBe(34);
  expect(shownFace(face, { look: woman, worn: { head: 'motorcycle-helmet' } })).toEqual(plain);
  expect(shownFace(face, { look: woman, worn: { head: 'hard-hat', mouth: 'gas-mask' } })).toMatchObject({ head: 13, mask: 14, tones: { hat: 6 } });
});

test('clothes follow the garment and its colour in every cut', () => {
  for (const sex of SEXES) for (let top = 0; top < TOPS.length; top++) for (let topColour = 0; topColour < CLOTH_COLOURS.length; topColour++) {
    const look: Look = { ...defaultLook(), gender: sex === 'f' ? 'female' : 'male', top, topColour };
    const { parts, tones } = shownFace(faceOfSave(look, 1), { look });
    expect(parts.clothes).toBeGreaterThan(0);
    if (tones.cloth) expect(tones.cloth.colour).toBe(topColour);
  }
  const look: Look = { ...defaultLook(), topColour: 6 };
  expect(shownFace(faceOfSave(look, 1), { look, worn: { top: 'leather-jacket' } }).parts.clothes).toBe(7);
});

test('a wound of the head shows, a plaster in its place once it is bound, and nothing of wounds elsewhere', () => {
  const luck = [0.9, 0.9] as const;
  const hurt = wounded(wounded(freshLiving().body, { kind: 'cut', place: 'head', deep: 0.5, luck }, 0), { kind: 'cut', place: 'leg-left', deep: 0.5, luck }, 0);
  expect(hurtsOf('f', hurt.wounds)).toEqual([{ kind: 'dead-wound', n: 2 }]);
  expect(hurtsOf('m', bind(hurt, 0, 'bandage', 1).wounds)).toEqual([{ kind: 'mark', n: 7 }]);
  expect(hurtsOf('m', bind(hurt, 0, 'rag', 1).wounds)).toEqual([{ kind: 'hurt', n: 3 }]);
  const deep = sew(wounded(freshLiving().body, { kind: 'deep', place: 'head', deep: 0.5, luck }, 0), 0, true, 1);
  expect(hurtsOf('f', deep.wounds)).toEqual([{ kind: 'hurt', n: 2 }]);
  expect(hurtsOf('f', bind(deep, 0, 'bandage', 1).wounds)).toEqual([{ kind: 'hurt', n: 4 }]);
  // No bandage around the head of a man was drawn, so his is a rag.
  expect(hurtsOf('m', bind(deep, 0, 'bandage', 1).wounds)).toEqual([{ kind: 'hurt', n: 3 }]);
  expect(isPart(shownFace(faceOfSave(woman, 1), { look: woman, wounds: hurt.wounds }), 'dead-wound')).toEqual(['f/dead-wound-02']);
});

test('the player who died has their own face', () => {
  const shown = shownFace(faceOfSave(woman, 2), { look: woman });
  for (const of of ['thirst', 'mauled'] as const) {
    const last = diedFace(shown, of, createRng(1));
    for (const kind of LIVING_KINDS) if (kind !== 'wear' && kind !== 'makeup') expect(last.parts[kind]).toBe(shown.parts[kind]);
    expect(last.dead).toBeDefined();
  }
});

/** What saves mean by their numbers. A list grows at its end: add there, and to this. */
test('no part changes its number', () => {
  const first = {
    f: { eyes: 30, brows: 24, nose: 24, mouth: 30, hair: 40, beard: 0, clothes: 30, wear: 10, ornament: 8, makeup: 8, mark: 14 },
    m: { eyes: 10, brows: 8, nose: 8, mouth: 10, hair: 14, beard: 8, clothes: 12, wear: 6, ornament: 2, makeup: 0, mark: 10 },
  };
  // Chance chooses from as many as it did first, however many are drawn since.
  for (const sex of SEXES) for (const kind of LIVING_KINDS) expect(byChance(sex, kind), `${sex} ${kind}`).toBe(first[sex][kind]);
  expect(COUNTS.f).toMatchObject({ ...first.f, clothes: 37, wear: 15, hurt: 4 });
  expect(COUNTS.m).toMatchObject({ ...first.m, clothes: 20, wear: 11, hurt: 3 });
  for (const sex of SEXES) for (const kind of KINDS) expect(COUNTS[sex][kind]).toBeGreaterThanOrEqual(byChance(sex, kind));
  expect(DRAWN_SKINS.map((c) => c.join()).join(' ')).toBe('243,214,192 236,198,166 223,180,140 207,159,118 184,131,90 156,106,69 128,84,58 104,68,48');
});

test('nobody in a game that is kept gets another face by what was drawn since', () => {
  expect(facePrints()).toEqual(before);
});

test('everything for a head, the eyes and the mouth has a picture for both, or is named as missing', () => {
  const things = THING_IDS.filter((id) => ['head', 'eyes', 'mouth'].includes(GEAR[id]?.slot ?? THINGS[id].garment?.slot ?? ''));
  expect(things.length).toBeGreaterThanOrEqual(9);
  // Glasses are the pair that somebody has in mind.
  for (const sex of SEXES) expect(things.filter((id) => id !== 'glasses' && !WORN_PARTS[sex][id]), sex).toEqual(NO_PICTURE[sex]);
});

test('every wound of a head, open and with whatever can be done for it, has a picture for both', () => {
  for (const kind of WOUND_KINDS) {
    if (kind === 'sprain' || kind === 'break') continue;
    const { wants } = WOUNDS[kind];
    for (const how of DRESSINGS) {
      const can = how === 'open' || wants.includes(how === 'sewn' ? 'sew' : 'bind');
      const part = HEAD_WOUNDS[kind][how];
      expect(part !== undefined, `${kind} ${how}`).toBe(can);
      if (part) for (const sex of SEXES) expect(part[sex].n >= 1 && part[sex].n <= COUNTS[sex][part[sex].kind], `${sex} ${kind} ${how}`).toBe(true);
    }
  }
});
