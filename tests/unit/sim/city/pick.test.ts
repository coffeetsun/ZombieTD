import { expect, test } from 'vitest';
import { doorFor, pick } from '../../../../src/sim/city/pick.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

const place = town({
  radius: 150,
  buildings: [solid('low', [square(-10, 10, 20)], 9, { kind: 'mall' }), solid('far', [square(-10, 50, 20)], 30)],
  streets: [street([-140, 0, 140, 0]), street([60, -100, 60, 100], { level: 'bridge', width: 8 })],
});
const { map, doors } = propsAndMap(place, 1);
const eye = { x: 0, y: 40, z: -40 };
/** A line from the eye through a spot. */
const through = (x: number, y: number, z: number, from = eye) => ({ from, to: { x, y, z } });
const whole = (): number => 1e5;

test('the ground is hit where it is seen', () => {
  expect(pick(place, map, through(5, 0, -10), whole)).toMatchObject({ x: 5, z: -10, level: 0, building: null });
});

test('a wall and a roof belong to their building, and the nearer one is hit', () => {
  const wall = pick(place, map, through(3, 5, 10), whole);
  expect(wall.building).toBe(0);
  expect(wall.z).toBeCloseTo(10, 3);
  expect(pick(place, map, through(3, 9, 20), whole).building).toBe(0);
  expect(pick(place, map, through(3, 25, 50), whole).building).toBe(1);
});

test('through a building that is cut down one sees the ground behind it', () => {
  const behind = through(3, 0, 45, { x: 3, y: 12, z: -20 });
  expect(pick(place, map, behind, whole).building).toBe(0);
  expect(pick(place, map, behind, (n) => (n === 0 ? 1 : 1e5))).toMatchObject({ building: null, x: 3, z: 45 });
  // Its floor is still its own.
  expect(pick(place, map, through(3, 0, 20), () => 1).building).toBe(0);
});

test('a deck is hit before the ground under it', () => {
  const hit = pick(place, map, through(60, 5, 0, { x: 30, y: 30, z: 0 }), whole);
  expect(hit.level).toBe(1);
  expect(hit.x).toBeCloseTo(60, 0);
});

test('into the sky is far off that way', () => {
  const hit = pick(place, map, through(100, 60, -40, eye), whole);
  expect(hit.building).toBeNull();
  expect(hit.x).toBeGreaterThan(150);
});

test('near by it is the door nearest to the person, far off the main one, and a door that is tapped is that door', () => {
  const own = doors.filter((d) => d.building === 0);
  const [main, back] = [own.find((d) => d.kind === 'main'), own.find((d) => d.kind === 'back')];
  if (!main || !back) throw new Error('doors are missing');
  const beside = { x: back.x + back.nx * 5, z: back.z + back.nz * 5 };
  expect(doorFor(doors, 0, { x: 0, z: 20 }, beside)).toEqual(back);
  expect(doorFor(doors, 0, { x: 0, z: 20 }, { x: back.x + back.nx * 80, z: back.z + back.nz * 80 })).toEqual(main);
  expect(doorFor(doors, 0, { x: main.x, z: main.z }, beside)).toEqual(main);
});
