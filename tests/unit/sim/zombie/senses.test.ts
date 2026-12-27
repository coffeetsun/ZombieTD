import { expect, test } from 'vitest';
import { NOISES } from '../../../../src/content/zombies.ts';
import { block, buildWalkMap, type WalkMap } from '../../../../src/sim/city/walk.ts';
import { type Air, carries, type Cover, isHeard, isSeen, notices, type Shown, sightOf } from '../../../../src/sim/zombie/senses.ts';
import { solid, square, town } from '../../../helpers/places.ts';

const DAY: Air = { night: 0, rain: 0 };
const NIGHT: Air = { night: 1, rain: 0 };
const RAIN: Air = { night: 0, rain: 1 };
const walker: Shown = { x: 0, z: 0, speed: 1.4, crouched: false, indoors: false };
/** One that looks toward the middle, from so many metres off. */
const off = (far: number, away = false) => ({ x: far, z: 0, hx: away ? 1 : -1, hz: 0 });

test('by day they see somebody walk at 25 m, at night and in rain at 8', () => {
  expect(notices(off(24), walker, DAY)).toBe(true);
  expect(notices(off(26), walker, DAY)).toBe(false);
  for (const air of [NIGHT, RAIN]) {
    expect(notices(off(7.5), walker, air)).toBe(true);
    expect(notices(off(8.5), walker, air)).toBe(false);
  }
});

test('whoever crouches gets much nearer, and nearer still behind their back', () => {
  const low = { ...walker, crouched: true, speed: 0.7 };
  expect(sightOf(low, DAY)).toBeLessThan(12);
  expect(notices(off(12), low, DAY)).toBe(false);
  expect(notices(off(9), low, DAY)).toBe(true);
  expect(notices(off(4, true), low, DAY)).toBe(false);
  expect(notices(off(1.5, true), low, DAY)).toBe(true);
  expect(notices(off(6, true), walker, DAY)).toBe(false);
  expect(sightOf({ ...walker, speed: 0 }, DAY)).toBeLessThan(sightOf(walker, DAY));
  expect(sightOf({ ...walker, speed: 3.6 }, DAY)).toBeGreaterThan(sightOf(walker, DAY));
});

test('nobody is seen through a house, and somebody who crouches not over a car', () => {
  const map: WalkMap = buildWalkMap(town({ buildings: [solid('b', [square(-5, -5, 10)])], radius: 60 }));
  block(map, { x: 0, z: 20, turn: 0, halfLong: 2.2, halfWide: 0.9, round: 0 });
  const cover: Cover = { map, high: (i) => (map.blocked[i] === 1 ? 2 : map.blocked[i] === 5 ? 1 : 0) };
  expect(isSeen(cover, { x: -15, z: 0 }, { x: 15, z: 0 }, false)).toBe(false);
  expect(isSeen(cover, { x: -15, z: 9 }, { x: 15, z: 9 }, true)).toBe(true);
  const [here, there] = [{ x: 0, z: 14 }, { x: 0, z: 26 }];
  expect(isSeen(cover, here, there, false)).toBe(true);
  expect(isSeen(cover, here, there, true)).toBe(false);
});

test('a run is heard at 9 m, half as far behind a wall, and a floor up half as far again', () => {
  const run = carries('run', DAY, false);
  expect(run).toBe(9);
  expect(isHeard(run, 8.5, false, 0)).toBe(true);
  expect(isHeard(run, 10, false, 0)).toBe(false);
  expect(isHeard(run, 4.8, true, 0)).toBe(false);
  expect(isHeard(run, 4.2, true, 0)).toBe(true);
  expect(isHeard(run, 4.2, true, 1)).toBe(false);
  expect(isHeard(run, 2.1, true, 1)).toBe(true);
  // Rain covers it out of doors, and is not heard in a room.
  expect(carries('run', RAIN, false)).toBeLessThan(4.2);
  expect(carries('run', RAIN, true)).toBe(9);
});

test('what the owner decided about noises', () => {
  // Running was 15 m until the owner tried it (27 Dec 2026).
  expect([NOISES.run, NOISES.force, NOISES.glass, NOISES.car, NOISES.shot]).toEqual([9, 40, 60, 100, 250]);
  expect(NOISES.walk).toBeLessThan(5);
  expect(NOISES.creep).toBeLessThan(NOISES.walk);
});
