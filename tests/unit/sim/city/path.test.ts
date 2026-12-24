import { describe, expect, test } from 'vitest';
import { createRng } from '../../../../src/core/rng.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { heightAt, type Spot } from '../../../../src/sim/city/levels.ts';
import { doorFinder, findPath, nearestReachable, type Path } from '../../../../src/sim/city/path.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { buildWalkMap, isFree, nearestFree, type WalkMap } from '../../../../src/sim/city/walk.ts';
import { outsideOf } from '../../../../src/sim/building/doors.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { fullSize, placeOf, solid, square, street, town } from '../../../helpers/places.ts';

const R = 0.3;
const at = (x: number, z: number, level: 0 | 1 = 0): Spot => ({ x, z, level });
const go = (map: WalkMap, from: Spot, to: Spot, opts?: Parameters<typeof findPath>[3]): Path => runAll(findPath(map, from, to, opts));
const lengthOf = (pts: readonly Spot[]): number => pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - (pts[i] as Spot).x, p.z - (pts[i] as Spot).z), 0);
/** The first spot of a path where nobody could stand, or null. */
const blockedAt = (map: WalkMap, { points }: Path): string | null => {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1] as Spot, points[i] as Spot];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
    for (let k = 0; k <= n; k++) {
      const [x, z] = [a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n];
      // Half a centimetre: the spots looked at are not the same ones.
      if (!isFree(map, x, z, R - 0.005, b.level)) return `${x}, ${z} on ${b.level}`;
    }
  }
  return null;
};
/** Every spot of a path, close together. */
const along = ({ points }: Path): Spot[] =>
  points.slice(1).flatMap((b, i) => {
    const a = points[i] as Spot;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2));
    return Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n, level: b.level }));
  });

test('the way around a building is hardly longer than the shortest there is', () => {
  const map = buildWalkMap(town({ radius: 90, buildings: [solid('a', [square(-20, -30, 40, 60)])] }));
  const path = go(map, at(-40, 0), at(40, 0));
  const shortest = 2 * Math.hypot(20 - R, 30 + R) + 40 + 2 * R;
  expect(path.reached).toBe(true);
  expect(blockedAt(map, path)).toBeNull();
  expect(path.length).toBeCloseTo(lengthOf(path.points), 3);
  expect(path.length).toBeLessThan(shortest * 1.05);
  expect(path.points[0]).toEqual(at(-40, 0));
  expect(path.points.at(-1)).toEqual(at(40, 0));
});

test('over open ground it is one straight line', () => {
  const path = go(buildWalkMap(town({ radius: 90 })), at(-50, -13), at(61, 40));
  expect(path.points).toHaveLength(2);
});

test('a main road is crossed where there is a crossing', () => {
  const map = buildWalkMap(town({ radius: 120, streets: [street([-110, 0, 110, 0], { cls: 'main', width: 14 }), street([40, -30, 40, 30], { cls: 'footpath', width: 2 })] }));
  const path = go(map, at(0, -12), at(60, 12));
  const onRoad = along(path).filter((s) => Math.abs(s.z) < 6.5);
  expect(onRoad.length).toBeGreaterThan(0);
  for (const s of onRoad) expect(Math.abs(s.x - 40)).toBeLessThan(2.2);
});

test('a lane is crossed straight over', () => {
  const map = buildWalkMap(town({ radius: 120, streets: [street([-110, 0, 110, 0], { cls: 'lane', width: 5 })] }));
  const path = go(map, at(0, -12), at(3, 12));
  expect(path.length).toBeLessThan(Math.hypot(3, 24) * 1.02);
});

test('a spot in the water is walked to as near as the bank', () => {
  const map = buildWalkMap(town({ radius: 90, ground: [{ rings: [square(0, -90, 90, 180)], cls: 'water' }] }));
  const path = go(map, at(-40, 0), at(30, 5));
  expect(path.reached).toBe(false);
  const last = path.points.at(-1) as Spot;
  expect(last.x).toBeGreaterThan(-1.2);
  expect(last.x).toBeLessThan(0);
  expect(Math.abs(last.z - 5)).toBeLessThan(1);
  expect(nearestReachable(map, at(-40, 0), 30, 5)).toEqual(last);
});

test('outside the place, and where a person is shut in, the nearest spot will do', () => {
  const map = buildWalkMap(town({ radius: 60, buildings: [solid('a', [square(-20, -20, 40), square(-8, -8, 16)])] }));
  expect(go(map, at(0, 30), at(500, 0)).points.at(-1)?.x).toBeGreaterThan(55);
  const inside = go(map, at(0, 0), at(50, 0));
  expect(inside.reached).toBe(false);
  expect(inside.points.at(-1)?.x).toBeGreaterThan(6.5);
  expect(inside.points.at(-1)?.x).toBeLessThan(8);
});

const river = town({
  radius: 150,
  ground: [{ rings: [square(-40, -150, 80, 300)], cls: 'water' }],
  streets: [street([-90, 0, 90, 0], { level: 'bridge', width: 6 })],
});

test('over the river it takes the bridge, up and down again', () => {
  const map = buildWalkMap(river);
  const path = go(map, at(-70, 60), at(70, 60));
  expect(path.reached).toBe(true);
  expect(blockedAt(map, path)).toBeNull();
  expect(path.points[0]?.level).toBe(0);
  expect(path.points.at(-1)?.level).toBe(0);
  const high = along(path).filter((s) => s.level === 1).map((s) => heightAt(map, s));
  expect(Math.max(...high)).toBeCloseTo(5, 1);
});

test('between two spots of one bank nobody goes over the bridge', () => {
  const path = go(buildWalkMap(river), at(-100, -60), at(-100, 60));
  expect(path.points.every((s) => s.level === 0)).toBe(true);
});

test('a spot on the deck can be walked to, and one under it is another spot', () => {
  const map = buildWalkMap(town({ ...river, radius: 150, streets: river.streets }));
  expect(go(map, at(-100, 40), at(5, 0, 1)).points.at(-1)).toEqual(at(5, 0, 1));
  const dry = buildWalkMap(town({ radius: 150, streets: river.streets }));
  expect(go(dry, at(-10, 40), at(5, 0)).points.at(-1)).toEqual(at(5, 0));
  expect(go(dry, at(-10, 40), at(5, 0)).length).toBeLessThan(45);
});

test('a building is walked to by its main door', () => {
  const place = town({ radius: 90, buildings: [solid('a', [square(-10, 10, 20)], 9, { kind: 'house' })], streets: [street([-80, 0, 80, 0])] });
  const { map, doors } = propsAndMap(place, 1);
  const path = go(map, at(-60, 60), at(3, 25), { doorAt: doorFinder(place, doors) });
  const main = doors.find((d) => d.kind === 'main');
  expect(path.reached).toBe(true);
  expect(path.door).toEqual(main);
  if (main) expect(path.points.at(-1)).toMatchObject(outsideOf(main));
});

test('long searches stop now and then', () => {
  const map = buildWalkMap(town({ radius: 400 }));
  let stops = 0;
  const steps = findPath(map, at(-300, -100), at(300, 210));
  while (!steps.next().done) stops++;
  expect(stops).toBeGreaterThan(3);
});

describe.each([...LANDMARKS, 'full'] as const)('%s', (name) => {
  const place = name === 'full' ? fullSize() : placeOf(name);
  test('any two spots have a way that can be walked, found at once', () => {
    const { map } = propsAndMap(place, 1);
    const rng = createRng(3);
    const spot = (): Spot => nearestFree(map, (rng.next() * 2 - 1) * place.radius * 0.95, (rng.next() * 2 - 1) * place.radius * 0.95, R);
    go(map, spot(), spot());
    let worst = 0;
    let sum = 0;
    const count = name === 'full' ? 150 : 1000;
    for (let n = 0; n < count; n++) {
      const [a, b] = [spot(), spot()];
      const began = performance.now();
      const path = go(map, a, b);
      const took = performance.now() - began;
      sum += took;
      worst = Math.max(worst, took);
      if (n % (name === 'full' ? 10 : 4) === 0) expect(blockedAt(map, path), `from ${JSON.stringify(a)} to ${JSON.stringify(b)}`).toBeNull();
      expect(path.points[0]).toEqual(a);
      if (path.reached) expect(path.points.at(-1)).toEqual(b);
    }
    process.stdout.write(`${name}: worst path ${worst.toFixed(1)} ms, mean ${(sum / count).toFixed(1)} ms\n`);
    // On a desktop alone it is under 50. Other tests run beside this one.
    expect(worst).toBeLessThan(name === 'full' ? 200 : 100);
  }, 60_000);
});

test('no part of a search holds up a frame, not even toward the open sea', () => {
  const place = placeOf('marina-bay-sands');
  const { map } = propsAndMap(place, 1);
  const rng = createRng(8);
  const home = nearestFree(map, 0, 0, R);
  const pauses: number[] = [];
  for (let n = 0; n < 150; n++) {
    // Anywhere: in the bay, inside buildings, and far beyond the edge.
    const target = at((rng.next() * 2 - 1) * 2000, (rng.next() * 2 - 1) * 2000);
    // The same search has the same parts, so the best of three times is the
    // part's own, without what else the machine was doing.
    const best: number[] = [];
    for (let again = 0; again < 3; again++) {
      const steps = findPath(map, home, target);
      for (let part = 0, more = true; more; part++) {
        const began = performance.now();
        more = !steps.next().done;
        best[part] = Math.min(best[part] ?? Infinity, performance.now() - began);
      }
    }
    pauses.push(...best);
  }
  pauses.sort((a, b) => b - a);
  process.stdout.write(`longest parts of a search: ${pauses.slice(0, 4).map((p) => p.toFixed(1)).join(', ')} ms\n`);
  expect(pauses[0]).toBeLessThan(8);
}, 30_000);
