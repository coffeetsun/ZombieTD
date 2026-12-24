import { expect, test } from 'vitest';
import type { Kind } from '../../../src/content/kinds.ts';
import { S } from '../../../src/content/strings/zh.ts';
import type { PlaceFile } from '../../../src/sim/place/shape.ts';
import { tagsFor } from '../../../src/ui/areaMap.ts';
import { twoBuildings } from '../sim/place/twoBuildings.ts';

const HERE = { x: 0, z: 0 };

/** A place of these buildings, each 4 m square with its middle at x, 0. */
function placeOf(...list: [x: number, kind: Kind, name?: string][]): PlaceFile {
  const base = twoBuildings();
  const pattern = base.buildings[1];
  if (!pattern) throw new Error('no pattern');
  const buildings = list.map(([x, kind, name], i) => ({
    ...pattern,
    id: String(i),
    kind,
    name: name ?? null,
    rings: [[x - 2, -2, x + 2, -2, x + 2, 2, x - 2, 2]],
  }));
  return { ...base, buildings, points: [] };
}

test('nearest first, by name or else by kind, in the middle of the building', () => {
  const place = placeOf([300, 'hospital', 'Far'], [-20, 'supermarket'], [100, 'police_fire', 'Post']);
  expect(tagsFor(place, HERE, 10)).toEqual([
    { x: -20, z: 0, label: S.kind_supermarket, kind: 'supermarket' },
    { x: 100, z: 0, label: 'Post', kind: 'police_fire' },
    { x: 300, z: 0, label: 'Far', kind: 'hospital' },
  ]);
  expect(tagsFor(place, { x: 290, z: 0 }, 1).map((t) => t.label)).toEqual(['Far']);
});

test('no more than the limit', () => {
  const place = placeOf(...Array.from({ length: 9 }, (_, i): [number, Kind] => [i * 100, 'food']));
  expect(tagsFor(place, HERE, 4).map((t) => t.x)).toEqual([0, 100, 200, 300]);
  expect(tagsFor(place, HERE, 0)).toEqual([]);
});

test('two of one name side by side get one tag, further apart they get two', () => {
  expect(tagsFor(placeOf([0, 'shop', 'Mart'], [10, 'shop', 'Mart']), HERE, 9)).toHaveLength(1);
  expect(tagsFor(placeOf([0, 'shop', 'Mart'], [10, 'shop', 'Other']), HERE, 9)).toHaveLength(2);
  expect(tagsFor(placeOf([0, 'shop', 'Mart'], [50, 'shop', 'Mart']), HERE, 9)).toHaveLength(2);
});

test('nothing worth a tag gives none', () => {
  expect(tagsFor(placeOf([0, 'flats', 'Home'], [10, 'office'], [20, 'misc']), HERE, 9)).toEqual([]);
});
