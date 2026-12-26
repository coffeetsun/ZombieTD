import { expect, test } from 'vitest';
import { type LatLon, tileToLatLon, toMetres } from '../../../../src/core/geo.ts';
import { fetchPlace, rememberRanges } from '../../../../src/game/fetch/overture.ts';
import type { RawFeatures } from '../../../../src/sim/place/raw.ts';
import type { Fetcher, FetchProgress } from '../../../../src/sim/place/source.ts';
import { archive, BUCKET, fakeBucket, type MapTile, type TileFeature } from '../../../helpers/tiles.ts';

const RELEASE = '2026-12-16.0';
const [Z, X, Y] = [14, 12915, 8133];
/** The middle of one tile, 1.2 km from its edges. */
const CENTRE = tileToLatLon(Z, X, Y, 2048, 2048, 4096);
/** On the line between that tile and the next one east. */
const EDGE = tileToLatLon(Z, X, Y, 4096, 2048, 4096);

const square = (id: string, x: number, y: number, size: number, more = {}): TileFeature => ({
  type: 'polygon',
  lines: [[[x, y], [x + size, y], [x + size, y + size], [x, y + size]]],
  properties: { id, ...more },
});
const line = (pts: [number, number][], properties: TileFeature['properties']): TileFeature => ({ type: 'line', lines: [pts], properties });
const spot = (x: number, y: number, properties: TileFeature['properties']): TileFeature => ({ type: 'point', lines: [[[x, y]]], properties });

type Layers = MapTile['layers'];
interface Town {
  buildings?: Layers;
  transportation?: Layers;
  base?: Layers;
  places?: Layers;
  /** The next tile east. */
  east?: { buildings?: Layers };
}
function files(town: Town, release = RELEASE): Record<string, Uint8Array> {
  const one = (theme: 'buildings' | 'transportation' | 'base' | 'places'): Uint8Array => {
    const tiles: MapTile[] = [{ z: Z, x: X, y: Y, layers: town[theme] ?? {} }];
    if (theme === 'buildings' && town.east?.buildings) tiles.push({ z: Z, x: X + 1, y: Y, layers: town.east.buildings });
    return archive(tiles, Z);
  };
  return Object.fromEntries((['buildings', 'transportation', 'base', 'places'] as const).map((t) => [`tiles/${release}/${t}.pmtiles`, one(t)]));
}

const TOWN: Town = {
  buildings: { building: [square('a', 2000, 2000, 40, { height: 12, num_floors: 4, subtype: 'residential', class: 'house', '@name': 'A' })] },
  transportation: { segment: [line([[1900, 2100], [2200, 2100]], { subtype: 'road', class: 'residential' })] },
  base: { water: [square('w', 2100, 2200, 50, { class: 'lake' })], land: [spot(2048, 2300, { class: 'tree' })] },
  places: { place: [spot(2010, 2010, { basic_category: 'cafe', confidence: 0.9, '@name': 'Cafe' })] },
};

const quiet = { onProgress: () => {}, pause: async () => {} };
const read = async (fetcher: Fetcher, centre: LatLon = CENTRE, radius = 300, more = {}) =>
  fetchPlace(centre, radius, { fetcher, ...quiet, ...more });
async function features(town: Town, centre?: LatLon, radius?: number): Promise<RawFeatures> {
  const r = await read(fakeBucket(files(town), [RELEASE]).fetcher, centre, radius);
  if (!r.ok) throw new Error(r.error.problem);
  return r.value;
}
const metres = ([lon, lat]: [number, number], centre = CENTRE) => toMetres(centre, { lat, lon });

test('a place is read whole', async () => {
  const raw = await features(TOWN);
  expect(raw.release).toBe(RELEASE);
  expect(raw.buildings).toMatchObject([
    { id: 'a', height: 12, floors: 4, subtype: 'residential', cls: 'house', name: 'A', cutByTile: false },
  ]);
  expect(raw.buildings[0]?.rings[0]).toHaveLength(4);
  const corner = metres(raw.buildings[0]?.rings[0]?.[0] ?? [0, 0]);
  expect(corner.x).toBeCloseTo(-48 * 0.597, 0);
  expect(raw.roads).toMatchObject([{ cls: 'residential', level: 'ground' }]);
  expect(raw.areas.map((a) => a.cls)).toEqual(['water']);
  expect(raw.points.map((p) => [p.cls, p.category])).toEqual([['tree', undefined], ['place', 'cafe']]);
});

test('the newest release in the listing is read', async () => {
  const bucket = fakeBucket({ ...files(TOWN, '2026-10-01.0'), ...files(TOWN, '2027-02-18.0') }, ['2026-10-01.0', '2027-02-18.0', '2026-12-16.0']);
  const r = await read(bucket.fetcher);
  expect(r.ok && r.value.release).toBe('2027-02-18.0');
});

test('with no listing the known names are tried', async () => {
  expect((await read(fakeBucket(files(TOWN)).fetcher)).ok).toBe(true);
  const older = await read(fakeBucket(files(TOWN, '2026-11-18.0')).fetcher);
  expect(older.ok && older.value.release).toBe('2026-11-18.0');
});

test('a release that is half gone gives way to the one before', async () => {
  const half = files(TOWN, '2027-02-18.0');
  delete half['tiles/2027-02-18.0/base.pmtiles'];
  const r = await read(fakeBucket({ ...half, ...files(TOWN) }, [RELEASE, '2027-02-18.0']).fetcher);
  expect(r.ok && r.value.areas).toHaveLength(1);
});

test('when every release is gone it says so', async () => {
  const r = await read(fakeBucket({}, [RELEASE]).fetcher);
  expect(!r.ok && r.error.problem).toBe('no-release');
});

/** Works until the first request for a theme, then breaks. */
const breaksAt = (theme: string, fail: () => Promise<never> | Promise<{ status: number; bytes: ArrayBuffer }>): Fetcher => {
  const { fetcher } = fakeBucket(files(TOWN), [RELEASE]);
  return (url, range) => (url.includes(`/${theme}.`) ? fail() : fetcher(url, range));
};
const dead = () => Promise.reject(new TypeError('Failed to fetch'));

test('when the line drops, what arrived is kept, and a retry reads only the rest', async () => {
  const r = await read(breaksAt('base', dead));
  if (r.ok) throw new Error('it should have failed');
  expect(r.error.problem).toBe('offline');
  expect(Object.keys(r.error.partial).sort()).toEqual(['buildings', 'release', 'roads']);

  const bucket = fakeBucket(files(TOWN), [RELEASE]);
  const again = await read(bucket.fetcher, CENTRE, 300, { resume: r.error.partial });
  expect(again.ok && again.value).toEqual(await features(TOWN));
  expect(bucket.asked.some((url) => /buildings|transportation/.test(url))).toBe(false);
});

test('a break in the last theme keeps the trees, and the shops still come on a retry', async () => {
  const r = await read(breaksAt('places', dead));
  if (r.ok) throw new Error('it should have failed');
  expect(r.error.partial.points?.map((p) => p.cls)).toEqual(['tree']);
  const again = await read(fakeBucket(files(TOWN), [RELEASE]).fetcher, CENTRE, 300, { resume: r.error.partial });
  expect(again.ok && again.value.points.map((p) => p.cls)).toEqual(['tree', 'place']);
});

test('a server in trouble is not called offline', async () => {
  const r = await read(breaksAt('transportation', async () => ({ status: 503, bytes: new ArrayBuffer(0) })));
  expect(!r.ok && r.error.problem).toBe('failed');
});

test('rubbish instead of a tile is a failure, not a crash', async () => {
  const r = await read(breaksAt('buildings', async () => ({ status: 206, bytes: new ArrayBuffer(200) })));
  expect(!r.ok && r.error.problem).toBe('failed');
});

test('one lost request is tried again', async () => {
  const { fetcher } = fakeBucket(files(TOWN), [RELEASE]);
  let lost = 0;
  const shaky: Fetcher = (url, range) => (url.includes('/base.') && lost++ === 0 ? dead() : fetcher(url, range));
  expect((await read(shaky)).ok).toBe(true);
});

test('progress reaches the end for each theme, in order', async () => {
  const seen: FetchProgress[] = [];
  await fetchPlace(EDGE, 300, { fetcher: fakeBucket(files(TOWN), [RELEASE]).fetcher, onProgress: (p) => seen.push(p) });
  expect([...new Set(seen.map((p) => p.theme))]).toEqual(['buildings', 'transportation', 'base', 'places']);
  for (const theme of new Set(seen.map((p) => p.theme))) {
    const last = seen.findLast((p) => p.theme === theme);
    expect(last?.done).toBe(2);
    expect(last?.total).toBe(2);
  }
  const bytes = seen.map((p) => p.bytes);
  expect(bytes).toEqual(bytes.toSorted((a, b) => a - b));
  expect(bytes.at(-1)).toBeGreaterThan(0);
});

test('only the themes asked for are read', async () => {
  const bucket = fakeBucket(files(TOWN), [RELEASE]);
  const r = await read(bucket.fetcher, CENTRE, 300, { themes: ['transportation', 'base'] });
  expect(r.ok && r.value).toMatchObject({ buildings: [], roads: [{}], areas: [{}] });
  expect(bucket.asked.some((url) => /buildings|places/.test(url))).toBe(false);
});

test('a building seen by two tiles comes once when one of them holds it whole', async () => {
  const town = { buildings: { building: [square('b', 4080, 2000, 40)] }, east: { buildings: { building: [square('b', -16, 2000, 40)] } } };
  const raw = await features(town, EDGE);
  expect(raw.buildings.map((b) => [b.id, b.cutByTile])).toEqual([['b', false]]);
});

test('a building too large for either tile comes as two pieces that meet at the edge', async () => {
  const town = {
    buildings: { building: [square('b', 3900, 2000, 400)] },
    east: { buildings: { building: [square('b', -196, 2000, 400)] } },
  };
  const raw = await features(town, EDGE);
  expect(raw.buildings.map((b) => b.cutByTile)).toEqual([true, true]);
  const xs = raw.buildings.map((b) => (b.rings[0] ?? []).map((p) => metres(p, EDGE).x));
  expect(Math.max(...(xs[0] ?? []))).toBeCloseTo(0, 1);
  expect(Math.min(...(xs[1] ?? []))).toBeCloseTo(0, 1);
});

test('what is underground is left out, and parts name their building', async () => {
  const raw = await features({
    buildings: {
      building: [square('a', 2000, 2000, 40), square('u', 2000, 2000, 40, { is_underground: true }), square('n', 2000, 2000, 40, { level: -1 })],
      building_part: [square('p', 2000, 2000, 20, { building_id: 'a', height: 50, min_height: 10 })],
    },
  });
  expect(raw.buildings.map((b) => b.id)).toEqual(['a', 'p']);
  expect(raw.buildings[1]).toMatchObject({ partOf: 'a', height: 50, minHeight: 10 });
});

test('holes stay with their outline, and a second outline is a second piece', async () => {
  const b: TileFeature = {
    type: 'polygon',
    lines: [
      [[2000, 2000], [2100, 2000], [2100, 2100], [2000, 2100]],
      [[2020, 2020], [2020, 2040], [2040, 2040], [2040, 2020]],
      [[2200, 2000], [2220, 2000], [2220, 2020], [2200, 2020]],
    ],
    properties: { id: 'h' },
  };
  expect((await features({ buildings: { building: [b] } })).buildings.map((x) => x.rings.length)).toEqual([2, 1]);
});

test('roads: levels, widths, and what is not a road above ground', async () => {
  const road = (y: number, properties: TileFeature['properties']): TileFeature =>
    line([[2000, y], [2200, y]], { subtype: 'road', class: 'primary', ...properties });
  const flags = (...rules: object[]) => JSON.stringify(rules);
  const raw = await features({
    transportation: {
      segment: [
        road(2000, { road_flags: flags({ values: ['is_bridge'] }), width_rules: flags({ value: 9 }) }),
        road(2010, { road_flags: flags({ values: ['is_tunnel'] }), level_rules: flags({ value: -1 }) }),
        road(2020, { level_rules: flags({ value: -1 }) }),
        road(2030, { road_flags: flags({ values: ['is_indoor'] }) }),
        road(2040, { subtype: 'water' }),
        road(2050, { subtype: 'rail', class: 'subway' }),
        road(2060, { subtype: 'rail', class: 'subway', rail_flags: flags({ values: ['is_bridge'] }) }),
        // a bridge over the middle half
        road(2070, { road_flags: flags({ values: ['is_bridge'], between: [0.25, 0.75] }) }),
      ],
    },
  });
  expect(raw.roads.map((r) => [r.cls, r.level])).toEqual([
    ['primary', 'bridge'],
    ['primary', 'tunnel'],
    ['subway', 'bridge'],
    ['primary', 'ground'],
    ['primary', 'bridge'],
    ['primary', 'ground'],
  ]);
  expect(raw.roads[0]?.width).toBe(9);
  expect(raw.roads[2]?.subtype).toBe('rail');
  const [from, to] = (raw.roads[4]?.pts ?? []).map((p) => metres(p).x);
  expect((to ?? 0) - (from ?? 0)).toBeCloseTo(100 * 0.597, 0);
});

test('a road cut by the tile loses marks that fit only a stretch of it', async () => {
  const cut = (y: number, between: [number, number]): TileFeature =>
    line([[3900, y], [5000, y]], { subtype: 'road', class: 'primary', road_flags: JSON.stringify([{ values: ['is_tunnel'], between }]) });
  const raw = await features({ transportation: { segment: [cut(2000, [0, 0.1]), cut(2010, [0.2, 0.6]), cut(2020, [0.05, 1])] } }, EDGE);
  // Nobody knows of the second one, and no bridge is mapped on it.
  expect(raw.roads.map((r) => r.level)).toEqual(['ground', 'ground', 'tunnel']);
});

test('a row of trees becomes trees, and a river line becomes water with a width', async () => {
  const raw = await features({
    base: {
      land: [line([[2000, 2000], [2100, 2000]], { class: 'tree_row' })],
      water: [line([[2000, 2050], [2100, 2050], [2150, 2100]], { class: 'canal' }), square('deep', 2000, 2000, 50, { class: 'water', level: -1 })],
    },
  });
  expect(raw.points.length).toBeGreaterThanOrEqual(7);
  // one piece of water for each stretch
  expect(raw.areas.map((a) => a.cls)).toEqual(['water', 'water']);
  const zs = raw.areas.flatMap((a) => a.rings[0] ?? []).map((p) => metres(p).z);
  expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(30);
});

test('places: a finer word wins when the game knows it, closed ones and unknown ones are left out', async () => {
  const at = (n: number, properties: TileFeature['properties']) => spot(2000 + n, 2000, { confidence: 0.9, ...properties });
  const raw = await features({
    places: {
      place: [
        at(1, { basic_category: 'food_and_beverage_store', taxonomy: '{"primary":"grocery_store"}' }),
        at(2, { basic_category: 'restaurant', taxonomy: '{"primary":"ramen_restaurant"}' }),
        at(3, { basic_category: 'cafe', operating_status: 'permanently_closed' }),
        at(4, { basic_category: 'astrological_advising' }),
      ],
    },
  });
  expect(raw.points.map((p) => p.category)).toEqual(['grocery_store', 'restaurant']);
});

test('what is far outside the circle is left out', async () => {
  const raw = await features({ buildings: { building: [square('near', 2000, 2000, 40), square('far', 200, 200, 40)] } });
  expect(raw.buildings.map((b) => b.id)).toEqual(['near']);
});

test('a range that was read once is not asked for again', async () => {
  const bucket = fakeBucket(files(TOWN), [RELEASE]);
  const remembered = rememberRanges(bucket.fetcher);
  await read(remembered);
  const before = bucket.asked.length;
  expect((await read(remembered)).ok).toBe(true);
  // only the listing
  expect(bucket.asked.slice(before)).toEqual([`${BUCKET}/?list-type=2&prefix=tiles/&delimiter=/`]);
});

test('a building near the rim is read from the next tile too, though the circle stops short of it', async () => {
  // The circle ends 30 m short of the edge. The building's middle is inside, its far side in the next tile.
  const radius = 2048 * 0.597 - 30;
  const town = {
    buildings: { building: [square('b', 3700, 2000, 500)] },
    east: { buildings: { building: [square('b', -396, 2000, 500)] } },
  };
  expect((await features(town, CENTRE, radius)).buildings).toHaveLength(2);
});

const bytesOf = (n: number): ArrayBuffer => new Uint8Array(n).fill(7).buffer;
/** A server whose answers are as long as `lengths` says, one after the other, and then as long as was asked for. */
function server(lengths: number[], more: object = {}) {
  const asked: string[] = [];
  return {
    asked,
    fetcher: rememberRanges(async (url, range) => {
      asked.push(`${url} ${range?.from}-${range?.to}`);
      return { status: 206, bytes: bytesOf(lengths.shift() ?? (range ? range.to - range.from + 1 : 0)), ...more };
    }),
  };
}

test('an answer that was cut short is not kept, and the next try gets the whole of it', async () => {
  for (const cut of [0, 4]) {
    const s = server([cut]);
    expect((await s.fetcher('a', { from: 0, to: 126 })).bytes.byteLength).toBe(cut);
    expect((await s.fetcher('a', { from: 0, to: 126 })).bytes.byteLength).toBe(127);
    expect((await s.fetcher('a', { from: 0, to: 126 })).bytes.byteLength).toBe(127);
    expect(s.asked).toHaveLength(2);
  }
});

test('one that ends with its file is whole, when the server says how long the file is', async () => {
  const s = server([26, 26], { fileSize: 126 });
  for (let i = 0; i < 2; i++) expect((await s.fetcher('a', { from: 100, to: 226 })).bytes.byteLength).toBe(26);
  expect(s.asked).toHaveLength(1);
  const cut = server([20], { fileSize: 126 });
  await cut.fetcher('a', { from: 100, to: 226 });
  await cut.fetcher('a', { from: 100, to: 226 });
  expect(cut.asked).toHaveLength(2);
});

test('no more than 32 MB is kept, and what was used last stays', async () => {
  const MB = 1_000_000;
  const s = server([]);
  const get = (n: number) => s.fetcher('a', { from: n * 10 * MB, to: (n + 1) * 10 * MB - 1 });
  for (const n of [0, 1, 2, 0]) await get(n);
  expect(s.asked).toHaveLength(3);
  await get(3);
  // 1 was the one that nobody had asked for the longest.
  for (const n of [0, 2, 3]) await get(n);
  expect(s.asked).toHaveLength(4);
  await get(1);
  expect(s.asked).toHaveLength(5);
  // One that is over the limit alone is handed on and not kept.
  const huge = { from: 0, to: 40 * MB - 1 };
  for (let i = 0; i < 2; i++) expect((await s.fetcher('b', huge)).bytes.byteLength).toBe(40 * MB);
  expect(s.asked).toHaveLength(7);
});

test('what came whole but cannot be read is forgotten, so that trying again helps', async () => {
  const bucket = fakeBucket(files(TOWN), [RELEASE]);
  let broken = true;
  const remembered = rememberRanges(async (url, range) => {
    const answer = await bucket.fetcher(url, range);
    // The right length, and nonsense.
    return broken && range && url.includes('buildings') ? { ...answer, bytes: new Uint8Array(answer.bytes.byteLength).fill(255).buffer } : answer;
  });
  expect((await read(remembered)).ok).toBe(false);
  broken = false;
  expect((await read(remembered)).ok).toBe(true);
});
