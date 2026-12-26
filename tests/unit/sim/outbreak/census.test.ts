import { expect, test } from 'vitest';
import { HOME_EACH } from '../../../../src/content/people.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { type Census, censusSteps } from '../../../../src/sim/outbreak/census.ts';
import { familiesOn } from '../../../../src/sim/outbreak/families.ts';
import { hasHomes } from '../../../../src/sim/building/household.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { frameIn } from '../../../helpers/city.ts';
import { type Landmark, RECORDED } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square, town } from '../../../helpers/places.ts';

const NINE = 9.5 * 60;
const count = (place: PlaceFile, minute = NINE, seed = 1): Census => runAll(censusSteps(place, seed, minute));
const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

test('a block of 200 flats holds some hundreds of people, half of them out on a working morning', () => {
  // Ten floors of 1,720 m²: twenty flats and more on each.
  const place = town({ buildings: [solid('block', [square(0, 0, 86, 20)], 30, { kind: 'flats' })] });
  const [lot] = count(place).lots;
  const live = (lot?.live.grown ?? 0) + (lot?.live.children ?? 0);
  expect(lot?.homes).toBeGreaterThan(180);
  expect(lot?.homes).toBeLessThan(220);
  // Some 500 by the design. The families that the flats are furnished for are smaller than that: see docs/NEXT.md.
  expect((live / (lot?.homes ?? 1)) * 200).toBeGreaterThan(330);
  expect((live / (lot?.homes ?? 1)) * 200).toBeLessThan(560);
  expect((lot?.grown ?? 0) / (lot?.live.grown ?? 1)).toBeGreaterThan(0.35);
  expect((lot?.grown ?? 0) / (lot?.live.grown ?? 1)).toBeLessThan(0.65);
});

test('the same seed counts the same people, and whole ones', () => {
  const [a, b] = [count(placeOf('shibuya-crossing')), count(placeOf('shibuya-crossing'))];
  expect(a).toEqual(b);
  for (const lot of a.lots) for (const f of lot.floors) for (const n of [f.grown, f.children, f.homes]) expect(Number.isInteger(n) && n >= 0).toBe(true);
});

test('the later in the morning, the fuller are the malls and the emptier the homes', () => {
  const [early, late] = [count(placeOf('jurong-east'), 8.5 * 60), count(placeOf('jurong-east'), 10.5 * 60)];
  const of = (c: Census, kind: string): number => sum(c.lots.filter((l) => placeOf('jurong-east').buildings[l.building]?.kind === kind).map((l) => l.grown));
  expect(of(late, 'mall')).toBeGreaterThan(of(early, 'mall') * 1.5);
  expect(of(late, 'flats')).toBeLessThan(of(early, 'flats'));
});

const said: string[] = [];
test.each(RECORDED.filter((l) => l !== 'kansas-crossroads'))('everybody in %s is somewhere', (name) => {
  const place = placeOf(name);
  const census = count(place);
  expect(census.lots.map((l) => l.building)).toEqual(place.buildings.map((_, i) => i));
  for (const lot of census.lots) {
    expect(sum(lot.floors.map((f) => f.grown))).toBe(lot.grown);
    expect(sum(lot.floors.map((f) => f.children))).toBe(lot.children);
    expect(sum(lot.floors.map((f) => f.homes))).toBe(lot.homes);
    // Whoever is at home lives there.
    if (lot.homes > 0 && place.buildings[lot.building]?.kind === 'house') expect(lot.grown).toBeLessThanOrEqual(lot.live.grown);
  }
  const all = sum(census.lots.map((l) => l.grown + l.children)) + census.away.grown + census.away.children;
  said.push(`${name}: ${all} people: ${sum(census.lots.map((l) => l.live.grown + l.live.children))} live there in ${sum(census.lots.map((l) => l.homes))} homes, ${sum(census.lots.map((l) => l.grown + l.children))} are there at half past nine, ${census.nearby} of them out of homes nearby`);
  // Out in the country there are some dozens, in a town thousands.
  expect(all).toBeGreaterThan(name === 'lalibela' ? 100 : 400);
  if (name === RECORDED.at(-1)) console.log(said.join('\n'));
});

// What a plan says of the homes of a floor, against what the table says of the same floor.
test.each<[Landmark, number]>([['toa-payoh', 1], ['shibuya-crossing', 5], ['bowdoin-square', 12], ['levittown', 5]])('the families that are found on the floors of %s are about as many as were counted', (name, every) => {
  const place = placeOf(name);
  const census = count(place);
  const [counted, found, homes] = [[0, 0], [0, 0], [0, 0]] as [[number, number], [number, number], [number, number]];
  const own = place.buildings.flatMap((b, i) => (b.kind === 'flats' || b.kind === 'house' ? [i] : [])).filter((_, n) => n % every === 0);
  for (const i of own) {
    const frame = frameIn(name, i);
    if (!frame) continue;
    const storey = frame.storeys.find((s) => s.floor === 1) ?? frame.storeys.find((s) => s.floor === 0);
    const lot = census.lots[i];
    if (!storey || !lot || storey.area > 2600) continue;
    // A house is one family over all its floors.
    const plan = planFloor(frame, frame.rule === 'house' ? 0 : storey.floor, 1);
    const table = lot.floors.find((f) => f.floor === storey.floor);
    if (!plan || !table || !hasHomes(plan, frame)) continue;
    const families = familiesOn(plan, frame, 1);
    homes[0] += frame.rule === 'house' ? lot.homes : table.homes;
    homes[1] += families.length;
    counted[0] += frame.rule === 'house' ? lot.live.grown : table.live.grown;
    counted[1] += frame.rule === 'house' ? lot.live.children : table.live.children;
    found[0] += sum(families.map((f) => f.grown));
    found[1] += sum(families.map((f) => f.children));
  }
  console.log(`${name}: ${homes[1]} homes for ${homes[0]} counted, ${found[0]} grown people for ${counted[0]}, ${found[1]} children for ${counted[1]}`);
  expect(homes[1]).toBeGreaterThan(20);
  expect(homes[0] / homes[1]).toBeGreaterThan(0.8);
  expect(homes[0] / homes[1]).toBeLessThan(1.25);
  expect(counted[0] / found[0]).toBeGreaterThan(0.75);
  expect(counted[0] / found[0]).toBeLessThan(1.33);
}, 60_000);

test('a small floor over a home is part of it', () => {
  const place = town({ buildings: [solid('hut', [square(0, 0, 5, 5)], 6, { kind: 'house' }), solid('narrow', [square(20, 0, 5, 5)], 9, { kind: 'flats' })] });
  const { lots } = count(place);
  expect(lots.map((l) => l.homes)).toEqual([1, 1]);
  expect(HOME_EACH.above).toBeGreaterThan(50);
});
