import { expect, test } from 'vitest';
import { besideDoor, inDoorway, isPushed } from '../../../../src/sim/building/passing.ts';

/** A door 0.9 m wide between a room north of it and one south of it. */
const door = { x: 0, z: 0, nx: 0, nz: 1, width: 0.9 };

test('whoever walks at a door pushes it open right before they are through, from both sides', () => {
  const going = (z: number, hz: number, speed = 1.4, x = 0, hx = 0): boolean => isPushed(door, { x, z, hx, hz, speed });
  expect(going(-0.5, 1)).toBe(true);
  expect(going(0.5, -1)).toBe(true);
  // Not yet, not going away from it, and not standing.
  expect(going(-2, 1)).toBe(false);
  expect(going(-0.5, -1)).toBe(false);
  expect(going(-0.5, 1, 0)).toBe(false);
  // Somebody who runs has less time.
  expect(going(-1.2, 1)).toBe(false);
  expect(going(-1.2, 1, 3.6)).toBe(true);
  // Whoever stands in it opens it whatever they do.
  expect(going(0.05, -1, 0.4)).toBe(true);
});

test('nobody pushes a door that they go past, or the wall beside it', () => {
  // Along a corridor, a little toward the wall.
  expect(isPushed(door, { x: -0.6, z: -0.6, hx: 0.99, hz: 0.12, speed: 1.4 })).toBe(false);
  // Straight at the wall a metre beside it.
  expect(isPushed(door, { x: 1.3, z: -0.4, hx: 0, hz: 1, speed: 1.4 })).toBe(false);
});

test('the door beside somebody is the nearest within reach, and one in a doorway is told', () => {
  const doors = [door, { ...door, x: 3 }];
  expect(besideDoor(doors, { x: 0.4, z: 0.9 })).toBe(doors[0]);
  expect(besideDoor(doors, { x: 2.6, z: -1 })).toBe(doors[1]);
  expect(besideDoor(doors, { x: 0, z: 2.4 })).toBeNull();
  // Along the wall as far as beside it, reckoned from its edge.
  expect(besideDoor([{ ...door, width: 4 }], { x: 2.5, z: 0.8 })).not.toBeNull();
  expect([inDoorway(door, 0.2, 0.1), inDoorway(door, 0.2, 0.7), inDoorway(door, 1.2, 0.1)]).toEqual([true, false, false]);
});
