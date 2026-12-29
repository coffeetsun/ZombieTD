import { expect, test } from 'vitest';
import { VEHICLES } from '../../../../src/content/vehicles.ts';
import { chartOf } from '../../../../src/sim/city/chart.ts';
import { findPath } from '../../../../src/sim/city/path.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { indexAt, isFree } from '../../../../src/sim/city/walk.ts';
import { joins } from '../../../../src/sim/city/levels.ts';
import { outsideWays } from '../../../../src/sim/vehicle/drive.ts';
import { boxOfVehicle, Fleet, freshVehicles, keyOfVehicle, type Vehicle } from '../../../../src/sim/vehicle/fleet.ts';
import { foundLike } from '../../../../src/sim/vehicle/found.ts';
import { homeKey } from '../../../../src/sim/things/keys.ts';
import { cityOf } from '../../../helpers/city.ts';
import { fleetOf } from '../../../helpers/fleet.ts';
import { LANDMARKS, RECORDED } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

const cars = (all: readonly Vehicle[]): Vehicle[] => all.filter((v) => v.facts.is === 'car');

test.each(RECORDED)('%s has every parked car once, and two wheels where people live', (name) => {
  const fleet = fleetOf(name);
  const { props, doors } = cityOf(name);
  expect(cars(fleet.all)).toHaveLength(props.filter((p) => p.kind === 'car' || p.kind === 'taxi').length);
  expect(new Set(fleet.all.map((v) => v.id)).size).toBe(fleet.all.length);
  const two = fleet.all.filter((v) => v.facts.is !== 'car');
  if (placeOf(name).buildings.length > 20) expect(two.length).toBeGreaterThan(5);
  // None stands before a door or in something.
  for (const v of two) {
    expect(isFree(fleet.ground.map, v.at.x, v.at.z, 0.15)).toBe(true);
    expect(doors.some((d) => {
      const [ahead, aside] = [(v.at.x - d.x) * d.nx + (v.at.z - d.z) * d.nz, Math.abs((v.at.z - d.z) * d.nx - (v.at.x - d.x) * d.nz)];
      return ahead > 0 && ahead < 1.5 && aside < d.width / 2 + 0.2;
    })).toBe(false);
  }
  // The same ones each time.
  expect(fleetOf(name).all.map((v) => v.id)).toEqual(fleet.all.map((v) => v.id));
});

test('while nothing moves the ground is that of the place, and nothing is copied', () => {
  const { map } = cityOf('digbeth');
  const { ground } = fleetOf('digbeth');
  expect(ground.map).not.toBe(map);
  expect(ground.map.clear).toBe(map.clear);
  expect(chartOf(ground.map)).toBe(chartOf(map));
});

test('the ground under a car that left is free, and under one that was put down it is not', () => {
  const { map } = cityOf('levittown');
  const [clear, blocked, version] = [map.clear.slice(), map.blocked.slice(), map.version];
  const fleet = fleetOf('levittown');
  const own = fleet.ground.map;
  // One that stands between others in a car park.
  const v = cars(fleet.all).find((c) => fleet.around(c.at.x, c.at.z, 3.2).length >= 3) as Vehicle;
  const beside = fleet.around(v.at.x, v.at.z, 3.2).filter((o) => o !== v && o.facts.is === 'car');
  const { x, z } = v.home;
  expect(isFree(own, x, z, 0.3)).toBe(false);
  fleet.take(v);
  expect(isFree(own, x, z, 0.4)).toBe(true);
  expect(own.blocked[indexAt(own, x, z)]).toBe(0);
  for (const o of beside) expect(isFree(own, o.at.x, o.at.z, 0)).toBe(false);
  // Driven to the middle of the place's first long road and left there.
  const road = placeOf('levittown').streets.find((s) => s.cls === 'street' && s.width >= 7) as { pts: number[] };
  const there = { x: ((road.pts[0] as number) + (road.pts[2] as number)) / 2, z: ((road.pts[1] as number) + (road.pts[3] as number)) / 2, turn: 0.4, level: 0 as const };
  expect(isFree(own, there.x, there.z, 0.3)).toBe(true);
  fleet.put(v, there);
  expect(isFree(own, there.x, there.z, 0)).toBe(false);
  expect(fleet.around(there.x, there.z, 1)[0]).toBe(v);
  // Taken from there again nothing of it is left.
  fleet.take(v);
  fleet.put(v, v.home);
  expect(own.clear).toEqual(clear);
  expect(own.blocked).toEqual(blocked);
  // The place's own map has never changed.
  expect(map.clear).toEqual(clear);
  expect(map.blocked).toEqual(blocked);
  expect(map.version).toBe(version);
});

test('a car left at the foot of a bridge stands in the way on the ground too, where that and the ramp are one', () => {
  const { map: base } = cityOf('shibuya-crossing');
  const [clear, blocked] = [base.clear.slice(), base.blocked.slice()];
  const { ground } = fleetOf('shibuya-crossing');
  const { map } = ground;
  const highAt = (x: number, z: number): number => map.decks?.high[indexAt(map, x, z)] ?? -1;
  let asked = 0;
  for (let i = 0; i < base.clear.length && asked < 12; i += 41) {
    if (!joins(base, i) || (base.decks?.clear[i] ?? 0) < 95 || (base.clear[i] as number) < 95) continue;
    const [x, z] = [base.originX + ((i % base.width) + 0.5) * base.cell, base.originZ + (Math.floor(i / base.width) + 0.5) * base.cell];
    // Its middle two metres further up the ramp, its tail over this spot.
    const turn = [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 2.8, 3.2, 3.6, 4, 4.4, 4.8, 5.2, 5.6, 6].find((a) => highAt(x + Math.cos(a) * 2, z + Math.sin(a) * 2) >= 30 && highAt(x + Math.cos(a) * 2, z + Math.sin(a) * 2) < 90);
    if (turn === undefined) continue;
    asked++;
    ground.put('a car', { x: x + Math.cos(turn) * 2, z: z + Math.sin(turn) * 2, turn, halfLong: 2.2, halfWide: 0.9, round: 0 }, 1);
    expect(isFree(map, x, z, 0, 0)).toBe(false);
    expect(isFree(map, x, z, 0, 1)).toBe(false);
    expect(outsideWays(map).room(x, z, 0)).toBeLessThan(0);
    ground.lift('a car');
  }
  expect(asked).toBe(12);
  expect(map.clear).toEqual(clear);
  expect(map.blocked).toEqual(blocked);
});

test('whoever walks goes around a car that was put in their way, once it is worked out', () => {
  const fleet = fleetOf('levittown');
  const own = fleet.ground.map;
  const v = cars(fleet.all)[0] as Vehicle;
  const road = placeOf('levittown').streets.find((s) => s.cls === 'street' && s.width >= 7) as { pts: number[] };
  const [ax, az, bx, bz] = road.pts as [number, number, number, number];
  const long = Math.hypot(bx - ax, bz - az);
  const at = (t: number) => ({ x: ax + ((bx - ax) * t) / long, z: az + ((bz - az) * t) / long, level: 0 as const });
  const mid = long / 2;
  fleet.take(v);
  fleet.put(v, { ...at(mid), turn: Math.atan2(bz - az, bx - ax) + Math.PI / 2 });
  for (let n = 0; n < 10_000 && !fleet.ground.settles(1000, () => 0); n++);
  const way = runAll(findPath(own, at(mid - 6), at(mid + 6)));
  expect(way.reached).toBe(true);
  for (const p of way.points) expect(isFree(own, p.x, p.z, 0.28)).toBe(true);
  expect(way.length).toBeGreaterThan(12.3);
});

test('what the save has of them comes back, and only of those that somebody was at', () => {
  const fleet = fleetOf('digbeth');
  const [a, b, c] = cars(fleet.all) as [Vehicle, Vehicle, Vehicle];
  const bike = fleet.all.find((v) => v.kind === 'bicycle') as Vehicle;
  expect(fleet.kept(null)).toEqual(freshVehicles());
  fleet.stateOf(c);
  fleet.take(a);
  fleet.put(a, { x: a.home.x + 0.5, z: a.home.z, turn: a.home.turn, level: 0 });
  fleet.change(b, { fuel: 3.25, engine: 0.5 });
  fleet.take(bike);
  fleet.put(bike, { x: 1, z: 2, turn: 0, level: 1 });
  const kept = fleet.kept(a.id);
  expect(Object.keys(kept.changed).sort()).toEqual([a.id, b.id, bike.id].sort());
  expect(kept.changed[b.id]).not.toHaveProperty('at');
  const back = fleetOf('digbeth', { kept: JSON.parse(JSON.stringify(kept)) });
  expect(back.kept(a.id)).toEqual(kept);
  expect(back.get(a.id)?.at).toMatchObject({ x: Math.round((a.home.x + 0.5) * 100) / 100 });
  expect(back.stateOf(back.get(b.id) as Vehicle)).toEqual(fleet.stateOf(b));
  expect(back.ground.map.clear).toEqual(fleet.ground.map.clear);
  expect([...back.away]).toEqual([a.prop]);
});

test('a key is for one car, always the same, and one out of a car for that one', () => {
  const fleet = fleetOf('levittown');
  const place = placeOf('levittown');
  const v = cars(fleet.all)[7] as Vehicle;
  expect(fleet.ofKey(keyOfVehicle(v))).toBe(v);
  expect(fleet.ofKey(undefined)).toBeNull();
  const houses = place.buildings.filter((b) => b.kind === 'house');
  const known = houses.map((b) => fleet.ofKey(homeKey(b.id, 0, 0)));
  expect(known.filter((o) => o !== null).length / houses.length).toBeGreaterThan(0.8);
  expect(houses.map((b) => fleet.ofKey(homeKey(b.id, 0, 0)))).toEqual(known);
  // Whoever has a car on their own drive has the key for that one.
  const theirs = houses.flatMap((b) => cars(fleet.all).filter((c) => fleet.ownerOf(c) === place.buildings.indexOf(b)).slice(0, 1).map((c) => ({ b, c })));
  for (const { b, c } of theirs) expect(fleet.ownerOf(fleet.ofKey(homeKey(b.id, 0, 0)) as Vehicle)).toBe(fleet.ownerOf(c));
});

test('how they are found follows from what happened there', () => {
  const share = (story: 'none' | 'hurry', test: (s: ReturnType<typeof foundLike>) => boolean): number => Array.from({ length: 4000 }, (_, n) => foundLike(3, `car@${n},0`, 'saloon', story, 0)).filter(test).length / 4000;
  expect(share('none', (s) => !s.locked)).toBeLessThan(0.05);
  expect(share('hurry', (s) => !s.locked)).toBeGreaterThan(0.45);
  expect(share('none', (s) => s.key === 'in')).toBeLessThan(0.02);
  expect(share('hurry', (s) => s.key === 'in')).toBeGreaterThan(0.2);
  // What is open at all is what has its key in it.
  expect(share('hurry', (s) => s.key === 'in' && s.locked)).toBe(0);
  const tanks = Array.from({ length: 4000 }, (_, n) => foundLike(3, `car@${n},0`, 'saloon', 'none', 0).fuel);
  expect(Math.max(...tanks)).toBeLessThanOrEqual(VEHICLES.saloon.tank);
  expect(tanks.reduce((a, b) => a + b, 0) / 4000 / VEHICLES.saloon.tank).toBeGreaterThan(0.25);
  // A battery that worked on the first day may be flat after two weeks, and never the other way round.
  for (let n = 0; n < 500; n++) if (!foundLike(3, `car@${n},0`, 'saloon', 'none', 0).battery) expect(foundLike(3, `car@${n},0`, 'saloon', 'none', 14).battery).toBe(false);
});

test('a car knows its box', () => {
  for (const name of LANDMARKS.slice(0, 2)) for (const v of fleetOf(name).all) expect(boxOfVehicle(v)).toMatchObject({ halfLong: v.facts.long / 2, halfWide: v.facts.wide / 2 });
});

test('a car that looks another than the street has it is drawn apart, where it stands and where it was left', () => {
  const fleet = fleetOf('levittown');
  const [a, b, c] = cars(fleet.all) as [Vehicle, Vehicle, Vehicle];
  expect(fleet.apart.size).toBe(0);
  fleet.change(a, { fuel: 3, locked: false });
  expect(fleet.apart.size).toBe(0);
  fleet.change(a, { engine: 0.5 });
  fleet.change(b, { glass: 2 });
  expect([...fleet.apart]).toEqual([a.prop, b.prop]);
  expect(fleet.away.size).toBe(0);
  const was = fleet.apartAt;
  fleet.take(c);
  fleet.put(c, { ...c.home, x: c.home.x + 3 });
  expect(fleet.apart.has(c.prop as NonNullable<typeof c.prop>)).toBe(true);
  expect(fleet.apartAt).toBeGreaterThan(was);
  // Back where it was and whole, it is a thing of the street again. One that crashed is not.
  fleet.put(c, c.home);
  expect(fleet.apart.has(c.prop as NonNullable<typeof c.prop>)).toBe(false);
  fleet.take(a);
  fleet.put(a, a.home);
  expect(fleet.apart.has(a.prop as NonNullable<typeof a.prop>)).toBe(true);
  // And from a save.
  const back = fleetOf('levittown', { kept: fleet.kept(null) });
  expect([...back.apart].length).toBe(2);
  expect(back.shows(back.get(a.id) as Vehicle).engine).toBe(0.5);
});

test('those that ran into something while people fled are seen, and seeing them settles nothing', () => {
  const fleet = fleetOf('levittown', { story: 'hurry' });
  const all = cars(fleet.all);
  const at = all[0]?.home as Vehicle['home'];
  fleet.notices(at, false);
  fleet.notices(at, false);
  const near = all.filter((v) => Math.hypot(v.home.x - at.x, v.home.z - at.z) < 140);
  const hurt = near.filter((v) => foundLike(1, v.id, v.kind, 'hurry', 0).engine < 1);
  expect(hurt.length).toBeGreaterThan(0);
  expect(new Set(fleet.apart)).toEqual(new Set(hurt.map((v) => v.prop)));
  expect(fleet.kept(null).changed).toEqual({});
  // Whoever comes to it finds it as it looks.
  expect(fleet.stateOf(hurt[0] as Vehicle).engine).toBe(fleet.shows(hurt[0] as Vehicle).engine);
  // From far away nobody sees a dent.
  fleet.notices({ x: at.x + 1e4, z: at.z }, false);
  expect(fleet.apart.size).toBe(0);
});

test('nobody sees a dent come in a car beside them', () => {
  const place = placeOf('levittown');
  const { props, map, under } = cityOf('levittown');
  let story: 'none' | 'hurry' = 'none';
  const fleet = new Fleet({ place, seed: 1, map, props, under, wheels: [], story: () => story, days: () => 0 });
  const hurt = cars(fleet.all).find((v) => foundLike(1, v.id, v.kind, 'hurry', 0).engine < 1) as Vehicle;
  const beside = { x: hurt.home.x + 2, z: hurt.home.z };
  fleet.notices(beside, false);
  story = 'hurry';
  fleet.notices(beside, false);
  expect(fleet.shows(hurt).engine).toBe(1);
  fleet.notices({ x: hurt.home.x + 60, z: hurt.home.z }, false);
  expect(fleet.apart.has(hurt.prop as NonNullable<typeof hurt.prop>)).toBe(true);
  // A few at a time come to the same.
  const [once, slow] = [fleetOf('levittown', { story: 'hurry' }), fleetOf('levittown', { story: 'hurry' })];
  once.notices(beside, false);
  slow.notices({ x: beside.x + 1000, z: beside.z }, false);
  for (let n = 0; n < 300; n++) slow.notices(beside, false, 6);
  expect(new Set(slow.apart)).toEqual(new Set(once.apart));
});
