import { expect, test } from 'vitest';
import { runAll } from '../../../src/core/steps.ts';
import { createInsides, type Insides, type Visited } from '../../../src/game/insides.ts';
import { createCars, createRide } from '../../../src/game/lift.ts';
import { playerAt, startOf } from '../../../src/game/play.ts';
import { createWalk, type Walk } from '../../../src/game/walker.ts';
import { headOf, heightIn } from '../../../src/sim/building/house.ts';
import { inLift } from '../../../src/sim/building/pickInside.ts';
import { climb } from '../../../src/sim/building/route.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { propsAndMap } from '../../../src/sim/city/props.ts';
import { parseSave } from '../../../src/sim/save/migrate.ts';
import { newSave } from '../../../src/sim/save/shape.ts';
import { floorLabel } from '../../../src/ui/liftPanel.ts';
import { solid, square, street, town } from '../../helpers/places.ts';

const place = (height: number, basements = 0) => town({ radius: 120, buildings: [solid('first', [square(60, 60, 10)], 6), solid('tower', [square(0, 0, 26, 18)], height, { kind: 'flats', basements })], streets: [street([-100, -8, 100, -8])] });
const still = { dx: 0, dz: 0 };

test('a lift lists every floor it goes to: the ground is 1, and basements are B1 and B2', () => {
  const town2 = place(18, 2);
  const { map, doors } = propsAndMap(town2, 1);
  const insides = createInsides(town2, map, doors, 1);
  const house = runAll(insides.houseSteps(1));
  const core = house?.frame.cores[0];
  if (!house || !core) throw new Error('no core');
  const [x, z] = inLift(core);
  house.floor(0);
  expect(house.liftAt({ x, z, level: 0, inside: { building: 1, floor: 0, stair: null } })).toBe(core);
  const floors = Array.from({ length: core.to - core.from + 1 }, (_, i) => core.from + i);
  expect(floors.map(floorLabel)).toEqual(['B2', 'B1', '1', '2', '3', '4', '5', '6']);
});

test('a ride takes a moment, longer for many floors, and arrives once', () => {
  const seconds = (from: number, to: number): number => {
    const ride = createRide(from, to);
    let n = 0;
    while (!ride.step(1 / 60) && n < 1000) n++;
    expect(ride.step(1)).toBe(false);
    expect(ride.done()).toBe(true);
    return n / 60;
  };
  expect(seconds(0, 1)).toBeGreaterThan(0.8);
  expect(seconds(0, 40)).toBeGreaterThan(seconds(0, 3));
  expect(seconds(0, 40)).toBeLessThan(3.2);
});

/** Leaves the game at a spot and opens it again from the text of the save. */
function again(at: Spot, height = 18): { was: number; is: number; back: Spot; insides: Insides; visited: Visited } {
  const p = place(height, 1);
  const { map, doors } = propsAndMap(p, 1);
  const before = createInsides(p, map, doors, 1);
  before.settle(at);
  const save = { ...newSave('a', 'x', 1), place: p, ...before.visited(), player: playerAt(at, p) };
  const read = parseSave(JSON.parse(JSON.stringify(save)));
  if (!read.ok) throw new Error(read.error);
  const start = startOf(read.value, p);
  const insides = createInsides(p, map, doors, 1, { floors: read.value.floors, stairs: read.value.stairs });
  insides.settle(start);
  const walk = createWalk(map, start, undefined, insides);
  walk.step(1 / 60, still);
  return { was: heightIn(before, at), is: heightIn(insides, walk.at()), back: walk.at(), insides, visited: insides.visited() };
}

test('a game that is left on a stair, in a lift, in a basement or in a room goes on right there', () => {
  const p = place(18, 1);
  const { map, doors } = propsAndMap(p, 1);
  const insides = createInsides(p, map, doors, 1);
  const house = runAll(insides.houseSteps(1));
  const core = house?.frame.cores[0];
  if (!house || !core) throw new Error('no core');
  const on = (floor: number, [x, z]: readonly [number, number]): Spot => ({ x, z, level: 0, inside: { building: 1, floor, stair: null } });
  const stair = climb(house, core, 2, 3)[2] as Spot;
  expect(stair.inside?.stair).not.toBeNull();
  for (const spot of [stair, on(4, inLift(core)), on(-1, headOf(core)), on(0, headOf(core)), { x: -30, z: -6, level: 0 } as Spot]) {
    const { was, is, back } = again(spot);
    expect(back.inside ?? null).toEqual(spot.inside ?? null);
    expect([back.x, back.z]).toEqual([spot.x, spot.z]);
    expect(is).toBeCloseTo(was);
  }
});

test('floors that were stepped onto are kept, and no others', () => {
  const p = place(18);
  const { map, doors } = propsAndMap(p, 1);
  const insides = createInsides(p, map, doors, 1);
  const house = runAll(insides.houseSteps(1));
  const core = house?.frame.cores[0];
  if (!core) throw new Error('no core');
  const [x, z] = headOf(core);
  for (const floor of [2, 4]) insides.settle({ x, z, level: 0, inside: { building: 1, floor, stair: null } });
  expect(Object.keys(insides.visited().floors).sort()).toEqual(['tower:2', 'tower:4']);
  expect(insides.visited().stairs.tower).toEqual(house.frame.cores);
});

test('40 floors by the stairs leave three of them there at most, and no step is a jump', () => {
  const p = place(120);
  const { map, doors } = propsAndMap(p, 1);
  const insides = createInsides(p, map, doors, 1);
  const house = runAll(insides.houseSteps(1));
  const core = house?.frame.cores[0];
  if (!house || !core) throw new Error('no core');
  const at = (floor: number): Spot => ({ x: headOf(core)[0], z: headOf(core)[1], level: 0, inside: { building: 1, floor, stair: null } });
  insides.settle(at(0));
  const walk: Walk = createWalk(map, at(0), undefined, insides);
  walk.send(at(39), { run: true });
  let [before, most] = [0, 0];
  const ever = new Set<object>();
  for (let i = 0; i < 30 * 200 && (walk.busy() || i === 0); i++) {
    walk.step(1 / 30, still);
    walk.find();
    insides.settle(walk.at());
    const high = heightIn(insides, walk.at());
    expect(Math.abs(high - before)).toBeLessThan(0.2);
    before = high;
    most = Math.max(most, insides.floors().length);
    for (const f of insides.floors()) ever.add(f);
  }
  expect(walk.at().inside).toEqual({ building: 1, floor: 39, stair: null });
  expect(most).toBe(3);
  expect(insides.floors().length).toBeLessThanOrEqual(3);
  expect(insides.house(1)?.floors().length).toBeLessThanOrEqual(4);
  // Each was made once.
  expect(ever.size).toBe(40);
}, 60_000);

test('the car of a lift comes to whoever stands before its door, from wherever it is, and soon', () => {
  const cars = createCars(1);
  const before = (floor: number) => ({ building: 3, floor, calls: [{ core: 0, from: -2, to: 40 }] });
  const waits = (floor: number): number => {
    let n = 0;
    for (; cars.at(3, 0, -2, 40).at !== floor && n < 1000; n++) cars.step(1 / 60, before(floor), null);
    return n / 60;
  };
  const first = cars.at(3, 0, -2, 40).at;
  expect(first).toBeGreaterThanOrEqual(-2);
  expect(first).toBeLessThanOrEqual(40);
  // Nobody asks for it: it stays.
  for (let i = 0; i < 60; i++) cars.step(1 / 60, null, null);
  expect(cars.at(3, 0, -2, 40).at).toBe(first);
  for (const floor of [40, -2, 0, 7, 8]) expect(waits(floor), `to ${floor}`).toBeLessThan(2);
  expect(cars.at(3, 0, -2, 40)).toEqual({ at: 8, way: 0 });
});

test('while somebody rides the car passes every floor in between, and stands at the other one when the doors may open', () => {
  const cars = createCars(1);
  const ride = createRide(0, 6);
  const seen = new Set<number>();
  for (let n = 0; n < 1000 && !ride.done(); n++) {
    ride.step(1 / 60);
    cars.step(1 / 60, null, { building: 3, core: 0, at: ride.at() });
    const { at, way } = cars.at(3, 0, 0, 6);
    seen.add(Math.round(at));
    if (at > 0 && at < 6) expect(way).toBe(1);
  }
  expect([...seen]).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(cars.at(3, 0, 0, 6).at).toBe(6);
});

test('a lift that loses its power stops at the nearest floor, and its doors open', () => {
  const ride = createRide(0, 10);
  for (let i = 0; i < 60; i++) ride.step(1 / 60);
  const at = ride.at();
  expect(at).toBeGreaterThan(0.5);
  expect(at).toBeLessThan(9.5);
  ride.halt();
  expect(ride.step(1 / 60)).toBe(true);
  expect(ride.to).toBe(Math.round(at));
  expect(ride.done()).toBe(true);
});
