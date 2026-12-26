import { BOXES } from '../../../../src/content/props.ts';
import { describe, expect, test } from 'vitest';
import { contains } from '../../../../src/core/poly.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { isRoad, junctionsOf } from '../../../../src/sim/city/junctions.ts';
import { CAR, footprintOf, type Prop, propsAndMap } from '../../../../src/sim/city/props.ts';
import { solidsOf } from '../../../../src/sim/city/solids.ts';
import { chartOf } from '../../../../src/sim/city/chart.ts';
import { buildWalkMap, isFree, move, nearestFree, type Spot, type WalkMap } from '../../../../src/sim/city/walk.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { fullSize, placeOf, solid, square, street, town } from '../../../helpers/places.ts';
import { cityOf } from '../../../helpers/city.ts';

const place = (has: Parameters<typeof town>[0]): PlaceFile => town({ radius: 200, ...has });
const of = (props: readonly Prop[], kind: Prop['kind']): Prop[] => props.filter((p) => p.kind === kind);
const onGround = (props: readonly Prop[]): Prop[] => props.filter((p) => p.y < 1);

/** How far a spot is from the edge of a street, less than 0 on it. */
function toStreet(s: PlaceFile['streets'][number], x: number, z: number): number {
  let near = Infinity;
  for (let i = 0; i + 3 < s.pts.length; i += 2) {
    const [ax, az, bx, bz] = [s.pts[i], s.pts[i + 1], s.pts[i + 2], s.pts[i + 3]] as [number, number, number, number];
    const long = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = long === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long));
    near = Math.min(near, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t));
  }
  return near - s.width / 2;
}

describe.each(LANDMARKS)('the things in the streets of %s', (name) => {
  const p = placeOf(name);
  const { props, map, cars } = cityOf(name);
  const low = p.buildings.flatMap((b) => solidsOf(b).filter((s) => s.base < 2.5).map((s) => ({ rings: s.rings, box: boxOf(s.rings[0] ?? []) })));
  const water = p.ground.filter((g) => g.cls === 'water');
  const roads = p.streets.filter(isRoad);

  test('there are some, and none stands in a building or in water', () => {
    process.stdout.write(`${name}: ${JSON.stringify(Object.fromEntries([...new Set(props.map((q) => q.kind))].map((k) => [k, of(props, k).length])))}\n`);
    expect(props.length).toBeGreaterThan(50);
    for (const prop of onGround(props)) {
      for (const [x, z] of footprintOf(prop)) {
        expect(low.some(({ rings, box }) => x > box[0] && x < box[2] && z > box[1] && z < box[3] && contains(rings, x, z)), `${prop.kind} at ${prop.x}, ${prop.z}`).toBe(false);
        if (prop.kind !== 'railing') expect(water.some((g) => contains(g.rings, x, z)), `${prop.kind} in water`).toBe(false);
      }
    }
  });

  test('only cars are on the road, close to its edge, and none near a junction', () => {
    const corners = junctionsOf(p).filter((j) => j.arms.length > 2);
    for (const prop of onGround(props)) {
      const nearest = Math.min(...footprintOf(prop).map(([x, z]) => Math.min(...roads.map((s) => toStreet(s, x, z)))));
      if (prop.kind !== 'car') {
        expect(nearest, `${prop.kind} at ${prop.x}, ${prop.z}`).toBeGreaterThan(-0.01);
        continue;
      }
      // Those in car parks, on drives and before large doors are looked at in `cars.test.ts`.
      if (!cars.bays.some((b) => (b.kind === 'kerb' || b.kind === 'load') && Math.hypot(b.x - prop.x, b.z - prop.z) < 1)) continue;
      const own = roads.filter((s) => footprintOf(prop).every(([x, z]) => toStreet(s, x, z) <= 0.001));
      expect(own.length, `car at ${prop.x}, ${prop.z}`).toBeGreaterThan(0);
      expect(Math.max(...own.map((s) => Math.max(...footprintOf(prop).map(([x, z]) => toStreet(s, x, z)))))).toBeGreaterThan(-1.2);
      for (const j of corners) expect(Math.hypot(j.x - prop.x, j.z - prop.z)).toBeGreaterThan(8);
    }
  });

  test('no two are in the same spot', () => {
    const solidOnes = props.filter((q) => q.blocks > 0);
    for (let i = 0; i < solidOnes.length; i++) {
      for (let j = i + 1; j < solidOnes.length; j++) {
        const [a, b] = [solidOnes[i] as Prop, solidOnes[j] as Prop];
        if (Math.abs(a.x - b.x) > 5 || Math.abs(a.z - b.z) > 5 || (a.kind === 'railing' && b.kind === 'railing')) continue;
        const least = a.kind === 'car' && b.kind === 'car' ? CAR.wide : Math.min(a.blocks, b.blocks);
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.kind} and ${b.kind}`).toBeGreaterThan(least);
      }
    }
  });

  test('there is still a way around everything', () => {
    const bare = buildWalkMap(p);
    const [before, after] = [regions(bare), regions(map)];
    // Courtyards were shut before there was anything in the streets. Nothing more is.
    expect(after.largest / after.free).toBeGreaterThan(before.largest / before.free - 0.02);
  });

  test('nobody who walks ends up inside one', () => {
    const rng = createRng(9);
    const blocking = onGround(props).filter((q) => q.blocks > 0);
    for (let n = 0; n < 2000; n++) {
      const from = nearestFree(map, (rng.next() * 2 - 1) * p.radius * 0.9, (rng.next() * 2 - 1) * p.radius * 0.9, 0.3);
      const a = rng.next() * 7;
      const end = move(map, from, Math.cos(a) * 6, Math.sin(a) * 6, 0.3);
      expect(isFree(map, end.x, end.z, 0.3, end.level)).toBe(true);
      if (end.level === 1) continue;
      for (const q of blocking) {
        if (Math.abs(q.x - end.x) > 3 || Math.abs(q.z - end.z) > 3) continue;
        const [c, s] = [Math.cos(q.turn), Math.sin(q.turn)];
        const [u, v] = [(end.x - q.x) * c + (end.z - q.z) * s, (end.z - q.z) * c - (end.x - q.x) * s];
        const box = q.kind === 'car' || q.kind === 'taxi' ? [CAR.long / 2, CAR.wide / 2] as const : BOXES[q.kind];
        const inside = box ? Math.abs(u) < box[0] && Math.abs(v) < box[1] : q.kind !== 'railing' && Math.hypot(u, v) < q.blocks;
        expect(inside, `in a ${q.kind}`).toBe(false);
      }
    }
  }, 20_000);
});

function boxOf(ring: readonly number[]): [number, number, number, number] {
  const xs = ring.filter((_, i) => i % 2 === 0);
  const zs = ring.filter((_, i) => i % 2 === 1);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}

/** How many squares a person can stand on, and how many hang together with the most others. */
function regions(map: WalkMap): { free: number; largest: number } {
  // Over bridges as well: some streets are only joined by one.
  const chart = chartOf(map);
  return { free: chart.size.reduce((n, v) => n + v, 0), largest: chart.size[chart.largest] ?? 0 };
}

test('lamps stand every 30 m along both sides of a main road, and along one side of a street', () => {
  const along = (cls: 'main' | 'street'): Map<number, number[]> => {
    const { props } = propsAndMap(place({ streets: [street([-150, 0, 150, 0], { cls, width: cls === 'main' ? 14 : 8 })] }), 1);
    const sides = new Map<number, number[]>();
    for (const l of of(props, 'lamp')) sides.set(Math.sign(l.z), [...(sides.get(Math.sign(l.z)) ?? []), l.x]);
    return sides;
  };
  const main = along('main');
  expect(main.size).toBe(2);
  for (const xs of main.values()) {
    const sorted = xs.toSorted((a, b) => a - b);
    expect(sorted.length).toBeGreaterThanOrEqual(9);
    sorted.slice(1).forEach((x, i) => expect(Math.abs(x - (sorted[i] ?? 0) - 30)).toBeLessThan(1));
  }
  expect(along('street').size).toBe(1);
});

test('trees stand where the map has them, and are filled in on green, away from its edge', () => {
  const p = place({ ground: [{ rings: [square(-60, -60, 60)], cls: 'green' }], buildings: [solid('shop', [square(60, 60, 20)], 9, { kind: 'shop' })] });
  p.points.push({ x: 40, z: 40, cls: 'tree', kind: null, gives: null, trade: null, name: null, building: null });
  const trees = of(propsAndMap(p, 1).props, 'tree');
  expect(trees.some((t) => t.x === 40 && t.z === 40)).toBe(true);
  const filled = trees.filter((t) => t.x > -60 && t.x < 0 && t.z > -60 && t.z < 0);
  expect(filled.length).toBeGreaterThan(20);
  expect(filled.length).toBeLessThanOrEqual(60);
  for (const t of filled) expect(Math.min(t.x + 60, -t.x, t.z + 60, -t.z)).toBeGreaterThanOrEqual(2);
});

test('large flat roofs carry tanks and boxes, inside their edge, and know their building', () => {
  const { props } = propsAndMap(place({ buildings: [solid('a', [square(0, 0, 30)], 21, { kind: 'flats' }), solid('b', [square(60, 0, 8)], 21, { kind: 'flats' })] }), 3);
  const up = props.filter((q) => q.y > 1);
  expect(up.length).toBeGreaterThan(1);
  for (const q of up) {
    expect(q.y).toBe(21);
    expect(q.building).toBe(0);
    expect(Math.min(q.x, q.z, 30 - q.x, 30 - q.z)).toBeGreaterThan(q.kind === 'railing' ? 0.35 : 0.8);
  }
});

test('the same seed gives the same things, and another seed other cars', () => {
  const p = placeOf('shibuya-crossing');
  const cars = (seed: number): string => JSON.stringify(of(propsAndMap(p, seed).props, 'car'));
  expect(cars(1)).toBe(cars(1));
  expect(cars(1)).not.toBe(cars(2));
}, 20_000);

test('a car that would close an alley is not there', () => {
  // A lane between two long walls, with hardly room beside a parked car.
  const { map } = propsAndMap(place({ streets: [street([-100, 0, 100, 0], { cls: 'lane', width: 2.6 })], buildings: [solid('a', [square(-100, 1.4, 200, 40)]), solid('b', [square(-100, -41.4, 200, 40)])] }), 1);
  let at: Spot = { x: -105, z: 0, level: 0 };
  for (let i = 0; i < 500; i++) at = move(map, at, 0.5, 0, 0.3);
  expect(at.x).toBeGreaterThan(100);
});

test('a full-size place is furnished quickly', () => {
  const p = fullSize();
  const began = performance.now();
  const { props } = propsAndMap(p, 1);
  const took = performance.now() - began;
  process.stdout.write(`full size: ${props.length} things and the walk map in ${Math.round(took)} ms\n`);
  // In this made-up place buildings stand in each other. A way is opened to 4,660 doors, where a real place has a few dozen.
  expect(took).toBeLessThan(12_000);
}, 20_000);
