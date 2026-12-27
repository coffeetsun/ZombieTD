import { expect, test } from 'vitest';
import { ABOARD } from '../../../../src/content/people.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { boardingOf } from '../../../../src/sim/city/boarding.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { carAt, trainsAt } from '../../../../src/sim/city/trains.ts';
import { isFree } from '../../../../src/sim/city/walk.ts';
import { trainName } from '../../../../src/sim/outbreak/gather.ts';
import { beginSteps, everybody, type Spread, spreadUntil } from '../../../../src/sim/outbreak/spread.ts';
import { cityOf } from '../../../helpers/city.ts';
import { sceneAt } from '../../../helpers/crowd.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

const begin = (name: Landmark, seed = 1, began = 540): Spread => {
  cityOf(name);
  return runAll(beginSteps(placeOf(name), seed, began));
};
const first = (s: Spread): number => s.place.buildings.length + s.streets.stretches.length;
const onTrains = (s: Spread, list: Int32Array): number => list.slice(first(s)).reduce((a, b) => a + b, 0);

test.each([['jurong-east', 3], ['sapporo-station', 7], ['digbeth', 4], ['bowdoin-square', 1]] as const)('%s: everybody in its %i trains is counted, fewer the later it begins', (name, trains) => {
  const s = begin(name);
  expect(s.trains.length).toBe(trains);
  for (const { train, people, beside } of s.trains) {
    expect(people / train.cars.length).toBeGreaterThan(ABOARD.car[1] * 0.7);
    expect(people / train.cars.length).toBeLessThan(ABOARD.car[1] * 1.3);
    expect(beside.length).toBeGreaterThan(0);
  }
  expect(onTrains(s, s.living) + onTrains(s, s.bitten)).toBe(s.trains.reduce((n, t) => n + t.people, 0));
  const later = begin(name, 1, 630);
  expect(onTrains(later, later.living)).toBeLessThan(onTrains(s, s.living) * 0.75);
});

test('they get out within hours, nobody is lost, and here and there some have turned in one', () => {
  let [turned, trains, empty, most] = [0, 0, 0, 0];
  for (let seed = 1; seed <= 12; seed++) for (const name of ['jurong-east', 'sapporo-station'] as const) {
    const s = begin(name, seed);
    const all = everybody(s);
    const people = onTrains(s, s.living);
    spreadUntil(s, s.began + 5 * 60);
    expect(everybody(s)).toBe(all);
    expect(onTrains(s, s.living)).toBeLessThan(people * 0.1);
    for (let i = first(s); i < s.turned.length; i++) {
      const n = s.turned[i] as number;
      [turned, trains, empty, most] = [turned + n, trains + 1, empty + (n === 0 ? 1 : 0), Math.max(most, n)];
    }
  }
  console.log(`five hours in: ${(turned / trains).toFixed(1)} of the turned in a train, ${Math.round((100 * empty) / trains)}% of trains with none, ${most} at most`);
  expect(turned / trains).toBeGreaterThan(0.8);
  expect(turned / trains).toBeLessThan(6);
  expect(empty / trains).toBeGreaterThan(0.2);
  expect(empty / trains).toBeLessThan(0.75);
});

test('by the first way nobody is in a train, and whoever asks for the second before it is known where trains stand is told so', () => {
  const s = runAll(beginSteps(placeOf('jurong-east'), 1, 540, 1));
  expect([s.rule, s.trains.length, s.turned.length]).toEqual([1, 0, s.place.buildings.length + s.streets.stretches.length]);
  expect(() => runAll(beginSteps(structuredClone(placeOf('digbeth')), 1))).toThrow(/walk map/);
});

test('they are bodies in the cars, the same ones each time, and numbers again when the person has gone', () => {
  const place = placeOf('jurong-east');
  cityOf('jurong-east');
  const [train] = trainsAt(place, boardingOf(place));
  const car = train?.cars[1];
  if (!train || !car) throw new Error('no train');
  // On the ground beside the station, near enough for bodies.
  const at: Spot = { x: car.x + 60, z: car.z + 20, level: 0 };
  const own = first(begin('jurong-east'));
  const look = (count: number) => sceneAt('jurong-east', at, { empty: true, before: (s) => void (s.turned[own + s.trains.findIndex((t) => t.train.id === train.id)] = count) });
  const scene = look(9);
  const there = scene.crowd.bodies.filter((b) => b.origin.from === trainName(train));
  expect(there.length).toBeGreaterThan(6);
  expect(there.every((b) => b.at.level === 1 && carAt(train, b.at.x, b.at.z) !== null && isFree(scene.insides.outside, b.at.x, b.at.z, 0.25, 1))).toBe(true);
  expect(new Set(there.map((b) => carAt(train, b.at.x, b.at.z))).size).toBeGreaterThan(1);
  const spots = (s: typeof scene): string[] => s.crowd.bodies.map((b) => `${b.who.id} ${b.at.x.toFixed(2)} ${b.at.z.toFixed(2)}`).sort();
  expect(spots(look(9))).toEqual(spots(scene));
  // The doors are shut: whoever wanders stays in.
  scene.play(20);
  expect(there.every((b) => carAt(train, b.at.x, b.at.z) !== null)).toBe(true);
  scene.stand({ x: at.x - 400, z: at.z, level: 0 });
  scene.play(1);
  expect(scene.crowd.bodies.filter((b) => b.origin.from === trainName(train)).length).toBe(0);
  expect(scene.crowd.kept().filter((s) => s.origin.from === trainName(train)).length).toBe(0);
}, 60_000);
