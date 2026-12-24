import { expect, test } from 'vitest';
import { deckLines, piersOf } from '../../../../src/sim/city/bridges.ts';
import { heightAt, type Spot } from '../../../../src/sim/city/levels.ts';
import { regionsOf } from '../../../../src/sim/city/regions.ts';
import { buildWalkMap, isFree, move, type WalkMap } from '../../../../src/sim/city/walk.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

const R = 0.3;
const walk = (map: WalkMap, from: Spot, dx: number, dz: number): Spot[] => {
  const all = [from];
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.06);
  for (let i = 0; i < steps; i++) all.push(move(map, all.at(-1) as Spot, dx / steps, dz / steps, R));
  return all;
};
const end = (all: Spot[]): Spot => all.at(-1) as Spot;
/** A bridge of 160 m from west to east: ramps of 40 m and a deck 5 m up. */
const bridge = street([-80, 0, 80, 0], { level: 'bridge', width: 6 });

test('walking straight onto a bridge goes up it, over it, and down again', () => {
  const map = buildWalkMap(town({ radius: 120, streets: [bridge] }));
  const all = walk(map, { x: -95, z: 0, level: 0 }, 190, 0);
  expect(end(all).x).toBeGreaterThan(94);
  expect(end(all).level).toBe(0);
  const heights = all.map((s) => heightAt(map, s));
  expect(Math.max(...heights)).toBeCloseTo(5, 1);
  expect(heightAt(map, { x: -60, z: 0, level: 1 })).toBeCloseTo(2.5, 1);
  // Feet never jump.
  heights.slice(1).forEach((h, i) => expect(Math.abs(h - (heights[i] as number))).toBeLessThan(0.06));
});

test('a person beside a bridge passes under it, but not through a ramp', () => {
  const map = buildWalkMap(town({ radius: 120, streets: [bridge] }));
  const under = walk(map, { x: 0, z: -20, level: 0 }, 0, 40);
  expect(end(under).z).toBeGreaterThan(19.9);
  expect(under.every((s) => s.level === 0 && heightAt(map, s) === 0)).toBe(true);
  expect(end(walk(map, { x: -70, z: -20, level: 0 }, 0, 40)).z).toBeLessThan(-3);
});

test('what a bridge stands on is in the way', () => {
  const map = buildWalkMap(town({ radius: 120, streets: [bridge] }));
  const pier = piersOf(deckLines(town({ radius: 120, streets: [bridge] }))[0]?.line ?? []).find((p) => Math.abs(p.x) < 25);
  if (!pier) throw new Error('no pier');
  expect(isFree(map, pier.x, pier.z, R)).toBe(false);
  expect(isFree(map, pier.x, pier.z, R, 1)).toBe(true);
});

test('nobody walks off the side of a deck, and one deck leads to another', () => {
  const map = buildWalkMap(town({ radius: 120, streets: [bridge, street([0, 0, 0, 80], { level: 'bridge', width: 4 })] }));
  const pushed = end(walk(map, { x: 20, z: 0, level: 1 }, 0, 20));
  expect(pushed.level).toBe(1);
  expect(pushed.z).toBeLessThan(3);
  const turned = walk(map, { x: 0, z: 0, level: 1 }, 0, 90);
  expect(end(turned).z).toBeGreaterThan(88);
  expect(end(turned).level).toBe(0);
});

test('water under a deck is water', () => {
  const map = buildWalkMap(town({ radius: 120, streets: [bridge], ground: [{ rings: [square(-60, -120, 120, 240)], cls: 'water' }] }));
  expect(isFree(map, 0, 0, R)).toBe(false);
  expect(isFree(map, 0, 0, R, 1)).toBe(true);
  // Both banks are one place because of the bridge.
  const { inLargest } = regionsOf(map);
  expect(inLargest(-90, 0) && inLargest(90, 0) && inLargest(0, 0, 1)).toBe(true);
});

test('a street under a very low bridge still goes through', () => {
  const map = buildWalkMap(town({ radius: 60, streets: [street([-6, 0, 6, 0], { level: 'bridge', width: 4 }), street([0, -50, 0, 50], { width: 4 })] }));
  expect(end(walk(map, { x: 0, z: -20, level: 0 }, 0, 40)).z).toBeGreaterThan(19.5);
});

test('a building over the deck stands in its way, and a low one under it does not', () => {
  const over = (height: number): number => end(walk(buildWalkMap(town({ radius: 120, streets: [bridge], buildings: [solid('a', [square(-5, -10, 10, 20)], height)] })), { x: -95, z: 0, level: 0 }, 190, 0)).x;
  expect(over(20)).toBeLessThan(-5);
  expect(over(4)).toBeGreaterThan(94);
});
