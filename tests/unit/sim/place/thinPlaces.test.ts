import { describe, expect, test } from 'vitest';
import { type LatLon, toLatLon } from '../../../../src/core/geo.ts';
import { area, centroid, contains } from '../../../../src/core/poly.ts';
import { placeOf } from '../../../helpers/places.ts';
import { countryRoads } from '../../../../src/sim/city/country.ts';
import { placeProps } from '../../../../src/sim/city/props.ts';
import { betterPin, FEW_BUILDINGS, makePlace } from '../../../../src/sim/place/make.ts';
import type { RawFeatures } from '../../../../src/sim/place/raw.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { summarise } from '../../../../src/sim/place/summary.ts';
import { tradeOf } from '../../../../src/sim/place/trade.ts';
import { LANDMARKS, type Landmark, landmark } from '../../../helpers/landmarks.ts';
import { LOSSES, thin } from '../../../helpers/thin.ts';

const CENTRE: LatLon = { lat: 48, lon: 11 };
const at = (x: number, z: number): [number, number] => {
  const { lat, lon } = toLatLon(CENTRE, x, z);
  return [lon, lat];
};
const box = (x: number, z: number, w: number, d = w): [number, number][] => [at(x, z), at(x + w, z), at(x + w, z + d), at(x, z + d)];
type RawBuilding = RawFeatures['buildings'][number];
const house = (id: string, x: number, z: number, w = 11, d = w, more: Partial<RawBuilding> = {}): RawBuilding => ({ id, rings: [box(x, z, w, d)], cutByTile: false, ...more });
const features = (more: Partial<RawFeatures>): RawFeatures => ({ release: 'test', buildings: [], roads: [], areas: [], points: [], ...more });
/** Rows of plain houses, `apart` metres from middle to middle. */
const rows = (n: number, apart = 24): RawBuilding[] => Array.from({ length: n }, (_, i) => house(`h${i}`, (i % 10) * apart - 110, Math.floor(i / 10) * apart - 60));
const made = (raw: RawFeatures, seed = 1, centre = CENTRE, radius = 400): PlaceFile => {
  const r = makePlace(raw, seed, centre, radius);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const from = (name: Landmark, ...what: Parameters<typeof thin>[1][]): PlaceFile => {
  const { raw, centre, radius } = landmark(name);
  return made(thin(raw, ...what), 1, centre, radius);
};
const share = (p: PlaceFile, ...kinds: string[]): number => p.buildings.filter((b) => kinds.includes(b.kind)).length / p.buildings.length;
const sells = (p: PlaceFile): number => p.buildings.filter((b) => ['shop', 'food', 'supermarket', 'mall'].includes(b.kind) || b.shops.length > 0).length;

test('a place says which way of making it was used, and the older ones are still there', () => {
  const { raw, centre, radius } = landmark('levittown');
  expect(made(raw, 1, centre, radius).formatVersion).toBe(5);
  for (const way of [1, 2, 3, 4] as const) {
    const old = makePlace(raw, 1, centre, radius, way);
    expect(old.ok && old.value.formatVersion).toBe(way);
  }
});

describe('a village that the map knows only by its outlines', () => {
  const village = from('lalibela', 'heights', 'kinds', 'points');

  test('has homes, a few shops along its streets, a school or a hall, and sheds', () => {
    expect(share(village, 'house', 'flats')).toBeGreaterThan(0.55);
    expect(sells(village)).toBeGreaterThanOrEqual(4);
    expect(sells(village) / village.buildings.length).toBeLessThan(0.2);
    expect(share(village, 'public', 'school')).toBeGreaterThan(0);
    expect(share(village, 'misc')).toBeGreaterThan(0.05);
  });

  test('is low, and not all of one height', () => {
    const floors = village.buildings.map((b) => b.floors.length);
    expect(Math.max(...floors)).toBeLessThanOrEqual(3);
    expect(floors.filter((n) => n === 1).length / floors.length).toBeGreaterThan(0.3);
    expect(new Set(village.buildings.map((b) => b.height.toFixed(1))).size).toBeGreaterThan(10);
  });

  test('its guessed shops are of different trades, and such as a village has', () => {
    const trades = village.points.filter((p) => p.building !== null).map((p) => tradeOf(p, 1, village.buildings[p.building as number]));
    expect(trades.length).toBeGreaterThan(3);
    expect(new Set(trades).size).toBeGreaterThan(trades.length * 0.7);
    for (const t of trades) expect(['electronics', 'sports', 'pet', 'gym', 'homeware', 'beauty']).not.toContain(t);
  });
});

describe('a crossroads with six buildings and a shelter', () => {
  const place = from('kansas-crossroads');
  test('is a place, with something to eat, to heal and to mend with', () => {
    expect(place.buildings).toHaveLength(6);
    expect(place.structures.map((s) => s.cls)).toContain('canopy');
    const { essentials, guessed } = summarise(place);
    for (const n of Object.values(essentials)) expect(n).toBeGreaterThan(0);
    // And the player is told that these are guesses.
    expect(guessed).toMatchObject({ medicine: true });
    expect(summarise(from('shibuya-crossing')).guessed.food).toBe(false);
  });
  test('stands among fields', () => {
    expect(place.ground.some((g) => g.cls === 'field')).toBe(true);
  });
  test('has no pavement, no lamps and nobody parked along its road, and keeps grass around its houses', () => {
    const props = placeProps(place, 1);
    const far = props.filter((p) => ['lamp', 'car', 'busStop', 'bin'].includes(p.kind) && !place.buildings.some((b) => Math.hypot((b.rings[0]?.[0] ?? 0) - p.x, (b.rings[0]?.[1] ?? 0) - p.z) < 160));
    expect(far).toEqual([]);
    expect(countryRoads(place).size).toBeGreaterThan(place.streets.filter((s) => s.use !== 'path').length * 0.4);
    const { raw, centre, radius } = landmark('levittown');
    const suburb = made(raw, 1, centre, radius);
    expect(countryRoads(suburb).size).toBeLessThan(suburb.streets.length * 0.1);
    const old = makePlace(landmark('sapporo-station').raw, 1, landmark('sapporo-station').centre, 300, 1);
    expect(old.ok && countryRoads(old.value).size).toBe(0);
  });
  test('with not one building there is no place', () => {
    expect(makePlace(features({ roads: [{ pts: [at(-100, 0), at(100, 0)], cls: 'residential', level: 'ground' }] }), 1, CENTRE, 400)).toEqual({ ok: false, error: 'too-few-buildings' });
  });
});

describe('the nearest better pin', () => {
  test('is where the map that was read has more buildings', () => {
    const raw = features({ buildings: [house('lone', 0, 0), ...rows(60).map((b, i) => ({ ...b, id: `t${i}`, rings: [box((i % 10) * 24 + 900, Math.floor(i / 10) * 24 + 300, 11)] }))] });
    const better = betterPin(raw, CENTRE, 400);
    expect(better).not.toBeNull();
    expect(better?.buildings).toBeGreaterThanOrEqual(FEW_BUILDINGS);
    const spot = made(raw, 1, better?.centre, 400);
    expect(spot.buildings.length).toBeGreaterThanOrEqual(FEW_BUILDINGS);
  });
  test('there is none where nothing is near', () => {
    expect(betterPin(features({ buildings: [house('lone', 0, 0)] }), CENTRE, 400)).toBeNull();
  });
});

describe('what a poorer map leaves of a rich landmark', () => {
  const cases = LANDMARKS.flatMap((name) => [...LOSSES.filter((l) => l !== 'names').map((l) => [name, [l]] as const), [name, ['heights', 'kinds', 'points']] as const]);
  test.each(cases)('%s without %s', (name, what) => {
    const [whole, less] = [from(name), from(name, ...what)];
    const sum = summarise(less);
    for (const [need, n] of Object.entries(sum.essentials)) expect(n, need).toBeGreaterThan(0);
    // It still is a place of many kinds, and as many of its houses sell something as may be.
    const most = (s: typeof sum): number => Math.max(...Object.values(s.byKind)) / s.buildings;
    expect(most(sum)).toBeLessThan(Math.max(0.8, most(summarise(whole)) + 0.05));
    expect(sells(less)).toBeGreaterThanOrEqual(sells(whole) * 0.17);
    // Where the map knows nearly every building, what it does not name is not there.
    if (what.includes('kinds')) expect(share(less, 'public', 'school')).toBeGreaterThan(0);
    // A dense town stays taller than a suburb.
    const mean = less.buildings.reduce((s, b) => s + b.floors.length, 0) / sum.buildings;
    const real = whole.buildings.reduce((s, b) => s + b.floors.length, 0) / sum.buildings;
    expect(mean).toBeGreaterThan(real * 0.36);
    expect(mean).toBeLessThan(real * 1.9);
  });
});

describe('guesses that used to go wrong', () => {
  test('a pavilion in a park among towers is low, and no block of flats', () => {
    const towers = rows(40, 40).map((b) => ({ ...b, height: 40, subtype: 'residential' }));
    const raw = features({ buildings: [...towers, house('pavilion', 330, 20, 9), house('hall', 330, 60, 18)], areas: [{ cls: 'park', rings: [box(300, 0, 90)] }] });
    const { buildings } = made(raw, 1, CENTRE, 600);
    for (const id of ['pavilion', 'hall']) {
      const b = buildings.find((o) => o.id === id);
      expect(['misc', 'public'], id).toContain(b?.kind);
      expect(b?.floors.length, id).toBe(1);
      expect(b?.height, id).toBeLessThan(7);
    }
  });

  test('a tower that the map gives one floor has as many as fit into it, and a hall keeps its one', () => {
    const raw = features({ buildings: [...rows(30), house('tower', 300, 0, 30, 30, { height: 100, floors: 1, cls: 'retail' }), house('nave', 400, 0, 30, 30, { height: 20, floors: 1, cls: 'church' }), house('squeezed', 500, 0, 20, 20, { height: 9, floors: 8, subtype: 'residential' })] });
    const { buildings } = made(raw, 1, CENTRE, 700);
    const floors = (id: string): number => buildings.find((b) => b.id === id)?.floors.length ?? 0;
    expect(floors('tower')).toBeGreaterThan(15);
    expect(floors('nave')).toBe(1);
    expect(floors('squeezed')).toBeLessThan(4);
  });

  test('a glasshouse in a park is one high hall, and no block of flats', () => {
    const { buildings } = placeOf('marina-bay-sands');
    for (const name of ['Flower Dome', 'Cloud Forest']) expect(buildings.find((b) => b.name === name), name).toMatchObject({ kind: 'public', sort: 'hall', height: 30, floors: [30] });
  });

  test('a building inside another is no second building: a tower rises from the one it stands on, and a low one is gone', () => {
    const raw = features({ buildings: [...rows(30), house('podium', 300, 0, 60, 60, { height: 12, cls: 'retail' }), house('tower', 315, 15, 25, 25, { height: 90, subtype: 'residential' }), house('kiosk', 305, 5, 5, 5, {})] });
    const { buildings } = made(raw, 1, CENTRE, 600);
    expect(buildings.map((b) => b.id)).not.toContain('kiosk');
    expect(buildings.map((b) => b.id)).not.toContain('tower');
    const podium = buildings.find((b) => b.id === 'podium');
    expect(podium?.height).toBeCloseTo(90, 0);
    expect(podium?.parts.map((p) => p.height).toSorted((a, b) => a - b)).toEqual([12, 90]);
  });

  test('of a roof without a name and what stands under it, what stands under it stays', () => {
    const raw = features({ buildings: [...rows(30), house('roof', 300, 0, 40, 40), house('church', 306, 4, 26, 30, { subtype: 'religious', cls: 'church', name: 'Church' })] });
    const ids = made(raw, 1, CENTRE, 600).buildings.map((b) => b.id);
    expect(ids).toContain('church');
    expect(ids).not.toContain('roof');
  });

  test('and however small it is under a roof that shelters it, as a church of Lalibela is', () => {
    const { buildings } = from('lalibela');
    const names = buildings.map((b) => b.name);
    // Every one of the churches that the map names.
    for (const name of ['ቤተ አባ ሊባኖስ', 'ቤተ ማርያም', 'ቤተ አማኑኤል', 'ቤተ መድኃኔ ዓለም', 'ቤተ ጊዮርጊስ', 'ቤተ መርቆሬዎስ', 'ቤተ ገብርኤል እና ቤተ ሩፋኤል']) expect(names, name).toContain(name);
    // A large building that nobody knows anything about does not go for the sake of a kiosk in it.
    const raw = features({ buildings: [...rows(30), house('works', 300, 0, 60, 60), house('kiosk', 306, 4, 6, 6, { name: 'Kiosk' })] });
    expect(made(raw, 1, CENTRE, 600).buildings.map((b) => b.id)).toContain('works');
  });

  test('a tower in a park stays a tower, however large its foot is', () => {
    const [x, z] = [600, 0];
    const park = { cls: 'garden', rings: [box(x - 20, z - 20, 300)] };
    const raw = features({ areas: [park], buildings: [...rows(30), house('tower', x, z, 40, 40, { height: 100 }), house('storeys', x + 60, z, 80, 20, { floors: 25 }), house('dome', x + 60, z + 60, 60, 60, { height: 38 })] });
    const { buildings } = made(raw, 1, CENTRE, 1000);
    const of = (id: string) => buildings.find((b) => b.id === id);
    expect(of('tower')).not.toMatchObject({ kind: 'public' });
    expect(of('storeys')).not.toMatchObject({ kind: 'public' });
    expect(of('dome')).toMatchObject({ kind: 'public', sort: 'hall' });
  });

  test.each(['marina-bay-sands', 'sapporo-station', 'lalibela', 'toa-payoh'] as const)('%s has no building in another', (name) => {
    const { buildings } = from(name);
    const solid = buildings.map((b) => ({ id: b.id, rings: b.rings, size: Math.abs(area(b.rings[0] ?? [])), ...centroid(b.rings[0] ?? []) }));
    const within = solid.filter((s) => solid.some((l) => l !== s && l.size > s.size && contains(l.rings, s.x, s.z) && (s.rings[0] ?? []).every((_, i, ring) => i % 2 === 1 || contains(l.rings, s.x + ((ring[i] as number) - s.x) * 0.93, s.z + ((ring[i + 1] as number) - s.z) * 0.93))));
    expect(within.map((s) => s.id)).toEqual([]);
  });
});
