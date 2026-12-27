import { expect, test } from 'vitest';
import { CAR } from '../../../src/content/trains.ts';
import { PANES } from '../../../src/content/utilities.ts';
import { runAll } from '../../../src/core/steps.ts';
import { createDoorways } from '../../../src/game/doorways.ts';
import { createTrains, type Trains } from '../../../src/game/trains.ts';
import { DoorStates, shutOn } from '../../../src/sim/building/shutting.ts';
import { hungOn } from '../../../src/sim/building/trainDoors.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { type Car, carAt, inCar, type Train } from '../../../src/sim/city/trains.ts';
import { stationsOf } from '../../helpers/boarding.ts';

const station = stationsOf('jurong-east');
const start = (): { states: DoorStates; trains: Trains } => {
  const states = new DoorStates();
  return { states, trains: createTrains({ place: station.place, insides: station.insides, spread: () => null, isOpen: (d) => states.isOpen(d) }) };
};
const FAR: Spot = { x: 0, z: 0, level: 0 };

test('its doors stand open where people ran from the station, and are shut everywhere else', () => {
  const { train } = start().trains.seen(FAR, null)[0] as { train: Train };
  for (const story of ['hurry', 'turned', 'died'] as const) expect(hungOn(train, story).every((d) => d.found)).toBe(true);
  for (const story of ['none', 'early', 'shut'] as const) expect(hungOn(train, story).some((d) => d.found)).toBe(false);
  const names = hungOn(train, 'none').map((d) => d.name);
  expect(new Set(names).size).toBe(train.cars.length * CAR.doors.length);
});

test('whoever walks at a shut door pushes it apart by hand, however much power there is, and it stays open and is kept', () => {
  const { states, trains } = start();
  const { train } = trains.seen(FAR, null)[0] as { train: Train };
  const heard: string[] = [];
  const doorways = createDoorways({ floors: () => [], states, noise: (kind) => void heard.push(kind), others: () => [], platform: (at) => trains.near(at), power: () => true });
  const car = train.cars[1] as Car;
  const spot = (v: number): Spot => {
    const [x, z] = inCar(car, CAR.doors[1], train.side * v);
    return { x, z, level: 1 };
  };
  const at = spot(CAR.half + 0.35);
  const heading = { x: -car.dz * train.side, z: car.dx * train.side };
  expect(doorways.beside(at)?.open).toBe(false);
  let seconds = 0;
  for (; seconds < 10 && doorways.beside(at)?.open === false; seconds += 0.1) doorways.step(at, heading, 1.4, true, 0.1);
  expect(seconds).toBeGreaterThan(PANES.seconds - 0.2);
  expect(seconds).toBeLessThan(PANES.seconds + 0.3);
  expect(heard).toEqual(['door']);
  expect(Object.keys(states.kept())).toEqual([`train:${train.id}:1:1`]);
  // The next one on the same platform is as it was, and from inside it can be shut again.
  expect(trains.isOpen({ name: `train:${train.id}:1:2` })).toBe(false);
  expect(doorways.beside(spot(0.6))?.open).toBe(true);
  const door = doorways.beside(spot(0.6))?.door;
  expect(door && doorways.toggle(door, spot(0.4))).toBe(true);
  expect(trains.isOpen({ name: `train:${train.id}:1:1` })).toBe(false);
});

test('a tap on a door means that door, with a step to stand on at both of its sides', () => {
  const { trains } = start();
  for (const { train, doors } of trains.seen(FAR, null)) {
    for (const d of doors.slice(0, 6)) {
      const eye = { x: d.x + d.nx * 9, y: d.y + 9, z: d.z + d.nz * 9 };
      const to = { x: d.x + (d.x - eye.x), y: d.y + 1 + (d.y + 1 - eye.y), z: d.z + (d.z - eye.z) };
      const found = trains.pointed({ from: eye, to }, FAR, null);
      expect(found?.door.name).toBe(d.name);
      expect(carAt(train, found?.within.x ?? 0, found?.within.z ?? 0)).toBe(d.car);
      expect(carAt(train, found?.before.x ?? 0, found?.before.z ?? 0)).toBeNull();
      // Seen from behind the train it is not to be seen.
      const behind = { x: d.x - d.nx * 9, y: d.y + 9, z: d.z - d.nz * 9 };
      expect(trains.pointed({ from: behind, to: { x: 2 * d.x - behind.x, y: d.y - 7, z: 2 * d.z - behind.z } }, FAR, null)?.door.name).not.toBe(d.name);
    }
  }
});

test('below ground its doors hang with those of the floor, and while they are shut the turned do not come through them', () => {
  const below = stationsOf('toa-payoh');
  const house = runAll(below.insides.houseSteps(2));
  const metro = house?.frame.metro;
  if (!house || !metro) throw new Error('no platform');
  const at: Spot = { x: metro.x, z: metro.z, level: 0, inside: { building: 2, floor: metro.floor, stair: null } };
  below.insides.settle(at);
  const live = below.insides.floors().find((f) => f.floor === metro.floor);
  const doors = (live?.doors ?? []).filter((d) => d.kind === 'carriage');
  const [train] = house.trainsOn(metro.floor);
  expect(train && doors.length).toBe((train?.cars.length ?? 0) * CAR.doors.length);
  const map = house.mapOf(at.inside as NonNullable<Spot['inside']>);
  if (!map) throw new Error('no map');
  const states = new DoorStates();
  const squareOf = (d: { x: number; z: number }): number => Math.floor((d.z - map.originZ) / map.cell) * map.width + Math.floor((d.x - map.originX) / map.cell);
  const [first] = doors;
  if (!first) throw new Error('no door');
  expect(shutOn(map, doors, states)?.[squareOf(first)]).toBe(1);
  states.set(first, true);
  expect(shutOn(map, doors, states)?.[squareOf(first)]).toBe(0);
});
