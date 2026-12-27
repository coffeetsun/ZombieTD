import { expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { at as inCore, type Core, isEscalator, longOf } from '../../../../src/sim/building/cores.ts';
import type { Frame } from '../../../../src/sim/building/frame.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import type { Body } from '../../../../src/sim/zombie/body.ts';
import { DoorStates, type HungDoor } from '../../../../src/sim/building/shutting.ts';
import { hungOn } from '../../../../src/sim/building/trainDoors.ts';
import { carAt, type Train, trainsAt } from '../../../../src/sim/city/trains.ts';
import { isFree } from '../../../../src/sim/city/walk.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import type { Stray } from '../../../../src/sim/zombie/crowd.ts';
import { hallOf, stationsOf } from '../../../helpers/boarding.ts';
import { sceneAt, type Scene, strayAt } from '../../../helpers/crowd.ts';

/** One that is after somebody whom it saw there a moment ago. */
const after = (n: number, at: Spot, spot: Spot): Stray => ({ ...strayAt(n, at), state: 'hunting', after: spot, knew: 0 });
const far = (scene: Scene, to: Spot): number => Math.min(Infinity, ...scene.crowd.bodies.map((b) => (b.at.level === to.level && b.at.inside?.building === to.inside?.building && b.at.inside?.floor === to.inside?.floor && !b.climb ? Math.hypot(b.at.x - to.x, b.at.z - to.z) : Infinity)));

test.each([['jurong-east', false], ['sapporo-station', false], ['sapporo-station', true]] as const)('%s: one that hunts comes up out of the hall onto the platform (escalator: %s)', (name, moving) => {
  const { wells, hall, platform } = hallOf(name);
  const well = wells.find((c) => isEscalator(c) === moving) as Core;
  const person = platform(well, 4);
  const scene = sceneAt(name, person, { empty: true, strays: [after(0, hall(well, 3), person)] });
  expect(scene.crowd.bodies.length).toBe(1);
  scene.play(100);
  expect(scene.crowd.bodies.length).toBe(1);
  expect(scene.crowd.bodies[0]?.state).toBe('hunting');
  expect(far(scene, person)).toBeLessThan(1.1);
}, 60_000);

test.each(['jurong-east', 'sapporo-station'] as const)('%s: one that hunts comes down from the platform into the hall', (name) => {
  const { wells, hall, platform } = hallOf(name);
  const well = wells.find((c) => !isEscalator(c)) as Core;
  const person = hall(well, 3);
  const scene = sceneAt(name, person, { empty: true, strays: [after(0, platform(well, 3), person)] });
  expect(scene.crowd.bodies.length).toBe(1);
  scene.play(100);
  expect(scene.crowd.bodies[0]?.state).toBe('hunting');
  expect(far(scene, person)).toBeLessThan(1.1);
}, 60_000);

test('one in the street before a station goes in and up to somebody on its platform', () => {
  const { building, frame, wells, platform } = hallOf('sapporo-station');
  // The stair whose head is nearest to a door.
  const pairs = wells.filter((w) => w.from === 0).flatMap((w) => frame.doors.map((d) => ({ w, d, off: Math.hypot(d.x - platform(w, 2).x, d.z - platform(w, 2).z) })));
  const { w, d } = pairs.sort((a, b) => a.off - b.off)[0] as (typeof pairs)[number];
  const person = platform(w, 2);
  const scene = sceneAt('sapporo-station', person, { empty: true, strays: [after(0, { x: d.x + d.nx * 3, z: d.z + d.nz * 3, level: 0 }, person)] });
  expect(scene.crowd.bodies.length).toBe(1);
  // The doors of the hall stand open.
  for (const door of scene.insides.floors().flatMap((f) => f.doors)) if (door.outer !== null) scene.states.set(door, true);
  let wasInside = false;
  scene.play(220, () => (wasInside ||= scene.crowd.bodies[0]?.at.inside?.building === building));
  expect(wasInside).toBe(true);
  expect(far(scene, person)).toBeLessThan(1.1);
}, 60_000);

test('one that only heard something on the stairs comes off them and looks about, and does not go up and down', () => {
  const { building, wells, hall, platform } = hallOf('jurong-east');
  const well = wells.find((c) => !isEscalator(c)) as Core;
  const [x, z] = inCore(well, longOf(well) / 2, 0);
  const noise: Spot = { x, z, level: 0, inside: { building, floor: well.from, stair: { core: well.id, turn: 0, landing: false } } };
  // The person is around, and silent.
  const scene = sceneAt('jurong-east', { ...platform(well, 8) }, { empty: true, strays: [{ ...strayAt(0, hall(well, 3)), state: 'drawn', after: noise, knew: null }] });
  let turns = 0;
  let had = false;
  scene.play(120, () => {
    const on = scene.crowd.bodies[0]?.climb != null;
    if (on && !had) turns++;
    had = on;
  });
  expect(turns).toBe(1);
}, 60_000);

test('over a hall they see somebody on the same platform, though the walls of the hall lie below', () => {
  const { wells, platform } = hallOf('jurong-east');
  const well = wells.find((c) => !isEscalator(c)) as Core;
  const [a, b] = [platform(well, 3), platform(well, 9)];
  const scene = sceneAt('jurong-east', a, { empty: true, strays: [strayAt(0, b, a.x - b.x, a.z - b.z)] });
  scene.play(12);
  expect(scene.crowd.bodies[0]?.state).toBe('hunting');
  expect(far(scene, a)).toBeLessThan(1.1);
}, 60_000);

/** A car of a train in the open with its doors shut, somebody in it, and a spot on the platform before one of its doors. */
function aboard(name: Landmark): { door: HungDoor; within: Spot; before(off: number, aside?: number): Spot; doors: readonly HungDoor[]; train: Train } {
  const { place, boarding, insides } = stationsOf(name);
  for (const train of trainsAt(place, boarding)) {
    const doors = hungOn(train, 'none');
    for (const door of doors) {
      const spot = (off: number, aside = 0): Spot => ({ x: door.x + door.nx * off - door.nz * aside, z: door.z + door.nz * off + door.nx * aside, level: 1 });
      if ([-1, 1, 1.8, 2.4].every((off) => isFree(insides.outside, spot(off).x, spot(off).z, 0.3, 1))) return { door, within: spot(-1), before: spot, doors, train };
    }
  }
  throw new Error('no such door');
}

test.each(['jurong-east', 'digbeth'] as const)('%s: the shut doors of a train in the open hold them out, and once they give or stand open they come in', (name) => {
  const { door, within, before, doors, train } = aboard(name);
  const inCars = (at: Spot): boolean => carAt(train, at.x, at.z) !== null;
  const states = new DoorStates();
  const scene = sceneAt(name, within, { empty: true, states, strays: [after(0, before(1.8), within), after(1, before(2.4, 0.6), within)] });
  scene.play(20);
  // They see somebody through the glass, and beat on it.
  expect(scene.crowd.bodies.map((b) => b.state)).toContain('beating');
  expect(scene.crowd.bodies.some((b) => inCars(b.at) && Math.hypot(b.at.x - within.x, b.at.z - within.z) < 0.8)).toBe(false);
  expect(Math.max(...doors.map((d) => states.wear(d)))).toBeGreaterThan(0.05);
  expect(scene.crowd.isAtHand(scene.crowd.bodies[0] as Body, 1.6)).toBe(false);
  // One alone needs four minutes for a door.
  scene.play(290);
  expect(doors.some((d) => states.isBroken(d))).toBe(true);
  expect(scene.crowd.bodies.filter((b) => inCars(b.at)).length).toBeGreaterThan(0);
  expect(far(scene, within)).toBeLessThan(1.1);

  const open = new DoorStates();
  open.set(door, true);
  const other = sceneAt(name, within, { empty: true, states: open, strays: [after(0, before(1.8), within)] });
  other.play(8);
  expect(far(other, within)).toBeLessThan(1.1);
}, 60_000);

test('one that is shut into a train stays there, and what they did to its doors is kept', () => {
  const { within, before, doors, train, door } = aboard('jurong-east');
  const states = new DoorStates();
  const scene = sceneAt('jurong-east', before(2.4), { empty: true, states, strays: [after(0, within, before(2.4))] });
  scene.play(20);
  const b = scene.crowd.bodies[0] as Body;
  expect([b.state, carAt(train, b.at.x, b.at.z) !== null]).toEqual(['beating', true]);
  expect(Object.keys(states.kept()).every((name) => doors.some((d) => d.name === name))).toBe(true);
  states.set(door, true);
  scene.play(12);
  expect(far(scene, before(2.4))).toBeLessThan(1.1);
}, 60_000);

test('below ground they come down from the hall to the platform, and up again', () => {
  const { insides } = stationsOf('bowdoin-square');
  const building = 150;
  const frame = runAll(insides.houseSteps(building))?.frame as Frame;
  const { metro } = frame;
  if (!metro) throw new Error('no platform below it');
  const core = frame.cores.find((c) => c.from === metro.floor && !isEscalator(c)) as Core;
  const spot = (floor: number, u: number): Spot => {
    const [x, z] = inCore(core, u, 0);
    return { x, z, level: 0, inside: { building, floor, stair: null } };
  };
  const [low, high] = [spot(metro.floor, -2.5), spot(metro.hall, longOf(core) + 2.5)];
  for (const [from, to] of [[high, low], [low, high]] as const) {
    const scene = sceneAt('bowdoin-square', to, { empty: true, strays: [after(0, from, to)] });
    expect(scene.crowd.bodies.length).toBe(1);
    scene.play(100);
    expect([scene.crowd.bodies[0]?.at.inside?.floor, scene.crowd.bodies[0]?.state]).toEqual([to.inside?.floor, 'hunting']);
    expect(far(scene, to)).toBeLessThan(1.1);
  }
}, 60_000);


test('whoever opens the game again on a platform, away from its stairs, is found by one in the hall', () => {
  const { wells, hall, platform } = hallOf('jurong-east');
  const well = wells.find((c) => !isEscalator(c)) as Core;
  const person = platform(well, 17);
  // Nobody came up through the hall: it is made because its stairs lead here.
  const scene = sceneAt('jurong-east', person, { empty: true, strays: [after(0, hall(well, 3), person)] });
  // It is there for them, and not drawn: nobody sees into it from here.
  expect([scene.insides.floors().length > 0, scene.insides.seenFrom(person).length, scene.insides.seenFrom(platform(well, 3)).length]).toEqual([true, 0, 1]);
  expect(scene.crowd.bodies.length).toBe(1);
  scene.play(140);
  expect(far(scene, person)).toBeLessThan(1.1);
}, 60_000);

test('one on a platform does not wait at the head of a stair whose hall is not there', () => {
  const { insides } = stationsOf('jurong-east');
  const { wells, platform } = hallOf('jurong-east');
  const well = wells.find((c) => !isEscalator(c)) as Core;
  const from = platform(well, 6);
  // Somebody in the street, with no hall near enough to be there.
  let street: Spot | null = null;
  for (let r = 20; r < 45 && !street; r += 2) for (let a = 0; a < 6.28 && !street; a += 0.2) {
    const s: Spot = { x: from.x + Math.cos(a) * r, z: from.z + Math.sin(a) * r, level: 0 };
    if (isFree(insides.outside, s.x, s.z, 0.4) && insides.under(s.x, s.z) === null && insides.doorsNear(s.x, s.z, 14).length === 0) street = s;
  }
  if (!street) throw new Error('no such spot');
  const scene = sceneAt('jurong-east', street, { empty: true, strays: [after(0, from, street)] });
  expect(scene.insides.floors().some((f) => f.building === hallOf('jurong-east').building)).toBe(false);
  let at = 0;
  const [hx, hz] = inCore(well, longOf(well) - well.land / 2, 0);
  scene.play(60, () => {
    const b = scene.crowd.bodies[0];
    if ((b?.state === 'hunting' || b?.state === 'drawn') && b.at.level === 1 && Math.hypot(b.at.x - hx, b.at.z - hz) < 1) at += 1 / 60;
  });
  expect(at).toBeLessThan(3);
}, 60_000);

test.each(['jurong-east', 'digbeth'] as const)('%s: nobody reaches through the side of a train, only through a door that stands open', (name) => {
  const { door, within, before, train } = aboard(name);
  const states = new DoorStates();
  states.set(door, false);
  const scene = sceneAt(name, within, { empty: true, states, strays: [after(0, before(0.6), within)] });
  const b = scene.crowd.bodies[0] as Body;
  let through = 0;
  let pairs = 0;
  for (const aside of [-2, -1.6, -1.2, -0.9, 0, 0.9, 1.2, 1.6, 2]) for (const slip of [-0.4, 0, 0.4]) {
    const [inner, outer] = [before(-0.6, aside), before(0.6, aside + slip)];
    if (carAt(train, inner.x, inner.z) === null || carAt(train, outer.x, outer.z) !== null) continue;
    pairs++;
    scene.crowd.step(0, { at: inner, speed: 0, crouched: false });
    b.at = { ...outer };
    if (scene.crowd.isAtHand(b, 1.6)) through++;
  }
  expect(pairs).toBeGreaterThan(15);
  expect(through).toBe(0);
  states.set(door, true);
  scene.crowd.step(0, { at: before(-0.6), speed: 0, crouched: false });
  b.at = before(0.6);
  expect(scene.crowd.isAtHand(b, 1.6)).toBe(true);
}, 60_000);
