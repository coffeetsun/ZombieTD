import { expect, test } from 'vitest';
import { contains } from '../../../../src/core/poly.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { solidsOf } from '../../../../src/sim/city/buildings.ts';
import { buildWalkMap, isFree, move, nearestFree, type Spot, type WalkMap } from '../../../../src/sim/city/walk.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { fullSize, placeOf, solid, square, street, town } from '../../../helpers/places.ts';

const R = 0.3;
const RADIUS = 60;
const mapOf = (has: Parameters<typeof town>[0]): WalkMap => buildWalkMap(town({ radius: RADIUS, ...has }));
const kindAt = (map: WalkMap, x: number, z: number): number =>
  map.blocked[Math.floor((z - map.originZ) / map.cell) * map.width + Math.floor((x - map.originX) / map.cell)] ?? -1;
/** Walks in small steps, as the game does. */
const walk = (map: WalkMap, x: number, z: number, dx: number, dz: number, steps: number, level: 0 | 1 = 0): Spot => {
  let at: Spot = { x, z, level };
  for (let i = 0; i < steps; i++) at = move(map, at, dx / steps, dz / steps, R);
  return at;
};

test('inside a building is blocked, and its courtyard is free', () => {
  const map = mapOf({ buildings: [solid('a', [square(0, 0, 20), square(6, 6, 8)])] });
  expect(isFree(map, 3, 3, R)).toBe(false);
  expect(kindAt(map, 3, 3)).toBe(1);
  expect(isFree(map, 10, 10, R)).toBe(true);
  expect(isFree(map, -5, 10, R)).toBe(true);
});

test('a raised part leaves the ground under it free, a low one does not', () => {
  const part = (base: number) => mapOf({ buildings: [solid('a', [square(0, 0, 10)], 9, { parts: [{ rings: [square(0, 0, 10)], base, height: 9 }] })] });
  expect(isFree(part(2.5), 5, 5, R)).toBe(true);
  expect(isFree(part(1), 5, 5, R)).toBe(false);
});

for (const turned of [0, 30, 45]) {
  test(`an alley of 2.25 m at ${turned} degrees can be walked from end to end, and a gap of 0.5 m cannot`, () => {
    const [c, s] = [Math.cos((turned * Math.PI) / 180), Math.sin((turned * Math.PI) / 180)];
    const spin = (pts: number[]): number[] => pts.flatMap((_, i) => (i % 2 ? [] : [(pts[i] ?? 0) * c - (pts[i + 1] ?? 0) * s, (pts[i] ?? 0) * s + (pts[i + 1] ?? 0) * c]));
    const between = (gap: number) => mapOf({ buildings: [solid('a', [spin(square(-15, gap / 2 + 0.1, 30, 10))]), solid('b', [spin(square(-15, 0.1 - gap / 2 - 10, 30, 10))])] });
    const through = (map: WalkMap): number => {
      const end = walk(map, ...(spin([-20, 0]) as [number, number]), 40 * c, 40 * s, 2000);
      return end.x * c + end.z * s;
    };
    expect(through(between(2.25))).toBeGreaterThan(19.5);
    expect(through(between(0.5))).toBeLessThan(-14);
  });
}

test('walking into a wall at an angle slides along it', () => {
  const map = mapOf({ buildings: [solid('a', [square(5, -30, 10, 60)])] });
  const end = move(map, { x: 4, z: 0, level: 0 }, 2, 2, R);
  expect(end.x).toBeGreaterThan(4.6);
  expect(end.x).toBeLessThan(4.75);
  expect(Math.abs(end.z - 2)).toBeLessThan(0.05);
  // Straight into it goes nowhere sideways.
  expect(Math.abs(move(map, { x: 4, z: 0, level: 0 }, 2, 0, R).z)).toBeLessThan(0.05);
});

test('sliding along a slanted wall is smooth', () => {
  const wall = [-40, -40.13, 40, 39.87, 40, 60, -40, 60];
  const map = mapOf({ buildings: [solid('a', [wall])] });
  let at: Spot = { x: -20, z: -21, level: 0 };
  const off: number[] = [];
  for (let i = 0; i < 600; i++) {
    at = move(map, at, 0.06, 0.03 + 0.04, R);
    // How far the person is from the wall, which runs along x - z = 0.13.
    off.push((at.x - at.z - 0.13) / Math.SQRT2);
  }
  const along = off.slice(60);
  expect(at.x).toBeGreaterThan(10);
  expect(Math.min(...along)).toBeGreaterThan(0.2);
  expect(Math.max(...along) - Math.min(...along)).toBeLessThan(0.05);
});

test('one very long step does not pass through a building', () => {
  const map = mapOf({ buildings: [solid('a', [square(0, -30, 5, 60)])] });
  expect(move(map, { x: -20, z: 0, level: 0 }, 50, 0, R).x).toBeLessThan(0);
});

test('water blocks, except on a bridge or a pier', () => {
  const lake = { rings: [square(-20, -20, 40)], cls: 'water' as const };
  const map = mapOf({
    ground: [lake, { rings: [square(-3, -20, 6, 10)], cls: 'paved' }],
    streets: [street([-30, 5, 30, 5], { level: 'bridge', width: 4 })],
  });
  expect(kindAt(map, 10, -10)).toBe(2);
  expect(isFree(map, 10, -10, R)).toBe(false);
  expect(isFree(map, 0, -15, R)).toBe(true);
  // Over the whole bridge, and never off its side.
  expect(walk(map, -28, 5, 56, 0, 2000).x).toBeGreaterThan(27);
  const pushed = walk(map, 0, 5, 0, 10, 500, 1);
  expect(pushed.z).toBeLessThan(7);
  expect(pushed.z).toBeGreaterThan(6.5);
  // Without them there is no way over.
  expect(walk(mapOf({ ground: [lake] }), -28, 5, 56, 0, 2000).x).toBeLessThan(-20);
});

test('rails on the ground block except at a crossing, and raised rails do not', () => {
  const rail = (level: 'ground' | 'bridge') => street([-50, 0, 50, 0], { cls: 'rail', width: 4, level });
  const map = mapOf({ streets: [rail('ground'), street([20, -30, 20, 30], { width: 6 })] });
  expect(kindAt(map, 0, 0)).toBe(4);
  expect(walk(map, 0, -10, 0, 20, 800).z).toBeLessThan(-2);
  expect(walk(map, 20, -10, 0, 20, 800).z).toBeGreaterThan(9.9);
  expect(walk(mapOf({ streets: [rail('bridge')] }), 0, -10, 0, 20, 800).z).toBeGreaterThan(9.9);
});

test('the map knows how near the end of a rail is', () => {
  const map = mapOf({ streets: [street([-50, 0, 0, 0], { cls: 'rail', width: 4 })] });
  expect(isFree(map, 2.2, 0, R)).toBe(false);
  expect(isFree(map, 2.5, 0, R)).toBe(true);
});

test('nobody leaves the place', () => {
  const map = mapOf({});
  const end = walk(map, 0, 0, 200, 30, 4000);
  expect(Math.hypot(end.x, end.z)).toBeLessThan(RADIUS);
  expect(isFree(map, 0, 1000, R)).toBe(false);
  expect(isFree(map, Number.NaN, 0, R)).toBe(false);
});

test('the nearest free ground', () => {
  const map = mapOf({ buildings: [solid('a', [square(-20, -20, 40)])] });
  const out = nearestFree(map, 0, 0, R);
  expect(isFree(map, out.x, out.z, R)).toBe(true);
  expect(Math.hypot(out.x, out.z)).toBeLessThan(25);
  const back = nearestFree(map, 1000, 0, R);
  expect(Math.hypot(back.x, back.z)).toBeLessThan(RADIUS);
  expect(isFree(map, back.x, back.z, R)).toBe(true);
  // Somebody who is free stays where they are.
  expect(nearestFree(map, 30, 3.21, R)).toEqual({ x: 30, z: 3.21, level: 0 });
  expect(nearestFree(map, Number.NaN, 0, R)).toEqual(nearestFree(map, 0, 0, R));
});

test('nobody is put where they are shut in, when there is anywhere else', () => {
  const map = mapOf({ buildings: [solid('a', [square(-20, -20, 40), square(-4, -4, 8)])] });
  const out = nearestFree(map, 0, 0, R);
  expect(Math.max(Math.abs(out.x), Math.abs(out.z))).toBeGreaterThan(20);
  // With nothing but the courtyard, the courtyard will do.
  const shut = buildWalkMap(town({ radius: 15, buildings: [solid('a', [square(-20, -20, 40), square(-4, -4, 8)])] }));
  expect(nearestFree(shut, 0, 0, R)).toEqual({ x: 0, z: 0, level: 0 });
});

test.each(LANDMARKS)('wherever anyone walks in %s, they are never in a wall', (name) => {
  const place = placeOf(name);
  const map = buildWalkMap(place);
  const rng = createRng(4);
  const solids = place.buildings.flatMap((b) => solidsOf(b).filter((s) => s.base < 2.5).map((s) => s.rings));
  const inside = (x: number, z: number): boolean => solids.some((rings) => contains(rings, x, z));
  let moves = 0;
  let at = nearestFree(map, 0, 0, R);
  while (moves < 5000) {
    if (moves % 10 === 0) {
      const reach = place.radius * 0.95;
      at = nearestFree(map, (rng.next() * 2 - 1) * reach, (rng.next() * 2 - 1) * reach, R);
    }
    const angle = rng.next() * Math.PI * 2;
    const far = rng.next() * 3;
    const next = move(map, at, Math.cos(angle) * far, Math.sin(angle) * far, R);
    if (!isFree(map, next.x, next.z, R, next.level)) throw new Error(`stuck at ${next.x}, ${next.z} from ${at.x}, ${at.z}`);
    if (moves % 5 === 0 && next.level === 0 && inside(next.x, next.z)) throw new Error(`inside a building at ${next.x}, ${next.z}`);
    if (Math.hypot(next.x, next.z) > place.radius) throw new Error('outside');
    at = next;
    moves++;
  }
}, 30_000);

test('a full-size place is ready quickly', () => {
  const place = fullSize();
  const began = performance.now();
  const map = buildWalkMap(place);
  const took = performance.now() - began;
  console.log(`walk map: ${map.width} x ${map.height}, ${Math.round(took)} ms`);
  expect(took).toBeLessThan(4000);
});

test('what is too small or broken to draw does not block either', () => {
  const map = mapOf({ buildings: [solid('sliver', [square(-6, 0, 12, 0.08)]), solid('flat', [square(-5, 10, 10)], 9, { parts: [{ rings: [square(-5, 10, 10)], base: 1, height: 1 }] })] });
  expect(walk(map, 0, -5, 0, 30, 1500).z).toBeGreaterThan(24.9);
});
