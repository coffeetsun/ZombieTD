import { describe, expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { metroOf, onMetro } from '../../../../src/sim/building/metro.ts';
import { isRailway } from '../../../../src/sim/place/sort.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { frameIn } from '../../../helpers/city.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { headOf, heightIn, liftOn, moveAbout, outOfLift } from '../../../../src/sim/building/house.ts';
import { at as inCore, liftBox } from '../../../../src/sim/building/cores.ts';
import { inLift } from '../../../../src/sim/building/pickInside.ts';
import { boardingOf, platformAt } from '../../../../src/sim/city/boarding.ts';
import { findPath } from '../../../../src/sim/city/path.ts';
import { propSteps } from '../../../../src/sim/city/props.ts';
import { trainsAt } from '../../../../src/sim/city/trains.ts';
import { isFree } from '../../../../src/sim/city/walk.ts';
import { findRoute } from '../../../../src/sim/building/route.ts';
import { platformsIn } from '../../../../src/sim/city/platforms.ts';
import { inStreet, onPlatform, stationsOf, walkThere } from '../../../helpers/boarding.ts';
import { placeOf } from '../../../helpers/places.ts';

/** Landmarks whose tracks are in the open, with how many platforms one can come to. */
const OPEN = [['jurong-east', 3], ['sapporo-station', 7], ['shibuya-crossing', 4], ['digbeth', 4]] as const;

describe.each(OPEN)('%s', (name, count) => {
  test('leaves no piece of a station shut in between its tracks', () => {
    const place = placeOf(name);
    const shut = place.buildings.flatMap((b, i) => (isRailway(place, i) ? (frameIn(name, i)?.shut ?? []).map((s) => `${b.id.slice(0, 8)}/${s.floor}`) : []));
    expect(shut).toEqual([]);
  });

  test('has its platforms, each with a way onto it', () => {
    const { boarding } = stationsOf(name);
    expect(boarding.platforms.length).toBe(count);
    expect(boarding.ways.every((n) => n > 0)).toBe(true);
  });

  test('whoever steers up stairs in the open a little to one side is not caught by their rails', () => {
    const { boarding, insides } = stationsOf(name);
    const caught = boarding.stairs.flatMap((q, i) => [-0.45, -0.2, 0, 0.2, 0.45].flatMap((v) => {
      let at: Spot = { x: q.x - q.dx * 0.8 - q.dz * v, z: q.z - q.dz * 0.8 + q.dx * v, level: 0 };
      const up = (): number => (at.x - q.x) * q.dx + (at.z - q.z) * q.dz;
      for (let k = 0; k < 300 && up() < q.long - 0.1; k++) at = moveAbout(insides, at, q.dx * 0.1, q.dz * 0.1, 0.3);
      return up() < q.long - 0.3 ? [`stair ${i}, ${q.wide} m wide, ${v} off: ${up().toFixed(1)} of ${q.long.toFixed(1)}`] : [];
    }));
    expect(caught).toEqual([]);
  });

  test('somebody in the street walks onto every platform, and back down', () => {
    const station = stationsOf(name);
    for (const p of station.boarding.platforms) {
      const to = onPlatform(station, p, 0.4);
      const from = to && inStreet(station, to);
      expect([p.id, to !== null, from !== null]).toEqual([p.id, true, true]);
      if (!to || !from) continue;
      const there = walkThere(station, from, to);
      const at = there.walk.at();
      expect([p.id, there.reached, at.level, at.inside ?? null, Math.hypot(at.x - to.x, at.z - to.z) < 0.6]).toEqual([p.id, true, 1, null, true]);
      // A tram stops at a kerb.
      expect(heightIn(station.insides, at)).toBeGreaterThan(p.up < 1 ? 0.25 : 0.9);
      const back = walkThere(station, at, from);
      expect([p.id, back.reached, back.walk.at().level]).toEqual([p.id, true, 0]);
    }
  }, 60_000);
});

/** Those with a way down, by their place in the list, to a platform below ground. */
const BELOW = [['bowdoin-square', 150], ['marina-bay-sands', 20], ['harvard-yard', 101], ['toa-payoh', 2], ['shibuya-crossing', 235]] as const;

test.each(BELOW)('%s, building %i: from the street down to the platform and back', (name, building) => {
  const station = stationsOf(name);
  const metro = runAll(station.insides.houseSteps(building))?.frame.metro;
  if (!metro) throw new Error('no platform below it');
  const from = inStreet(station, metro);
  if (!from) throw new Error('no street');
  for (const [u, v] of [[metro.long / 2 - 9, 3], [-metro.long / 2 + 9, -3]] as const) {
    const [x, z] = onMetro(metro, u, v);
    const to: Spot = { x, z, level: 0, inside: { building, floor: metro.floor, stair: null } };
    const there = walkThere(station, from, to);
    const at = there.walk.at();
    expect([there.reached, at.inside?.floor, Math.hypot(at.x - x, at.z - z) < 1.5]).toEqual([true, metro.floor, true]);
    expect(heightIn(station.insides, at)).toBeCloseTo(-9 + 0.05, 1);
    const back = walkThere(station, at, from);
    expect([back.reached, back.walk.at().inside ?? null]).toEqual([true, null]);
  }
});

test('places of the third way have none of it', () => {
  expect(platformsIn(placeOf('jurong-east', 1, 3))).toEqual([]);
});

test('a station of buses that only its name tells has no trains, over it or below it', () => {
  const place = placeOf('jurong-east');
  const building = place.buildings.findIndex((b) => b.name === 'Jurong East Bus Interchange');
  expect([place.buildings[building]?.sort, isRailway(place, building), metroOf(place, building)]).toEqual([null, false, null]);
});

test('a station that tracks run through keeps its floors under them, walked and furnished by their own rule, and its shops', () => {
  for (const [name, building, floors, left] of [['jurong-east', 151, 3, 1], ['sapporo-station', 11, 2, 10], ['shibuya-crossing', 247, 3, 12], ['shibuya-crossing', 44, 4, 0]] as const) {
    const frame = frameIn(name, building);
    if (!frame) throw new Error('no station');
    expect([name, building, frame.storeys.length]).toEqual([name, building, floors]);
    expect(frame.tenants.left.length, `${name} ${building}`).toBeLessThanOrEqual(left);
    for (const { floor } of frame.storeys) {
      const plan = planFloor(frame, floor, 1);
      expect([name, building, floor, plan?.fellBack, plan?.rule === 'bare']).toEqual([name, building, floor, false, false]);
    }
  }
}, 60_000);

test('out of a station one takes the door from which it is near, not the one that is near as the crow flies', () => {
  const { insides } = stationsOf('shibuya-crossing');
  const frame = frameIn('shibuya-crossing', 44);
  const main = frame?.doors.find((d) => d.kind === 'main' && d.x > 150);
  if (!main) throw new Error('no door');
  const from: Spot = { x: 217.2, z: 44.3, level: 0, inside: { building: 44, floor: 2, stair: null } };
  insides.settle(from);
  // From the back door it is 340 metres around to this one.
  const route = runAll(findRoute(insides, from, { x: main.x + main.nx * 0.65, z: main.z + main.nz * 0.65, level: 0 }));
  expect(route.reached).toBe(true);
  expect(route.length).toBeLessThan(110);
});

describe('since the fifth way', () => {
  test('two platforms that had one way have a second, by a longer slope and by steps across the rails', () => {
    const before = (name: 'digbeth' | 'shibuya-crossing'): number => {
      const place = placeOf(name, 1, 4);
      runAll(propSteps(place, 1));
      return boardingOf(place).ways.filter((n) => n === 1).length;
    };
    const [digbeth, shibuya] = [stationsOf('digbeth').boarding, stationsOf('shibuya-crossing').boarding];
    expect([before('digbeth'), digbeth.ways.filter((n) => n === 1).length]).toEqual([1, 0]);
    // The last one lies between raised tracks and walls, and its one gap to the street is the way that it has.
    expect([before('shibuya-crossing'), shibuya.ways.filter((n) => n === 1).length]).toEqual([2, 1]);
    expect(shibuya.stairs.filter((s) => s.across).length).toBe(1);
  }, 60_000);

  test('steps across lead from the platform over the rails, and no train stands in their way', () => {
    const { place, boarding, insides } = stationsOf('shibuya-crossing');
    const s = boarding.stairs.find((o) => o.across);
    if (!s) throw new Error('no steps');
    let at: Spot = { x: s.x + s.dx * (s.long + 1), z: s.z + s.dz * (s.long + 1), level: 1 };
    expect(heightIn(insides, at)).toBeCloseTo(s.high, 1);
    for (let k = 0; k < 60; k++) at = moveAbout(insides, at, -s.dx * 0.1, -s.dz * 0.1, 0.3);
    expect((at.x - s.x) * s.dx + (at.z - s.z) * s.dz).toBeLessThan(-2);
    expect(heightIn(insides, at)).toBeLessThan(0.1);
    expect(trainsAt(place, boarding).every((t) => t.cars.every((c) => Math.hypot(c.x - s.x, c.z - s.z) > 3))).toBe(true);
  });

  test.each([['jurong-east', 3], ['sapporo-station', 5]] as const)('%s: each platform over the hall has a lift, in the hall and on the platform', (name, count) => {
    const { place, boarding, insides } = stationsOf(name);
    const lifts = boarding.wells.filter((w) => w.core.lift !== 0);
    expect(new Set(lifts.map((w) => w.platform)).size).toBe(count);
    expect(lifts.length).toBe(count);
    for (const { building, core: c } of lifts) {
      const house = runAll(insides.houseSteps(building));
      const plan = house && runAll(house.floorSteps(c.from));
      const core = house?.frame.cores.find((o) => o.lift !== 0 && Math.hypot(o.x - c.x, o.z - c.z) < 0.01);
      if (!house || !plan || !core) throw new Error('no such stair');
      // Below it is a room with a door, as every lift has.
      const room = plan.rooms.find((r) => r.use === 'lift' && r.core === core.id);
      expect(plan.doors.some((d) => d.a === room?.id || d.b === room?.id)).toBe(true);
      const [x, z] = inLift(core);
      const spot: Spot = { x, z, level: 1 };
      expect(isFree(insides.outside, x, z, 0.3, 1)).toBe(true);
      expect(liftOn(insides, spot)).toEqual({ building, core });
      expect(liftOn(insides, { x, z, level: 0, inside: { building, floor: c.from, stair: null } })).toEqual({ building, core });
      // Out of it one walks to the stair's head on the same platform.
      const path = runAll(findPath(insides.outside, spot, { ...spotOf(headOf(core)), level: 1 }));
      expect([path.reached, path.length < 40]).toEqual([true, true]);
      expect(platformAt(place, x, z)).toBe(platformAt(place, ...headOf(core)));
    }
  }, 60_000);

  test('whoever rides up can walk out of the lift, wherever in it they stood', () => {
    for (const name of ['jurong-east', 'sapporo-station', 'shibuya-crossing'] as const) {
      const { boarding, insides } = stationsOf(name);
      const goes = (s: Spot): boolean => [0, 1, 2, 3, 4, 5, 6, 7].some((a) => {
        const to = moveAbout(insides, s, Math.cos((a * Math.PI) / 4) * 0.05, Math.sin((a * Math.PI) / 4) * 0.05, 0.3);
        return Math.hypot(to.x - s.x, to.z - s.z) > 0.01;
      });
      let stuck = 0;
      for (const { building, core } of boarding.wells.filter((w) => w.core.lift !== 0)) {
        const house = runAll(insides.houseSteps(building));
        const plan = house && runAll(house.floorSteps(core.from));
        const map = house?.mapOf({ building, floor: core.from, stair: null });
        const box = liftBox(core);
        if (!plan || !map || !box) throw new Error('no such lift');
        for (let u = box[0]; u <= box[2]; u += 0.1) for (let v = box[1]; v <= box[3]; v += 0.1) {
          const [x, z] = inCore(core, u, v);
          if (!isFree(map, x, z, 0.3)) continue;
          if (!goes({ x, z, level: 1 })) stuck++;
          const out = outOfLift(insides, core, { x, z }, 0.3);
          expect([isFree(insides.outside, out.x, out.z, 0.3, 1), goes(out), liftOn(insides, out) !== null]).toEqual([true, true, true]);
          expect(Math.hypot(out.x - x, out.z - z)).toBeLessThan(0.8);
        }
      }
      // Without it there are spots of a cabin that nobody gets away from.
      expect([name, stuck > 0]).toEqual([name, true]);
    }
  }, 60_000);

  test('a station below ground has a lift between its hall and its platform', () => {
    const { insides } = stationsOf('bowdoin-square');
    const frame = runAll(insides.houseSteps(150))?.frame;
    expect(frame?.cores.filter((c) => c.lift !== 0).map((c) => [c.from, c.to])).toEqual([[-2, -1]]);
  });
});
const spotOf = ([x, z]: readonly [number, number]): { x: number; z: number } => ({ x, z });
