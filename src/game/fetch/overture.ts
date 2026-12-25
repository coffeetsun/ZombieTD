import { VectorTile, type VectorTileFeature } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { PMTiles, type RangeResponse, type Source } from 'pmtiles';
import { groundClass, placeFacts } from '../../content/overtureKinds.ts';
import { type LatLon, type TileAt, tilesCovering, tileToLatLon, toMetres } from '../../core/geo.ts';
import { err, ok, type Result } from '../../core/result.ts';
import type { RawFeatures } from '../../sim/place/raw.ts';
import { type Fetcher, type FetchFailure, type FetchOptions, type Theme, THEMES } from '../../sim/place/source.ts';
import { clipLine, clipPolygon, isInside, isWhole, linesOf, polygonsOf, type Pt, ribbon, spaced, stretch } from './tileGeometry.ts';

/** Reads one neighbourhood out of Overture Maps' public tiles, by ranged requests. */

const BUCKET = 'https://overturemaps-extras-us-west-2.s3.amazonaws.com';
/** Tried when the listing cannot be read. Releases are deleted after about 60 days. */
const KNOWN_RELEASES = ['2026-12-16.0', '2026-11-18.0'];
const TRIES = 3;
const PAUSE_MS = 600;
const REQUEST_WAIT_MS = 45_000;
/** Things this much further out than the radius are still handed over, for buildings on the edge. */
const REACH = 1.1;

/** This release does not have the file. */
class Gone extends Error {}
class Offline extends Error {}

type LonLat = [number, number];
type RawBuilding = RawFeatures['buildings'][number];
type RawRoad = RawFeatures['roads'][number];

/** Newest first. */
async function releases(fetcher: Fetcher): Promise<string[]> {
  try {
    const { status, bytes } = await fetcher(`${BUCKET}/?list-type=2&prefix=tiles/&delimiter=/`);
    if (status !== 200) return KNOWN_RELEASES;
    const text = new TextDecoder().decode(bytes);
    const found = [...text.matchAll(/<Prefix>tiles\/(\d{4}-\d\d-\d\d\.\d+)\/<\/Prefix>/g)].map((m) => m[1] ?? '');
    return found.length > 0 ? found.sort().reverse() : KNOWN_RELEASES;
  } catch {
    return KNOWN_RELEASES;
  }
}

/** The bytes of one file, asked for again when a request is lost. */
function rangedSource(url: string, fetcher: Fetcher, pause: (ms: number) => Promise<void>, onBytes: (count: number) => void): Source {
  return {
    getKey: () => url,
    async getBytes(offset, length): Promise<RangeResponse> {
      for (let attempt = 1; ; attempt++) {
        let problem: Error;
        try {
          const { status, bytes } = await fetcher(url, { from: offset, to: offset + length - 1 });
          if (status === 206) {
            onBytes(bytes.byteLength);
            return { data: bytes };
          }
          if (status === 403 || status === 404) throw new Gone(url);
          problem = new Error(`HTTP ${status}`);
        } catch (error) {
          if (error instanceof Gone) throw error;
          problem = new Offline(String(error));
        }
        if (attempt === TRIES) throw problem;
        await pause(PAUSE_MS * attempt);
      }
    },
  };
}

/** One tile, opened. */
class Tile {
  readonly at: TileAt;
  private readonly tile: VectorTile | null;
  /** Metres to one unit of a tile 4096 units wide. */
  readonly metre: number;

  constructor(at: TileAt, data: ArrayBuffer | undefined) {
    this.at = at;
    this.tile = data === undefined ? null : new VectorTile(new PbfReader(new Uint8Array(data)));
    const { lat } = tileToLatLon(at.z, at.x, at.y, 1, 1, 2);
    this.metre = (40_075_017 * Math.cos((lat * Math.PI) / 180)) / 2 ** at.z / 4096;
  }

  features(name: string): VectorTileFeature[] {
    const layer = this.tile?.layers[name];
    return layer ? Array.from({ length: layer.length }, (_, i) => layer.feature(i)) : [];
  }

  /** Seven decimals are a centimetre. */
  lonLat(pts: readonly Pt[], extent: number): LonLat[] {
    return pts.map(([x, y]) => {
      const p = tileToLatLon(this.at.z, this.at.x, this.at.y, x, y, extent);
      return [Math.round(p.lon * 1e7) / 1e7, Math.round(p.lat * 1e7) / 1e7];
    });
  }
}

const numberOf = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const textOf = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);
const isBelow = (f: VectorTileFeature): boolean => (numberOf(f.properties.level) ?? 0) < 0;
const POINT = 1;
const LINE = 2;
const POLYGON = 3;

/**
 * A building comes in every tile it touches, cut a little past the edge.
 * A whole copy is used when any tile has one, else each piece is cut at its tile's edge.
 */
function buildingsIn(tiles: readonly Tile[]): RawBuilding[] {
  const found = new Map<string, { whole: boolean; pieces: RawBuilding[] }>();
  for (const layer of ['building', 'building_part']) {
    for (const tile of tiles) {
      for (const f of tile.features(layer)) {
        const p = f.properties;
        if (f.type !== POLYGON || p.is_underground === true || isBelow(f)) continue;
        const id = String(p.id);
        const before = found.get(id);
        if (before?.whole) continue;
        const whole = isWhole(f);
        const polygons = polygonsOf(f).flatMap((rings) => (whole ? [rings] : [clipPolygon(rings, f.extent)].filter((r) => r !== null)));
        const pieces = polygons.map(
          (rings): RawBuilding => ({
            id,
            rings: rings.map((ring) => tile.lonLat(ring, f.extent)),
            height: numberOf(p.height),
            minHeight: numberOf(p.min_height),
            floors: numberOf(p.num_floors),
            subtype: textOf(p.subtype),
            cls: textOf(p.class),
            name: textOf(p['@name']),
            partOf: layer === 'building_part' ? String(p.building_id) : undefined,
            cutByTile: !whole,
          }),
        );
        found.set(id, { whole, pieces: whole ? pieces : [...(before?.pieces ?? []), ...pieces] });
      }
    }
  }
  return [...found.values()].flatMap((b) => b.pieces);
}

/** A mark on a road. Without `between` it is for the whole road, else for a stretch, as fractions of the uncut road. */
interface Rule {
  value?: unknown;
  values?: string[];
  between?: [number, number];
}

function rulesOf(text: unknown): Rule[] {
  if (typeof text !== 'string') return [];
  try {
    const rules: unknown = JSON.parse(text);
    return Array.isArray(rules) ? rules.map((r: Rule) => (Array.isArray(r.between) ? r : { value: r.value, ...(r.values && { values: r.values }) })) : [];
  } catch {
    return [];
  }
}

type Level = RawRoad['level'] | 'hidden';

/** What a road is where these marks hold. Indoor, unfinished and buried ways are not shown, but a tunnel has mouths. */
function levelFrom(holds: (rule: Rule) => boolean, flags: readonly Rule[], levels: readonly Rule[]): Level {
  const is = (word: string): boolean => flags.some((r) => r.values?.includes(word) && holds(r));
  if (is('is_indoor') || is('is_under_construction')) return 'hidden';
  if (is('is_tunnel')) return 'tunnel';
  if (levels.some((r) => typeof r.value === 'number' && r.value < 0 && holds(r))) return 'hidden';
  return is('is_bridge') ? 'bridge' : 'ground';
}

/** The share of a road above which a mark, or the lack of one, is taken to hold for all of it. */
const MOST = 0.75;

function roadsIn(tiles: readonly Tile[]): RawRoad[] {
  const roads: RawRoad[] = [];
  for (const tile of tiles) {
    for (const f of tile.features('segment')) {
      const p = f.properties;
      if (f.type !== LINE || p.subtype === 'water') continue;
      const flags = [...rulesOf(p.road_flags), ...rulesOf(p.rail_flags)];
      const levels = rulesOf(p.level_rules);
      const width = numberOf(rulesOf(p.width_rules).find((r) => !r.between)?.value);
      const add = (line: Pt[], level: Level): void => {
        if (level === 'hidden' || (p.class === 'subway' && level !== 'bridge')) return;
        for (const piece of clipLine(line, f.extent)) {
          roads.push({ pts: tile.lonLat(piece, f.extent), cls: String(p.class), subtype: textOf(p.subtype), width, level });
        }
      };
      const lines = linesOf(f);
      const partial = [...flags, ...levels].filter((r) => r.between);
      const [only] = lines;
      if (partial.length === 0) {
        const level = levelFrom(() => true, flags, levels);
        for (const line of lines) add(line, level);
      } else if (lines.length === 1 && only !== undefined && isWhole(f)) {
        const cuts = [...new Set([0, 1, ...partial.flatMap((r) => r.between ?? [])])].sort((a, b) => a - b);
        for (let i = 1; i < cuts.length; i++) {
          const [from, to] = [cuts[i - 1] as number, cuts[i] as number];
          const middle = (from + to) / 2;
          add(stretch(only, from, to), levelFrom((r) => !r.between || (r.between[0] <= middle && middle <= r.between[1]), flags, levels));
        }
      } else {
        // This tile holds a piece of the road, and cannot tell which. Marks for nearly all of it hold; for a good part, nobody knows.
        const long = (r: Rule): number => (r.between ? r.between[1] - r.between[0] : 1);
        const level = levelFrom((r) => long(r) >= MOST, flags, levels);
        const unsure = level === 'ground' && partial.reduce((sum, r) => sum + long(r), 0) > 1 - MOST;
        for (const line of lines) add(line, unsure ? 'unknown' : level);
      }
    }
  }
  return roads;
}

/** Metres, for rivers mapped as a line. Smaller ditches are left out. */
const RIVERS: Record<string, number> = { river: 10, canal: 7, stream: 2.5 };
const TREES_APART = 8;

function landIn(tiles: readonly Tile[]): { areas: RawFeatures['areas']; trees: RawFeatures['points'] } {
  const areas: RawFeatures['areas'] = [];
  const trees: RawFeatures['points'] = [];
  for (const tile of tiles) {
    const addArea = (rings: Pt[][], extent: number, cls: string): void => {
      const cut = clipPolygon(rings, extent);
      if (cut !== null) areas.push({ rings: cut.map((ring) => tile.lonLat(ring, extent)), cls });
    };
    for (const layer of ['land', 'land_use', 'infrastructure', 'water']) {
      for (const f of tile.features(layer)) {
        if (isBelow(f)) continue;
        const cls = String(f.properties.class);
        if (f.type === POLYGON) {
          if (layer === 'water') for (const rings of polygonsOf(f)) addArea(rings, f.extent, 'water');
          else if (groundClass(cls) !== null) for (const rings of polygonsOf(f)) addArea(rings, f.extent, cls);
          continue;
        }
        const river = layer === 'water' ? RIVERS[cls] : undefined;
        const isTree = layer === 'land' && ((f.type === POINT && cls === 'tree') || (f.type === LINE && cls === 'tree_row'));
        for (const line of river === undefined && !isTree ? [] : linesOf(f)) {
          if (river !== undefined && f.type === LINE) {
            for (const ring of ribbon(line, river / tile.metre)) addArea([ring], f.extent, 'water');
          } else if (isTree) {
            const spots = f.type === POINT ? line : spaced(line, TREES_APART / tile.metre);
            for (const [lon, lat] of tile.lonLat(spots.filter((s) => isInside(s, f.extent)), f.extent)) trees.push({ lon, lat, cls: 'tree' });
          }
        }
      }
    }
  }
  return { areas, trees };
}

function shopsIn(tiles: readonly Tile[]): RawFeatures['points'] {
  const shops: RawFeatures['points'] = [];
  for (const tile of tiles) {
    for (const f of tile.features('place')) {
      const p = f.properties;
      const spot = f.type === POINT ? linesOf(f)[0]?.[0] : undefined;
      if (spot === undefined || !isInside(spot, f.extent) || /permanently_closed/.test(String(p.operating_status))) continue;
      // The finer word is used where the game knows it: a grocer is filed under all food shops.
      const finer = /"primary":\s*"(\w+)"/.exec(String(p.taxonomy))?.[1];
      const category = placeFacts(finer) ? finer : textOf(p.basic_category);
      if (placeFacts(category) === null) continue;
      const [at] = tile.lonLat([spot], f.extent);
      if (at) shops.push({ lon: at[0], lat: at[1], cls: 'place', category, name: textOf(p['@name']), confidence: numberOf(p.confidence) });
    }
  }
  return shops;
}

/** Whether any of a shape's own square comes within reach. */
function touches(pts: readonly LonLat[], centre: LatLon, reach: number): boolean {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [lon, lat] of pts) {
    const { x, z } = toMetres(centre, { lat, lon });
    [x0, z0, x1, z1] = [Math.min(x0, x), Math.min(z0, z), Math.max(x1, x), Math.max(z1, z)];
  }
  return x0 < reach && z0 < reach && x1 > -reach && z1 > -reach;
}

/** Puts one theme's tiles into what has been read so far. */
function addTheme(theme: Theme, tiles: readonly Tile[], so: Partial<RawFeatures>, centre: LatLon, reach: number): Partial<RawFeatures> {
  const near = (pts: readonly LonLat[]): boolean => touches(pts, centre, reach);
  const nearPoint = (p: { lon: number; lat: number }): boolean => near([[p.lon, p.lat]]);
  if (theme === 'buildings') {
    const all = buildingsIn(tiles);
    // All the pieces and parts of a building stay together.
    const ids = new Set(all.filter((b) => near(b.rings[0] ?? [])).map((b) => b.partOf ?? b.id));
    return { ...so, buildings: all.filter((b) => ids.has(b.partOf ?? b.id)) };
  }
  if (theme === 'transportation') return { ...so, roads: roadsIn(tiles).filter((r) => near(r.pts)) };
  if (theme === 'base') {
    const { areas, trees } = landIn(tiles);
    return { ...so, areas: areas.filter((a) => near(a.rings[0] ?? [])), points: trees.filter(nearPoint) };
  }
  return { ...so, points: [...(so.points ?? []), ...shopsIn(tiles).filter(nearPoint)] };
}

const fileOf = (release: string, theme: Theme): string => `${BUCKET}/tiles/${release}/${theme}.pmtiles`;

/** Shops are never in a partial answer: they are read last. */
const HELD_IN = { buildings: 'buildings', transportation: 'roads', base: 'areas', places: null } as const;

export async function fetchPlace(
  centre: LatLon,
  radius: number,
  opts: FetchOptions & { fetcher: Fetcher; pause?: (ms: number) => Promise<void> },
): Promise<Result<RawFeatures, FetchFailure>> {
  const { fetcher, onProgress, resume = {}, themes = THEMES } = opts;
  const pause = opts.pause ?? ((ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let partial = resume;
  let bytes = 0;
  const waiting = THEMES.filter((theme) => {
    const held = HELD_IN[theme];
    return themes.includes(theme) && (held === null || resume[held] === undefined);
  });

  const readTheme = async (release: string, theme: Theme): Promise<Tile[]> => {
    let done = 0;
    let total = 0;
    const tell = (): void => onProgress({ theme, done, total, bytes });
    const source = rangedSource(fileOf(release, theme), fetcher, pause, (count) => {
      bytes += count;
      if (total > 0) tell();
    });
    const archive = new PMTiles(source);
    const { maxZoom } = await archive.getHeader();
    // A building on the rim may reach into a tile that the circle does not.
    const places = tilesCovering(centre, theme === 'buildings' ? radius * REACH : radius, maxZoom);
    total = places.length;
    tell();
    return Promise.all(
      places.map(async (at) => {
        const tile = new Tile(at, (await archive.getZxy(at.z, at.x, at.y))?.data);
        done++;
        tell();
        return tile;
      }),
    );
  };

  // What an earlier try read came from its release, so that one is asked first.
  const names = await releases(fetcher);
  for (const release of new Set(partial.release === undefined ? names : [partial.release, ...names])) {
    try {
      // `waiting` shrinks as themes arrive, and what has arrived stays, even if the next release has to finish the rest.
      for (let theme = waiting[0]; theme !== undefined; theme = waiting[0]) {
        const tiles = await readTheme(release, theme).catch((error: unknown) => {
          // It came, and it is nonsense: the next try must ask for it anew.
          if (!(error instanceof Gone || error instanceof Offline)) fetcher.forget?.(fileOf(release, theme));
          throw error;
        });
        partial = { release, ...addTheme(theme, tiles, partial, centre, radius * REACH) };
        waiting.shift();
      }
      return ok({ release, buildings: [], roads: [], areas: [], points: [], ...partial });
    } catch (error) {
      if (error instanceof Gone) continue;
      return err({ problem: error instanceof Offline ? 'offline' : 'failed', partial });
    }
  }
  return err({ problem: 'no-release', partial });
}

export function browserFetcher(): Fetcher {
  return async (url, range) => {
    const response = await fetch(url, {
      ...(range && { headers: { Range: `bytes=${range.from}-${range.to}` } }),
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(REQUEST_WAIT_MS),
    });
    const size = Number(/\/(\d+)$/.exec(response.headers.get('content-range') ?? '')?.[1]);
    return { status: response.status, bytes: await response.arrayBuffer(), ...(size > 0 && { fileSize: size }) };
  };
}

/** So much is kept of what was read, in bytes: many times what one place needs. */
const KEPT = 32_000_000;

/** Keeps ranges already read in memory, so that a retry or a small move of the pin asks only for what is new. What was used the longest ago goes first. */
export function rememberRanges(fetcher: Fetcher): Fetcher {
  const kept = new Map<string, ArrayBuffer>();
  let size = 0;
  const drop = (key: string): void => {
    size -= kept.get(key)?.byteLength ?? 0;
    kept.delete(key);
  };
  const remembering: Fetcher = async (url, range) => {
    if (!range) return fetcher(url);
    const key = `${url} ${range.from}-${range.to}`;
    const before = kept.get(key);
    if (before !== undefined) {
      // To the end of the list, where the newest are.
      kept.delete(key);
      kept.set(key, before);
      return { status: 206, bytes: before };
    }
    const answer = await fetcher(url, range);
    const { bytes, fileSize = Infinity } = answer;
    // One that was cut short on the way would be as short for ever. Only the end of the file may be short.
    const whole = Math.min(range.to + 1, fileSize) - range.from;
    if (answer.status !== 206 || bytes.byteLength < whole || bytes.byteLength > KEPT) return answer;
    drop(key);
    kept.set(key, bytes);
    size += bytes.byteLength;
    for (const oldest of kept.keys()) {
      if (size <= KEPT) break;
      drop(oldest);
    }
    return answer;
  };
  remembering.forget = (url) => {
    for (const key of [...kept.keys()]) if (key.startsWith(`${url} `)) drop(key);
  };
  return remembering;
}
