import { describe, expect, test } from 'vitest';
import { CAR } from '../../../../src/content/trains.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { heightIn } from '../../../../src/sim/building/house.ts';
import { isFree } from '../../../../src/sim/city/walk.ts';
import { runsOf, spotOn } from '../../../../src/sim/city/runs.ts';
import { aheadOf, type Car, carAt, doorsOfTrain, inCar, ofCar, type Train, trainsAt, trainsBelow } from '../../../../src/sim/city/trains.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { onPlatform, type Station, stationsOf, walkThere } from '../../../helpers/boarding.ts';
import { R } from '../../../helpers/ways.ts';

/** Landmarks with platforms in the open, and how many trains stand there. */
const OPEN = [['jurong-east', 3], ['sapporo-station', 7], ['shibuya-crossing', 3], ['digbeth', 4]] as const;
const trainsOf = ({ place, boarding }: Station): readonly Train[] => trainsAt(place, boarding);
const inside = (c: Car, u = 0): Spot => {
  const [x, z] = inCar(c, u, 0);
  return { x, z, level: 1 };
};

describe.each(OPEN)('%s', (name, count) => {
  const station = stationsOf(name);
  const trains = trainsOf(station);

  test('has trains at about half of its platform edges, and never two on both sides of a platform or on one stretch of track', () => {
    expect(trains.length).toBe(count);
    const edges = station.boarding.platforms.reduce((n, p) => n + p.edges.length, 0);
    expect(trains.length / edges).toBeGreaterThan(0.3);
    expect(trains.length / edges).toBeLessThan(0.7);
    expect(new Set(trains.map((t) => t.platform)).size).toBe(trains.length);
    expect(new Set(trains.map((t) => t.run)).size).toBe(trains.length);
    for (const t of trains) {
      expect(t.cars.length).toBeGreaterThanOrEqual(2);
      expect(t.cars.length).toBeLessThanOrEqual(8);
      expect([t.cars[0]?.cabs[0], t.cars.at(-1)?.cabs[1], t.cars.slice(1).some((c) => c.cabs[0])]).toEqual([true, true, false]);
    }
  });

  test('its cars stand on their rails, and their floor is level with the platform before every door', () => {
    const runs = runsOf(station.place);
    for (const t of trains) {
      const run = runs[t.run as number] as (typeof runs)[number];
      for (const [k, c] of t.cars.entries()) {
        const on = spotOn(run, t.from + CAR.long / 2 + k * CAR.pitch);
        expect(Math.hypot(on.x - c.x, on.z - c.z)).toBeLessThan(0.4);
        expect(Math.abs(on.y + t.up - c.y)).toBeLessThan(0.15);
      }
      for (const d of doorsOfTrain(t)) {
        const out = heightIn(station.insides, { x: d.x + d.nx * 0.8, z: d.z + d.nz * 0.8, level: 1 });
        const within = heightIn(station.insides, { x: d.x - d.nx * 0.8, z: d.z - d.nz * 0.8, level: 1 });
        expect(Math.abs(out - within)).toBeLessThan(0.25);
      }
    }
  });

  test('somebody on the platform gets on, goes through all of it and out of its other end', () => {
    for (const t of trains) {
      const p = station.boarding.platforms[t.platform as number];
      const from = p && onPlatform(station, p, 0.5);
      if (!from) throw new Error('nowhere to stand');
      const [first, last] = [t.cars[0] as Car, t.cars.at(-1) as Car];
      const on = walkThere(station, from, inside(first, -3));
      expect([t.id, on.reached, carAt(t, on.walk.at().x, on.walk.at().z)]).toEqual([t.id, true, 0]);
      let at = on.walk.at();
      const seen = new Set<number>();
      for (const c of t.cars) {
        const along = walkThere(station, at, inside(c, 3));
        at = along.walk.at();
        const car = carAt(t, at.x, at.z);
        if (car !== null) seen.add(car);
      }
      expect([t.id, seen.size]).toEqual([t.id, t.cars.length]);
      expect(Math.hypot(at.x - last.x, at.z - last.z)).toBeLessThan(5);
      const off = walkThere(station, at, from);
      expect([t.id, off.reached, carAt(t, off.walk.at().x, off.walk.at().z)]).toEqual([t.id, true, null]);
    }
  });

  test('one goes from car to car without the platform, and into the cabs', () => {
    for (const t of trains) {
      for (const [k, c] of t.cars.entries()) {
        for (let u = c.cabs[0] ? -8.6 : -CAR.pitch / 2; u <= (c.cabs[1] ? 8.6 : CAR.pitch / 2); u += 0.25) {
          const free = [-0.25, 0, 0.25].some((v) => isFree(station.insides.outside, ...inCar(c, u, v), R, 1));
          expect([t.id, k, u, free]).toEqual([t.id, k, u, true]);
        }
      }
    }
  });

  test('nobody walks through its walls: away from the platform there is no way out', () => {
    const { outside } = station.insides;
    for (const t of trains) for (const c of t.cars) for (let u = -9; u <= 9; u += 0.5) {
      const [x, z] = inCar(c, u, -t.side * (CAR.half - 0.02));
      expect(isFree(outside, x, z, 0.2, 1)).toBe(false);
    }
  });

  test('each stands on a run that says what lies before it', () => {
    const runs = runsOf(station.place);
    for (const t of trains) {
      for (const way of [1, -1] as const) {
        const ahead = aheadOf(runs, t, way);
        expect(ahead?.metres).toBeGreaterThanOrEqual(0);
        expect(['edge', 'tunnel', 'buffers', 'joins']).toContain(ahead?.ends.kind);
        for (const j of ahead?.joints ?? []) expect([j.metres > 0, j.metres <= (ahead?.metres ?? 0) + 1e-6, runs[j.run] !== undefined]).toEqual([true, true, true]);
      }
      expect((aheadOf(runs, t, 1)?.metres ?? 0) + (aheadOf(runs, t, -1)?.metres ?? 0) + t.to - t.from).toBeCloseTo(runs[t.run as number]?.long ?? 0, 3);
    }
  });
});

test.each([['bowdoin-square', 150], ['toa-payoh', 2], ['shibuya-crossing', 235]] as const)('%s, building %i: a train below ground can be walked through', (name, building) => {
  const station = stationsOf(name);
  const house = runAll(station.insides.houseSteps(building));
  const metro = house?.frame.metro;
  if (!house || !metro) throw new Error('no platform below it');
  const [train, ...others] = trainsBelow(house.frame);
  if (!train) throw new Error('no train');
  expect(others).toEqual([]);
  const on = (x: number, z: number): Spot => ({ x, z, level: 0, inside: { building, floor: metro.floor, stair: null } });
  const from = on(...inCar(train.cars[0] as Car, 2.45, train.side * 3));
  let at = from;
  for (const [k, c] of train.cars.entries()) {
    const there = walkThere(station, at, on(...inCar(c, 0, 0)));
    at = there.walk.at();
    expect([k, there.reached, carAt(train, at.x, at.z), Math.abs(ofCar(c, at.x, at.z)[0]) < 1]).toEqual([k, true, k, true]);
  }
  const out = walkThere(station, at, on(...inCar(train.cars.at(-1) as Car, 2.45, train.side * 3)));
  expect([out.reached, carAt(train, out.walk.at().x, out.walk.at().z)]).toEqual([true, null]);
});
