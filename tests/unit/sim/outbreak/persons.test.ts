import { expect, test } from 'vitest';
import { CLOTHES, WARDROBES } from '../../../../src/content/wear.ts';
import { BOTTOMS, HAIR_COLOURS, SHOES, TOPS } from '../../../../src/content/looks.ts';
import { figureOf, lookFor } from '../../../../src/sim/person/crowd.ts';
import type { Look } from '../../../../src/sim/person/look.ts';
import { familiesOn } from '../../../../src/sim/outbreak/families.ts';
import { type Person, personsOn } from '../../../../src/sim/outbreak/persons.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import type { Frame } from '../../../../src/sim/building/frame.ts';
import { frameIn } from '../../../helpers/city.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

/** The first floor of a kind that is no larger than this. */
function floorOf(name: Landmark, kind: string, floor: number, most = 2500): { plan: FloorPlan; frame: Frame } {
  const { buildings } = placeOf(name);
  for (const [i, b] of buildings.entries()) {
    if (b.kind !== kind) continue;
    const frame = frameIn(name, i);
    const storey = frame?.storeys.find((s) => s.floor === floor);
    if (!frame || !storey || storey.area > most || storey.area < 300) continue;
    const plan = planFloor(frame, floor, 1);
    if (plan) return { plan, frame };
  }
  throw new Error(`${name} has no such ${kind}`);
}
const partsOf = (list: readonly Person[]): Set<string> => new Set(list.map((p) => p.part));

test('those of a block of flats are found in their homes, one home in so many, and no more of a home than live there', () => {
  const { plan, frame } = floorOf('toa-payoh', 'flats', 3);
  const families = familiesOn(plan, frame, 1);
  const few = personsOn(plan, frame, 1, Math.ceil(families.length / 4));
  expect(few.length).toBe(Math.ceil(families.length / 4));
  const all = personsOn(plan, frame, 1, 400);
  for (const f of families) {
    const own = all.filter((p) => p.home === f.home.id);
    expect(own.length).toBeLessThanOrEqual(f.grown);
    for (const p of own) expect(f.home.rooms).toContain(p.room);
  }
  // Whoever has no home left to be in stands in the corridor.
  expect(all.length).toBe(400);
  for (const p of all) if (p.home === null) expect(['corridor', 'lobby', 'core', 'hall', 'residents', 'washing', 'lockers', 'cycles']).toContain(plan.rooms[p.room]?.use);
});

test('more of them are the same ones and then others', () => {
  for (const [name, kind, floor] of [['toa-payoh', 'flats', 3], ['bowdoin-square', 'office', 1], ['shibuya-crossing', 'shop', 1]] as const) {
    const { plan, frame } = floorOf(name, kind, floor);
    const [few, more] = [personsOn(plan, frame, 1, 7), personsOn(plan, frame, 1, 19)];
    expect(more.slice(0, 7)).toEqual(few);
    expect(new Set(more.map((p) => p.id)).size).toBe(19);
  }
});

test('people are where such people are, and never children', () => {
  const office = personsOn(...both(floorOf('bowdoin-square', 'office', 1)), 60);
  expect(partsOf(office)).toContain('worker');
  const hospital = personsOn(...both(floorOf('bowdoin-square', 'hospital', 1, 6000)), 80);
  expect(partsOf(hospital)).toContain('patient');
  expect(partsOf(hospital)).toContain('nurse');
  const shop = personsOn(...both(floorOf('shibuya-crossing', 'shop', 0)), 60);
  expect(partsOf(shop)).toContain('customer');
  expect(partsOf(shop)).toContain('staff');
  // In a school there are teachers, and in one for students students. Pupils are children: nobody finds them here.
  const school = personsOn(...both(floorOf('sapporo-station', 'school', 1, 9000)), 60);
  expect([...partsOf(school)].every((p) => ['teacher', 'student', 'staff'].includes(p))).toBe(true);
});
const both = ({ plan, frame }: { plan: FloorPlan; frame: Frame }): [FloorPlan, Frame, number] => [plan, frame, 1];

test('everybody has their own look, from few figures, and in what they would wear there', () => {
  const looks = Array.from({ length: 400 }, (_, n) => lookFor(1, `somebody ${n}`, 'street'));
  expect(new Set(looks.map((l) => JSON.stringify(l.look))).size).toBe(400);
  expect(new Set(looks.map((l) => l.figure)).size).toBeLessThanOrEqual(CLOTHES.street.figures);
  // The shape is the figure's, and only colours and what a small picture does not show differ.
  const byFigure = Map.groupBy(looks, (l) => l.figure);
  for (const own of byFigure.values()) for (const key of ['gender', 'build', 'hair', 'top', 'bottom', 'shoes'] as const) expect(new Set(own.map((l) => l.look[key])).size).toBe(1);
  for (const wardrobe of WARDROBES) for (let n = 0; n < CLOTHES[wardrobe].figures; n++) {
    const { gender, top, bottom, shoes, marks } = figureOf(1, wardrobe, n);
    const { tops, bottoms, shoes: feet, never } = CLOTHES[wardrobe];
    expect(tops).toContain(TOPS[top]);
    expect(bottoms).toContain(BOTTOMS[bottom]);
    expect(feet).toContain(SHOES[shoes]);
    if (gender === 'male') expect(['blouse', 'skirt', 'leggings']).not.toContain(TOPS[top]);
    if (gender === 'male') expect(['skirt', 'leggings']).not.toContain(BOTTOMS[bottom]);
    expect(marks.length + never.length).toBeLessThan(7);
  }
  // As many women as men.
  const women = looks.filter((l) => l.look.gender === 'female').length;
  expect(women).toBeGreaterThan(140);
  expect(women).toBeLessThan(260);
});

test('nobody has the look of the player', () => {
  const seen = ({ gender, skin, hair, hairColour }: Look): string => `${gender} ${skin} ${hair} ${hairColour}`;
  // One of the crowd is the player: whoever would look like them looks different.
  for (let n = 0; n < 60; n++) {
    const player = lookFor(1, `somebody ${n}`, 'home').look;
    const all = Array.from({ length: 60 }, (_, k) => lookFor(1, `somebody ${k}`, 'home', { avoid: player }).look);
    expect(all.map(seen)).not.toContain(seen(player));
  }
});

test('old people have grey hair more often than not', () => {
  const grey = [5, 8];
  const old = Array.from({ length: 200 }, (_, n) => lookFor(1, `old ${n}`, 'home', { old: true }).look);
  expect(old.filter((l) => grey.includes(l.hairColour)).length).toBeGreaterThan(120);
  expect(HAIR_COLOURS[5]).toBe('#8f8d92');
});
