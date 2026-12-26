import { expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { fieldSteps } from '../../../../src/sim/zombie/field.ts';
import { block, buildWalkMap, isFree } from '../../../../src/sim/city/walk.ts';
import { cityOf } from '../../../helpers/city.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

const to = (x: number, z: number, level: 0 | 1 = 0, cost = 0) => ({ x, z, level, cost });

/** Walks down a field in short steps and gives back the metres gone, or null when it does not get there. */
function follow(field: ReturnType<typeof runAll<import('../../../../src/sim/zombie/field.ts').Field>>, from: { x: number; z: number; level: 0 | 1 }, goal: { x: number; z: number }): number | null {
  let [at, gone] = [{ ...from }, 0];
  for (let n = 0; n < 4000; n++) {
    if (Math.hypot(goal.x - at.x, goal.z - at.z) < 0.8) return gone;
    const next = field.ahead(at.x, at.z, at.level);
    if (!next) return null;
    const far = Math.hypot(next.x - at.x, next.z - at.z);
    if (far < 1e-6 && next.level === at.level) return null;
    const step = Math.min(0.2, far);
    at = { x: at.x + ((next.x - at.x) / (far || 1)) * step, z: at.z + ((next.z - at.z) / (far || 1)) * step, level: next.level };
    gone += step;
  }
  return null;
}

test('it leads around a building by the shorter side, and costs what the way is long', () => {
  const map = buildWalkMap(town({ buildings: [solid('b', [square(-5, -20, 10, 30)])], radius: 60 }));
  const field = runAll(fieldSteps(map, null, [to(20, 0)], { x: 20, z: 0 }, 50));
  const way = follow(field, { x: -20, z: 0, level: 0 }, { x: 20, z: 0 });
  // Around the near end at z = 10.
  expect(way).toBeGreaterThan(43);
  expect(way).toBeLessThan(50);
  expect(field.cost(-20, 0, 0)).toBeGreaterThan(42);
  expect(field.cost(-20, 0, 0)).toBeLessThan(50);
  // In the building, and too far off, there is no way.
  expect(field.cost(0, 0, 0)).toBe(Infinity);
  expect(field.cost(-55, 0, 0)).toBe(Infinity);
  expect(field.ahead(0, 0, 0)).toBeNull();
});

test('of several targets each goes to the one that is nearest with what lies behind it', () => {
  const map = buildWalkMap(town({ radius: 60 }));
  const field = runAll(fieldSteps(map, null, [to(-20, 0), to(20, 0, 0, 15)], { x: 0, z: 0 }, 40));
  const ahead = (x: number): number => Math.sign((field.ahead(x, 0, 0)?.x ?? x) - x);
  expect(ahead(-10)).toBe(-1);
  expect(ahead(5)).toBe(-1);
  expect(ahead(12)).toBe(1);
});

test('a shut door is gone to when there is no other way, and not when there is', () => {
  const map = buildWalkMap(town({ radius: 40 }));
  // A wall along x = 0 with one gap at z = 0 that is shut, and its end at z = 12.
  block(map, { x: 0, z: 6.5, turn: Math.PI / 2, halfLong: 5.5, halfWide: 0.25, round: 0 });
  block(map, { x: 0, z: -20.5, turn: Math.PI / 2, halfLong: 19.5, halfWide: 0.25, round: 0 });
  const shut = new Uint8Array(map.clear.length);
  for (let i = 0; i < shut.length; i++) {
    const [x, z] = [map.originX + ((i % map.width) + 0.5) * map.cell, map.originZ + (Math.floor(i / map.width) + 0.5) * map.cell];
    if (Math.abs(x) < 0.4 && Math.abs(z) < 1.1) shut[i] = 1;
  }
  const near = runAll(fieldSteps(map, shut, [to(10, 0)], { x: 10, z: 0 }, 35));
  // Around the end it is some 26 m.
  expect(near.cost(-3, 0, 0)).toBeGreaterThan(20);
  block(map, { x: 0, z: 26, turn: Math.PI / 2, halfLong: 14.5, halfWide: 0.25, round: 0 });
  const only = runAll(fieldSteps(map, shut, [to(10, 0)], { x: 10, z: 0 }, 35));
  // Thirteen metres, and what a door that is shut counts for.
  expect(only.cost(-3, 0, 0)).toBeGreaterThan(30);
  expect(only.cost(-3, 0, 0)).toBeLessThan(80);
  // It leads up to the door.
  const ahead = only.ahead(-3, 0, 0);
  expect(ahead?.x).toBeGreaterThan(-3);
  expect(Math.abs(ahead?.z ?? 9)).toBeLessThan(1);
});

test('up a ramp and along a deck', () => {
  const place = town({ streets: [street([-60, 0, -30, 0]), street([-30, 0, 30, 0], { cls: 'footpath', width: 3, level: 'bridge' }), street([30, 0, 60, 0])], radius: 80 });
  const map = buildWalkMap(place);
  expect(isFree(map, 0, 0, 0.3, 1)).toBe(true);
  const field = runAll(fieldSteps(map, null, [to(0, 0, 1)], { x: 0, z: 0 }, 70));
  expect(field.cost(-50, 0, 0)).toBeLessThan(70);
  expect(follow(field, { x: -50, z: 0, level: 0 }, { x: 0, z: 0 })).not.toBeNull();
});

test('in Shibuya sixty metres around are worked out in short steps, and every way down leads there', () => {
  const { map } = cityOf('shibuya-crossing');
  const steps = fieldSteps(map, null, [to(0, 0)], { x: 0, z: 0 }, 60);
  let [count, worst, sum] = [0, 0, 0];
  let field;
  for (;;) {
    const began = performance.now();
    const next = steps.next();
    const took = performance.now() - began;
    [count, worst, sum] = [count + 1, Math.max(worst, took), sum + took];
    if (next.done) {
      field = next.value;
      break;
    }
  }
  console.log(`a field of 60 m: ${count} steps, ${sum.toFixed(1)} ms, the longest ${worst.toFixed(1)} ms`);
  expect(sum).toBeLessThan(120);
  let [tried, there] = [0, 0];
  for (let k = 0; k < 60; k++) {
    const [x, z] = [Math.cos(k * 2.4) * (8 + (k % 45)), Math.sin(k * 2.4) * (8 + (k % 45))];
    if (!isFree(map, x, z, 0.3) || field.cost(x, z, 0) === Infinity) continue;
    tried++;
    if (follow(field, { x, z, level: 0 }, { x: 0, z: 0 }) !== null) there++;
  }
  expect(tried).toBeGreaterThan(20);
  expect(there).toBe(tried);
});
