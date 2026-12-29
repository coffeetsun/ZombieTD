import { expect, test } from 'vitest';
import { createWalk, FAR, RUN, WALK, type Walk } from '../../../src/game/walker.ts';
import { runAll } from '../../../src/core/steps.ts';
import { doorFinder, findPath } from '../../../src/sim/city/path.ts';
import { heightAt } from '../../../src/sim/city/levels.ts';
import { propsAndMap } from '../../../src/sim/city/props.ts';
import { buildWalkMap } from '../../../src/sim/city/walk.ts';
import { solid, square, street, town } from '../../helpers/places.ts';

const still = { dx: 0, dz: 0 };
const DT = 1 / 60;
const box = buildWalkMap(town({ radius: 120, buildings: [solid('a', [square(-10, -30, 20, 60)])] }));
/** Goes on until they stand still. Gives the seconds it took, and calls `each` after every frame. */
const arrive = (walk: Walk, each: () => void = () => {}): number => {
  let frames = 0;
  while ((walk.busy() || frames === 0) && frames < 60 * 400) {
    walk.step(DT, still);
    frames++;
    each();
  }
  return frames * DT;
};

test('they reach the end of a way in its length over their speed', () => {
  for (const [x, run] of [[-16, false], [40, false], [-16, true]] as const) {
    const walk = createWalk(box, { x: -40, z: 0, level: 0 });
    walk.send({ x, z: 3, level: 0 }, { run });
    const { length } = runAll(findPath(box, { x: -40, z: 0, level: 0 }, { x, z: 3, level: 0 }));
    const speed = run || length > FAR ? RUN : WALK;
    const took = arrive(walk);
    expect(Math.abs(took - length / speed), `${x} ${run}`).toBeLessThan((length / speed) * 0.05 + 0.1);
    expect(walk.at().x).toBeCloseTo(x, 3);
    expect(walk.at().z).toBeCloseTo(3, 3);
    walk.step(DT, still);
    expect(walk.speed()).toBe(0);
  }
});

test('far away they run', () => {
  const walk = createWalk(box, { x: -40, z: 0, level: 0 });
  walk.send({ x: 40, z: 0, level: 0 });
  for (let i = 0; i < 30; i++) walk.step(DT, still);
  expect(walk.speed()).toBeCloseTo(RUN, 1);
});

test('steering drops the way at once', () => {
  const walk = createWalk(box, { x: -40, z: 0, level: 0 });
  walk.send({ x: 40, z: 0, level: 0 });
  for (let i = 0; i < 30; i++) walk.step(DT, still);
  expect(walk.path()).not.toBeNull();
  walk.step(DT, { dx: 0, dz: -1.4 });
  expect(walk.path()).toBeNull();
  walk.step(DT, still);
  expect(walk.speed()).toBe(0);
});

test('a new target halfway starts from where they are', () => {
  const walk = createWalk(box, { x: -40, z: 0, level: 0 });
  walk.send({ x: 40, z: 0, level: 0 });
  for (let i = 0; i < 300; i++) walk.step(DT, still);
  let before = walk.at();
  walk.send({ x: -60, z: 40, level: 0 });
  // The old way is gone before the new one is known.
  expect(walk.path()?.points.at(-1)).not.toEqual({ x: 40, z: 0, level: 0 });
  arrive(walk, () => {
    const now = walk.at();
    expect(Math.hypot(now.x - before.x, now.z - before.z)).toBeLessThan(0.2);
    before = now;
  });
  expect(before).toEqual({ x: -60, z: 40, level: 0 });
});

test('they turn at a corner, not all at once, and look the way they go', () => {
  const walk = createWalk(box, { x: -40, z: 0, level: 0 });
  walk.send({ x: 40, z: 0, level: 0 });
  let before = walk.heading();
  let most = 0;
  arrive(walk, () => {
    const now = walk.heading();
    most = Math.max(most, Math.acos(Math.min(1, now.x * before.x + now.z * before.z)));
    expect(Math.hypot(now.x, now.z)).toBeCloseTo(1, 6);
    before = now;
  });
  expect(most).toBeLessThan(0.35);
});

test('at a door they stop on its threshold and face it', () => {
  const place = town({ radius: 90, buildings: [solid('a', [square(-10, 10, 20)], 9, { kind: 'house' })], streets: [street([-80, 0, 80, 0])] });
  const { map, doors } = propsAndMap(place, 1);
  const walk = createWalk(map, { x: -30, z: 40, level: 0 });
  walk.send({ x: 0, z: 20, level: 0 }, { doorAt: doorFinder(place, doors) });
  arrive(walk);
  for (let i = 0; i < 60; i++) walk.step(DT, still);
  const main = doors.find((d) => d.kind === 'main');
  if (!main) throw new Error('no door');
  expect(walk.at().x).toBeCloseTo(main.x + main.nx * 0.6, 3);
  expect(walk.at().z).toBeCloseTo(main.z + main.nz * 0.6, 3);
  expect(walk.heading().x).toBeCloseTo(-main.nx, 2);
  expect(walk.heading().z).toBeCloseTo(-main.nz, 2);
});

test('where nobody can go they go as near as they can, and it is told', () => {
  const map = buildWalkMap(town({ radius: 90, ground: [{ rings: [square(0, -90, 90, 180)], cls: 'water' }] }));
  const walk = createWalk(map, { x: -20, z: 0, level: 0 });
  const told: boolean[] = [];
  walk.send({ x: 30, z: 0, level: 0 }, { found: (path) => told.push(path.reached) });
  arrive(walk);
  expect(told).toEqual([false]);
  expect(walk.at().x).toBeGreaterThan(-1.2);
});

test('over a bridge their feet rise and come down again', () => {
  const map = buildWalkMap(town({ radius: 150, ground: [{ rings: [square(-40, -150, 80, 300)], cls: 'water' }], streets: [street([-90, 0, 90, 0], { level: 'bridge', width: 6 })] }));
  const walk = createWalk(map, { x: -100, z: 0, level: 0 });
  walk.send({ x: 100, z: 0, level: 0 });
  let [high, before] = [0, 0];
  arrive(walk, () => {
    const now = heightAt(map, walk.at());
    expect(Math.abs(now - before)).toBeLessThan(0.06);
    [high, before] = [Math.max(high, now), now];
  });
  expect(high).toBeCloseTo(5, 1);
  expect(before).toBe(0);
});

test('whoever carries too much walks slower, and does not run however far it is', () => {
  const heavy = { share: 0.7, runs: false };
  const walk = createWalk(box, { x: -40, z: 0, level: 0 }, undefined, undefined, () => heavy);
  walk.send({ x: 40, z: 3, level: 0 }, { run: true });
  const { length } = runAll(findPath(box, { x: -40, z: 0, level: 0 }, { x: 40, z: 3, level: 0 }));
  const took = arrive(walk, () => expect(walk.speed()).toBeLessThanOrEqual(WALK * 0.7 + 1e-6));
  expect(Math.abs(took - length / (WALK * 0.7))).toBeLessThan(length * 0.05 + 0.2);
  // Steered, it is the same.
  walk.put({ x: -40, z: 0, level: 0 });
  walk.step(DT, { dx: 0, dz: RUN });
  expect(walk.speed()).toBeCloseTo(WALK * 0.7, 5);
});

test('what does not open stops them before it, and ends their way; along it they still go', () => {
  // A line across the way at x = -30 that nobody gets over.
  const stops = (from: { x: number }, to: { x: number }): 'shut' | null => (to.x > -30.3 && to.x > from.x ? 'shut' : null);
  const walk = createWalk(box, { x: -40, z: 0, level: 0 }, undefined, undefined, undefined, undefined, stops);
  walk.send({ x: -16, z: 0, level: 0 });
  arrive(walk);
  expect(walk.at().x).toBeGreaterThan(-30.6);
  expect(walk.at().x).toBeLessThanOrEqual(-30.3);
  expect(walk.busy()).toBe(false);
  const { z } = walk.at();
  for (let n = 0; n < 60; n++) walk.step(DT, { dx: 1, dz: 1 });
  expect(walk.at().x).toBeLessThanOrEqual(-30.3);
  expect(walk.at().z).toBeGreaterThan(z + 0.5);
});

test('what is about to be there only makes them wait', () => {
  let there = false;
  const walk = createWalk(box, { x: -40, z: 0, level: 0 }, undefined, undefined, undefined, undefined, (_, to) => (!there && to.x > -30 ? 'wait' : null));
  walk.send({ x: -16, z: 0, level: 0 });
  for (let n = 0; n < 60 * 20; n++) walk.step(DT, still);
  expect(walk.busy()).toBe(true);
  expect(walk.at().x).toBeLessThanOrEqual(-30);
  there = true;
  arrive(walk);
  expect(walk.at().x).toBeCloseTo(-16, 3);
});
