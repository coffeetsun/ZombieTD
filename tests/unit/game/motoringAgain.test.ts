import { describe, expect, test, vi } from 'vitest';
import type { Door } from '../../../src/sim/building/doors.ts';
import { createRng } from '../../../src/core/rng.ts';
import { freeIn } from '../../../src/sim/building/floorWalk.ts';
import { behindDoor, heightIn } from '../../../src/sim/building/house.ts';
import { isFree } from '../../../src/sim/city/walk.ts';
import { REST } from '../../../src/content/body.ts';
import { CAR } from '../../../src/content/trains.ts';
import { heightAt } from '../../../src/sim/city/levels.ts';
import { carAt, inCar, type Train } from '../../../src/sim/city/trains.ts';
import { type Hold, HOLDS, listIn } from '../../../src/sim/things/carry.ts';
import type { Container } from '../../../src/sim/things/contents.ts';
import { someOf, type Stack } from '../../../src/sim/things/stack.ts';
import type { Pile } from '../../../src/sim/things/stuff.ts';
import { keyOfVehicle, type Vehicle } from '../../../src/sim/vehicle/fleet.ts';
import { cityOf } from '../../helpers/city.ts';
import { Ground } from '../../../src/sim/vehicle/ground.ts';
import { Railway } from '../../../src/sim/vehicle/railway.ts';
import { offBox } from '../../../src/sim/zombie/crowd.ts';
import { strayAt } from '../../helpers/crowd.ts';
import { placeOf } from '../../helpers/places.ts';
import { type Drive, driveIn } from '../../helpers/motoring.ts';

/** What a second reading of driving found, each as somebody would come upon it (`docs/review/step7.md`). */

const keys = (d: Drive): string[] => d.motoring.menu(true)?.ways.map((w) => w.key) ?? [];
const does = (d: Drive, key: string): void => {
  const way = d.motoring.menu(true)?.ways.find((w) => w.key === key);
  if (!way) throw new Error(`no ${key} among ${keys(d).join()}`);
  way.does();
};
const bicycleOf = (d: Drive): Vehicle => {
  const v = d.fleet.all.find((o) => o.kind === 'bicycle') as Vehicle;
  d.fleet.change(v, { locked: false, flat: 0 });
  return v;
};
/** Goes up to one, until they are at it or on it. */
const upTo = (d: Drive, v: Vehicle): void => {
  d.motoring.go(v, true);
  for (let i = 0; i < 90 && !d.motoring.before() && !d.motoring.aboard(); i++) d.play(0.5);
};
/** Puts somebody into a cab of a train that can go that way, and says which train. */
const inCab = (d: Drive, way: 1 | -1, pick: (t: Train) => boolean = () => true): Train => {
  for (const t of d.rails.railway.trains) {
    if (!pick(t) || !d.rails.railway.ahead(t, way)) continue;
    const car = (way > 0 ? t.cars.at(-1) : t.cars[0]) as Train['cars'][number];
    for (const u of [0.7, 0.6, 0.8, 0.5, 0.9, 0.4]) for (const v of [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6]) {
      const [x, z] = inCar(car, way * (CAR.cab + u), v);
      if (!isFree(d.fleet.ground.map, x, z, 0.3, 1)) continue;
      d.walk.put({ x, z, level: 1 });
      return t;
    }
  }
  throw new Error('no train goes that way');
};
const starts = (d: Drive): void => d.rails.menu()?.ways.find((w) => w.key === 'train-start')?.does();
/** The first long wide road of Levittown: a spot of it and the way it goes. */
const roadIn = (d: Drive): { x: number; z: number; turn: number } => {
  const s = d.place.streets.find((o) => o.cls === 'main' && o.pts.length >= 4 && Math.hypot((o.pts[2] as number) - (o.pts[0] as number), (o.pts[3] as number) - (o.pts[1] as number)) > 60) as { pts: number[] };
  const [ax, az, bx, bz] = s.pts as [number, number, number, number];
  return { x: ax + (bx - ax) * 0.15, z: az + (bz - az) * 0.15, turn: Math.atan2(bz - az, bx - ax) };
};

/** Making a landmark takes the most of the time here, and on a machine that is busy more than the usual twenty seconds. */
vi.setConfig({ testTimeout: 90_000 });

describe('two wheels in a house', () => {
  for (const deep of [1, 2.5]) test(`one that stands ${deep} m behind the door is pushed, and nobody rides it out through a wall`, () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = bicycleOf(d);
    const door = cityOf('levittown').doors.find((o) => d.place.buildings[o.building]?.kind === 'house') as Door;
    const inside = { building: door.building, floor: 0, stair: null };
    d.scene.insides.settle({ x: door.x, z: door.z, level: 0, inside });
    const house = d.scene.insides.house(door.building);
    const [plan, map] = [house?.known(0), house?.mapOf(inside)];
    if (!plan || !map) throw new Error('no floor');
    const spot = freeIn(plan, map, behindDoor(door, deep));
    d.walk.put({ ...spot, level: 0, inside });
    d.fleet.put(v, { x: spot.x + 0.3, z: spot.z, turn: 0, level: 0, inside });
    upTo(d, v);
    expect(d.motoring.aboard()).toBeNull();
    expect(keys(d)).toContain('push');
    expect(keys(d)).not.toContain('on');
    d.play(2, { wheel: 0, pedal: 1 });
    expect(d.walk.at().inside?.building).toBe(door.building);
    does(d, 'push');
    expect(d.motoring.pushes()).toBe(v);
  });
});

describe('under a block that stands open', () => {
  /** A free spot under one of Toa Payoh. */
  const under = (d: Drive): { x: number; z: number; building: number } => {
    const { insides } = d.scene;
    for (let x = -300; x < 300; x += 3) for (let z = -300; z < 300; z += 3) {
      const building = insides.under(x, z);
      if (building !== null && [-3, 0, 3].every((o) => insides.under(x + o, z) === building && insides.under(x, z + o) === building) && isFree(d.fleet.ground.map, x, z, 0.9)) return { x, z, building };
    }
    throw new Error('no open block');
  };
  test('whoever gets off a bicycle there is on the ground floor of it, where its lifts are', () => {
    const d = driveIn('toa-payoh', { x: 0, z: 0 });
    const { x, z, building } = under(d);
    const v = d.sit('bicycle', { x, z, turn: 0 });
    d.play(0.1);
    expect(d.motoring.getOut()).toBe(true);
    expect(d.walk.at().inside).toEqual({ building, floor: 0, stair: null });
    // And they are beside it still, and can get on again.
    expect(d.motoring.nearest(1.5)).toBe(v);
    upTo(d, v);
    expect(d.motoring.aboard()).toBe(v);
  });

  test('one that was pushed in there and left is seen from the street', () => {
    const d = driveIn('toa-payoh', { x: 0, z: 0 });
    const { x, z, building } = under(d);
    const v = bicycleOf(d);
    d.fleet.change(v, { flat: 1 });
    d.fleet.put(v, { x: x + 0.7, z, turn: 0, level: 0 });
    const inside = { building, floor: 0, stair: null };
    d.scene.insides.settle({ x, z, level: 0, inside });
    d.walk.put({ x, z, level: 0, inside });
    upTo(d, v);
    does(d, 'push');
    d.play(0.5);
    does(d, 'let-go');
    expect(d.motoring.seen({ x: x + 40, z, level: 0 }, null).map((s) => s.v)).toContain(v);
  });
});

test('nobody in a train that goes high over the street gets onto a bicycle that stands below', () => {
  const d = driveIn('shibuya-crossing', { x: 0, z: 0 });
  inCab(d, 1, (t) => (t.cars[0]?.y ?? 0) > 10);
  starts(d);
  for (let i = 0; i < 60 && (i < 20 || !isFree(d.fleet.ground.map, d.walk.at().x, d.walk.at().z, 0.9)); i++) d.play(0.5);
  const here = d.walk.at();
  const high = heightIn(d.scene.insides, here);
  expect(high).toBeGreaterThan(5);
  expect(isFree(d.fleet.ground.map, here.x, here.z, 0.9)).toBe(true);
  const v = bicycleOf(d);
  d.fleet.put(v, { x: here.x + 0.5, z: here.z + 0.5, turn: 0, level: 0 });
  expect(d.rails.railway.moving()).not.toBeNull();
  d.motoring.go(v, false);
  d.play(1);
  expect(d.motoring.aboard()).toBeNull();
  expect(heightIn(d.scene.insides, d.walk.at())).toBeCloseTo(high, 0);
});

test('those whom a car was left on come out from under it, and nobody stands in it for ever', () => {
  const d = driveIn('levittown', { x: 0, z: 0 });
  const r = roadIn(d);
  const [c, s] = [Math.cos(r.turn), Math.sin(r.turn)];
  const v = d.sit('saloon', r);
  // One in its middle, one under its door, one at its side as near as it was brushed past, and one before its lamps.
  const spots = [[0, 0], [-1, 0.7], [0.4, -0.95], [2.1, 0.3]] as const;
  d.scene.crowd.bring(spots.map(([u, w], n) => strayAt(n, { x: r.x + c * u - s * w, z: r.z + s * u + c * w, level: 0 })));
  d.play(0.2);
  expect(d.motoring.getOut()).toBe(true);
  // They know where to: somebody stands ten metres off.
  d.walk.put({ x: v.at.x + c * 10, z: v.at.z + s * 10, level: 0 });
  d.play(6);
  const box = { ...v.at, halfLong: v.facts.long / 2, halfWide: v.facts.wide / 2 };
  for (const b of d.scene.crowd.bodies) expect(offBox(box, b.at), b.who.id).toBeGreaterThan(0.1);
});

test('after a frame that took two seconds a car goes on from where it is, and does not race', () => {
  const d = driveIn('levittown', { x: 0, z: 0 });
  d.sit('saloon', roadIn(d));
  d.play(2, { wheel: 0, pedal: 1 });
  d.motoring.step(2, { wheel: 0, pedal: 0 });
  for (let i = 0; i < 20; i++) {
    const [a, pace] = [d.walk.at(), Math.abs(d.motoring.motion()?.speed ?? 0)];
    d.motoring.step(1 / 60, { wheel: 0, pedal: 0 });
    const b = d.walk.at();
    // A frame of a sixtieth: two steps at the very most.
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan((pace + 0.5) / 30);
  }
});

test('in a gap as narrow as a bicycle one gets off it all the same', () => {
  const d = driveIn('shibuya-crossing', { x: 0, z: 0 });
  const { map } = d.fleet.ground;
  let gap: { x: number; z: number } | null = null;
  for (let x = -262; x < -254 && !gap; x += 0.2) for (let z = -160; z < -60 && !gap; z += 0.2) {
    if (![-0.6, 0, 0.6].every((u) => isFree(map, x + u, z, 0.31)) || isFree(map, x, z, 0.6)) continue;
    const v = bicycleOf(d);
    d.fleet.moves(v, { x, z, turn: 0, level: 0 });
    if (!d.motoring.standFor(v, { x, z })) gap = { x, z };
  }
  if (!gap) throw new Error('no such gap');
  d.sit('bicycle', { ...gap, turn: 0 });
  d.play(0.2);
  expect(d.motoring.getOut()).toBe(true);
  expect(d.told).toEqual([]);
  expect(isFree(map, d.walk.at().x, d.walk.at().z, 0.2)).toBe(true);
});

describe('a train that goes', () => {
  test('a bicycle that was pushed into it goes along, and is in it still when the game is opened again', () => {
    const d = driveIn('shibuya-crossing', { x: 0, z: 0 });
    const t = inCab(d, 1);
    const v = bicycleOf(d);
    const nth = t.cars.length - 1;
    const [x, z] = inCar(t.cars[nth] as Train['cars'][number], 0, 0);
    d.fleet.put(v, { x, z, turn: 0, level: 1 });
    starts(d);
    d.play(10);
    const now = d.rails.railway.train(t.id) as Train;
    expect(now.from - t.from).toBeGreaterThan(15);
    expect(carAt(now, v.at.x, v.at.z)).toBe(nth);
    const kept = JSON.parse(JSON.stringify(d.motoring.kept(d.rails.railway.kept())));
    const again = driveIn('shibuya-crossing', { x: 0, z: 0 }, {}, kept);
    const same = again.fleet.get(v.id) as Vehicle;
    expect(carAt(again.rails.railway.train(t.id) as Train, same.at.x, same.at.z)).toBe(nth);
  });

  test('whoever was in it when the game was kept is in it when it is opened, wherever it was on its way', () => {
    const { map } = cityOf('shibuya-crossing');
    const place = placeOf('shibuya-crossing');
    let asked = 0;
    for (const t of new Railway(place, new Ground(map, new Map())).trains) for (const m of [3.31, 17.64, 28.27, 41.9, 63.58, 77.13]) {
      const ground = new Ground(map, new Map());
      const railway = new Railway(place, ground, { [t.id]: Math.round((t.from + m) * 100) / 100 });
      const now = railway.train(t.id) as Train;
      const nth = now.cars.length - 1;
      for (const [u, v] of [[CAR.cab + 0.7, 0], [CAR.cab + 0.9, 0.4], [CAR.cab - 0.3, 0.1], [0, 0.6]] as const) {
        const [x, z] = inCar(now.cars[nth] as Train['cars'][number], u, v);
        // As a game is opened: the save has only the spot.
        const at = railway.within({ x, z });
        expect(at && carAt(now, at.x, at.z), `${t.id} ${m} ${u}`).toBe(nth);
        expect(at && Math.hypot(at.x - x, at.z - z)).toBeLessThan(1.2);
        expect(at && isFree(ground.map, at.x, at.z, 0.3, 1)).toBe(true);
        asked++;
      }
    }
    expect(asked).toBeGreaterThan(50);
  });

  test('whoever sits on a bicycle in its cab goes along on it', () => {
    const d = driveIn('shibuya-crossing', { x: 0, z: 0 });
    const t = inCab(d, 1);
    const v = bicycleOf(d);
    d.fleet.put(v, { ...d.walk.at(), turn: Math.atan2(t.cars[0]?.dz ?? 0, t.cars[0]?.dx ?? 1), level: 1 });
    d.motoring.board(v);
    starts(d);
    d.play(10);
    const now = d.rails.railway.train(t.id) as Train;
    expect(now.from - t.from).toBeGreaterThan(15);
    expect(carAt(now, d.walk.at().x, d.walk.at().z)).toBe(t.cars.length - 1);
    expect(carAt(now, v.at.x, v.at.z)).toBe(t.cars.length - 1);
  });

  test('those on a bridge that it goes under stay there, and so does what lies on it', () => {
    const d = driveIn('shibuya-crossing', { x: 0, z: 0 });
    const { map } = d.fleet.ground;
    const t = inCab(d, 1, (o) => o.id === '10:1:103:156');
    // Where its way leads under a deck that is some metres over it: found by a train of the same place that goes there first.
    const scout = new Railway(d.place, new Ground(map, new Map()));
    scout.start(t.id, 1);
    let bridge: { x: number; z: number; level: 1 } | null = null;
    for (let i = 0; i < 400 && !bridge && scout.moving(); i++) {
      scout.step(0.1);
      const front = (scout.train(t.id) as Train).cars.at(-1) as Train['cars'][number];
      const [x, z] = inCar(front, CAR.long / 2 - 1, 0);
      if (isFree(map, x, z, 0.5, 1) && heightAt(map, { x, z, level: 1 }) > front.y + 2 && Math.hypot(x - d.walk.at().x, z - d.walk.at().z) > 12) bridge = { x, z, level: 1 };
    }
    if (!bridge) throw new Error('no bridge over the rails');
    const { x, z } = bridge;
    d.scene.crowd.bring([strayAt(0, bridge)]);
    d.things.stuff.lay('deck', bridge, { id: 'tin-beans', n: 1 });
    const v = bicycleOf(d);
    d.fleet.put(v, { ...bridge, turn: 0 });
    const [body] = d.scene.crowd.bodies;
    starts(d);
    let over = false;
    for (let i = 0; i < 300 && (i < 30 || d.rails.railway.moving()); i++) {
      d.play(0.2);
      const now = d.rails.railway.train(t.id) as Train;
      over ||= carAt(now, x, z) !== null;
      if (over && carAt(now, x, z) === null) break;
    }
    expect(over).toBe(true);
    const off = (p: { x: number; z: number }): number => Math.hypot(p.x - x, p.z - z);
    expect(off(v.at)).toBeLessThan(0.1);
    expect(off(d.things.stuff.lying('deck')[0] as { x: number; z: number })).toBeLessThan(0.5);
    // They may walk about up there, but nobody comes down or goes along.
    expect(body?.at.level).toBe(1);
    expect(body && off(body.at)).toBeLessThan(10);
  });
});

describe('time that is hurried in a car', () => {
  test('whoever falls asleep at the wheel rolls on until the car stands, and does not hang in the road at full pace', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    d.sit('saloon', roadIn(d));
    d.play(4, { wheel: 0, pedal: 0.7 });
    expect(d.motoring.motion()?.speed ?? 0).toBeGreaterThan(5);
    const from = d.walk.at();
    d.living.setBody({ rest: REST.least });
    d.play(0.1);
    expect(d.living.sleeping()?.fell).toBe(true);
    d.play(3);
    // Asleep still, and half of its pace is gone.
    expect(d.living.sleeping()).not.toBeNull();
    expect(d.motoring.motion()?.speed ?? 9).toBeLessThan(6);
    d.play(20);
    expect(Math.abs(d.motoring.motion()?.speed ?? 9)).toBeLessThan(0.1);
    expect(Math.hypot(d.walk.at().x - from.x, d.walk.at().z - from.z)).toBeGreaterThan(5);
  });

  test('an engine that is on burns what it burns in as many hours, and is heard', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = d.sit('saloon', roadIn(d));
    d.play(0.5);
    const [fuel, heard, minute] = [d.fleet.stateOf(v).fuel, d.noises.length, d.living.minute()];
    d.living.hurry(60);
    d.play(10);
    const hours = (d.living.minute() - minute) / 60;
    expect(hours).toBeGreaterThan(5);
    expect(fuel - d.fleet.stateOf(v).fuel).toBeCloseTo(Math.min(fuel, hours * v.facts.idles), 1);
    expect(d.noises.length).toBeGreaterThan(heard + 5);
  });

  test('a pedal ends the hurry, and the car goes', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    d.sit('saloon', roadIn(d));
    d.play(0.5);
    d.living.hurry(20);
    d.play(0.5);
    expect(d.living.rate()).toBe(20);
    d.play(2, { wheel: 0, pedal: 1 });
    expect(d.living.rate()).toBe(1);
    expect(d.motoring.motion()?.speed ?? 0).toBeGreaterThan(2);
  });
});

describe('what lies beside a car', () => {
  test('what is put down out of its seat can be picked up by whoever gets out, and does not lie under it', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    d.sit('saloon', roadIn(d), false);
    d.things.moves.receive(someOf('water-bottle-large', 1));
    const from = HOLDS.find((h) => listIn(d.things.moves.carry, h).some((o) => o.id === 'water-bottle-large')) as Hold;
    // The ground is what lies before them last.
    expect(d.things.moves.give(from, 0, 1, 0)).toBe(1);
    expect(d.things.moves.inSource(0)).toHaveLength(1);
    expect(d.motoring.getOut()).toBe(true);
    const [pile] = d.things.stuff.lying('street');
    d.things.go(pile as Pile, false);
    d.play(8);
    expect(d.things.stuff.lying('street')).toHaveLength(0);
  });

  test('the key on the ground beside one stays there when it is driven off', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = d.sit('saloon', roadIn(d), false);
    d.motoring.getOut();
    const there = { ...v.at };
    d.fleet.change(v, { key: 'by', wired: true });
    upTo(d, v);
    does(d, 'on');
    does(d, 'engine');
    d.play(5, { wheel: 0, pedal: 1 });
    d.play(5, () => ({ wheel: 0, pedal: (d.motoring.motion()?.speed ?? 0) > 0.3 ? -1 : 0 }));
    expect(d.motoring.getOut()).toBe(true);
    expect(Math.hypot(v.at.x - there.x, v.at.z - there.z)).toBeGreaterThan(8);
    expect(d.fleet.stateOf(v).key).toBe('away');
    const [key] = d.things.stuff.lying('street');
    expect(key).toMatchObject({ id: 'car-key', k: keyOfVehicle(v) });
    expect(Math.hypot((key?.x ?? 0) - there.x, (key?.z ?? 0) - there.z)).toBeLessThan(3);
  });
});

test('the deck below a building is there before somebody who drives toward its ramp is', () => {
  const free = (o: Door): boolean => [14, 18, 22].every((far) => isFree(cityOf('sapporo-station').map, o.x + o.nx * far, o.z + o.nz * far, 1));
  const door = cityOf('sapporo-station').doors.find((o) => o.kind === 'ramp' && free(o)) as Door;
  const d = driveIn('sapporo-station', { x: door.x + door.nx * 22, z: door.z + door.nz * 22 });
  d.sit('saloon', { x: door.x + door.nx * 22, z: door.z + door.nz * 22, turn: Math.atan2(-door.nz, -door.nx) });
  d.play(2, { wheel: 0, pedal: 0.5 });
  expect(Math.hypot(d.walk.at().x - door.x, d.walk.at().z - door.z)).toBeGreaterThan(14);
  expect(d.scene.insides.house(door.building)?.known(-1)).toBeDefined();
});

test('3,000 moves by chance between hands, boot, seats and road, driving in between, lose nothing and make nothing', () => {
  const d = driveIn('levittown', { x: 0, z: 0 });
  d.sit('estate', roadIn(d));
  const { moves, stuff } = d.things;
  for (const id of ['tin-beans', 'rucksack', 'crowbar', 'water-bottle-large', 'plastic-bag', 'pillow'] as const) moves.receive(someOf(id, 2));
  const parts: Container[] = [];
  for (const key of ['boot', 'cabin'] as const) {
    does(d, key);
    for (let i = 0; i < 20 && !d.things.open(); i++) d.play(1);
    parts.push(...(d.things.open()?.containers ?? []));
    d.things.stop();
  }
  expect(parts.map((c) => c.piece)).toEqual(['boot', 'glove', 'seats']);
  const all = (list: readonly Stack[]): number => list.reduce((n, s) => n + s.n + all(s.in ?? []), 0);
  const carried = (): number => {
    const { hand, held, worn } = moves.carry;
    return HOLDS.reduce((n, h) => n + all(listIn(moves.carry, h)), 0) + (hand ? 1 : 0) + (held ? 1 : 0) + (['back', 'shoulder'] as const).filter((p) => moves.carry[p]).length + Object.values(worn).filter(Boolean).length;
  };
  const count = (): number => carried() + parts.reduce((n, c) => n + all(stuff.open(c)), 0) + all(stuff.lying('street')) + all(stuff.lying('deck'));
  const luck = createRng(5);
  const before = count();
  for (let i = 0; i < 3000; i++) {
    moves.face(parts);
    const [hold, source] = [luck.pick(HOLDS), luck.int(0, parts.length)];
    const [mine, theirs] = [listIn(moves.carry, hold).length, moves.inSource(source).length];
    const what = luck.int(0, 6);
    if (what <= 1 && theirs > 0) moves.take(source, luck.int(0, theirs - 1), luck.int(1, 4));
    else if (what <= 3 && mine > 0) moves.give(hold, luck.int(0, mine - 1), luck.int(1, 4), source);
    else if (what === 4 && mine > 0) moves.putOn({ from: hold, at: luck.int(0, mine - 1) });
    else if (what === 5) moves.setDown(luck.pick(['back', 'shoulder', 'hand'] as const), luck.next() < 0.5);
    else if (i % 20 === 0) d.motoring.step(0.1, { wheel: luck.next() - 0.5, pedal: luck.next() < 0.5 ? 1 : -1 });
    if (i % 100 === 0) expect(count(), `after ${i}`).toBe(before);
  }
  expect(count()).toBe(before);
});

test('whoever dies in a car far down the road is in it again where it stood that morning, and nothing is left of where it went', () => {
  const d = driveIn('levittown', { x: 0, z: 0 });
  const v = d.sit('saloon', roadIn(d));
  d.play(1);
  const stood = { ...v.at };
  // As `keepMorning` does it: what is kept of the game at that moment, held on to while play goes on.
  const morning = d.motoring.kept(d.rails.railway.kept());
  const was = JSON.stringify(morning);
  d.play(6, { wheel: 0, pedal: 1 });
  const died = { ...v.at };
  expect(Math.hypot(died.x - stood.x, died.z - stood.z)).toBeGreaterThan(15);
  expect(JSON.stringify(morning)).toBe(was);
  const again = driveIn('levittown', { x: 0, z: 0 }, {}, JSON.parse(was));
  expect(again.motoring.aboard()?.id).toBe(v.id);
  expect(again.walk.at()).toMatchObject({ x: expect.closeTo(stood.x, 1), z: expect.closeTo(stood.z, 1) });
  expect(isFree(again.fleet.ground.map, died.x, died.z, 0.9)).toBe(true);
  expect(again.motoring.getOut()).toBe(true);
  expect(isFree(again.fleet.ground.map, stood.x, stood.z, 0)).toBe(false);
});
