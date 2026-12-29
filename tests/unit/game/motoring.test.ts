import { describe, expect, test } from 'vitest';
import { WINDOWS } from '../../../src/content/vehicles.ts';
import { keyOfVehicle, type Vehicle } from '../../../src/sim/vehicle/fleet.ts';
import { isFree } from '../../../src/sim/city/walk.ts';
import { type Hold, HOLDS, listIn } from '../../../src/sim/things/carry.ts';
import { someOf } from '../../../src/sim/things/stack.ts';
import { strayAt } from '../../helpers/crowd.ts';
import type { Door } from '../../../src/sim/building/doors.ts';
import { cityOf } from '../../helpers/city.ts';
import { type Drive, driveIn } from '../../helpers/motoring.ts';

/** The first long wide road of Levittown: a spot of it and the way it goes. */
const roadIn = (d: Drive): { x: number; z: number; turn: number } => {
  const s = d.place.streets.find((o) => o.cls === 'main' && o.pts.length >= 4 && Math.hypot((o.pts[2] as number) - (o.pts[0] as number), (o.pts[3] as number) - (o.pts[1] as number)) > 60) as { pts: number[] };
  const [ax, az, bx, bz] = s.pts as [number, number, number, number];
  return { x: ax + (bx - ax) * 0.15, z: az + (bz - az) * 0.15, turn: Math.atan2(bz - az, bx - ax) };
};
const keys = (d: Drive): string[] => d.motoring.menu(true)?.ways.map((w) => w.key) ?? [];
const does = (d: Drive, key: string): void => {
  const way = d.motoring.menu(true)?.ways.find((w) => w.key === key);
  if (!way) throw new Error(`no ${key} among ${keys(d).join()}`);
  way.does();
};
const at = (d: Drive, v: Vehicle): void => {
  d.motoring.go(v, true);
  for (let i = 0; i < 90 && !d.motoring.before() && !d.motoring.aboard(); i++) d.play(1);
};
const parked = (d: Drive, test: (v: Vehicle) => boolean = () => true): Vehicle => d.fleet.all.filter((v) => v.facts.is === 'car' && test(v)).sort((a, b) => Math.hypot(a.at.x - d.walk.at().x, a.at.z - d.walk.at().z) - Math.hypot(b.at.x - d.walk.at().x, b.at.z - d.walk.at().z))[0] as Vehicle;

describe('getting in and off', () => {
  test('a locked car: a key opens it, starts it, and it drives away from where it stood', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = parked(d);
    d.fleet.change(v, { locked: true, key: 'away', battery: true, fuel: 10, flat: 0 });
    at(d, v);
    expect(d.motoring.before()).toBe(v);
    expect(keys(d)).toContain('smash');
    expect(keys(d)).not.toContain('unlock');
    expect(keys(d)).not.toContain('boot');
    d.things.moves.receive({ id: 'car-key', n: 1, k: keyOfVehicle(v) });
    does(d, 'unlock');
    d.play(1.5);
    expect(d.fleet.stateOf(v).locked).toBe(false);
    does(d, 'on');
    expect(d.motoring.aboard()).toBe(v);
    does(d, 'engine');
    d.play(1.5);
    expect(d.motoring.runs()).toBe(true);
    const { x, z } = v.home;
    const facing = isFree(d.fleet.ground.map, x + Math.cos(v.home.turn) * 5, z + Math.sin(v.home.turn) * 5, 0.95) ? 1 : -1;
    d.play(5, { wheel: 0, pedal: facing });
    expect(Math.hypot(v.at.x - x, v.at.z - z)).toBeGreaterThan(2.5);
    expect(isFree(d.fleet.ground.map, x, z, 0.3)).toBe(true);
    d.play(4, () => ({ wheel: 0, pedal: Math.abs(d.motoring.motion()?.speed ?? 0) > 0.3 ? -Math.sign(d.motoring.motion()?.speed ?? 0) : 0 }));
    expect(d.motoring.getOut()).toBe(true);
    expect(d.motoring.aboard()).toBeNull();
    expect(isFree(d.fleet.ground.map, v.at.x, v.at.z, 0)).toBe(false);
    expect(isFree(d.fleet.ground.map, d.walk.at().x, d.walk.at().z, 0.29)).toBe(true);
    expect(d.motoring.kept().changed[v.id]?.at).toBeDefined();
  });

  test('an elbow breaks the window: loud, and it is open from then on', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = parked(d);
    d.fleet.change(v, { locked: true, key: 'away' });
    at(d, v);
    does(d, 'smash');
    d.play(3);
    expect(d.fleet.stateOf(v)).toMatchObject({ locked: false, glass: 2 });
    expect(d.noises).toContain('glass');
    expect(keys(d)).toEqual(expect.arrayContaining(['on', 'boot', 'cabin']));
  });

  test('without a key wires do it after some tries, and one learns', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = d.sit('saloon', roadIn(d), false);
    d.fleet.change(v, { key: 'away', fuel: 10 });
    expect(keys(d)).toContain('wire');
    does(d, 'wire');
    d.play(240, undefined);
    const state = d.fleet.stateOf(v);
    expect(state.wired || !state.battery).toBe(true);
    expect(d.living.skills.wire).toBeGreaterThan(0.04);
  });

  test('a bicycle that is not chained is simply taken, and stands where it was left', () => {
    const d = driveIn('shibuya-crossing', { x: 0, z: 0 });
    const v = d.fleet.all.find((o) => o.kind === 'bicycle' && Math.hypot(o.at.x, o.at.z) < 120) as Vehicle;
    d.walk.put({ x: v.at.x, z: v.at.z, level: 0 });
    d.fleet.change(v, { locked: false, flat: 0 });
    at(d, v);
    expect(d.motoring.aboard()).toBe(v);
    expect(d.motoring.getOut()).toBe(true);
    expect(d.motoring.nearest(1.5)).toBe(v);
  });

  test('a chained one wants cutters; a flat one a pump', () => {
    const d = driveIn('shibuya-crossing', { x: 0, z: 0 });
    const v = d.fleet.all.find((o) => o.kind === 'bicycle' && Math.hypot(o.at.x, o.at.z) < 120) as Vehicle;
    d.walk.put({ x: v.at.x, z: v.at.z, level: 0 });
    d.fleet.change(v, { locked: true, flat: 1 });
    at(d, v);
    expect(keys(d)).toEqual([]);
    d.things.moves.receive(someOf('bolt-cutters', 1));
    d.things.moves.receive(someOf('bicycle-pump', 1));
    does(d, 'cut');
    d.play(8);
    does(d, 'pump');
    d.play(10);
    expect(d.fleet.stateOf(v)).toMatchObject({ locked: false, flat: 0 });
  });

  test('pushing one along: it goes beside them, also through a door, and is let go', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = d.fleet.all.find((o) => o.kind === 'bicycle') as Vehicle;
    d.walk.put({ x: v.at.x, z: v.at.z, level: 0 });
    d.fleet.change(v, { locked: false, flat: 1 });
    at(d, v);
    does(d, 'push');
    const from = { ...v.at };
    d.walk.send({ x: d.walk.at().x + 9, z: d.walk.at().z + 6, level: 0 });
    d.play(12);
    expect(Math.hypot(v.at.x - from.x, v.at.z - from.z)).toBeGreaterThan(4);
    expect(Math.hypot(v.at.x - d.walk.at().x, v.at.z - d.walk.at().z)).toBeLessThan(0.8);
    does(d, 'let-go');
    const there = { ...v.at };
    d.walk.send({ x: from.x, z: from.z, level: 0 });
    d.play(5);
    expect(v.at).toMatchObject({ x: there.x, z: there.z });
  });
});

describe('fuel', () => {
  test('a can fills a tank by as much as is in it, and a hose takes it out again', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = parked(d, (o) => o.kind === 'saloon');
    d.fleet.change(v, { locked: false, fuel: 1 });
    d.things.moves.receive(someOf('petrol-can', 1));
    d.things.moves.receive(someOf('siphon-hose', 1));
    at(d, v);
    does(d, 'pour');
    d.play(8);
    expect(d.fleet.stateOf(v).fuel).toBeCloseTo(8, 1);
    does(d, 'siphon');
    d.play(11);
    expect(d.fleet.stateOf(v).fuel).toBeCloseTo(0, 1);
    does(d, 'pour');
    d.play(8);
    expect(d.fleet.stateOf(v).fuel).toBeCloseTo(8, 1);
  });

  test('driving takes it, and an empty tank ends it', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = d.sit('saloon', roadIn(d));
    d.fleet.change(v, { fuel: 0.02 });
    d.play(8, { wheel: 0, pedal: 0.4 });
    expect(d.motoring.runs()).toBe(false);
    expect(d.fleet.stateOf(v).fuel).toBe(0);
    d.motoring.engine();
    d.play(2);
    expect(d.motoring.runs()).toBe(false);
  });
});

describe('what a car carries', () => {
  test('boot and seats go along, and what was loaded is in them where it was left', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = d.sit('estate', roadIn(d));
    d.things.moves.receive({ ...someOf('water-bottle-large', 1) });
    does(d, 'boot');
    d.play(6);
    expect(d.things.open()?.containers.map((c) => c.piece)).toEqual(['boot']);
    const before = d.things.moves.inSource(0).reduce((n, s) => n + s.n, 0);
    const from = HOLDS.find((h) => listIn(d.things.moves.carry, h).some((o) => o.id === 'water-bottle-large')) as Hold;
    expect(d.things.moves.give(from, 0, 1, 0)).toBe(1);
    const key = d.things.open()?.containers[0]?.key;
    d.things.stop();
    d.play(4, { wheel: 0, pedal: 1 });
    d.play(5, () => ({ wheel: 0, pedal: (d.motoring.motion()?.speed ?? 0) > 0.3 ? -1 : 0 }));
    d.motoring.getOut();
    const back = driveIn('levittown', { x: v.at.x, z: v.at.z }, {}, JSON.parse(JSON.stringify(d.motoring.kept())));
    const same = back.fleet.get(v.id) as Vehicle;
    expect(same.at).toMatchObject({ x: v.at.x, z: v.at.z });
    at(d, v);
    does(d, 'boot');
    d.play(3);
    expect(d.things.open()?.containers[0]?.key).toBe(key);
    expect(d.things.moves.inSource(0).reduce((n, s) => n + s.n, 0)).toBe(before + 1);
    d.things.stop();
    does(d, 'cabin');
    d.play(6);
    expect(d.things.open()?.containers.map((c) => c.piece)).toEqual(['glove', 'seats']);
  });
});

describe('the turned', () => {
  test('one before a car at speed is put down, at a cost to the car, and none is ever in it', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const r = roadIn(d);
    const [c, s] = [Math.cos(r.turn), Math.sin(r.turn)];
    const v = d.sit('saloon', r);
    d.scene.crowd.bring([26, 30, 34].map((far, n) => strayAt(n, { x: r.x + c * far, z: r.z + s * far, level: 0 })));
    d.play(6, { wheel: 0, pedal: 1 });
    expect(d.scene.crowd.dead.lying.length).toBeGreaterThanOrEqual(2);
    expect(d.fleet.stateOf(v).engine).toBeLessThan(1);
    expect(d.fleet.stateOf(v).engine).toBeGreaterThan(0.8);
  });

  test('off a bicycle one goes down when one is hit', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const r = roadIn(d);
    d.sit('bicycle', r);
    // Three abreast, so that there is no way between them.
    d.scene.crowd.bring([-0.9, 0, 0.9].map((off, n) => strayAt(n, { x: r.x + Math.cos(r.turn) * 18 - Math.sin(r.turn) * off, z: r.z + Math.sin(r.turn) * 18 + Math.cos(r.turn) * off, level: 0 })));
    d.play(7, { wheel: 0, pedal: 1 });
    expect(d.motoring.aboard()).toBeNull();
    expect(d.thrown).toBe(1);
  });

  test('they come to a car that stands with somebody in it and beat a window in, and only then lay hands on them', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const r = roadIn(d);
    const v = d.sit('saloon', r);
    d.scene.crowd.bring([[7, 1], [7, -1], [8, 0], [-7, 1]].map(([a, b], n) => strayAt(n, { x: r.x + (a as number), z: r.z + (b as number), level: 0 })));
    let held = 0;
    let first = 0;
    d.play(70, undefined, () => {
      if (d.scene.crowd.holding.length > 0) held++;
      if (held === 1 && first === 0) first = d.fleet.stateOf(v).glass;
    });
    expect(d.fleet.stateOf(v).glass & 2).toBe(2);
    expect(held).toBeGreaterThan(0);
    expect(first & 2).toBe(2);
    expect(WINDOWS.blows).toBeGreaterThan(10);
    // Whoever drives off is out of their hands.
    d.play(4, { wheel: 0, pedal: 1 });
    expect(d.scene.crowd.holding).toHaveLength(0);
  });

  test('nobody is hunted who sleeps in a shut car with nobody about, and it counts as closed', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    d.sit('van', roadIn(d), false);
    expect(d.living.closed()).toBe(true);
    does(d, 'rest');
    expect(d.living.posture()?.how).toBe('sit');
    d.living.sleep(true);
    expect(d.living.sleeping()?.closed).toBe(true);
    d.fleet.change(d.motoring.aboard() as Vehicle, { glass: 2 });
    expect(d.living.closed()).toBe(false);
  });
});

describe('the save', () => {
  test('whoever sat in a car sits in it again, with its engine off', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = d.sit('van', roadIn(d));
    d.play(5, { wheel: 0.1, pedal: 1 });
    const kept = JSON.parse(JSON.stringify(d.motoring.kept()));
    expect(kept.aboard).toBe(v.id);
    const again = driveIn('levittown', { x: 0, z: 0 }, {}, kept);
    expect(again.motoring.aboard()?.id).toBe(v.id);
    expect(again.motoring.runs()).toBe(false);
    expect(again.walk.at().x).toBeCloseTo(d.walk.at().x, 0);
    expect(again.motoring.getOut()).toBe(true);
  });
});

describe('car parks below ground', () => {
  for (const name of ['sapporo-station', 'harvard-yard', 'bowdoin-square', 'toa-payoh'] as const) {
    test(`one drives in by the ramp of ${name}, down to the deck, and out again backwards`, () => {
      const door = cityOf(name).doors.find((o) => o.kind === 'ramp') as Door;
      const from = { x: door.x + door.nx * 5, z: door.z + door.nz * 5, turn: Math.atan2(-door.nz, -door.nx) };
      const d = driveIn(name, { x: from.x, z: from.z });
      const v = d.sit('hatchback', from);
      let least = 0;
      // Slowly, by eye: so far in that all of it is on the slope or below.
      for (let i = 0; i < 40 && (d.motoring.motion()?.high ?? 0) > -1.8; i++) {
        const { speed } = d.motoring.motion() as { speed: number };
        d.play(0.5, { wheel: 0, pedal: speed < 2.5 ? 0.6 : speed > 3.5 ? -0.3 : 0 });
        least = Math.min(least, d.motoring.motion()?.high ?? 0);
      }
      expect(least).toBeLessThan(-1.7);
      expect(d.walk.at().inside).toMatchObject({ building: door.building, floor: -1 });
      expect(d.motoring.motion()?.at.inside).toMatchObject({ building: door.building, floor: -1 });
      expect(d.health).toBe(0);
      for (let i = 0; i < 60 && d.motoring.motion()?.at.inside; i++) d.play(0.5, { wheel: 0, pedal: (d.motoring.motion()?.speed ?? 0) > -2.5 ? -0.7 : 0 });
      expect(d.motoring.motion()?.at.inside ?? null).toBeNull();
      expect(Math.abs(d.motoring.motion()?.high ?? 9)).toBeLessThan(0.3);
      expect(d.motoring.aboard()).toBe(v);
    });
  }
});

describe('beside what was built to climb by', () => {
  test('a ladder that stands in a road stops a car, and one further along the kerb does not', () => {
    const run = (off: number): number => {
      const d = driveIn('levittown', { x: 0, z: 0 });
      const r = roadIn(d);
      const [c, s] = [Math.cos(r.turn), Math.sin(r.turn)];
      d.feet.push({ x: r.x + c * 9 - s * off, z: r.z + s * 9 + c * off });
      d.sit('saloon', r);
      d.play(4, { wheel: 0, pedal: 0.5 });
      const at = d.motoring.motion()?.at ?? r;
      return Math.hypot(at.x - r.x, at.z - r.z);
    };
    expect(run(0)).toBeLessThan(8);
    expect(run(3)).toBeGreaterThan(9);
  });

  test('nobody gets into a car from a roof or a ladder', () => {
    const d = driveIn('levittown', { x: 0, z: 0 });
    const v = parked(d);
    at(d, v);
    expect(d.motoring.before()).toBe(v);
    const here = d.walk.at();
    d.walk.put({ ...here, air: { roof: { building: 0, solid: 0, y: 3 } } });
    d.motoring.step(1 / 30, { wheel: 0, pedal: 0 });
    expect(d.motoring.before()).toBeNull();
    expect(d.motoring.nearest(5)).toBeNull();
    d.motoring.go(v, false);
    expect(d.motoring.before() ?? d.motoring.aboard()).toBeNull();
  });
});
