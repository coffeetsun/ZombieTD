import { describe, expect, test } from 'vitest';
import { allDoors, type Door, DOORS_RULE, doorsOf, outsideOf } from '../../../../src/sim/building/doors.ts';
import { openBlocks } from '../../../../src/sim/building/ground.ts';
import { groundWalls } from '../../../../src/sim/building/edges.ts';
import { regionsOf } from '../../../../src/sim/city/regions.ts';
import { buildWalkMap, isFree, type WalkMap } from '../../../../src/sim/city/walk.ts';
import type { PlaceFile, PlacePoint } from '../../../../src/sim/place/shape.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { fullSize, placeOf, solid, square, street, town } from '../../../helpers/places.ts';
import { doorsOn } from '../../../helpers/city.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';

/** The walk map that newest cities are made on. */
const openMap = (place: PlaceFile, seed = 1): WalkMap => buildWalkMap(place, openBlocks(place, seed, DOORS_RULE));
const make = (place: PlaceFile, seed = 1): { doors: Door[]; map: WalkMap } => {
  const map = openMap(place, seed);
  return { doors: allDoors(place, seed, map), map };
};
const shop = (x: number, z: number, building: number): PlacePoint => ({ x, z, cls: 'shop', kind: 'shop', gives: null, trade: null, name: null, building });
/** Metres from a spot on a wall to the nearer of its two ends. */
const toCorner = (place: PlaceFile, d: Door): number => {
  let best: { off: number; end: number } | null = null;
  for (const w of groundWalls(place.buildings[d.building] as PlaceFile['buildings'][number])) {
    for (const e of w.edges) {
      const long = e.to - e.from;
      const t = ((d.x - e.ax) * (e.bx - e.ax) + (d.z - e.az) * (e.bz - e.az)) / long;
      if (t < -0.01 || t > long + 0.01) continue;
      const off = Math.hypot(e.ax + ((e.bx - e.ax) * t) / long - d.x, e.az + ((e.bz - e.az) * t) / long - d.z);
      if (best === null || off < best.off) best = { off, end: Math.min(e.from + t, w.long - e.from - t) };
    }
  }
  expect(best?.off ?? 9).toBeLessThan(0.01);
  return best?.end ?? 0;
};

test('a box on a street has its door in the middle of that side, pointing at the street', () => {
  const { doors } = make(town({ radius: 60, buildings: [solid('a', [square(-5, 10, 10, 20)], 9, { kind: 'house' })], streets: [street([-50, 0, 50, 0])] }));
  expect(doors).toEqual([{ building: 0, x: 0, z: 10, nx: 0, nz: -1, width: 0.9, kind: 'main', shop: null }, expect.objectContaining({ kind: 'back' })]);
});

test('a public kind has a wide door, and a door never stands on the longer side that faces no street', () => {
  const { doors } = make(town({ radius: 60, buildings: [solid('a', [square(-4, 10, 8, 16)], 9, { kind: 'school' })], streets: [street([-50, 0, 50, 0])] }));
  expect(doors[0]).toMatchObject({ x: 0, z: 10, nz: -1, width: 1.8, kind: 'main' });
});

test('a street behind another building is not one it faces', () => {
  const place = town({
    radius: 80,
    buildings: [solid('a', [square(-10, 12, 20, 8)], 9, { kind: 'house' }), solid('wall', [square(-30, 6, 60, 3)]) ],
    streets: [street([-70, 0, 70, 0]), street([25, -60, 25, 60], { width: 4 })],
  });
  // The long side looks at the back of the wall; the short one at the lane.
  expect(make(place).doors.find((d) => d.building === 0)).toMatchObject({ x: 10, z: 16, nx: 1 });
});

test('two shops have two doors, a whole number of bays apart', () => {
  const place = town({ radius: 60, buildings: [solid('a', [square(-10, 10, 20, 8)], 9, { kind: 'flats', shops: [0, 1] })], streets: [street([-50, 0, 50, 0])] });
  place.points.push(shop(-6, 12, 0), shop(-5.5, 12, 0));
  const doors = make(place).doors.filter((d) => d.kind === 'shop');
  expect(doors.map((d) => d.shop).toSorted()).toEqual([0, 1]);
  const [a, b] = doors as [Door, Door];
  expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(2.5);
  for (const d of doors) expect((((d.x % 3) + 3) % 3) * (3 - ((d.x % 3) + 3) % 3)).toBeCloseTo(0, 6);
  expect(doors.every((d) => d.z === 10)).toBe(true);
});

test('more shops than there is room for share doors', () => {
  const place = town({ radius: 60, buildings: [solid('a', [square(-4, 10, 8, 8)], 9, { kind: 'flats', shops: [0, 1, 2, 3, 4, 5] })], streets: [street([-50, 0, 50, 0])] });
  for (let i = 0; i < 6; i++) place.points.push(shop(-3 + i, 12, 0));
  const front = make(place).doors.filter((d) => d.z === 10);
  expect(front.length).toBeGreaterThan(1);
  expect(front.length).toBeLessThan(4);
});

test('a kiosk of 4 square metres has one door', () => {
  const place = town({ radius: 60, buildings: [solid('a', [square(-1, 10, 2)], 3, { kind: 'shop', shops: [0] })], streets: [street([-50, 0, 50, 0])] });
  place.points.push(shop(0, 11, 0));
  expect(make(place).doors).toHaveLength(1);
});

test('large stores and factories have a bay for lorries, away from the street', () => {
  const { doors } = make(town({ radius: 90, buildings: [solid('a', [square(-20, 10, 40, 30)], 6, { kind: 'supermarket' })], streets: [street([-80, 0, 80, 0])] }));
  expect(doors.map((d) => d.kind).toSorted()).toEqual(['back', 'bay', 'main', 'main']);
  expect(doors.find((d) => d.kind === 'bay')).toMatchObject({ width: 3 });
  expect(doors.find((d) => d.kind === 'bay')?.nz).not.toBe(-1);
});

/** A house of 20 by 20 m with long walls on some of its sides, `gap` metres off. */
const box = (sides: string, gap: number): PlaceFile => {
  const [w, t] = [10 + gap, 6];
  const walls = { n: square(-w, -w - t, 2 * w, t), s: square(-w, w, 2 * w, t), e: square(w, -w - t, t, 2 * w + 2 * t), w: square(-w - t, -w - t, t, 2 * w + 2 * t) };
  return town({ radius: 60, buildings: [solid('a', [square(-10, -10, 20)], 9, { kind: 'house' }), ...[...sides].map((c) => solid(c, [walls[c as 'n']]))], streets: [street([-50, -30, 50, -30])] });
};

test('walled in on three sides, the door is on the fourth', () => {
  expect(make(box('nsw', 0)).doors.find((d) => d.building === 0 && d.kind === 'main')).toMatchObject({ x: 10, z: 0, nx: 1 });
});

test('walled in on all four, there is a door and a way is opened from it', () => {
  const place = box('nswe', 2);
  const bare = openMap(place);
  const { doors, map } = make(place);
  const d = doors.find((o) => o.building === 0) as Door;
  const out = outsideOf(d);
  expect(regionsOf(bare).inLargest(out.x, out.z)).toBe(false);
  expect(isFree(map, out.x, out.z, 0.3)).toBe(true);
  expect(regionsOf(map).inLargest(out.x, out.z)).toBe(true);
  // The house itself stays solid.
  expect(isFree(map, 0, 0, 0.3)).toBe(false);
  expect(isFree(map, d.x - d.nx * 0.5, d.z - d.nz * 0.5, 0.1)).toBe(false);
});

test('a building over water has its door toward the land', () => {
  const place = town({ radius: 60, buildings: [solid('a', [square(-10, -6, 20, 12)], 9, { kind: 'food' })], ground: [{ rings: [square(-60, -60, 120, 64)], cls: 'water' }] });
  expect(make(place).doors[0]).toMatchObject({ x: 0, z: 6, nz: 1 });
});

test('a round tower has a door on its wall, facing out', () => {
  const ring = Array.from({ length: 120 }, (_, i) => [12 * Math.cos((i * Math.PI) / 60), 12 * Math.sin((i * Math.PI) / 60)]).flat();
  const d = make(town({ radius: 60, buildings: [solid('a', [ring])], streets: [street([-50, 25, 50, 25])] })).doors[0] as Door;
  expect(Math.hypot(d.x, d.z)).toBeCloseTo(12, 1);
  expect((d.x * d.nx + d.z * d.nz) / 12).toBeGreaterThan(0.99);
});

test('doors do not depend on the order of things', () => {
  const place = placeOf('levittown');
  const { doors } = make(place, 5);
  expect(make(place, 5).doors).toEqual(doors);
  // The last building stands far from the first ones.
  const fewer = { ...place, buildings: place.buildings.slice(0, -1) };
  const last = place.buildings.at(-1)?.rings[0] as number[];
  const far = (d: Door): boolean => d.building < fewer.buildings.length && Math.hypot(d.x - (last[0] as number), d.z - (last[1] as number)) > 60;
  expect(make(fewer, 5).doors.filter(far)).toEqual(doors.filter(far));
  const map = openMap(place);
  expect(doorsOf(place, 7, 5, map)).toEqual(doors.filter((d) => d.building === 7));
});

describe.each(LANDMARKS)('the doors of %s', (name) => {
  const place = placeOf(name);
  const bare = openMap(place);
  const { doors, map } = make(place);
  const { inLargest } = regionsOf(map);
  const by = place.buildings.map((_, i) => doors.filter((d) => d.building === i));

  test('every building has one, and it leads to where everybody walks', () => {
    const kinds = new Map<string, number[]>();
    by.forEach((list, i) => {
      const kind = place.buildings[i]?.kind ?? '';
      expect(list.length, `building ${i}`).toBeGreaterThan(0);
      // One, and one more for each piece of it that stands apart.
      expect(list.filter((d) => d.kind === 'main' || d.kind === 'open').length, `building ${i}`).toBeGreaterThan(0);
      kinds.set(kind, [...(kinds.get(kind) ?? []), list.length]);
      for (const d of list) {
        const out = outsideOf(d);
        expect(isFree(map, out.x, out.z, 0.3), `${d.kind} of ${i} at ${d.x}, ${d.z}`).toBe(true);
        expect(inLargest(out.x, out.z), `${d.kind} of ${i} at ${d.x}, ${d.z}`).toBe(true);
      }
    });
    const opened = by.filter((list) => list.some((d) => !regionsOf(bare).inLargest(outsideOf(d).x, outsideOf(d).z))).length;
    process.stdout.write(`${name}: ${doors.length} doors, ${opened} ways opened; ${[...kinds].map(([k, n]) => `${k} ${(n.reduce((a, b) => a + b, 0) / n.length).toFixed(1)}`).join(', ')}\n`);
  });

  test('none overlaps another or sits in a corner', () => {
    for (const list of by) {
      for (const d of list) {
        const room = toCorner(place, d);
        const longest = Math.max(...groundWalls(place.buildings[d.building] as PlaceFile['buildings'][number]).map((w) => w.long));
        if (longest >= 2.4) expect(room - d.width / 2, `building ${d.building}`).toBeGreaterThan(0.3 - 1e-6);
        // Around the corner of a column there may be another gap.
        for (const o of list) if (o !== d && !(o.kind === 'open' && d.kind === 'open' && o.nx * d.nx + o.nz * d.nz < 0.99)) expect(Math.hypot(o.x - d.x, o.z - d.z)).toBeGreaterThan((o.width + d.width) / 2 - (o.nx * d.nx + o.nz * d.nz < 0.9 ? 0.9 : 0));
      }
    }
  });
});

test('a full-size place has its doors quickly', () => {
  const place = fullSize();
  const map = openMap(place);
  const began = performance.now();
  const doors = allDoors(place, 1, map);
  const took = performance.now() - began;
  process.stdout.write(`full size: ${doors.length} doors in ${Math.round(took)} ms\n`);
  // In this made-up place buildings stand in each other, so most of them need a way opened: many more than any real one.
  expect(took).toBeLessThan(9000);
}, 20_000);

test('the doors are the same whether or not anything else is put into the streets', () => {
  const place = placeOf('levittown');
  for (const rule of [1, 2] as const) expect(doorsOn(place, 1, rule)).toEqual(propsAndMap(place, 1, rule).doors);
});
