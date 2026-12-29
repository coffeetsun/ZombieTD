import { expect, test } from 'vitest';
import { HOLDS } from '../../../src/content/holds.ts';
import { createDoorways, type DoorFloor, isUnhung } from '../../../src/game/doorways.ts';
import type { Door } from '../../../src/sim/building/doors.ts';
import { DoorStates, type HungDoor } from '../../../src/sim/building/shutting.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';

const hung = (door: number, x: number, more: Partial<HungDoor> = {}): HungDoor => ({ name: `a:1:${door}`, door, outer: null, kind: 'inner', x, z: 0, nx: 0, nz: 1, width: 0.9, found: false, ...more });
const at = (x: number, z: number, floor = 1): Spot => ({ x, z, level: 0, inside: { building: 0, floor, stair: null } });
function scene(floors: DoorFloor[], standing: { x: number; z: number }[] = []) {
  const states = new DoorStates();
  const heard: string[] = [];
  return { states, heard, ways: createDoorways({ floors: () => floors, states, noise: (kind) => void heard.push(kind), others: () => standing.map((s) => ({ at: at(s.x, s.z) })) }) };
}
const floor = (doors: HungDoor[], f = 1): DoorFloor => ({ building: 0, floor: f, doors });

test('a door that somebody walks through opens before them, is heard, and stays open behind them', () => {
  const [door, other] = [hung(0, 0), hung(1, 3)];
  const { states, heard, ways } = scene([floor([door, other])]);
  for (let z = -2; z < 2; z += 1.4 / 60) ways.step(at(0, z), { x: 0, z: 1 }, 1.4);
  expect([states.isOpen(door), states.isOpen(other)]).toEqual([true, false]);
  expect(heard).toEqual(['door']);
});

test('one can be pushed shut and opened again from beside it, but not with somebody in it, and never once it is broken', () => {
  const door = hung(0, 0);
  const { states, heard, ways } = scene([floor([door])]);
  expect(ways.beside(at(0, 1))).toEqual({ door, open: false, free: true, locked: false });
  expect(ways.beside(at(0, 3))).toBeNull();
  expect(ways.toggle(door, at(0, 1))).toBe(true);
  expect(ways.beside(at(0, 1))?.open).toBe(true);
  // They stand in it themselves.
  expect(ways.beside(at(0, 0.1))?.free).toBe(false);
  expect(ways.toggle(door, at(0, 0.1))).toBe(false);
  expect(ways.toggle(door, at(0, 1))).toBe(true);
  expect(heard).toEqual(['door', 'door']);
  for (let n = 0; n < HOLDS.inner.blows; n++) states.hit(door);
  expect(ways.beside(at(0, 1))).toBeNull();
  expect(ways.toggle(door, at(0, 1))).toBe(false);
});

test('whoever has shut a door and walks off does not push it open again while they turn round', () => {
  const door = hung(0, 0, { found: true, lock: 'home', inside: 1 });
  const { states, ways } = scene([floor([door])]);
  // Up to it, facing it, and shut and bolted.
  for (let z = 1.6; z > 0.8; z -= 0.05) ways.step(at(0.5, z), { x: 0, z: -1 }, 1.4);
  expect(ways.toggle(door, at(0.5, 0.8))).toBe(true);
  states.lock(door);
  // Off to the side and away: their feet go there before their eyes do.
  for (let i = 1; i <= 12; i++) {
    const turn = Math.min(1, i / 8) * Math.PI;
    ways.step(at(0.5 - i * 0.04, 0.8 + i * 0.03), { x: -Math.sin(turn), z: -Math.cos(turn) }, 1.5);
  }
  expect([states.isOpen(door), states.isLocked(door)]).toEqual([false, true]);
  // Who goes at it opens it.
  for (let z = 1.2; z > 0.3; z -= 0.05) ways.step(at(0, z), { x: 0, z: -1 }, 1.4);
  expect(states.isOpen(door)).toBe(true);
});

test('whoever goes in waits until the door is hung, also on the step before it, which belongs to the floor behind it', () => {
  const door = { building: 0, x: 0, z: 0, nx: 0, nz: -1, width: 0.9, kind: 'house', shop: null } as unknown as Door;
  const made: { building: number; floor: number }[] = [];
  const insides = { doorsNear: () => [door], house: () => ({ known: () => ({}) }), floors: () => made };
  const [street, step, within]: Spot[] = [{ x: 0, z: -0.8, level: 0 }, at(0, -0.6, 0), at(0, 0.4, 0)];
  expect(isUnhung(insides, street as Spot, within as Spot)).toBe(true);
  expect(isUnhung(insides, step as Spot, within as Spot)).toBe(true);
  // The plan was let go of while they were far off, but their way leads in there.
  expect(isUnhung({ ...insides, house: () => undefined }, step as Spot, within as Spot)).toBe(true);
  // Past it, on another floor and in another building nobody waits.
  expect(isUnhung(insides, step as Spot, at(0.6, -0.6, 0))).toBe(false);
  expect(isUnhung(insides, at(0, -0.6, 1), at(0, 0.4, 1))).toBe(false);
  expect(isUnhung(insides, { ...at(0, -0.6), inside: { building: 3, floor: 0, stair: null } }, within as Spot)).toBe(false);
  made.push({ building: 0, floor: 0 });
  expect(isUnhung(insides, step as Spot, within as Spot)).toBe(false);
});

test('one of them in a doorway keeps it open', () => {
  const door = hung(0, 0, { found: true });
  const { states, ways } = scene([floor([door])], [{ x: 0.2, z: 0.1 }]);
  expect(ways.beside(at(0, 1))).toMatchObject({ open: true, free: false });
  expect(ways.toggle(door, at(0, 1))).toBe(false);
  expect(states.isOpen(door)).toBe(true);
});

test('doors of other floors are out of reach, and from the street only those to the street are there', () => {
  const [street, inner] = [hung(0, 0, { outer: 0, kind: 'street', name: 'a:out:0' }), hung(1, 0.2)];
  const { ways } = scene([floor([street, inner], 0), floor([hung(5, 0)], 1)]);
  expect(ways.beside(at(0, 1, 2))).toBeNull();
  expect(ways.beside({ x: 0, z: 1, level: 0 })?.door).toBe(street);
  expect(ways.beside({ x: 0, z: 1, level: 1 })).toBeNull();
  expect(ways.beside({ x: 0, z: 1, level: 0, inside: { building: 0, floor: 0, stair: 1 } as never })).toBeNull();
});

test('whoever is told to see to a door does it when they stand beside it, and forgets it when they go elsewhere', () => {
  const door = hung(0, 0, { found: true });
  const { states, ways } = scene([floor([door])]);
  ways.want(door);
  ways.step(at(0, 4), { x: 0, z: -1 }, 1.4, true);
  expect(states.isOpen(door)).toBe(true);
  ways.step(at(0, 0.9), { x: 0, z: -1 }, 0, false);
  expect(states.isOpen(door)).toBe(false);
  ways.want(door);
  ways.step(at(0, 4), { x: 0, z: 1 }, 0, false);
  ways.step(at(0, 0.9), { x: 0, z: -1 }, 0, false);
  expect(states.isOpen(door)).toBe(false);
});

test('a locked door stops whoever comes from outside, and is told once they try it; from inside its bolt is turned by hand', () => {
  const door = hung(0, 0, { lock: 'home', locked: true, inside: 1 });
  const states = new DoorStates();
  const tried: HungDoor[] = [];
  const ways = createDoorways({ floors: () => [floor([door])], states, noise: () => undefined, others: () => [], locked: (d) => void tried.push(d) });
  expect(ways.stops(at(0, -0.6), at(0, -0.2))).toBe(door);
  // Not beside it, and not away from it.
  expect(ways.stops(at(0.9, -0.6), at(0.9, -0.2))).toBeNull();
  expect(ways.stops(at(0, -0.2), at(0, -0.6))).toBeNull();
  // At a run a step goes right over its line.
  expect(ways.stops(at(0, -0.5), at(0, 0.5))).toBe(door);
  for (let n = 0; n < 30; n++) ways.step(at(0, -0.4), { x: 0, z: 1 }, 1.4);
  expect(states.isOpen(door)).toBe(false);
  expect(ways.beside(at(0, -0.8))).toMatchObject({ open: false, locked: true });
  expect(ways.toggle(door, at(0, -0.8))).toBe(false);
  expect(tried).toEqual([door]);
  // From the other side.
  expect(ways.stops(at(0, 0.6), at(0, 0.2))).toBeNull();
  ways.step(at(0, 0.4), { x: 0, z: -1 }, 1.4);
  expect(states.isOpen(door)).toBe(true);
});

test('panes that nothing moves any more are pushed apart by hand, which takes a while and holds nobody for good', () => {
  const pane = hung(0, 0, { kind: 'slide' });
  const states = new DoorStates();
  let power = true;
  const ways = createDoorways({ floors: () => [floor([pane])], states, noise: () => undefined, others: () => [], power: () => power });
  power = false;
  let seconds = 0;
  for (; !states.isOpen(pane) && seconds < 10; seconds += 1 / 30) {
    ways.step(at(0, -0.4), { x: 0, z: 1 }, 0.3, true, 1 / 30);
    if (!states.isOpen(pane)) expect(ways.slows()).toBeLessThan(0.3);
  }
  expect(seconds).toBeGreaterThan(1.5);
  expect(seconds).toBeLessThan(4);
  expect(ways.slows()).toBe(1);
  // Those that slid by themselves stand shut once the power has gone.
  const other = hung(1, 5, { kind: 'slide', found: true });
  states.slides([other], false);
  expect(states.isOpen(other)).toBe(false);
});
