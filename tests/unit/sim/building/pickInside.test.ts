import { expect, test } from 'vitest';
import { at, type Core, longOf } from '../../../../src/sim/building/cores.ts';
import { frameOf } from '../../../../src/sim/building/frame.ts';
import { House } from '../../../../src/sim/building/house.ts';
import { inLift, pickInside } from '../../../../src/sim/building/pickInside.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

const place = town({ radius: 120, buildings: [solid('a', [square(0, 0, 26, 18)], 18, { kind: 'flats' })], streets: [street([-100, -8, 100, -8])] });
const { doors } = propsAndMap(place, 1);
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

test('a lift is hit in it and at its door, and a door to the street leads out', () => {
  const [x, z] = inLift(core);
  expect(pickInside(house, 1, onto(x, 3.05, z))).toMatchObject({ kind: 'lift' });
  const door = doors[0];
  if (!door) throw new Error('no door');
  const from = { x: door.x - door.nx * 6, y: 4, z: door.z - door.nz * 6 };
  expect(pickInside(house, 0, { from, to: { x: door.x, y: 1, z: door.z } })).toMatchObject({ kind: 'door', door });
});
