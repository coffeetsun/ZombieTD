import { expect, test } from 'vitest';
import { CAR } from '../../../src/content/trains.ts';
import { V } from '../../../src/content/strings/vehicles.ts';
import { TRAIN } from '../../../src/content/vehicles.ts';
import { createRails, type Rails } from '../../../src/game/rails.ts';
import type { Things } from '../../../src/game/things.ts';
import type { Living } from '../../../src/game/living.ts';
import { createTrains, type Trains } from '../../../src/game/trains.ts';
import { createWalk, type Walk } from '../../../src/game/walker.ts';
import { isCharted } from '../../../src/sim/city/chart.ts';
import { carAt, inCar, ofCar, type Train, trainsAt } from '../../../src/sim/city/trains.ts';
import { boardingOf } from '../../../src/sim/city/boarding.ts';
import { heightIn } from '../../../src/sim/building/house.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { isFree } from '../../../src/sim/city/walk.ts';
import { createStuff } from '../../../src/sim/things/stuff.ts';
import { Ground } from '../../../src/sim/vehicle/ground.ts';
import { Railway } from '../../../src/sim/vehicle/railway.ts';
import type { NoiseKind } from '../../../src/content/zombies.ts';
import { cityOf } from '../../helpers/city.ts';
import { type Scene, sceneIn, strayAt } from '../../helpers/crowd.ts';
import type { Landmark } from '../../helpers/landmarks.ts';
import { placeOf } from '../../helpers/places.ts';

interface Ride { railway: Railway; ground: Ground; rails: Rails; trains: Trains; walk: Walk; scene: Scene; told: string[]; noises: NoiseKind[]; stuff: ReturnType<typeof createStuff>; power: boolean; went: number; play(seconds: number): void; until(done: () => boolean, most?: number): number }

/** Somebody in a train of a landmark, put together as `play.ts` does it, with no screen. */
function rideIn(name: Landmark, stand: (t: Train) => Spot, pick: (r: Railway) => Train, kept: Record<string, number> = {}, strays: (t: Train) => Spot[] = () => []): Ride & { train: Train } {
  const place = placeOf(name);
  const city = cityOf(name);
  const ground = new Ground(city.map, new Map());
  const railway = new Railway(place, ground, kept);
  const train = pick(railway);
  const at = stand(train);
  const scene = sceneIn(place, at, { empty: true, strays: strays(train).map((s, n) => strayAt(n, s)) }, { ...city, map: ground.map });
  const trains = createTrains({ place, insides: scene.insides, spread: () => null, isOpen: (d) => scene.states.isOpen(d), railway });
  Object.assign(scene.world, { trainDoors: () => trains.all(), inTrain: trains.holds, trainNow: (id: string) => railway.train(id) });
  const walk = createWalk(ground.map, at, () => 0, scene.insides);
  walk.put(at);
  const stuff = createStuff(1);
  const out = { told: [] as string[], noises: [] as NoiseKind[], power: true, went: 0 };
  const rails = createRails({
    railway, trains, insides: scene.insides, walk: () => walk, crowd: () => scene.crowd, things: () => ({ stuff }) as unknown as Things, floorOf: (s) => s.inside?.floor ?? null,
    living: () => ({ power: () => out.power, hindered: () => 1, work: (_: string, __: number, done: () => void) => done(), doing: () => null }) as unknown as Living,
    doors: { shut: (d) => void scene.states.set(d, false) },
    noise: (kind, spot) => (out.noises.push(kind), scene.crowd.noise(kind, spot, true)),
    on: { tell: (text) => void out.told.push(text), sounds: () => undefined },
  });
  const ride = Object.assign(out, {
    railway, ground, rails, trains, walk, scene, stuff, train,
    play(seconds: number) {
      for (let i = 0; i < Math.round(seconds * 15); i++) {
        walk.step(1 / 15, { dx: 0, dz: 0 });
        const by = rails.step(1 / 15);
        if (by) out.went += Math.hypot(by.dx, by.dz);
        scene.person = { at: walk.at(), speed: walk.speed(), crouched: false };
        scene.crowd.step(1 / 15, scene.person);
      }
    },
    until(done: () => boolean, most = 240) {
      let s = 0;
      for (; s < most && !done(); s += 0.5) ride.play(0.5);
      return s;
    },
  });
  return ride;
}
const cab = (name: Landmark, way: 1 | -1, map = cityOf(name).map) => (t: Train): Spot => {
  const car = (way > 0 ? t.cars.at(-1) : t.cars[0]) as Train['cars'][number];
  for (const u of [0.7, 0.6, 0.8, 0.5, 0.9, 0.4]) for (const v of [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6]) {
    const [x, z] = inCar(car, way * (CAR.cab + u), v);
    if (isFree(map, x, z, 0.3, 1)) return { x, z, level: 1 };
  }
  throw new Error('nobody can stand in that cab');
};
const going = (way: 1 | -1, what?: string) => (r: Railway): Train => r.trains.find((t) => { const a = r.ahead(t, way); return a !== null && (!what || a.what === what); }) as Train;
/** Which way the one train goes that has another platform before it. */
const toPlatform = (name: Landmark): 1 | -1 => { const r = new Railway(placeOf(name), new Ground(cityOf(name).map, new Map())); return r.trains.some((t) => r.ahead(t, 1)?.what === 'platform') ? 1 : -1; };

test('one control starts it from its cab, it goes at its pace to the next platform and stops there, with everybody aboard', () => {
  const way = toPlatform('shibuya-crossing');
  const inAisle = (t: Train): Spot => { const [x, z] = inCar(t.cars[1] as Train['cars'][number], 1, 0); return { x, z, level: 1 }; };
  const r = rideIn('shibuya-crossing', cab('shibuya-crossing', way), going(way, 'platform'), {}, (t) => [inAisle(t)]);
  const { train } = r;
  const [aboard] = r.scene.crowd.bodies;
  const before = r.railway.ahead(train, way);
  expect(before?.what).toBe('platform');
  // A case that was put down in the second car.
  const [x, z] = inCar(train.cars[1] as Train['cars'][number], -2, 0);
  r.stuff.lay('deck', { x, z }, { id: 'tin-beans', n: 1 });
  const menu = r.rails.menu();
  expect(menu?.title).toBe(V.cab);
  menu?.ways[0]?.does();
  expect(r.told).toEqual([V.sayTrainGoes]);
  expect(r.trains.near(r.walk.at())).toEqual([]);
  r.play(6);
  expect(r.railway.moving()?.speed).toBeGreaterThan(4);
  expect(r.rails.rides()?.moves).toBe(true);
  const taken = 6 + r.until(() => r.railway.moving() === null);
  expect(taken).toBeLessThan(((before?.metres ?? 0) / TRAIN.top) * 1.2 + 25);
  expect(r.told.at(-1)).toBe(V.sayTrainArrives);
  const now = r.railway.train(train.id) as Train;
  expect(Math.abs(now.from - train.from)).toBeCloseTo(before?.metres ?? 0, 0);
  // They stand in the same cab, one that was in the second car is in the train still, and so is what lay there.
  const front = way > 0 ? now.cars.length - 1 : 0;
  expect(carAt(now, r.walk.at().x, r.walk.at().z)).toBe(front);
  expect(aboard && carAt(now, aboard.at.x, aboard.at.z)).not.toBeNull();
  const pile = r.stuff.lying('deck')[0] as { x: number; z: number };
  expect(ofCar(now.cars[1] as Train['cars'][number], pile.x, pile.z)[0]).toBeCloseTo(-2, 1);
  expect(heightIn(r.scene.insides, r.walk.at())).toBeCloseTo((now.cars[front]?.y ?? 0), 0);
  // Its doors are shut, and lead onto that platform.
  expect(now.platform).toBe(before?.platform);
  const doors = r.trains.near(r.walk.at());
  expect(doors.length).toBeGreaterThan(0);
  expect(doors.filter((d) => d.name.includes(train.id)).some((d) => r.scene.states.isOpen(d))).toBe(false);
  expect(r.noises.filter((n) => n === 'train').length).toBeGreaterThan(5);
});

test('whoever got out on the other platform finds a way out of there, and the place that it left is free', () => {
  const way = toPlatform('shibuya-crossing');
  const r = rideIn('shibuya-crossing', cab('shibuya-crossing', way), going(way, 'platform'));
  const { train } = r;
  r.rails.start();
  r.until(() => r.railway.moving() === null);
  while (!r.ground.settles(50, () => performance.now()));
  expect(isCharted(r.ground.map)).toBe(true);
  const now = r.railway.train(train.id) as Train;
  // Out of one of its doors, a step onto the platform.
  const outs = r.trains.near(r.walk.at()).filter((d) => d.name.includes(train.id)).map((d) => ({ x: d.x + d.nx * 1.1, z: d.z + d.nz * 1.1, level: 1 as const })).filter((s) => isFree(r.ground.map, s.x, s.z, 0.3, 1));
  expect(outs.length).toBeGreaterThan(0);
  let reached = false;
  r.walk.send(outs[0] as Spot, { found: (p) => void (reached = p.reached) });
  r.walk.find();
  expect(reached).toBe(true);
  for (let s = 0; s < 120 && r.walk.busy(); s++) r.walk.step(0.1, { dx: 0, dz: 0 });
  for (let s = 0; s < 1200 && r.walk.busy(); s++) r.walk.step(0.1, { dx: 0, dz: 0 });
  expect(carAt(now, r.walk.at().x, r.walk.at().z)).toBeNull();
  // Where it stood there are only rails.
  const car = train.cars[1] as Train['cars'][number];
  expect(isFree(r.ground.map, car.x, car.z, 0.3, 1)).toBe(false);
});

test('at the edge of the place it stops, and goes back from its other cab; without power its battery takes it to a platform', () => {
  const r = rideIn('digbeth', cab('digbeth', 1), going(1, 'edge'));
  const { train } = r;
  expect(r.rails.start()).toBe(true);
  r.until(() => r.railway.moving() === null);
  expect(r.told.at(-1)).toBe(V.sayTrainEdge);
  expect(r.rails.menu()).toEqual({ title: V.cab, lines: [V.trainNoWay], ways: [] });
  // Nobody can sit down between two platforms for good: the line is dead, and it goes back by itself.
  r.power = false;
  const own = r.railway.hasEngine(train);
  r.walk.put(cab('digbeth', -1, r.ground.map)(r.railway.train(train.id) as Train));
  expect(r.rails.menu()?.lines[0]).toBe(own ? expect.anything() : V.trainBattery);
  expect(r.rails.start()).toBe(true);
  r.until(() => r.railway.moving() === null, 600);
  expect(r.told.at(-1)).toBe(V.sayTrainArrives);
  expect(r.railway.train(train.id)?.platform).not.toBeNull();
});

test('when the power fails on the way it rolls out, and one with an engine of its own does not notice', () => {
  const name = 'sapporo-station';
  const base = new Railway(placeOf(name), new Ground(cityOf(name).map, new Map()));
  for (const has of [false, true]) {
    const t = base.trains.find((o) => base.hasEngine(o) === has && base.ahead(o, 1)) as Train;
    const r = rideIn(name, cab(name, 1), (o) => o.train(t.id) as Train);
    r.rails.start();
    r.play(5);
    r.power = false;
    r.play(12);
    if (has) expect(r.railway.moving()).not.toBeNull();
    else expect(r.told.at(-1)).toBe(V.sayTrainDead);
  }
});

test('where they were driven to is kept, and the walk map has them there after loading, all the same squares', () => {
  const r = rideIn('digbeth', cab('digbeth', 1), going(1));
  r.rails.start();
  r.until(() => r.railway.moving() === null);
  const kept = r.railway.kept();
  expect(Object.keys(kept)).toEqual([r.train.id]);
  const ground = new Ground(cityOf('digbeth').map, new Map());
  const again = new Railway(placeOf('digbeth'), ground, kept);
  expect(again.train(r.train.id)?.platform).toBe(r.railway.train(r.train.id)?.platform);
  const off = (a: ArrayLike<number>, b: ArrayLike<number>): number => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs((a[i] as number) - (b[i] as number)) > 3) n++; return n; };
  expect(off(ground.map.decks?.clear ?? [], r.ground.map.decks?.clear ?? [])).toBeLessThan(30);
  expect(off(ground.map.decks?.high ?? [], r.ground.map.decks?.high ?? [])).toBeLessThan(30);
  // The place itself was never touched.
  expect(trainsAt(placeOf('digbeth'), boardingOf(placeOf('digbeth'))).find((t) => t.id === r.train.id)?.from).toBe(r.train.from);
});

test('those on the rails before it are run over, and a car that somebody left on them stops it', () => {
  // The one of this place whose rails lie on the ground.
  const low = (r: Railway): Train => r.trains.find((t) => (t.cars[0] as Train['cars'][number]).y < 1.6) as Train;
  const ahead = (t: Train, far: number): { x: number; z: number } => {
    const [x, z] = inCar(t.cars.at(-1) as Train['cars'][number], CAR.long / 2 + far, 0);
    return { x, z };
  };
  const r = rideIn('digbeth', cab('digbeth', 1), low, {}, (t) => [{ ...ahead(t, 30), level: 0 }]);
  const beside = r.scene.crowd.bodies.length;
  expect(beside).toBe(1);
  r.rails.start();
  r.play(14);
  expect(r.scene.crowd.dead.lying.length).toBe(1);
  const base = new Railway(placeOf('digbeth'), new Ground(cityOf('digbeth').map, new Map()), {}, () => [{ ...ahead(r.train, 40), level: 0 }]);
  const comes = base.ahead(r.train, 1);
  expect(comes?.what).toBe('blocked');
  expect(comes?.metres).toBeCloseTo(35, -1);
});

test('the walk map is made anew under a train that goes in little time', () => {
  const r = rideIn('sapporo-station', cab('sapporo-station', 1), going(1));
  r.rails.start();
  const began = performance.now();
  for (let i = 0; i < 60; i++) r.railway.step(1 / 30);
  expect((performance.now() - began) / 60).toBeLessThan(6);
});

test('whoever drives sits on the chair of their cab, and stands up when it stops or when they walk about', () => {
  const way = toPlatform('shibuya-crossing');
  const r = rideIn('shibuya-crossing', cab('shibuya-crossing', way), going(way, 'platform'));
  expect(r.rails.seated()).toBeNull();
  r.rails.start();
  r.play(4);
  const chair = r.rails.seated();
  const now = r.railway.train(r.train.id) as Train;
  expect(chair).toMatchObject({ train: r.train.id, way });
  const car = (way > 0 ? now.cars.at(-1) : now.cars[0]) as Train['cars'][number];
  const [along, aside] = ofCar(car, chair?.at.x ?? 0, chair?.at.z ?? 0);
  expect(along * way).toBeCloseTo(CAR.chair, 3);
  expect(aside).toBeCloseTo(0, 3);
  // Within reach of where they stand, and looking where it goes.
  expect(Math.hypot((chair?.at.x ?? 0) - r.walk.at().x, (chair?.at.z ?? 0) - r.walk.at().z)).toBeLessThan(1);
  expect((chair?.heading.x ?? 0) * car.dx * way + (chair?.heading.z ?? 0) * car.dz * way).toBeCloseTo(1, 5);
  r.walk.step(1 / 15, { dx: -car.dx * way, dz: -car.dz * way });
  expect(r.rails.seated()).toBeNull();
  r.until(() => r.railway.moving() === null);
  expect(r.rails.seated()).toBeNull();
});
