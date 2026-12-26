import { expect, test } from 'vitest';
import { at, type Core, longOf } from '../../../../src/sim/building/cores.ts';
import { frameOf } from '../../../../src/sim/building/frame.ts';
import { House } from '../../../../src/sim/building/house.ts';
import { inLift, pickAlong, pickInside } from '../../../../src/sim/building/pickInside.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';
import { doorsOn } from '../../../helpers/city.ts';

const place = town({ radius: 120, buildings: [solid('a', [square(0, 0, 26, 18)], 18, { kind: 'flats' })], streets: [street([-100, -8, 100, -8])] });
const doors = doorsOn(place, 1);
const frame = frameOf(place, 0, 1, doors);
if (!frame) throw new Error('no frame');
const house = new House(frame, 1);
house.floor(0);
house.floor(1);
const [core] = frame.cores as [Core];
/** A line from right above a spot, a little aslant. */
const onto = (x: number, y: number, z: number) => ({ from: { x: x + 0.01, y: y + 30, z: z + 0.01 }, to: { x, y, z } });

test('the floor is hit where it is', () => {
  const meant = pickInside(house, 0, onto(3, 0.05, 15));
  expect(meant?.kind).toBe('floor');
  expect(meant).toMatchObject({ x: expect.closeTo(3, 1), z: expect.closeTo(15, 1) });
  expect(pickInside(house, 0, onto(-10, 0.05, 15))).toBeNull();
});

test('a flight of stairs is climbed, and the hole it comes up through leads down', () => {
  const [x, z] = at(core, core.land + core.run / 2, -core.lane / 2);
  expect(pickInside(house, 0, onto(x, 0.8, z))).toMatchObject({ kind: 'stair', up: true });
  const [hx, hz] = at(core, core.land + 0.3, core.lane / 2);
  // On floor 1 the way up covers one lane; the other lane's flight goes on over it, so the top storey shows the hole.
  house.floor(5);
  expect(pickInside(house, 5, onto(hx, 15.05, hz))).toMatchObject({ kind: 'stair', up: false });
  expect(longOf(core)).toBeGreaterThan(4);
});

test('a flight that is cut away for the camera is looked through', () => {
  const [x, z] = at(core, core.land + core.run / 2, core.lane / 2);
  // From straight above one meets the upper flight, a good way over the floor.
  const line = onto(x, 0.05, z);
  const whole = pickAlong(house, 0, line);
  const cut = pickAlong(house, 0, line, () => 1.1);
  expect(whole?.meant.kind).toBe('stair');
  expect((cut?.t ?? 0) - (whole?.t ?? 0)).toBeGreaterThan(0.5 / 30);
  // What is left of the lower one is still climbed.
  const [lx, lz] = at(core, core.land + 0.6, -core.lane / 2);
  expect(pickAlong(house, 0, onto(lx, 0.05, lz), () => 1.1)?.meant).toMatchObject({ kind: 'stair', up: true });
});

test('a lift is hit in it and at its door, and a door to the street leads out', () => {
  const [x, z] = inLift(core);
  expect(pickInside(house, 1, onto(x, 3.05, z))).toMatchObject({ kind: 'lift' });
  const door = doors[0];
  if (!door) throw new Error('no door');
  const from = { x: door.x - door.nx * 6, y: 4, z: door.z - door.nz * 6 };
  expect(pickInside(house, 0, { from, to: { x: door.x, y: 1, z: door.z } })).toMatchObject({ kind: 'door', door });
});

test('the leaf of a door is hit where it stands, no higher than it is cut, and a spot before it is the floor', () => {
  // Across the room at z = 14, from x = 3 to 4, and cut at 1 m.
  const leaf = { door: 7, ax: 3, az: 14, bx: 4, bz: 14, foot: 0, top: 1 };
  const to = (y: number, x = 3.5) => ({ from: { x, y: y + 6, z: 20 }, to: { x, y, z: 14 } });
  expect(pickInside(house, 0, to(0.6), [leaf])).toEqual({ kind: 'leaf', door: 7 });
  expect(pickInside(house, 0, to(1.4), [leaf])?.kind).toBe('floor');
  expect(pickInside(house, 0, to(0.6, 4.3), [leaf])?.kind).toBe('floor');
  // The floor before it is hit before the line would come to it.
  expect(pickInside(house, 0, onto(3.5, 0.05, 14.8), [leaf])?.kind).toBe('floor');
  // Edge on there is still something to hit: a finger is no needle.
  const edge = { ...leaf, ax: 3.5, bx: 3.5, az: 13.5, bz: 14.4 };
  expect(pickInside(house, 0, to(0.6, 3.55), [edge])).toEqual({ kind: 'leaf', door: 7 });
});
