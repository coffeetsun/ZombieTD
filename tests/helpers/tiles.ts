import { PbfWriter } from 'pbf';
import { zxyToTileId } from 'pmtiles';
import { type LatLon, tilesCovering } from '../../src/core/geo.ts';
import { AREA_KINDS, MAP_THINGS } from '../../src/content/overtureKinds.ts';
import type { RawFeatures } from '../../src/sim/place/raw.ts';
import type { Fetcher } from '../../src/sim/place/source.ts';

/** Makes small map archives in memory, in the same format as the real ones, so that tests need no network. */

export const BUCKET = 'https://overturemaps-extras-us-west-2.s3.amazonaws.com';
const EXTENT = 4096;

type Properties = Record<string, string | number | boolean | undefined>;
/** Coordinates in tile units: a point, lines or closed rings. */
export interface TileFeature {
  type: 'point' | 'line' | 'polygon';
  lines: [number, number][][];
  properties: Properties;
}
export interface MapTile {
  z: number;
  x: number;
  y: number;
  layers: Record<string, TileFeature[]>;
}

function geometry({ type, lines }: TileFeature): number[] {
  const out: number[] = [];
  let [x, y] = [0, 0];
  const command = (id: number, count: number): void => void out.push(id | (count << 3));
  const move = (to: [number, number]): void => {
    for (const d of [to[0] - x, to[1] - y]) out.push((d << 1) ^ (d >> 31));
    [x, y] = to;
  };
  for (const line of lines) {
    const [first, ...rest] = line;
    if (first === undefined) continue;
    command(1, 1);
    move(first);
    if (rest.length > 0) command(2, rest.length);
    rest.forEach(move);
    if (type === 'polygon') command(7, 1);
  }
  return out;
}

function encodeTile(layers: MapTile['layers']): Uint8Array {
  const tile = new PbfWriter();
  for (const [name, features] of Object.entries(layers)) {
    tile.writeMessage(
      3,
      (_: null, layer: PbfWriter) => {
        const keys: string[] = [];
        const values: (string | number | boolean)[] = [];
        const index = <T>(list: T[], item: T): number => {
          const at = list.indexOf(item);
          return at >= 0 ? at : list.push(item) - 1;
        };
        layer.writeVarintField(15, 2);
        layer.writeStringField(1, name);
        for (const f of features) {
          const tags = Object.entries(f.properties).flatMap(([k, v]) => (v === undefined ? [] : [index(keys, k), index(values, v)]));
          layer.writeMessage(
            2,
            (__: null, feature: PbfWriter) => {
              feature.writePackedVarint(2, tags);
              feature.writeVarintField(3, { point: 1, line: 2, polygon: 3 }[f.type]);
              feature.writePackedVarint(4, geometry(f));
            },
            null,
          );
        }
        for (const key of keys) layer.writeStringField(3, key);
        for (const value of values) {
          layer.writeMessage(
            4,
            (___: null, v: PbfWriter) => {
              if (typeof value === 'string') v.writeStringField(1, value);
              else if (typeof value === 'number') v.writeDoubleField(3, value);
              else v.writeBooleanField(7, value);
            },
            null,
          );
        }
        layer.writeVarintField(5, EXTENT);
      },
      null,
    );
  }
  return tile.finish();
}

/** One archive holding these tiles, not compressed. */
export function archive(tiles: MapTile[], maxZoom: number): Uint8Array {
  const entries = tiles.map((t) => ({ id: zxyToTileId(t.z, t.x, t.y), data: encodeTile(t.layers) })).sort((a, b) => a.id - b.id);
  const directory = new PbfWriter();
  directory.writeVarint(entries.length);
  entries.forEach((e, i) => directory.writeVarint(e.id - (entries[i - 1]?.id ?? 0)));
  for (const _ of entries) directory.writeVarint(1);
  for (const e of entries) directory.writeVarint(e.data.length);
  entries.forEach((_, i) => directory.writeVarint(i === 0 ? 1 : 0));
  const root = directory.finish();
  const size = entries.reduce((sum, e) => sum + e.data.length, 0);

  const file = new Uint8Array(127 + root.length + size);
  const view = new DataView(file.buffer);
  file.set(new TextEncoder().encode('PMTiles'));
  file[7] = 3;
  const dataAt = 127 + root.length;
  [127, root.length, dataAt, 0, dataAt, 0, dataAt, size, entries.length, entries.length, entries.length].forEach((n, i) =>
    view.setBigUint64(8 + i * 8, BigInt(n), true),
  );
  file.set([1, 1, 1, 1, 0, maxZoom], 96);
  file.set(root, 127);
  let at = dataAt;
  for (const e of entries) {
    file.set(e.data, at);
    at += e.data.length;
  }
  return file;
}

export const listing = (...releases: string[]): Uint8Array =>
  new TextEncoder().encode(
    `<?xml version="1.0"?><ListBucketResult>${releases.map((r) => `<CommonPrefixes><Prefix>tiles/${r}/</Prefix></CommonPrefixes>`).join('')}</ListBucketResult>`,
  );

export interface FakeBucket {
  fetcher: Fetcher;
  /** Every address asked for, in order. */
  asked: string[];
}

/** Answers from these files the way the bucket does. The listing is there when `releases` is given. */
export function fakeBucket(files: Record<string, Uint8Array>, releases?: string[]): FakeBucket {
  const asked: string[] = [];
  const fetcher: Fetcher = async (url, range) => {
    asked.push(url);
    const file = url.includes('list-type') ? releases && listing(...releases) : files[url.slice(BUCKET.length + 1)];
    if (!file) return { status: 404, bytes: new ArrayBuffer(0) };
    const part = range ? file.slice(range.from, range.to + 1) : file.slice();
    return { status: range ? 206 : 200, bytes: part.buffer as ArrayBuffer, fileSize: file.length };
  };
  return { fetcher, asked };
}

/** Raw features put back into tiles, as the bucket would hold them. */
export function filesFrom(raw: RawFeatures, centre: LatLon, radius: number, release = raw.release): Record<string, Uint8Array> {
  const place = (zoom: number, layers: Record<string, { type: TileFeature['type']; lines: [number, number][][]; properties: Properties }[]>): Uint8Array => {
    const n = 2 ** zoom * EXTENT;
    const world = ([lon, lat]: [number, number]): [number, number] => [
      Math.round(((lon + 180) / 360) * n),
      Math.round(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n),
    ];
    const ready = Object.entries(layers).map(([name, features]) => {
      const moved = features.map((f) => {
        const lines = f.lines.map((line) => line.map(world));
        const all = lines.flat();
        const xs = all.map((p) => p[0]);
        const ys = all.map((p) => p[1]);
        return { ...f, lines, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const };
      });
      return [name, moved] as const;
    });
    const tiles = tilesCovering(centre, radius * 1.2, zoom).map(({ z, x, y }): MapTile => {
      const [ox, oy] = [x * EXTENT, y * EXTENT];
      const here = ready.map(([name, features]) => [
        name,
        features
          .filter(({ box }) => box[0] <= ox + EXTENT && box[2] >= ox && box[1] <= oy + EXTENT && box[3] >= oy)
          .map((f) => ({ ...f, lines: f.lines.map((line) => line.map(([px, py]): [number, number] => [px - ox, py - oy])) })),
      ]);
      return { z, x, y, layers: Object.fromEntries(here) };
    });
    return archive(tiles, zoom);
  };

  const building = (b: RawFeatures['buildings'][number]) => ({
    type: 'polygon' as const,
    lines: b.rings,
    properties: {
      id: b.id,
      height: b.height,
      min_height: b.minHeight,
      num_floors: b.floors,
      subtype: b.subtype,
      class: b.cls,
      '@name': b.name,
      building_id: b.partOf,
      '@geometry_source': b.byMachine ? 'Google Open Buildings' : 'OpenStreetMap',
      level: b.tier,
      roof_shape: b.roof,
      num_floors_underground: b.below,
    },
  });
  const water = raw.areas.filter((a) => a.cls === 'water');
  const cover = raw.areas.filter((a) => a.cls.startsWith('cover-'));
  const land = raw.areas.filter((a) => a.cls !== 'water' && !a.cls.startsWith('cover-'));
  const tags = (tag: string | null | undefined, kind: string | undefined): string | undefined => (tag && kind ? JSON.stringify({ [tag]: kind }) : undefined);
  const area = (a: RawFeatures['areas'][number]) => ({ type: 'polygon' as const, lines: a.rings, properties: { class: a.cls === 'water' ? (a.kind ?? 'water') : a.cls, level: a.tier, source_tags: tags(AREA_KINDS[a.cls], a.kind) } });
  return {
    [`tiles/${release}/buildings.pmtiles`]: place(14, {
      building: raw.buildings.filter((b) => b.partOf === undefined).map(building),
      building_part: raw.buildings.filter((b) => b.partOf !== undefined).map(building),
    }),
    [`tiles/${release}/transportation.pmtiles`]: place(14, {
      segment: raw.roads.map((r) => ({
        type: 'line',
        lines: [r.pts],
        properties: {
          subtype: r.subtype ?? 'road',
          class: r.cls,
          width_rules: r.width === undefined ? undefined : JSON.stringify([{ value: r.width }]),
          road_flags: r.level === 'bridge' || r.level === 'tunnel' ? JSON.stringify([{ values: [`is_${r.level}`, ...(r.bare ? ['is_abandoned'] : [])] }]) : undefined,
          level_rules: r.tier === undefined ? undefined : JSON.stringify([{ value: r.tier }]),
          subclass_rules: r.use === undefined ? undefined : JSON.stringify([{ value: r.use }]),
          access_restrictions: r.oneWay === undefined ? undefined : JSON.stringify([{ access_type: 'denied', when: { heading: r.oneWay === 1 ? 'backward' : 'forward' } }]),
        },
      })),
    }),
    [`tiles/${release}/base.pmtiles`]: place(13, {
      water: water.map(area),
      land_use: land.map(area),
      land_cover: cover.map((a) => ({ type: 'polygon', lines: a.rings, properties: { subtype: a.cls.slice('cover-'.length) } })),
      infrastructure: [
        ...(raw.things ?? []).map((t) => ({ type: 'point' as const, lines: [[[t.lon, t.lat]]] as [number, number][][], properties: { class: t.cls, source_tags: tags(MAP_THINGS[t.cls], t.kind) } })),
        ...(raw.barriers ?? []).map((b) => ({ type: 'line' as const, lines: [b.pts], properties: { class: b.cls, subtype: 'barrier' } })),
      ],
      land: raw.points.filter((p) => p.cls === 'tree').map((p) => ({ type: 'point', lines: [[[p.lon, p.lat]]], properties: { class: 'tree' } })),
    }),
    [`tiles/${release}/places.pmtiles`]: place(14, {
      place: raw.points
        .filter((p) => p.cls === 'place')
        .map((p) => ({
          type: 'point',
          lines: [[[p.lon, p.lat]]],
          properties: { basic_category: p.category, confidence: p.confidence, '@name': p.name },
        })),
    }),
  };
}
