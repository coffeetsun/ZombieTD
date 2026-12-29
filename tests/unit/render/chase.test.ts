import { expect, test } from 'vitest';
import { CHASE } from '../../../src/content/vehicles.ts';
import { behind, createChase } from '../../../src/render/chase.ts';
import { DEFAULT_ORBIT, type Orbit } from '../../../src/render/orbit.ts';

const start = (yaw: number, distance = 14): Orbit => ({ ...DEFAULT_ORBIT, yaw, distance });
const off = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const goes = (chase: ReturnType<typeof createChase>, cam: Orbit, way: { x: number; z: number }, pace: number, seconds: number, dt = 1 / 60): Orbit => {
  let now = cam;
  for (let i = 0; i < Math.round(seconds / dt); i++) now = chase.step(now, way, pace, dt);
  return now;
};
const EAST = { x: 1, z: 0 };

test('it comes round behind what goes, by the shorter way, and goes further back the faster it is', () => {
  const chase = createChase();
  const cam = goes(chase, start(behind(EAST) + 2.5), EAST, 0.8, 8);
  expect(off(cam.yaw, behind(EAST))).toBeLessThan(0.1);
  expect(cam.distance).toBeGreaterThan(14 + CHASE.back[0]);
  expect(cam.distance).toBeLessThanOrEqual(14 + CHASE.back[1]);
});

test('it stays where it is while nothing moves', () => {
  expect(goes(createChase(), start(1), EAST, 0, 5)).toMatchObject({ yaw: 1, distance: 14 });
});

test('a finger that turned it is let be for a while, and one that zoomed has chosen another distance', () => {
  const chase = createChase();
  let cam = goes(chase, start(behind(EAST)), EAST, 0.8, 6);
  const far = cam.distance;
  cam = goes(chase, { ...cam, yaw: cam.yaw + 1, distance: far - 5 }, EAST, 0.8, CHASE.after * 0.8);
  expect(off(cam.yaw, behind(EAST))).toBeCloseTo(1, 1);
  expect(cam.distance).toBeCloseTo(far - 5, 0);
  cam = goes(chase, cam, EAST, 0.8, 8);
  expect(off(cam.yaw, behind(EAST))).toBeLessThan(0.1);
  // On their feet again it is as near as they had it.
  expect(chase.over(cam).distance).toBeCloseTo(9, 0);
});

test('it comes round as far in slow frames as in fast ones', () => {
  const [a, b] = [1 / 60, 1 / 20].map((dt) => goes(createChase(), start(behind(EAST) + 2), EAST, 0.5, 1, dt).yaw) as [number, number];
  expect(off(a, b)).toBeLessThan(0.05);
});
