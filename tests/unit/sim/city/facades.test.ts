import { expect, test } from 'vitest';
import type { Colour } from '../../../../src/core/colour.ts';
import { FRONTS, STYLES } from '../../../../src/content/surfaces.ts';
import { KINDS } from '../../../../src/content/kinds.ts';
import { baysAround, baysOf, doorTileOf, frontOf, runsOf, spotOn, storeysOf, styleOf, tintOf } from '../../../../src/sim/city/facades.ts';
import { solid, square } from '../../../helpers/places.ts';

test('a wall is cut into bays of 3 m in its middle, with blank wall at both ends', () => {
  expect(baysOf(12)).toEqual({ bays: 4, blank: 0 });
  expect(baysOf(13)).toEqual({ bays: 4, blank: 0.5 });
  expect(baysOf(1.5)).toEqual({ bays: 0, blank: 0.75 });
  expect(baysOf(0.4).bays).toBe(0);
  expect(baysOf(300)).toEqual({ bays: 100, blank: 0 });
});

test('a round tower has one wall around it and a box has four', () => {
  const round = Array.from({ length: 48 }, (_, i) => [20 * Math.cos((i * Math.PI) / 24), 20 * Math.sin((i * Math.PI) / 24)]).flat();
  const around = runsOf(round);
  expect(around).toHaveLength(48);
  expect(new Set(around.map((e) => e.long)).size).toBe(1);
  expect(around[0]?.long).toBeCloseTo(125.6, 0);
  // Each edge goes on where the one before ended.
  const sorted = around.toSorted((a, b) => a.from - b.from);
  sorted.slice(1).forEach((e, i) => expect(e.from).toBeCloseTo((sorted[i]?.to ?? 0), 6));
  const box = runsOf(square(0, 0, 12, 7));
  expect(box.map((e) => [e.from, e.to, e.long])).toEqual([[0, 12, 12], [0, 7, 7], [0, 12, 12], [0, 7, 7]]);
});

test('storeys end exactly at the roof', () => {
  expect(storeysOf([4.5, 3, 3, 3], 0, 13.5)).toEqual({ low: 0, first: 4.5, each: 3, count: 4 });
  expect(storeysOf([3], 0, 3)).toEqual({ low: 0, first: 3, each: 3, count: 1 });
  // A tower that stands on a podium has no ground floor.
  expect(storeysOf([4, 4, 4, 4, 4], 8, 20)).toEqual({ low: 8, first: 0, each: 4, count: 3 });
  // A part that ends between two floors.
  const odd = storeysOf([4, 3, 3, 3], 0, 11);
  expect(odd.first + odd.each * (odd.count - 1)).toBeCloseTo(11, 9);
  // One very tall room still has rows of windows of a likely height.
  const hall = storeysOf([26], 0, 26);
  expect(hall.count).toBeGreaterThan(4);
  expect(hall.each).toBeGreaterThan(3);
  expect(hall.each).toBeLessThan(5.5);
  expect(hall.first + hall.each * (hall.count - 1)).toBeCloseTo(26, 9);
});

test('each storey has its own tile: the ground floor, the last under the roof, and the rest', () => {
  const s = storeysOf([3, 3, 3, 3], 0, 12);
  const at = (y: number, u = 1): string => spotOn(s, 4, u, y).part;
  expect([at(1), at(4), at(8), at(10)]).toEqual(['ground', 'upper', 'upper', 'upper']);
  // The line under the roof lies over whatever the last storey is.
  expect(at(11.9)).toBe('top');
  // Beyond the bays there is only wall.
  expect(at(4, -0.2)).toBe('blank');
  expect(at(4, 12.1)).toBe('blank');
  // The line under the roof goes on from corner to corner.
  expect(at(11.9, -0.2)).toBe('top');
  // And above the roof line, the parapet.
  expect(at(12.3)).toBe('blank');
});

test('a tile begins at every floor, and is never stretched', () => {
  const s = storeysOf([4.5, 3.8, 3.8, 3.8], 0, 15.9);
  for (const floor of [0, 4.5, 8.3, 12.1]) expect(spotOn(s, 4, 1, floor + 1e-6).row).toBeCloseTo(96, 3);
  for (const top of [4.5, 8.3, 12.1, 15.9]) expect(spotOn(s, 4, 1, top - 1e-6).row).toBeCloseTo(0, 3);
  // Going up, one metre is always 32 rows, but for the jumps where the plain stretch is used again.
  let jumps = 0;
  for (let y = 0.001; y < 4.49; y += 0.001) {
    const step = spotOn(s, 4, 1, y).row - spotOn(s, 4, 1, y + 0.001).row;
    if (Math.abs(step - 0.032) > 1e-6) {
      jumps++;
      expect(spotOn(s, 4, 1, y).row).toBeGreaterThan(7.9);
      expect(spotOn(s, 4, 1, y + 0.001).row).toBeLessThan(24);
    }
  }
  expect(jumps).toBeGreaterThan(0);
  expect(jumps).toBeLessThan(6);
});

test('a storey lower than a tile loses its top and not its foot', () => {
  const s = storeysOf([2.2], 0, 2.2);
  expect(spotOn(s, 2, 1, 0.5).row).toBeCloseTo(80, 6);
  expect(spotOn(s, 2, 1, 1.8).row).toBeCloseTo(96 - 57.6, 6);
});

test('a building has its style from the seed, and a street of them is not all alike', () => {
  const many = (kind: 'flats' | 'shop', seed: number) => Array.from({ length: 200 }, (_, i) => styleOf(solid(`b${i}`, [square(0, 0, 9)], 9, { kind }), seed));
  expect(many('flats', 5)).toEqual(many('flats', 5));
  expect(many('flats', 5)).not.toEqual(many('flats', 6));
  for (const kind of ['flats', 'shop'] as const) expect(new Set(many(kind, 5)).size).toBeGreaterThanOrEqual(3);
  for (const kind of KINDS) expect(styleOf(solid('a', [square(0, 0, 9)], 60, { kind }), 1)).toBeTruthy();
});

test('shops show themselves to the street, and flats without any do not', () => {
  const front = (more: Parameters<typeof solid>[3]) => frontOf(solid('a', [square(0, 0, 9)], 12, more), 1);
  expect(front({ kind: 'flats' })).toBeNull();
  expect(front({ kind: 'flats', shops: [3] })).toMatch(/^front-/);
  expect(front({ kind: 'office', shops: [3] })).toMatch(/^front-/);
  expect(front({ kind: 'hotel', shops: [3] })).toMatch(/^front-/);
  expect(front({ kind: 'shop' })).toMatch(/^front-/);
  expect(front({ kind: 'school', shops: [3] })).toBeNull();
});

test('tints stay close to white, and only paint has colours', () => {
  const spread = (c: Colour): number => Math.max(...c) - Math.min(...c);
  const tints = (style: 'office-stone' | 'house-siding') => Array.from({ length: 100 }, (_, i) => tintOf(solid(`b${i}`, [square(0, 0, 9)]), style, 1));
  for (const t of tints('office-stone')) for (const v of t) expect(v).toBeGreaterThanOrEqual(255 * 0.84);
  expect(Math.max(...tints('office-stone').map(spread))).toBeLessThan(16);
  expect(Math.max(...tints('house-siding').map(spread))).toBeGreaterThan(24);
});

test('bays stand around the doors of a wall, and are cut off only where a door is near a corner', () => {
  expect(baysAround(12, [])).toEqual({ bays: 4, blank: 0, cut: false });
  // A door in the middle of 12 m has a bay to itself, and one on each side.
  expect(baysAround(12, [6])).toEqual({ bays: 3, blank: 1.5, cut: false });
  expect(baysAround(20, [10, 4])).toEqual({ bays: 5, blank: 2.5, cut: false });
  expect(baysAround(2, [1])).toEqual({ bays: 1, blank: -0.5, cut: true });
  expect(baysAround(10, [9])).toEqual({ bays: 3, blank: 1.5, cut: true });
});

test('a door is drawn on the ground floor of its bay only', () => {
  const storeys = storeysOf([4.5, 3, 3], 0, 10.5);
  expect(spotOn(storeys, 5, 7, 1, 2).part).toBe('door');
  expect(spotOn(storeys, 5, 4, 1, 2).part).toBe('ground');
  expect(spotOn(storeys, 5, 7, 5, 2).part).toBe('upper');
});

test('the picture of a door is as wide as the door', () => {
  const wide = /(double|glass-shut|flats-slab-door|flats-tiled-door|flats-shophouse-door|police-door|office-glass-door|office-banded-door|mall-.*-door|hospital-door|school-door|hotel-.*-door|station-door|public-.*-door|office-stone-door)$/;
  for (const style of STYLES) {
    for (const front of [null, ...FRONTS] as const) {
      expect(doorTileOf(style, front, { kind: 'main', width: 1.8 }), `${style} ${front}`).toMatch(wide);
      expect(doorTileOf(style, front, { kind: 'main', width: 0.9 }), `${style} ${front}`).not.toMatch(wide);
    }
    expect(doorTileOf(style, null, { kind: 'shop', width: 0.9 })).toBe('front-glass-single');
    expect(doorTileOf(style, 'front-awning', { kind: 'back', width: 0.9 })).toBe('door-back');
    expect(doorTileOf(style, null, { kind: 'bay', width: 3 })).toBe('door-bay');
  }
});
