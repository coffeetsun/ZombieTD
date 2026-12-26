import { beforeAll, describe, expect, test } from 'vitest';
import { makePlace, sketchPlace } from '../../../../src/sim/place/make.ts';
import type { RawFeatures } from '../../../../src/sim/place/raw.ts';
import { type Building, type PlaceFile, PlaceSchema } from '../../../../src/sim/place/shape.ts';
import { summarise } from '../../../../src/sim/place/summary.ts';
import { area } from '../../../../src/core/poly.ts';
import { box, building, CENTRE, houses, lonLat, raw, ring, shopAt } from './rawTown.ts';

/** Which way of making a place is asked: the second does all that the first did where the map says enough. */
let making: 1 | 2 = 1;
const make = (features: RawFeatures, seed = 1): PlaceFile => {
  const r = makePlace(features, seed, CENTRE, 800, making);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
/** Food, medicine and tools standing in no building, so that no building under test is made to give them. */
const needs = [shopAt(-500, 0, 'cafe', 'need'), shopAt(-500, 1, 'pharmacy_and_drug_store', 'need'), shopAt(-500, 2, 'hardware_store', 'need')];
/** The buildings under test, with 30 houses far off to make it a place. */
const town = (buildings: RawFeatures['buildings'], more: Partial<RawFeatures> = {}, seed = 1): PlaceFile =>
  make(raw([...buildings, ...houses(30)], { ...more, points: [...(more.points ?? []), ...needs] }), seed);
const find = (p: PlaceFile, id: string): Building => {
  const b = p.buildings.find((x) => x.id === id);
  if (!b) throw new Error(`no building ${id}`);
  return b;
};
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);

describe.each([1, 2] as const)('by the %i. way of making it', (way) => {
  beforeAll(() => void (making = way));

  if (way === 1) test('29 buildings are too few, 30 are a place', () => {
    expect(makePlace(raw(houses(29)), 1, CENTRE, 800, 1)).toEqual({ ok: false, error: 'too-few-buildings' });
    expect(make(raw(houses(30))).buildings).toHaveLength(30);
  });

  test('buildings outside do not count, and one on the edge is kept whole', () => {
    const p = town([building('far', 900, 0, 20), building('edge', 785, 0, 20)]);
    expect(p.buildings.some((b) => b.id === 'far')).toBe(false);
    expect(Math.max(...(find(p, 'edge').rings[0] ?? []))).toBeCloseTo(805, 1);
  });

  test('two pieces of one id become one building with both as parts', () => {
    const p = town([building('cut', 0, 0, 20, { cutByTile: true }), building('cut', 20, 0, 10, { d: 20, cutByTile: true })]);
    expect(p.buildings.filter((b) => b.id === 'cut')).toHaveLength(1);
    const b = find(p, 'cut');
    expect(b.parts).toHaveLength(2);
    expect(b.parts.map((part) => [part.base, part.height])).toEqual([[0, b.height], [0, b.height]]);
  });

  test('two copies of one piece are one, and the larger is kept', () => {
    const p = town([building('twice', 0, 0, 20, { d: 19.5 }), building('twice', 0, 0, 20)]);
    const b = find(p, 'twice');
    expect(b.parts).toEqual([]);
    expect(Math.max(...(b.rings[0] ?? []))).toBeCloseTo(20, 1);
  });

  test('a part lands in its parent, and the tallest part gives the height', () => {
    const p = town([
      building('tower', 0, 0, 40, { height: 20, subtype: 'commercial', cls: 'office' }),
      building('podium', 0, 0, 40, { height: 10, partOf: 'tower' }),
      building('shaft', 10, 10, 20, { height: 60, minHeight: 10, partOf: 'tower' }),
      building('orphan', 100, 100, 20, { height: 60, partOf: 'nobody' }),
    ]);
    const b = find(p, 'tower');
    expect(b.parts.map((x) => [x.base, x.height])).toEqual([[0, 10], [10, 60]]);
    expect(b.height).toBe(60);
    expect(p.buildings).toHaveLength(31);
  });

  test('a tower drawn only from its upper parts still stands on its outline', () => {
    const b = find(
      town([
        building('t', 0, 0, 40, { height: 60, cls: 'office' }),
        building('up', 10, 10, 10, { height: 60, minHeight: 12, partOf: 't' }),
      ]),
      't',
    );
    expect(b.parts).toHaveLength(2);
    expect(b.parts.some((x) => x.base === 0 && x.height === 12)).toBe(true);
  });

  test('real heights become floors by the kind', () => {
    const p = town([
      building('flats', 0, 0, 20, { height: 12, cls: 'apartments' }),
      building('works', 50, 0, 20, { height: 12, cls: 'industrial' }),
      building('low', 100, 0, 20, { height: 1.2, cls: 'house' }),
    ]);
    expect(find(p, 'flats')).toMatchObject({ floors: [3, 3, 3, 3], height: 12, heightFrom: 'real', kind: 'flats', kindFrom: 'data' });
    expect(find(p, 'works')).toMatchObject({ floors: [12], kind: 'industrial' });
    expect(find(p, 'low').floors).toHaveLength(1);
  });

  test('a real floor count always wins', () => {
    const p = town([
      building('five', 0, 0, 20, { height: 30, floors: 5, cls: 'apartments' }),
      building('hall', 50, 0, 20, { height: 20, floors: 4, cls: 'industrial' }),
      building('counted', 100, 0, 20, { floors: 7, cls: 'office' }),
    ]);
    expect(find(p, 'five').floors).toEqual([6, 6, 6, 6, 6]);
    expect(find(p, 'five').height).toBe(30);
    expect(find(p, 'hall').floors).toHaveLength(4);
    const counted = find(p, 'counted');
    expect(counted.heightFrom).toBe('floors');
    expect(counted.height).toBeCloseTo(26.6);
  });

  test('a ground floor of shops is 4.5 m under flats', () => {
    const b = find(town([building('b', 0, 0, 20, { height: 13.5, cls: 'apartments' })], { points: [shopAt(5, 5, 'cafe')] }), 'b');
    expect(b.kind).toBe('flats');
    expect(b.floors).toEqual([4.5, 3, 3, 3]);
  });

  test('a missing height is guessed from neighbours of the same kind, in whole floors', () => {
    const near = [0, 1, 2].map((i) => building(`n${i}`, i * 30, 0, 20, { height: 30, cls: 'apartments' }));
    for (let seed = 1; seed <= 20; seed++) {
      const b = find(town([...near, building('mine', 0, 40, 20, { cls: 'apartments' })], {}, seed), 'mine');
      expect(b.heightFrom).toBe('guessed');
      expect(b.height).toBeGreaterThanOrEqual(0.6 * 0.85 * 30);
      expect(b.height).toBeLessThanOrEqual(1.8 * 1.15 * 30);
      expect(b.height % 3).toBeCloseTo(0);
      expect(b.floors).toHaveLength(Math.round(b.height / 3));
    }
  });

  test('a guess never makes a needle of a small building', () => {
    const near = [0, 1, 2].map((i) => building(`n${i}`, i * 30, 0, 8, { height: 200, cls: 'apartments' }));
    for (let seed = 1; seed <= 10; seed++) {
      const b = find(town([...near, building('mine', 0, 40, 6, { cls: 'apartments' })], {}, seed), 'mine');
      expect(b.height).toBeLessThanOrEqual(6 * 4 * 1.15 + 1.5);
    }
  });

  test('neighbours too far off, or too few, do not count', () => {
    const far = [0, 1, 2].map((i) => building(`n${i}`, i * 30, 0, 20, { height: 90, cls: 'apartments' }));
    const b = find(town([...far, building('mine', 0, 300, 20, { cls: 'apartments' })]), 'mine');
    expect(b.height).toBeLessThan(20);
    const two = find(town([...far.slice(0, 2), building('mine', 0, 40, 20, { cls: 'apartments' })]), 'mine');
    expect(two.height).toBeLessThan(20);
  });

  test('the same seed gives the same place, another seed another skyline', () => {
    const features = raw([
      ...houses(40, { floors: undefined }),
      ...[0, 1, 2, 3, 4].map((i) => building(`f${i}`, i * 30, 0, 20, { cls: 'apartments' })),
    ]);
    expect(JSON.stringify(make(features, 7))).toBe(JSON.stringify(make(features, 7)));
    const heights = (seed: number) => make(features, seed).buildings.map((b) => b.height);
    expect(heights(7)).not.toEqual(heights(8));
  });

  if (way === 1) test('unsure shops are dropped, and a shop inside a building belongs to it', () => {
    const p = town([building('b', 0, 0, 20, { cls: 'retail', height: 4 })], {
      points: [shopAt(5, 5, 'cafe', 'unsure', 0.6), shopAt(5, 6, 'cafe', 'sure'), shopAt(50, 50, 'cafe', 'outside')],
    });
    expect(p.points.map((x) => x.name).filter((name) => name !== 'need').sort()).toEqual(['outside', 'sure']);
    const at = p.buildings.findIndex((b) => b.id === 'b');
    const [inside] = find(p, 'b').shops;
    expect(p.points[inside ?? -1]).toMatchObject({ name: 'sure', building: at, kind: 'food', gives: 'food', cls: 'shop' });
    expect(p.points.find((x) => x.name === 'outside')?.building).toBeNull();
  });

  test('a shop in the courtyard of a building is not inside it', () => {
    const b = building('b', 0, 0, 40);
    b.rings.push(box(10, 10, 20));
    expect(find(town([b], { points: [shopAt(20, 20, 'cafe')] }), 'b').shops).toEqual([]);
  });

  test('the shops inside say what a building is', () => {
    const many = Array.from({ length: 12 }, (_, i) => shopAt(205 + i * 4, 10, i === 0 ? 'grocery_store' : 'fashion_and_apparel_store'));
    const p = town(
      [
        building('eat', 0, 0, 12, { height: 4 }),
        building('super', 50, 0, 30, { height: 6 }),
        building('mall', 200, 0, 60, { height: 18 }),
        building('mixed', 300, 0, 20, { height: 4 }),
        building('tall', 350, 0, 20, { height: 60 }),
      ],
      {
        points: [
          shopAt(3, 3, 'cafe'),
          shopAt(5, 5, 'restaurant'),
          shopAt(60, 5, 'grocery_store'),
          shopAt(62, 5, 'cafe'),
          shopAt(305, 5, 'cafe'),
          shopAt(306, 5, 'books_music_and_video_store'),
          shopAt(355, 5, 'grocery_store'),
          ...many,
        ],
      },
    );
    expect(find(p, 'eat')).toMatchObject({ kind: 'food', kindFrom: 'shops' });
    expect(find(p, 'super')).toMatchObject({ kind: 'supermarket', kindFrom: 'shops', floors: [6] });
    expect(find(p, 'mall').kind).toBe('mall');
    expect(find(p, 'mixed').kind).toBe('shop');
    // one supermarket under twenty floors does not make them all one room
    expect(find(p, 'tall').kind).toBe('flats');
  });

  test('a public building that is mostly police or fire brigade is their station', () => {
    // The map has no word for a police station: it says that it is public, and only the points say what is in it.
    const p = town(
      [
        building('police', 0, 0, 20, { height: 19, subtype: 'civic' }),
        building('hall', 60, 0, 20, { height: 8, subtype: 'civic' }),
        building('church', 120, 0, 20, { height: 8, subtype: 'religious', cls: 'church' }),
      ],
      { points: [shopAt(5, 5, 'police_station'), shopAt(65, 5, 'police_station'), shopAt(67, 5, 'community_center'), shopAt(125, 5, 'police_station')] },
    );
    expect(['police', 'hall', 'church'].map((id) => find(p, id).kind)).toEqual(['police_fire', 'public', 'public']);
  });

  if (way === 1) test('with nothing to go on, size decides', () => {
    const p = town([
      building('kiosk', 0, 0, 3, { height: 3 }),
      building('home', 50, 0, 10, { height: 6 }),
      building('block', 100, 0, 15, { height: 30 }),
      building('shed', 200, 0, 70, { height: 8 }),
    ]);
    expect(['kiosk', 'home', 'block', 'shed'].map((id) => find(p, id).kind)).toEqual(['misc', 'house', 'flats', 'industrial']);
    expect(find(p, 'home').kindFrom).toBe('guessed');
  });

  test('a building with nothing to go on follows its neighbours', () => {
    const offices = [0, 1, 2, 3].map((i) => building(`o${i}`, i * 40, 0, 25, { height: 38, cls: 'office' }));
    expect(find(town([...offices, building('mine', 40, 50, 25, { height: 38 })]), 'mine').kind).toBe('office');
  });

  test('streets: classes, widths, levels, and cut at the edge', () => {
    const road = (z: number, cls: string, more: Partial<RawFeatures['roads'][number]> = {}) => ({
      pts: ring([-900, z], [900, z]),
      cls,
      level: 'ground' as const,
      ...more,
    });
    const p = town([], {
      roads: [
        road(0, 'primary'),
        road(10, 'residential', { width: 6.25 }),
        road(20, 'footway', { level: 'bridge' }),
        road(30, 'steps', { level: 'unknown' }),
        road(40, 'standard_gauge', { subtype: 'rail', level: 'tunnel' }),
        road(50, 'service'),
        road(2000, 'primary'),
      ],
    });
    expect(p.streets.map((s) => [s.cls, s.width, s.level])).toEqual([
      ['main', 14, 'ground'],
      ['street', 6.25, 'ground'],
      ['footpath', 2, 'bridge'],
      ['steps', 2, 'ground'],
      ['rail', 4, 'tunnel'],
      ['lane', 5, 'ground'],
    ]);
    expect(p.streets[0]?.pts.map(Math.round)).toEqual([-800, 0, 800, 0].map((v) => v + 0));
  });

  test('ground: water, green, paved, rail, and nothing for what the game does not draw', () => {
    const area = (cls: string, x: number, w = 40) => ({ rings: [box(x, 100, w)], cls });
    const p = town([building('roof', 300, 90, 80, { height: 50 })], {
      areas: [area('water', 0), area('park', 50), area('pedestrian', 100), area('railway', 150), area('residential', 200), area('water', 310, 10)],
    });
    // the last is a pool on a roof
    expect(p.ground.map((g) => g.cls)).toEqual(['water', 'green', 'paved', 'rail']);
  });

  test('trees are kept, inside the circle only', () => {
    const tree = (x: number) => ({ lon: lonLat(x, 0)[0], lat: lonLat(x, 0)[1], cls: 'tree' as const });
    expect(town([], { points: [tree(10), tree(900)] }).points.filter((x) => x.cls === 'tree')).toEqual([
      { x: 10, z: 0, cls: 'tree', kind: null, gives: null, trade: null, name: null, building: null },
    ]);
  });

  if (way === 1) test('what is missing is given to real buildings, and none is added', () => {
    const p = make(raw([...houses(30), building('hut', 0, 0, 20, { height: 5 }), building('hut2', 50, 0, 20, { height: 5 }), building('hut3', 0, 50, 22, { height: 5 })]));
    expect(p.buildings).toHaveLength(33);
    const given = p.buildings.filter((b) => b.kindFrom === 'essential');
    expect(given.map((b) => b.kind).sort()).toEqual(['industrial', 'shop', 'supermarket']);
    expect(given.every((b) => b.id.startsWith('hut'))).toBe(true);
    expect(summarise(p).essentials).toEqual({ food: 1, medicine: 1, tools: 1 });
  });

  if (way === 1) test('even a place of nothing but houses gets all three', () => {
    expect(summarise(make(raw(houses(30)))).essentials).toEqual({ food: 1, medicine: 1, tools: 1 });
  });

  if (way === 1) test('a place that has them all is left alone', () => {
    const points = [shopAt(5, 5, 'convenience_store'), shopAt(6, 6, 'pharmacy_and_drug_store'), shopAt(7, 7, 'hardware_store')];
    const p = make(raw([building('b', 0, 0, 20, { cls: 'retail', height: 4 }), ...houses(30)], { points }));
    expect(p.buildings.filter((b) => b.kindFrom === 'essential')).toEqual([]);
    expect(summarise(p).essentials).toEqual({ food: 1, medicine: 1, tools: 1 });
  });

  test('the summary counts every building once', () => {
    const p = town([building('a', 0, 0, 20, { height: 80, cls: 'office' }), building('b', 50, 0, 20, { cls: 'hotel' })]);
    const s = summarise(p);
    expect(s.buildings).toBe(32);
    expect(sum(Object.values(s.byKind))).toBe(32);
    expect(sum(Object.values(s.heightFrom))).toBe(32);
    expect(s.byKind.hotel).toBe(1);
    expect(s.tallest).toBeGreaterThanOrEqual(80);
  });

  test('broken rings are left out without a fuss', () => {
    const p = town(
      [
        { id: 'bow', rings: [ring([0, 0], [10, 10], [10, 0], [0, 10])], cutByTile: false },
        { id: 'line', rings: [ring([0, 0], [10, 10])], cutByTile: false },
        { id: 'none', rings: [], cutByTile: false },
        { id: 'nan', rings: [[[Number.NaN, 10], [20, 10], [20, 10.0001]]], cutByTile: false },
      ],
      { roads: [{ pts: [], cls: 'primary', level: 'ground' }], areas: [{ rings: [], cls: 'water' }] },
    );
    expect(p.buildings).toHaveLength(30);
  });

  test('every place made fits the shape, has at most two decimals, and floors that add up', () => {
    const p = town(
      [
        building('a', 1.23456, 7.654321, 20.98765, { height: 33.333, cls: 'apartments' }),
        building('b', 50, 0, 20, { floors: 3, height: 10, cls: 'office' }),
        building('c', 100, 0, 20),
      ],
      { roads: [{ pts: ring([0.123456, 1.98765], [77.777777, 3.333333]), cls: 'primary', level: 'ground' }] },
    );
    expect(PlaceSchema.parse(p)).toEqual(p);
    const numbers = [
      ...p.buildings.flatMap((b) => [...b.rings.flat(), ...b.parts.flatMap((x) => x.rings.flat()), ...b.floors, b.height]),
      ...p.streets.flatMap((s) => s.pts),
    ];
    for (const n of numbers) expect(Number(n.toFixed(2))).toBe(n);
    for (const b of p.buildings) expect(sum(b.floors)).toBeCloseTo(b.height, 6);
  });

  test('a sketch has the streets and the land of the place it is for', () => {
    const features = raw(houses(30), {
      roads: [{ pts: ring([-900, 0], [900, 0]), cls: 'primary', level: 'ground' }],
      areas: [{ rings: [box(0, 100, 40)], cls: 'water' }],
    });
    const { streets, ground } = make(features);
    expect(sketchPlace(features, CENTRE, 800)).toEqual({ streets, ground });
    expect(streets).toHaveLength(1);
  });

  test('a building mapped with only a few small parts keeps its whole body', () => {
    const b = find(
      town([
        building('w', 0, 0, 40, { height: 20, cls: 'office' }),
        building('p', 0, 0, 10, { height: 30, partOf: 'w' }),
      ]),
      'w',
    );
    expect(b.parts.map((x) => [Math.round(Math.abs(area(x.rings[0] ?? []))), x.base, x.height])).toEqual([[1600, 0, 20], [100, 0, 30]]);
  });

  test('every outline turns one way and every hole the other, whichever way the map had them', () => {
    const reversed = (r: [number, number][]) => r.toReversed();
    const p = town([], {
      areas: [
        { rings: [box(0, 0, 40), box(10, 10, 5)], cls: 'water' },
        { rings: [reversed(box(100, 0, 40)), reversed(box(110, 10, 5))], cls: 'water' },
      ],
    });
    expect(p.ground.map((g) => g.rings.map((r) => Math.sign(area(r))))).toEqual([[1, -1], [1, -1]]);
  });
});
