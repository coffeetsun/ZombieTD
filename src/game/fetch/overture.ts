import { VectorTile, type VectorTileFeature } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { PMTiles, type RangeResponse, type Source } from 'pmtiles';
import { AREA_KINDS, BARRIERS, COVERS, isByMachine, isWanted, MAP_THINGS, placeFacts } from '../../content/overtureKinds.ts';
import { type LatLon, type TileAt, tilesCovering, tileToLatLon, toMetres } from '../../core/geo.ts';
import { err, ok, type Result } from '../../core/result.ts';
import type { RawFeatures } from '../../sim/place/raw.ts';
import { type Fetcher, type FetchFailure, type FetchOptions, type Theme, THEMES } from '../../sim/place/source.ts';
import { locate, partOfLine } from './locate.ts';
import { type BridgeLine, type ReadRoad, settleLevels } from './settle.ts';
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
type RawRoad = ReadRoad;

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
const levelOf = (f: VectorTileFeature): number => numberOf(f.properties.level) ?? 0;
const isBelow = (f: VectorTileFeature): boolean => levelOf(f) < 0;
/** What the map's own source says of a thing, tag by tag. */
function tagsOf(f: VectorTileFeature): Record<string, unknown> {
  try {
    const tags: unknown = JSON.parse(String(f.properties.source_tags ?? '{}'));
    return typeof tags === 'object' && tags !== null ? (tags as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
/** Classes of which a level below 0 is believed without more. */
const MAY_BE_BURIED = new Set(['', 'train_station', 'transportation', 'roof', 'shelter', 'parking', 'service', 'bunker']);
/**
 * Whether a building lies below ground. Its level alone does not say so: that is only which of the things over each
 * other it is, and towers and stations have one below 0 because a way goes over a part of them.
 */
function isBuried(f: VectorTileFeature): boolean {
  const { is_underground, num_floors, height, class: cls, subtype } = f.properties;
  if (is_underground === true) return true;
  if (!isBelow(f)) return false;
  const word = textOf(cls) ?? textOf(subtype) ?? '';
  return MAY_BE_BURIED.has(word) && (word === 'roof' || word === 'shelter' || (numberOf(num_floors) ?? 0) < 2) && (numberOf(height) ?? 0) < 6;
}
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
        if (f.type !== POLYGON || isBuried(f)) continue;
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
            ...(isByMachine(textOf(p['@geometry_source'])) && p.class === undefined && p.subtype === undefined && { byMachine: true }),
            ...(levelOf(f) !== 0 && { tier: levelOf(f) }),
            ...(textOf(p.roof_shape) && { roof: textOf(p.roof_shape) }),
            ...((numberOf(p.num_floors_underground) ?? 0) > 0 && { below: numberOf(p.num_floors_underground) }),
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
  access_type?: string;
  when?: { heading?: string; mode?: string[]; using?: string[]; recognized?: string[]; vehicle?: unknown };
}

function rulesOf(text: unknown): Rule[] {
  if (typeof text !== 'string') return [];
  try {
    const rules: unknown = JSON.parse(text);
    return Array.isArray(rules) ? rules.map((r: Rule) => (Array.isArray(r.between) ? r : { ...r, between: undefined }) as Rule) : [];
  } catch {
    return [];
  }
}

type Level = RawRoad['level'] | 'hidden';
type Holds = (rule: Rule) => boolean;

/** What a road is where these marks hold. Indoor, unfinished and buried ways are not shown, but a tunnel has mouths. */
function levelFrom(holds: Holds, flags: readonly Rule[], levels: readonly Rule[]): Level {
  const is = (word: string): boolean => flags.some((r) => r.values?.includes(word) && holds(r));
  if (is('is_indoor') || is('is_under_construction')) return 'hidden';
  if (is('is_tunnel')) return 'tunnel';
  // Rails that lie below everything are in a cutting or under the ground, and a bridge is a bridge however low the map puts it.
  if (!is('is_bridge') && levels.some((r) => typeof r.value === 'number' && r.value < 0 && holds(r))) return 'hidden';
  return is('is_bridge') ? 'bridge' : 'ground';
}

/** Which way cars go, where only one is allowed to all of them. */
function oneWayFrom(holds: Holds, access: readonly Rule[]): 1 | -1 | undefined {
  const barred = access.find((r) => r.access_type === 'denied' && r.when?.heading && !r.when.mode && !r.when.using && !r.when.vehicle && holds(r));
  return barred ? (barred.when?.heading === 'backward' ? 1 : -1) : undefined;
}

/** The share of a road above which a mark, or the lack of one, is taken to hold for all of it. */
const MOST = 0.75;
/** A railway on a viaduct does not come down and go up again within so many metres: what the map calls a tunnel there is a stretch that is built over. */
const BUILT_OVER = 150;

/** What a tile holds of a road or railway, and which fractions of the whole that is, or null while nobody can tell. All of it may reach over the tile's edge. */
interface Piece {
  tile: Tile;
  line: Pt[];
  extent: number;
  between: [number, number] | null;
}

function roadsIn(tiles: readonly Tile[]): RawRoad[] {
  const roads: RawRoad[] = [];
  /** Where roads touch each other, on one plane for all tiles. */
  const joints = new Map<string, Pt>();
  const worldOf = ({ at }: Tile, extent: number, [x, y]: Pt): Pt => [at.x * extent + x, at.y * extent + y];
  const segments = new Map<string, { f: VectorTileFeature; pieces: Piece[] }>();
  let nameless = 0;
  for (const tile of tiles) {
    for (const f of tile.features('connector')) {
      const [spot] = linesOf(f)[0] ?? [];
      if (spot) joints.set(String(f.properties.id), worldOf(tile, f.extent, spot));
    }
    for (const f of tile.features('segment')) {
      if (f.type !== LINE || f.properties.subtype === 'water') continue;
      const id = String(f.properties.id ?? `? ${nameless++}`);
      const own = segments.get(id) ?? { f, pieces: [] };
      segments.set(id, own);
      const [only, ...more] = linesOf(f);
      if (only && more.length === 0 && isWhole(f)) own.pieces.push({ tile, line: only, extent: f.extent, between: [0, 1] });
      else for (const line of linesOf(f)) for (const piece of clipLine(line, f.extent)) own.pieces.push({ tile, line: piece, extent: f.extent, between: null });
    }
  }
  for (const { f, pieces } of segments.values()) {
    const p = f.properties;
    const flags = [...rulesOf(p.road_flags), ...rulesOf(p.rail_flags)];
    const levels = rulesOf(p.level_rules);
    const uses = rulesOf(p.subclass_rules);
    const access = rulesOf(p.access_restrictions);
    const width = numberOf(rulesOf(p.width_rules).find((r) => !r.between)?.value);
    const partial = [...flags, ...levels, ...uses].filter((r) => r.between);
    const isRail = p.subtype === 'rail';
    const add = ({ tile, extent }: Piece, line: Pt[], level: Level, holds: Holds, mostly?: 'tunnel'): void => {
      const mine = flags.filter(holds);
      const gone = mine.some((r) => r.values?.includes('is_abandoned'));
      // A railway below ground is a tunnel whether or not the map says so; one that nobody knows the height of is asked about later.
      if (level === 'hidden' || (p.class === 'subway' && level !== 'bridge' && level !== 'unknown') || (gone && level !== 'bridge')) return;
      const tier = numberOf(levels.find((r) => holds(r) && numberOf(r.value) !== undefined)?.value);
      const use = textOf(uses.find(holds)?.value) ?? (uses.length === 0 ? textOf(p.subclass) : undefined) ?? (mine.some((r) => r.values?.includes('is_link')) ? 'link' : undefined);
      const oneWay = isRail ? undefined : oneWayFrom(holds, access);
      for (const part of clipLine(line, extent)) roads.push({ pts: tile.lonLat(part, extent), cls: String(p.class), subtype: textOf(p.subtype), width, level, ...(tier && { tier }), ...(use && { use }), ...(oneWay && { oneWay }), ...(gone && { bare: true }), ...(mostly && { mostly }) });
    };
    if (partial.length === 0) {
      for (const piece of pieces) add(piece, piece.line, levelFrom(() => true, flags, levels), () => true);
      continue;
    }
    const unknown = pieces.filter((q) => !q.between);
    if (unknown.length > 0) {
      const world = (q: Piece): Pt[] => q.line.map((pt) => worldOf(q.tile, q.extent, pt));
      const whole = pieces.find((q) => q.between);
      // Which part of the road a piece is follows from where other roads touch it: the map says how far along those are.
      const spots = connectorsOf(p.connectors).flatMap(({ id, at }) => {
        const spot = joints.get(id);
        return spot ? [{ at, spot }] : [];
      });
      const found = whole ? unknown.map((q) => partOfLine(world(whole), world(q))) : locate(unknown.map(world), spots);
      unknown.forEach((q, i) => (q.between = found[i] ?? null));
    }
    for (const piece of pieces) {
      if (piece.between) {
        const [from, to] = piece.between;
        const long = lengthOf(piece.line) * piece.tile.metre * (4096 / piece.extent);
        const holdsAt = (at: number): Holds => (r) => !r.between || (r.between[0] <= at && at <= r.between[1]);
        const cuts = [...new Set([0, 1, ...partial.flatMap((r) => r.between ?? []).map((at) => (at - from) / (to - from)).filter((t) => t > 0 && t < 1)])].sort((a, b) => a - b);
        const stretches = cuts.slice(1).map((end, i) => {
          const begin = cuts[i] as number;
          const holds = holdsAt(from + ((begin + end) / 2) * (to - from));
          return { begin, end, holds, level: levelFrom(holds, flags, levels) };
        });
        if (isRail) {
          for (let i = 0; i < stretches.length; i++) {
            if (stretches[i]?.level !== 'bridge') continue;
            const next = stretches.findIndex((o, k) => k > i && o.level === 'bridge');
            if (next < 0 || ((stretches[next] as (typeof stretches)[number]).begin - (stretches[i] as (typeof stretches)[number]).end) * long > BUILT_OVER) continue;
            for (const o of stretches.slice(i + 1, next)) o.level = 'bridge';
          }
        }
        for (const { begin, end, holds, level } of stretches) add(piece, begin === 0 && end === 1 ? piece.line : stretch(piece.line, begin, end), level, holds);
      } else {
        // This tile holds a piece of the road, and nobody can tell which. Marks for nearly all of it hold; for a good part, nobody knows.
        const long = (r: Rule): number => (r.between ? r.between[1] - r.between[0] : 1);
        const share = (r: Rule): number => flags.filter((o) => o.values?.join() === r.values?.join()).reduce((sum, o) => sum + long(o), 0);
        const holds: Holds = (r) => (r.values ? share(r) : long(r)) >= MOST;
        const level = levelFrom(holds, flags, levels);
        const unsure = level === 'ground' && partial.reduce((sum, r) => sum + long(r), 0) > 1 - MOST;
        const part = (word: string): number => flags.filter((r) => r.values?.includes(word)).reduce((sum, r) => sum + long(r), 0);
        const mostly = unsure && part('is_tunnel') > Math.max(0.25, 1 - part('is_tunnel') - part('is_bridge')) ? 'tunnel' : undefined;
        add(piece, piece.line, unsure ? 'unknown' : level, holds, mostly);
      }
    }
  }
  return roads;
}

const lengthOf = (line: readonly Pt[]): number => line.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - (line[i] as Pt)[0], y - (line[i] as Pt)[1]), 0);

/** Where other roads touch this one, as fractions of its length. */
function connectorsOf(text: unknown): { id: string; at: number }[] {
  if (typeof text !== 'string') return [];
  try {
    const list: unknown = JSON.parse(text);
    return Array.isArray(list) ? list.flatMap((c: { connector_id?: unknown; at?: unknown }) => (typeof c.at === 'number' ? [{ id: String(c.connector_id), at: c.at }] : [])) : [];
  } catch {
    return [];
  }
}

/** Metres, for rivers mapped as a line. Smaller ditches are left out. */
const RIVERS: Record<string, number> = { river: 10, canal: 7, stream: 2.5 };
const TREES_APART = 8;

interface Land {
  areas: RawFeatures['areas'];
  trees: RawFeatures['points'];
  things: NonNullable<RawFeatures['things']>;
  barriers: NonNullable<RawFeatures['barriers']>;
  bridges: BridgeLine[];
}

/** Metres that the platform of a tram is wide where it is mapped as a line. */
const PLATFORM = 3;

function landIn(tiles: readonly Tile[]): Land {
  const out: Land = { areas: [], trees: [], things: [], barriers: [], bridges: [] };
  for (const tile of tiles) {
    const addArea = (rings: Pt[][], extent: number, cls: string, more: { kind?: string | undefined; tier?: number } = {}): void => {
      const cut = clipPolygon(rings, extent);
      if (cut !== null) out.areas.push({ rings: cut.map((ring) => tile.lonLat(ring, extent)), cls, ...(more.kind && { kind: more.kind }), ...(more.tier && { tier: more.tier }) });
    };
    // What the land is covered with is known to ten metres, and lies under all that somebody has mapped.
    for (const f of tile.features('land_cover')) {
      const cover = String(f.properties.subtype);
      if (f.type === POLYGON && COVERS.has(cover)) for (const rings of polygonsOf(f)) addArea(rings, f.extent, `cover-${cover}`);
    }
    for (const layer of ['land', 'land_use', 'infrastructure', 'water']) {
      for (const f of tile.features(layer)) {
        const cls = String(f.properties.class);
        const thing = layer === 'infrastructure' && f.type === POINT ? MAP_THINGS[cls] : undefined;
        if (isBelow(f)) continue;
        const kindBy = (tag: string | null | undefined): string | undefined => (tag ? textOf(tagsOf(f)[tag]) : undefined);
        if (thing !== undefined) {
          const [spot] = linesOf(f)[0] ?? [];
          const [at] = spot && isInside(spot, f.extent) ? tile.lonLat([spot], f.extent) : [];
          const kind = kindBy(thing);
          if (at) out.things.push({ lon: at[0], lat: at[1], cls, ...(kind && { kind }) });
          continue;
        }
        if (f.type === POLYGON) {
          if (layer === 'water') for (const rings of polygonsOf(f)) addArea(rings, f.extent, 'water', { kind: cls === 'water' ? undefined : cls });
          else if (isWanted(cls)) for (const rings of polygonsOf(f)) addArea(rings, f.extent, cls, { kind: kindBy(AREA_KINDS[cls]), tier: levelOf(f) });
          continue;
        }
        const river = layer === 'water' ? RIVERS[cls] : undefined;
        const isTree = layer === 'land' && ((f.type === POINT && cls === 'tree') || (f.type === LINE && cls === 'tree_row'));
        for (const line of linesOf(f)) {
          if (river !== undefined && f.type === LINE) {
            for (const ring of ribbon(line, river / tile.metre)) addArea([ring], f.extent, 'water');
          } else if (isTree) {
            const spots = f.type === POINT ? line : spaced(line, TREES_APART / tile.metre);
            for (const [lon, lat] of tile.lonLat(spots.filter((s) => isInside(s, f.extent)), f.extent)) out.trees.push({ lon, lat, cls: 'tree' });
          } else if (layer === 'infrastructure' && f.type === LINE) {
            if (cls === 'platform') for (const ring of ribbon(line, PLATFORM / tile.metre)) addArea([ring], f.extent, cls, { tier: levelOf(f) });
            else if (f.properties.subtype === 'bridge') for (const piece of clipLine(line, f.extent)) out.bridges.push({ pts: tile.lonLat(piece, f.extent), tier: levelOf(f) });
            else if (BARRIERS.has(cls)) for (const piece of clipLine(line, f.extent)) out.barriers.push({ pts: tile.lonLat(piece, f.extent), cls });
          }
        }
      }
    }
  }
  return out;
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
    const { areas, trees, things, barriers, bridges } = landIn(tiles);
    return { ...so, ...(so.roads && { roads: settleLevels(so.roads, bridges, centre) }), areas: areas.filter((a) => near(a.rings[0] ?? [])), points: trees.filter(nearPoint), things: things.filter(nearPoint), barriers: barriers.filter((b) => near(b.pts)) };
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
        try {
          partial = { release, ...addTheme(theme, await readTheme(release, theme), partial, centre, radius * REACH) };
        } catch (error) {
          // It came, and it is nonsense: the next try must ask for it anew.
          if (!(error instanceof Gone || error instanceof Offline)) fetcher.forget?.(fileOf(release, theme));
          throw error;
        }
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
