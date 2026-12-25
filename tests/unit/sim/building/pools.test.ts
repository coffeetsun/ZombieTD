import { expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { contains } from '../../../../src/core/poly.ts';
import type { FloorPlan, Room } from '../../../../src/sim/building/plan.ts';
import { poolAt, type Pools, poolsOf } from '../../../../src/sim/building/pools.ts';
import { square } from '../../../helpers/places.ts';

const room = (id: number, ring: number[], area: number): Room => ({ id, use: 'grocery', ring, holes: [], area, core: null });
const plan = (...rooms: Room[]): FloorPlan => ({ building: 0, floor: 0, rule: 'shops', version: 1, rooms, walls: [], doors: [], stairs: [], fellBack: false });
const hall = room(0, square(0, 0, 40, 20), 800);
const small = room(1, square(40, 0, 10, 20), 200);

test('a hall is lit in pools under its lamps, and dim between them', () => {
  const pools = runAll(poolsOf(plan(hall, small), [0.3, 0.5])) as Pools;
  const seen: number[] = [];
  for (let x = 0.5; x < 40; x += 0.5) for (let z = 0.5; z < 20; z += 0.5) seen.push((poolAt(pools, x, z) as { level: number }).level);
  expect(Math.max(...seen)).toBeGreaterThan(0.95);
  expect(Math.min(...seen)).toBeLessThan(0.15);
  expect(seen.filter((v) => v > 0.5).length / seen.length).toBeGreaterThan(0.3);
  expect(seen.filter((v) => v > 0.5).length / seen.length).toBeLessThan(0.8);
  // When its lamps are lit goes with it.
  expect(poolAt(pools, 20, 10)?.lamp).toBeCloseTo(0.3, 1);
});

test('rooms that are no halls are lit as they were', () => {
  const pools = runAll(poolsOf(plan(hall, small), [0.3, 0.5])) as Pools;
  for (const [x, z] of [[41, 10], [45, 3], [49, 19], [-2, 10]] as const) expect(poolAt(pools, x, z)).toBeNull();
  expect(runAll(poolsOf(plan(small), [0.5]))).toBeNull();
});

test('a hall that lies slantwise has its lamps along its own walls, all of them inside', () => {
  const turn = (x: number, z: number): [number, number] => [x * 0.8 - z * 0.6, x * 0.6 + z * 0.8];
  const ring = [turn(0, 0), turn(40, 0), turn(40, 20), turn(0, 20)].flat();
  const pools = runAll(poolsOf(plan(room(0, ring, 800)), [0.3])) as Pools;
  let [inside, bright] = [0, 0];
  for (let u = 1; u < 40; u++) for (let v = 1; v < 20; v++) {
    const at = poolAt(pools, ...turn(u, v));
    if (at) inside++;
    if (at && at.level > 0.9) bright++;
  }
  expect(inside).toBeGreaterThan(39 * 19 * 0.98);
  expect(bright).toBeGreaterThan(20);
  for (let x = -14; x < 34; x += 1.3) for (let z = -2; z < 42; z += 1.3) if (!contains([ring], x, z) && poolAt(pools, x, z)) expect(Math.min(...[0.3, -0.3].flatMap((d) => [contains([ring], x + d, z), contains([ring], x, z + d)].map((v) => (v ? 0 : 1))))).toBe(0);
});
