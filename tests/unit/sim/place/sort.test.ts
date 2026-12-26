import { describe, expect, test } from 'vitest';
import { isSorted, SORTS_OF, type Sort, sortFits } from '../../../../src/content/sorts.ts';
import { sortOf } from '../../../../src/sim/place/sort.ts';
import type { Building, PlaceFile, PlacePoint } from '../../../../src/sim/place/shape.ts';
import { LANDMARKS, type Landmark } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square, town } from '../../../helpers/places.ts';

/** As in a save from before buildings had a sort. */
const older = (place: PlaceFile): PlaceFile => ({ ...place, buildings: place.buildings.map((b) => ({ ...b, sort: null })) });
const named = (landmark: Landmark, name: string): number => placeOf(landmark).buildings.findIndex((b) => b.name === name);

describe.each(LANDMARKS)('%s', (name) => {
  const place = placeOf(name);
  test('every building of a broad kind has a sort of its kind, and no other has one', () => {
    const count = new Map<string, number>();
    place.buildings.forEach((b, i) => {
      const sort = sortOf(place, i, 1);
      if (!isSorted(b.kind)) return expect(sort).toBeNull();
      expect(sort !== null && sortFits(sort, b.kind), `${i}: ${b.kind} ${sort}`).toBe(true);
      count.set(`${b.kind} ${sort}`, (count.get(`${b.kind} ${sort}`) ?? 0) + 1);
    });
    process.stdout.write(`${name}: ${[...count].sort().map(([k, n]) => `${n} ${k}`).join(', ')}\n`);
  });

  test('without the map’s word it has one too, and the same each time', () => {
    const old = older(place);
    const once = old.buildings.map((_, i) => sortOf(old, i, 1));
    expect(old.buildings.every((b, i) => !isSorted(b.kind) || sortFits(once[i] as Sort, b.kind))).toBe(true);
    const again = older(place);
    // Whichever is asked first.
    expect(again.buildings.map((_, i) => i).reverse().map((i) => sortOf(again, i, 1)).reverse()).toEqual(once);
  });
});

test('what has a name is what its name says, with the map’s word and without it', () => {
  const list: [Landmark, string, Sort][] = [
    ['bowdoin-square', 'Saint Josephs Catholic Church', 'church'], ['bowdoin-square', 'Old West Church', 'church'], ['bowdoin-square', 'Church of St. John the Evangelist', 'church'],
    ['harvard-yard', 'Memorial Church', 'church'], ['harvard-yard', 'The First Parish in Cambridge', 'church'], ['shibuya-crossing', '御嶽神社', 'shrine'],
    ['bowdoin-square', 'West End Branch Boston Public Library', 'library'], ['harvard-yard', 'Houghton Library', 'library'], ['harvard-yard', 'Lamont Library', 'library'],
    ['bowdoin-square', 'Otis House Museum', 'museum'], ['harvard-yard', 'Harvard Art Museums', 'museum'], ['marina-bay-sands', 'Red Dot Design Museum', 'museum'],
    ['marina-bay-sands', 'Singtel Waterfront Theatre', 'theatre'], ['marina-bay-sands', 'IMBA Theatre', 'theatre'],
    ['bowdoin-square', 'Edward W. Brooke Courthouse', 'civic'], ['shibuya-crossing', '宇田川交番', 'civic'], ['digbeth', 'Digbeth Police Station', 'civic'],
    ['sapporo-station', '札幌駅', 'rail'], ['shibuya-crossing', '渋谷', 'rail'],
    ['digbeth', 'Moor Street Car Park', 'decks'], ['digbeth', 'Jaguar', 'workshop'], ['digbeth', 'HSG Motor Services', 'workshop'], ['digbeth', 'Latifs Warehouse', 'warehouse'], ['digbeth', 'Wild No. 4 Works', 'factory'],
  ];
  for (const [landmark, name, sort] of list) {
    const i = named(landmark, name);
    expect(i, name).toBeGreaterThanOrEqual(0);
    expect(sortOf(placeOf(landmark), i, 1), name).toBe(sort);
    expect(sortOf(older(placeOf(landmark)), i, 1), `${name}, from an old save`).toBe(sort);
  }
});

test('small stations are ways down to a train below, and large ones have trains of their own', () => {
  for (const landmark of LANDMARKS) placeOf(landmark).buildings.forEach((b, i) => {
    if (b.kind !== 'station') return;
    const large = Math.abs(b.rings[0]?.reduce((s, v, k, r) => (k % 2 === 0 ? s + v * (r[(k + 3) % r.length] as number) - (r[(k + 2) % r.length] as number) * (r[k + 1] as number) : s), 0) ?? 0) / 2;
    expect(sortOf(placeOf(landmark), i, 1), `${landmark} ${i} ${large.toFixed(0)}`).toBe(large > 600 ? 'rail' : 'metro');
  });
});

const point = (more: Partial<PlacePoint>): PlacePoint => ({ x: 1, z: 2, cls: 'service', kind: 'public', gives: null, trade: 'office', name: null, building: 0, ...more });
const alone = (more: Partial<Building>, points: PlacePoint[] = [], size = 20): PlaceFile => ({ ...town({ buildings: [solid('a', [square(0, 0, size)], 5, { ...more, shops: points.map((_, i) => i) })] }), points });

test('the map’s word goes before a name, and a name before who is in it', () => {
  expect(sortOf(alone({ kind: 'industrial', sort: 'farm', name: 'Old Factory' }), 0, 1)).toBe('farm');
  expect(sortOf(alone({ kind: 'public', name: 'Central Library' }, [point({ name: 'City Museum' })]), 0, 1)).toBe('library');
  expect(sortOf(alone({ kind: 'public' }, [point({ name: 'City Museum' })]), 0, 1)).toBe('museum');
  // A name that says nothing leaves it to who is in it.
  expect(sortOf(alone({ kind: 'public', name: 'Block 7' }, [point({ name: 'City Museum' })]), 0, 1)).toBe('museum');
  // A word that fits no such building any more says nothing.
  expect(sortFits(sortOf(alone({ kind: 'misc', sort: 'church' }), 0, 1) as Sort, 'misc')).toBe(true);
});

test('who rents a room in a building does not say what it is, where its own name does or its size', () => {
  const tenant = [point({ kind: 'station', name: 'Tokyo Station Bus Terminal' })];
  expect(sortOf(alone({ kind: 'station', name: 'Tokyo Station' }, tenant, 100), 0, 1)).toBe('rail');
  expect(sortOf(alone({ kind: 'station' }, tenant, 100), 0, 1)).toBe('rail');
  expect(sortOf(alone({ kind: 'station' }, [point({ kind: 'station', name: 'Marunouchi Subway Line' })], 100), 0, 1)).toBe('rail');
  // A small one without a name is what stands on its sign.
  expect(sortOf(alone({ kind: 'station' }, tenant, 20), 0, 1)).toBe('bus');
  expect(sortOf(alone({ kind: 'station', name: 'Ueno Metro Station' }, [], 30), 0, 1)).toBe('metro');
});

test('a street is no saint, and not every court is one of law', () => {
  const of = (name: string): Sort | null => sortOf(alone({ kind: 'public', name }), 0, 1);
  expect(['Main St Community Center', 'Elm St. Hall', 'Royal Court Theatre', 'St James Theatre', 'Basketball Court Sports Centre', 'St. Paul', 'County Court', 'The Old Court House', 'Moakley Courthouse', 'St John Library'].map(of)).toEqual(['hall', 'hall', 'theatre', 'theatre', 'sports', 'church', 'civic', 'civic', 'civic', 'library']);
});

test('places of worship are of the faith that they are named after', () => {
  const of = (name: string | null, sort: Sort | null = 'worship'): Sort | null => sortOf(alone({ kind: 'public', name, sort }), 0, 1);
  expect(['Masjid Sultan', 'St Mary’s', '浅草寺', '明治神宮', '灵隐寺', 'Beth Israel Synagogue', '基督教会', '清真寺', 'Sri Mariamman Temple'].map((n) => of(n))).toEqual(['mosque', 'church', 'temple', 'shrine', 'temple', 'synagogue', 'church', 'mosque', 'temple']);
  expect(of(null)).toBe('worship');
});

test('buses and ferries are told by their names', () => {
  const of = (name: string): Sort | null => sortOf(alone({ kind: 'station', name }, [], 30), 0, 1);
  expect([of('Digbeth Coach Station'), of('渋谷バスターミナル'), of('Star Ferry Pier'), of('地铁站')]).toEqual(['bus', 'bus', 'ferry', 'metro']);
});

test('without any hint the seed decides, by size', () => {
  const many = (kind: 'industrial' | 'misc', size: number): Set<Sort | null> => new Set(Array.from({ length: 60 }, (_, seed) => sortOf(alone({ kind }, [], size), 0, seed)));
  expect([...many('industrial', 45)].every((s) => s === 'warehouse' || s === 'factory' || s === 'depot')).toBe(true);
  expect(many('industrial', 45).size).toBeGreaterThan(1);
  expect(many('industrial', 12).has('workshop')).toBe(true);
  expect(many('misc', 3).size).toBeGreaterThan(2);
  expect(Object.keys(SORTS_OF)).toHaveLength(5);
});

test('beside houses stand sheds and garages', () => {
  const houses = [0, 1, 2, 3].map((i) => solid(`h${i}`, [square(i * 14, 0, 9)], 6, { kind: 'house' }));
  const sorts = Array.from({ length: 40 }, (_, seed) => sortOf(town({ buildings: [solid('s', [square(12, 14, 3.5, 5.5)], 3, { kind: 'misc' }), ...houses] }), 0, seed));
  expect(sorts.filter((s) => s === 'shed' || s === 'garage').length).toBeGreaterThan(30);
});
