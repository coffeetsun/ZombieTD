import { expect, test } from 'vitest';
import { type LatLon, tileToLatLon, toMetres } from '../../../../src/core/geo.ts';
import { locate, partOfLine } from '../../../../src/game/fetch/locate.ts';
import { fetchPlace } from '../../../../src/game/fetch/overture.ts';
import { settleLevels } from '../../../../src/game/fetch/settle.ts';
import type { RawFeatures } from '../../../../src/sim/place/raw.ts';
import { archive, fakeBucket, type MapTile, type TileFeature } from '../../../helpers/tiles.ts';

/** What the map holds beyond outlines and roads: levels of long tracks, car parks, benches, fences, and who drew what. */

const RELEASE = '2026-12-16.0';
const [Z, X, Y] = [14, 12915, 8133];
const CENTRE = tileToLatLon(Z, X, Y, 2048, 2048, 4096);
const EDGE = tileToLatLon(Z, X, Y, 4096, 2048, 4096);
type Layers = MapTile['layers'];
type Theme = 'buildings' | 'transportation' | 'base';

async function read(town: Partial<Record<Theme, Layers>>, east: Partial<Record<Theme, Layers>> = {}, centre: LatLon = CENTRE): Promise<RawFeatures> {
  const files = Object.fromEntries((['buildings', 'transportation', 'base', 'places'] as const).map((t) => [`tiles/${RELEASE}/${t}.pmtiles`, archive([{ z: Z, x: X, y: Y, layers: town[t as Theme] ?? {} }, { z: Z, x: X + 1, y: Y, layers: east[t as Theme] ?? {} }], Z)]));
  const r = await fetchPlace(centre, 300, { fetcher: fakeBucket(files, [RELEASE]).fetcher, onProgress: () => {}, pause: async () => {} });
  if (!r.ok) throw new Error(r.error.problem);
  return r.value;
}
const line = (pts: [number, number][], properties: TileFeature['properties']): TileFeature => ({ type: 'line', lines: [pts], properties });
const spot = (x: number, y: number, properties: TileFeature['properties']): TileFeature => ({ type: 'point', lines: [[[x, y]]], properties });
const square = (x: number, y: number, size: number, properties: TileFeature['properties']): TileFeature => ({ type: 'polygon', lines: [[[x, y], [x + size, y], [x + size, y + size], [x, y + size]]], properties });

test('joints tell which part of a road a piece is', () => {
  const piece = [[100, 0], [500, 0]] as [number, number][];
  const [found] = locate([piece], [{ at: 0.25, spot: [200, 1] }, { at: 0.5, spot: [400, 0] }]);
  expect(found?.[0]).toBeCloseTo(0.125);
  expect(found?.[1]).toBeCloseTo(0.625);
  expect(locate([piece], [{ at: 0.25, spot: [200, 1] }])).toEqual([null]);
});

test('pieces that go on into each other share what their joints say', () => {
  const [a, b, lone] = locate([[[500, 0], [900, 0]], [[100, 0], [500, 0]], [[100, 90], [500, 90]]], [{ at: 0, spot: [100, 0] }, { at: 1, spot: [900, 0] }]);
  expect([a, b, lone]).toEqual([[0.5, 1], [0, 0.5], null]);
  expect(partOfLine([[0, 0], [100, 0]], [[25, 0], [75, 0]])).toEqual([0.25, 0.75]);
});

/** A track that comes from far west, and goes on far to the east: a bridge, 60 units of tunnel, and a bridge again. */
const TRACK = {
  id: 'track', subtype: 'rail', class: 'subway',
  rail_flags: JSON.stringify([{ values: ['is_bridge'], between: [0, 0.3] }, { values: ['is_tunnel'], between: [0.3, 0.31] }, { values: ['is_bridge'], between: [0.311, 0.6] }, { values: ['is_tunnel'], between: [0.6, 1] }]),
  level_rules: JSON.stringify([{ value: 2, between: [0, 0.6] }, { value: -2, between: [0.6, 1] }]),
  connectors: JSON.stringify([{ connector_id: 'a', at: 0 }, { connector_id: 'b', at: 0.4 }, { connector_id: 'c', at: 0.55 }, { connector_id: 'd', at: 1 }]),
};

test('a long track that the tile holds a piece of keeps its bridges', async () => {
  const raw = await read({ transportation: { segment: [line([[-200, 2048], [4300, 2048]], TRACK)], connector: [spot(1000, 2048, { id: 'b' }), spot(2500, 2048, { id: 'c' })] } });
  // A tenth of the whole is 1,000 units: the tile holds from 0.3 to 0.71 of it.
  expect(raw.roads.map((r) => [r.level, r.tier])).toEqual([['bridge', 2]]);
  const bridges = raw.roads.filter((r) => r.level === 'bridge');
  const xs = bridges.flatMap((r) => r.pts).map(([lon, lat]) => toMetres(CENTRE, { lat, lon }).x);
  // It ends where the tunnel begins, 0.05 beyond the second joint.
  expect(Math.max(...xs)).toBeCloseTo((3000 - 2048) * 0.597, -1);
});

test('a joint in the next tile tells as well', async () => {
  const raw = await read(
    { transportation: { segment: [line([[-200, 2048], [4300, 2048]], TRACK)], connector: [spot(4000, 2048, { id: 'b' })] } },
    { transportation: { segment: [line([[-200, 2048], [4300, 2048]], TRACK)], connector: [spot(1404, 2048, { id: 'c' })] } },
    EDGE,
  );
  expect(raw.roads.length).toBeGreaterThan(0);
  expect(raw.roads.filter((r) => r.level === 'unknown')).toEqual([]);
  expect(raw.roads.some((r) => r.level === 'bridge')).toBe(true);
});

test('with no joint in sight the line of a bridge tells, and the track is not thrown away', async () => {
  const town = { transportation: { segment: [line([[-200, 2048], [4300, 2048]], TRACK)] } };
  const raw = await read({ ...town, base: { infrastructure: [line([[1000, 2048], [3000, 2048]], { class: 'viaduct', subtype: 'bridge', level: 2 })] } });
  expect(raw.roads.map((r) => [r.level, r.tier])).toEqual([['bridge', 2]]);
  expect((await read(town)).roads).toEqual([]);
});

test('what small roads are for, and which way cars go', async () => {
  const road = (y: number, more: TileFeature['properties']): TileFeature => line([[2000, y], [2200, y]], { id: `r${y}`, subtype: 'road', class: 'service', ...more });
  const denied = (heading: string, more = {}): string => JSON.stringify([{ access_type: 'denied', when: { heading, ...more } }]);
  const raw = await read({
    transportation: {
      segment: [
        road(2000, { subclass: 'parking_aisle', subclass_rules: JSON.stringify([{ value: 'parking_aisle' }]) }),
        road(2010, { access_restrictions: denied('backward') }),
        road(2020, { access_restrictions: denied('forward') }),
        road(2030, { access_restrictions: denied('backward', { mode: ['bicycle'] }) }),
        road(2040, { subclass_rules: JSON.stringify([{ value: 'driveway', between: [0.5, 1] }]) }),
        road(2050, { road_flags: JSON.stringify([{ values: ['is_link'] }]) }),
      ],
    },
  });
  expect(raw.roads.map((r) => [r.use, r.oneWay])).toEqual([['parking_aisle', undefined], [undefined, 1], [undefined, -1], [undefined, undefined], [undefined, undefined], ['driveway', undefined], ['link', undefined]]);
});

test('a building is below ground when the map says so, not when something goes over it', async () => {
  const at = (id: string, more: TileFeature['properties']): TileFeature => square(2000, 2000, 40, { id, ...more });
  const raw = await read({
    buildings: {
      building: [
        at('tower', { level: -1, num_floors: 35 }),
        at('station', { level: -1, num_floors: 3, class: 'train_station' }),
        at('metro', { level: -1, class: 'train_station' }),
        at('hotel', { level: -1, class: 'hotel' }),
        at('unknown', { level: -1 }),
        at('vault', { is_underground: true, num_floors: 5 }),
      ],
    },
  });
  expect(raw.buildings.map((b) => b.id)).toEqual(['tower', 'station', 'hotel']);
});

test('it is told who drew an outline, and what the map knows of a roof', async () => {
  const raw = await read({
    buildings: {
      building: [
        square(2000, 2000, 40, { id: 'a', '@geometry_source': 'Google Open Buildings' }),
        square(2100, 2000, 40, { id: 'b', '@geometry_source': 'Google Open Buildings', class: 'house' }),
        square(2200, 2000, 40, { id: 'c', '@geometry_source': 'OpenStreetMap', level: 2, roof_shape: 'gabled', num_floors_underground: 3 }),
      ],
    },
  });
  expect(raw.buildings.map((b) => [b.byMachine, b.tier, b.roof, b.below])).toEqual([[true, undefined, undefined, undefined], [undefined, undefined, undefined, undefined], [undefined, 2, 'gabled', 3]]);
});

test('small things, car parks, fences and what covers the land', async () => {
  const tags = (t: object): string => JSON.stringify(t);
  const raw = await read({
    base: {
      infrastructure: [
        spot(2000, 2000, { class: 'bench' }),
        spot(2010, 2000, { class: 'parking_entrance', source_tags: tags({ parking: 'underground' }) }),
        spot(2020, 2000, { class: 'kerb' }),
        square(2100, 2000, 60, { class: 'parking', source_tags: tags({ parking: 'surface', capacity: '20' }) }),
        square(2200, 2000, 60, { class: 'bridge', level: 1 }),
        line([[2000, 2100], [2100, 2100]], { class: 'platform' }),
        line([[2000, 2200], [2100, 2200]], { class: 'fence' }),
      ],
      land_cover: [square(1900, 1900, 300, { subtype: 'forest' }), square(1900, 1900, 300, { subtype: 'urban' })],
      land_use: [square(2300, 2000, 60, { class: 'pitch', source_tags: tags({ sport: 'tennis' }) }), square(2000, 2300, 60, { class: 'residential' })],
      water: [square(2000, 2400, 30, { class: 'swimming_pool' })],
    },
  });
  expect(raw.things?.map((t) => [t.cls, t.kind])).toEqual([['bench', undefined], ['parking_entrance', 'underground']]);
  expect(raw.areas.map((a) => [a.cls, a.kind, a.tier])).toEqual([
    ['cover-forest', undefined, undefined],
    ['pitch', 'tennis', undefined],
    ['residential', undefined, undefined],
    ['parking', 'surface', undefined],
    ['bridge', undefined, 1],
    ['platform', undefined, undefined],
    ['water', 'swimming_pool', undefined],
  ]);
  expect(raw.barriers?.map((b) => b.cls)).toEqual(['fence']);
});

test('where nobody can tell a height, the line of a bridge does', () => {
  const centre = { lat: 0, lon: 0 };
  // About 111 m to a thousandth of a degree.
  const road = { cls: 'standard_gauge', subtype: 'rail', level: 'unknown' as const, pts: [[0, 0], [0.004, 0]] as [number, number][] };
  const bridges = [{ pts: [[0.001, 0.000005], [0.002, 0.000005]] as [number, number][], tier: 1 }, { pts: [[0.003, -0.001], [0.003, 0.001]] as [number, number][], tier: 2 }];
  const settled = settleLevels([road], bridges, centre);
  expect(settled.map((r) => [r.level, r.tier])).toEqual([['ground', undefined], ['bridge', 1], ['ground', undefined]]);
  expect(settled[1]?.pts[0]?.[0]).toBeCloseTo(0.001, 4);
  // An underground railway comes up only on its bridge.
  expect(settleLevels([{ ...road, cls: 'subway' }], bridges, centre).map((r) => r.level)).toEqual(['bridge']);
  expect(settleLevels([{ ...road, cls: 'subway' }], [], centre)).toEqual([]);
});
