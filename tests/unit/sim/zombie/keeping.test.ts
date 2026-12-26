import { expect, test } from 'vitest';
import { APPEARS_INSIDE } from '../../../../src/content/zombies.ts';
import { contains } from '../../../../src/core/poly.ts';
import { freeIn } from '../../../../src/sim/building/floorWalk.ts';
import { homesOf } from '../../../../src/sim/building/home.ts';
import { DoorStates } from '../../../../src/sim/building/shutting.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { KnownHomes } from '../../../../src/sim/outbreak/homes.ts';
import { spreadUntil } from '../../../../src/sim/outbreak/spread.ts';
import type { Body } from '../../../../src/sim/zombie/crowd.ts';
import { type Scene, sceneAt, sceneIn, strayAt } from '../../../helpers/crowd.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

/** When a body may come out of a number, and when it goes back into one. */

const PLACE = town({ buildings: [solid('block', [square(-12, -7, 24, 14)], 12, { kind: 'flats' })], streets: [street([-60, 14, 60, 14])], radius: 160 });
const out = (x: number, z: number): Spot => ({ x, z, level: 0 });
const inside = (x: number, z: number, floor: number): Spot => ({ x, z, level: 0, inside: { building: 0, floor, stair: null } });
const nameOf = ({ origin }: Pick<Body, 'origin'>): string => `${origin.from}/${origin.nth}`;
const copy = <T>(of: T): T => JSON.parse(JSON.stringify(of));

/** A spot in the first flat of a floor, and how many of the turned are in that flat. */
function flatOn(floor: number): { room: Spot; within(scene: Scene): number } {
  const scene = sceneIn(PLACE, inside(0, 0, floor), { empty: true });
  const live = scene.insides.floors().find((f) => f.floor === floor);
  const map = scene.insides.house(0)?.mapOf({ building: 0, floor, stair: null });
  if (!live || !map) throw new Error('no such floor');
  const { plan } = live.mesh;
  const [home] = homesOf(plan, live.frame);
  const door = home?.door;
  if (!home || !door) throw new Error('no home');
  const side = home.rooms.includes(door.b) ? 1 : -1;
  const spot = freeIn(plan, map, { x: door.x + door.nx * side * -1.4, z: door.z + door.nz * side * -1.4 });
  const rings = home.rooms.map((r) => plan.rooms[r]?.ring as number[]);
  const isIn = ({ x, z }: { x: number; z: number }): boolean => rings.some((r) => contains([r], x, z));
  const room = isIn(spot) ? spot : freeIn(plan, map, { x: door.x + door.nx * side * 1.4, z: door.z + door.nz * side * 1.4 });
  if (!isIn(room)) throw new Error('not in the home');
  return { room: inside(room.x, room.z, floor), within: (s) => s.crowd.bodies.filter((b) => b.at.inside?.floor === floor && isIn(b.at)).length };
}

test('a home that the person went into gets nobody new by the counts: not as they wait there, not while they are away, not when the game is opened again', () => {
  const { room, within } = flatOn(2);
  // So many that every home of the house has somebody.
  const full = sceneIn(PLACE, out(0, 60), { empty: true, before: (s) => void (s.turned[0] = 90) });
  full.stand(room);
  expect(within(full)).toBeGreaterThan(0);

  const [states, homes] = [new DoorStates(), new KnownHomes()];
  const scene = sceneIn(PLACE, room, { empty: true, states, homes });
  scene.play(1);
  scene.spread.turned[0] = 90;
  scene.play(2);
  expect(within(scene)).toBe(0);
  const before = new Set(scene.crowd.bodies.filter((b) => b.at.inside?.floor === 2).map(nameOf));
  // It is kept and opened again.
  const again = sceneIn(PLACE, room, { empty: true, before: (s) => void (s.turned[0] = 90), states: new DoorStates(copy(states.kept())), homes: new KnownHomes(copy(homes.kept())), kept: { strays: scene.crowd.kept(), waiting: copy(scene.crowd.waiting()) } });
  again.play(1);
  expect(within(again)).toBe(0);
  // Nor does anybody stand in the corridor beside them who was not there.
  const near = again.crowd.bodies.filter((b) => b.at.inside?.floor === 2 && Math.hypot(b.at.x - room.x, b.at.z - room.z) < APPEARS_INSIDE - 1);
  expect(near.filter((b) => !before.has(nameOf(b))).map(nameOf)).toEqual([]);
  // They go out for a while, and there are others in the house when they come home.
  scene.stand(out(0, 120));
  scene.stand(room);
  scene.play(1);
  expect(within(scene)).toBe(0);
  expect(scene.crowd.bodies.length).toBeGreaterThan(5);
}, 30_000);

test('whoever was there when the person came in is still there when they come back', () => {
  const { room, within } = flatOn(2);
  const homes = new KnownHomes();
  const scene = sceneIn(PLACE, out(0, 60), { empty: true, before: (s) => void (s.turned[0] = 90), homes });
  scene.stand(room);
  const were = within(scene);
  expect(were).toBeGreaterThan(0);
  scene.stand(out(0, 120));
  scene.stand(room);
  expect(within(scene)).toBe(were);
});

test('those that a save remembers are in no count as well, wherever the game is opened', () => {
  const began = (s: Scene['spread']): void => spreadUntil(s, s.began + 6 * 60);
  const scene = sceneAt('shibuya-crossing', out(200, 100), { before: began });
  scene.crowd.noise('glass', out(200, 100), false);
  scene.play(20);
  const kept = scene.crowd.kept();
  expect(kept.length).toBeGreaterThan(20);
  // Opened again some way off, so that a part of them is not near.
  const again = sceneAt('shibuya-crossing', out(80, 40), { before: began, kept: { strays: kept } });
  for (const at of [out(80, 40), out(140, 70), out(200, 100), out(80, 40)]) {
    again.stand(at);
    const names = again.crowd.bodies.map(nameOf);
    expect(names.length - new Set(names).size).toBe(0);
    const all = again.crowd.kept().map(nameOf);
    expect(all.length - new Set(all).size).toBe(0);
  }
}, 30_000);

test('whoever never left their floor is a number again when the person is far, and no place in the save is taken for them', () => {
  const scene = sceneIn(PLACE, out(0, 60), { empty: true, before: (s) => void (s.turned[0] = 60) });
  scene.stand(inside(0, 0, 2));
  expect(scene.crowd.bodies.length).toBeGreaterThan(10);
  scene.stand(out(0, 150));
  expect(scene.crowd.bodies.length).toBe(0);
  expect(scene.crowd.kept()).toEqual([]);
});

test('those who beat on a door to the street are there from every side of it, also when nobody is near the house', () => {
  const states = new DoorStates();
  const lobby = sceneIn(PLACE, inside(0, 0, 0), { empty: true, states });
  const front = lobby.insides.floors().find((f) => f.floor === 0)?.doors.find((d) => d.kind === 'street' && d.nz > 0.9);
  if (!front) throw new Error('no door');
  const strays = [0, 1, 2].map((n) => strayAt(n, out(front.x - 0.7 + n * 0.7, front.z + 1.6), 0, -1));
  const behind = freeIn(lobby.insides.floors().find((f) => f.floor === 0)?.mesh.plan as never, lobby.insides.house(0)?.mapOf({ building: 0, floor: 0, stair: null }) as never, { x: front.x, z: front.z - 2 });
  const scene = sceneIn(PLACE, inside(behind.x, behind.z, 0), { empty: true, states, kept: { strays } });
  states.set(front, false);
  for (let n = 0; n < 3; n++) {
    scene.crowd.noise('run', scene.person.at, true);
    scene.play(3);
  }
  expect(scene.crowd.bodies.filter((b) => b.state === 'beating').length).toBeGreaterThan(1);
  // Out by the back, and round to where one sees them from the street.
  for (const far of [30, 20, 14, 10, 14, 24, 9]) {
    const to = out(front.x, front.z + far);
    scene.person = { ...scene.person, at: to };
    scene.insides.settle(to);
    scene.play(0.6);
    const there = scene.crowd.bodies.map((b) => Math.hypot(b.at.x - front.x, b.at.z - front.z));
    expect([far, there.length, there.every((d) => d < 2.5)]).toEqual([far, 3, true]);
  }
  // They have not forgotten it either.
  expect(scene.crowd.bodies.some((b) => b.state === 'beating')).toBe(true);
}, 30_000);
