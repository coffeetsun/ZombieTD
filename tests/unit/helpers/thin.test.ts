import { expect, test } from 'vitest';
import { landmark } from '../../helpers/landmarks.ts';
import { thin } from '../../helpers/thin.ts';

const { raw } = landmark('sapporo-station');
const has = (of: (b: (typeof raw.buildings)[number]) => unknown) => (r: typeof raw): number => r.buildings.filter((b) => of(b) !== undefined).length;
const [heights, kinds, names] = [has((b) => b.height ?? b.floors ?? b.minHeight), has((b) => b.subtype ?? b.cls), has((b) => b.name)];

test('each loss takes one thing from a place and leaves the rest', () => {
  expect(Math.min(heights(raw), kinds(raw), names(raw), raw.points.length)).toBeGreaterThan(10);
  const low = thin(raw, 'heights');
  expect([heights(low), kinds(low), names(low), low.points.length]).toEqual([0, kinds(raw), names(raw), raw.points.length]);
  const plain = thin(raw, 'kinds');
  expect([heights(plain), kinds(plain), names(plain), plain.points.length]).toEqual([heights(raw), 0, names(raw), raw.points.length]);
  const empty = thin(raw, 'points');
  expect([heights(empty), kinds(empty), empty.points.length]).toEqual([heights(raw), kinds(raw), 0]);
  expect(names(thin(raw, 'names'))).toBe(0);
});

test('all of them at once leaves outlines and streets', () => {
  const bare = thin(raw, 'heights', 'kinds', 'points', 'names');
  expect([heights(bare), kinds(bare), names(bare), bare.points.length]).toEqual([0, 0, 0, 0]);
  expect(bare.buildings.map((b) => b.id)).toEqual(raw.buildings.map((b) => b.id));
  expect([bare.roads, bare.areas]).toEqual([raw.roads, raw.areas]);
  // What was given is not touched: landmarks are shared.
  expect(heights(raw)).toBeGreaterThan(10);
});
