// Reads one neighbourhood out of Overture Maps' public PMTiles on Amazon S3, by ranged requests from the browser.
import { PMTiles, type RangeResponse, type Source } from 'pmtiles';
import { VectorTile, type VectorTileFeature, type VectorTileLayer } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { type Box, type Feat, type P, type Raw, clipLine, clipPoly, signedArea, tidy } from './place';
import { type Poi, S } from './strings';

const BUCKET = 'https://overturemaps-extras-us-west-2.s3.amazonaws.com';
const KNOWN = ['2026-12-16.0', '2026-11-18.0']; // only used if the listing cannot be read; releases are deleted after 60 days
const THEMES = ['buildings', 'transportation', 'base', 'places'] as const;
type Theme = typeof THEMES[number];
class Gone extends Error {}

/** Newest first. */
async function releases(): Promise<string[]> {
  try {
    const r = await fetch(`${BUCKET}/?list-type=2&prefix=tiles/&delimiter=/`, { signal: AbortSignal.timeout(10000) });
    const found = [...(await r.text()).matchAll(/<Prefix>tiles\/(\d{4}-\d\d-\d\d\.\d+)\/<\/Prefix>/g)].map(m => m[1]).sort().reverse();
    if (found.length) return found;
  } catch { /* fall through to the known names */ }
  return KNOWN;
}

class Ranged implements Source {
  constructor(private url: string, private tally: { bytes: number; reqs: number; tick: () => void }) {}
  getKey() { return this.url; }
  async getBytes(offset: number, length: number): Promise<RangeResponse> {
    for (let n = 0; ; n++) {
      try {
        this.tally.reqs++;
        const r = await fetch(this.url, { headers: { Range: `bytes=${offset}-${offset + length - 1}` }, cache: 'no-store', signal: AbortSignal.timeout(45000) });
        if (r.status === 403 || r.status === 404) throw new Gone();
        if (r.status !== 206) throw new Error(S.busy + ' ' + r.status);
        const data = await r.arrayBuffer(); this.tally.bytes += data.byteLength; this.tally.tick();
        return { data };
      } catch (e) { if (e instanceof Gone || n >= 2) throw e; await new Promise(ok => setTimeout(ok, 600 * (n + 1))); }
    }
  }
}

export async function fetchPlace(lat: number, lon: number, radius: number, name: string, say: (s: string) => void): Promise<Raw> {
  const t0 = performance.now(); say(S.connecting);
  for (const release of await releases()) {
    let done = 0, all = 0;
    const tally = { bytes: 0, reqs: 1, tick: () => say(S.downloading(done, all, (tally.bytes / 1e6).toFixed(1))) };
    try {
      const got = await Promise.all(THEMES.map(async th => {
        const pm = new PMTiles(new Ranged(`${BUCKET}/tiles/${release}/${th}.pmtiles`, tally)), z = (await pm.getHeader()).maxZoom;
        const n = 2 ** z, dLat = radius / 110574, dLon = radius / (111320 * Math.cos(lat * Math.PI / 180));
        const tx = (o: number) => (o + 180) / 360 * n, ty = (a: number) => (1 - Math.asinh(Math.tan(a * Math.PI / 180)) / Math.PI) / 2 * n;
        const jobs: Promise<Tile>[] = [];
        for (let x = Math.floor(tx(lon - dLon)); x <= tx(lon + dLon); x++) for (let y = Math.floor(ty(lat + dLat)); y <= ty(lat - dLat); y++) {
          all++;
          jobs.push(pm.getZxy(z, (x + n) % n, y).then(t => { done++; tally.tick(); return new Tile(t?.data, x, y, n, tx(lon), ty(lat), lat); }));
        }
        return [th, await Promise.all(jobs)] as const;
      }));
      say(S.building); await new Promise(r => setTimeout(r, 30));
      const tiles = Object.fromEntries(got) as Record<Theme, Tile[]>;
      const feats = [...buildings(tiles.buildings, 'building'), ...buildings(tiles.buildings, 'building_part'), ...roads(tiles.transportation), ...base(tiles.base), ...places(tiles.places)].filter(f => touches(f, radius * 1.1));
      return { v: 2, lat, lon, radius, name, feats, bytes: tally.bytes, reqs: tally.reqs, ms: performance.now() - t0, release, from: 'net' };
    } catch (e) {
      if (e instanceof Gone) continue; // half-published or deleted release: try the one before
      throw new Error(S.fetchFail((e as Error).name === 'TimeoutError' ? S.timeout : e instanceof TypeError ? S.network : (e as Error).message));
    }
  }
  throw new Error(S.fetchFail(S.badData));
}

/** Tiles reach far past the radius; keep only what comes near it, so the saved copy stays small. */
function touches(f: Feat, m: number): boolean {
  const pts = 'polys' in f ? f.polys.flatMap(p => p[0]) : 'pts' in f ? f.pts : [f.at]; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, z] of pts) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); }
  return a < m && b < m && c > -m && d > -m;
}

/** One tile with its own ruler: tile units to local metres. */
class Tile {
  layers: Record<string, VectorTileLayer>; box: Box; scale: number; private ox: number; private oz: number;
  constructor(data: ArrayBuffer | undefined, x: number, y: number, n: number, cx: number, cy: number, lat: number) {
    this.layers = data ? new VectorTile(new PbfReader(new Uint8Array(data))).layers : {};
    const side = 40075016.686 * Math.cos(lat * Math.PI / 180) / n;
    this.ox = (x - cx) * side; this.oz = (y - cy) * side; this.scale = side / 4096; this.box = [this.ox, this.oz, this.ox + side, this.oz + side];
  }
  *each(layer: string): Generator<VectorTileFeature> { const l = this.layers[layer]; if (l) for (let i = 0; i < l.length; i++) yield l.feature(i); }
  lines(f: VectorTileFeature): P[][] { return f.loadGeometry().map(r => r.map(p => [this.ox + p.x * this.scale, this.oz + p.y * this.scale] as P)); }
  /** Rings to polygons: a ring turning the same way as the first starts a new polygon, the others are holes. */
  polys(f: VectorTileFeature): P[][][] {
    const out: P[][][] = []; let way = 0;
    for (const r of this.lines(f).map(tidy)) { if (r.length < 3) continue; const a = signedArea(r); if (!a) continue; way ||= Math.sign(a); if (Math.sign(a) === way) out.push([r]); else out[out.length - 1].push(r); }
    return out;
  }
  has(p: P) { return p[0] >= this.box[0] && p[0] < this.box[2] && p[1] >= this.box[1] && p[1] < this.box[3]; }
}
const num = (v: unknown) => typeof v === 'number' && isFinite(v) ? v : undefined;
const str = (v: unknown) => typeof v === 'string' ? v : undefined;

function buildings(tiles: Tile[], layer: 'building' | 'building_part'): Feat[] {
  // The same building comes in every tile it touches, cut about 30 m past the edge. Use a whole copy if there is one, else cut each at the edge.
  const seen = new Map<string, { f: Extract<Feat, { t: 'building' }>; whole: boolean }>();
  for (const t of tiles) for (const v of t.each(layer)) {
    const p = v.properties, id = String(p.id);
    if (v.type !== 3 || p.is_underground === true || (num(p.level) ?? 0) < 0) continue;
    const old = seen.get(id); if (old?.whole) continue;
    const b = v.bbox!(), whole = b[0] > -64 && b[1] > -64 && b[2] < 4160 && b[3] < 4160;
    let polys = t.polys(v); if (!whole) polys = polys.map(q => clipPoly(q, t.box)).filter(q => q.length);
    if (old && !whole) { old.f.polys.push(...polys); continue; }
    const minFloor = num(p.min_floor);
    seen.set(id, { whole, f: { t: 'building', id, polys, h: num(p.height), floors: num(p.num_floors), base: num(p.min_height) ?? (minFloor ? minFloor * 3 : undefined), sub: str(p.subtype), cls: str(p.class), parts: p.has_parts === true, part: layer === 'building_part' ? String(p.building_id) : undefined } });
  }
  return [...seen.values()].map(s => s.f).filter(f => f.polys.length);
}

function roads(tiles: Tile[]): Feat[] {
  type Rule = { value?: any; values?: string[]; between?: [number, number] };
  const out: Feat[] = [], rules = (s: unknown): Rule[] => { try { return typeof s === 'string' ? JSON.parse(s) ?? [] : []; } catch { return []; } };
  const HIDDEN = /^is_(tunnel|indoor|under_construction)$/;
  for (const t of tiles) for (const v of t.each('segment')) {
    const p = v.properties; if (v.type !== 2 || p.subtype === 'water' || p.class === 'subway') continue;
    const flags = [...rules(p.road_flags), ...rules(p.rail_flags)], levels = rules(p.level_rules), subs = rules(p.subclass_rules);
    const hides = [...flags.filter(r => r.values?.some(x => HIDDEN.test(x))), ...levels.filter(r => r.value < 0)];
    if (hides.some(r => !r.between)) continue;
    const denied = String(p.access_restrictions), oneway = /"access_type":"denied"/.test(denied) && /"heading":"backward"/.test(denied);
    const add = (l: P[], sub?: string) => { for (const pts of clipLine(l, t.box)) out.push({ t: 'road', pts, cls: p.subtype === 'rail' ? 'rail' : String(p.class), sub, width: num(rules(p.width_rules).find(r => !r.between)?.value), oneway }); };
    const b = v.bbox!(), lines = t.lines(v), ranged = [...hides, ...subs].filter(r => r.between);
    // Rules for a stretch are fractions of the whole segment, so they only fit a segment this tile holds whole.
    if (ranged.length && lines.length === 1 && b[0] > -64 && b[1] > -64 && b[2] < 4160 && b[3] < 4160) {
      const cuts = [...new Set([0, 1, ...ranged.flatMap(r => r.between!)])].sort((x, y) => x - y);
      for (let i = 1; i < cuts.length; i++) {
        const mid = (cuts[i - 1] + cuts[i]) / 2, on = (r: Rule) => !r.between || (r.between[0] <= mid && mid <= r.between[1]);
        if (!hides.some(on)) add(stretch(lines[0], cuts[i - 1], cuts[i]), subs.find(on)?.value);
      }
      continue;
    }
    // A long line cut by the tile: where its tunnels are is unknowable here. Mostly-tunnel lines are left out.
    if (hides.reduce((n, r) => n + r.between![1] - r.between![0], 0) > 0.25) continue;
    for (const l of lines) add(l, str(p.subclass));
  }
  return out;
}
/** The part of a line between two fractions of its length. */
function stretch(l: P[], a: number, b: number): P[] {
  const at = [0]; for (let i = 1; i < l.length; i++) at.push(at[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
  const len = at[at.length - 1], [A, B] = [a * len, b * len];
  const point = (d: number): P => { let i = 1; while (i < l.length - 1 && at[i] < d) i++; const k = (d - at[i - 1]) / (at[i] - at[i - 1] || 1); return [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * k, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * k]; };
  return [point(A), ...l.filter((_, i) => at[i] > A && at[i] < B), point(B)];
}

const GREEN = /^(park|garden|grass|pitch|playground|golf_course|fairway|green|cemetery|grave_yard|recreation_ground|meadow|village_green|allotments|farmland|orchard|dog_park|nature_reserve|wood|forest|grassland|scrub|heath)$/;
function base(tiles: Tile[]): Feat[] {
  const out: Feat[] = [], area = (type: Extract<Feat, { t: 'area' }>['type'], t: Tile, v: VectorTileFeature) => out.push({ t: 'area', type, polys: t.polys(v) });
  for (const t of tiles) {
    for (const v of t.each('land_use')) {
      if (v.type !== 3 || (num(v.properties.level) ?? 0) < 0) continue; const c = String(v.properties.class);
      if (GREEN.test(c)) area('green', t, v); else if (/^(pedestrian|plaza)$/.test(c)) area('plaza', t, v);
      if (c === 'school' || c === 'hospital') out.push({ t: 'ground', poi: c, polys: t.polys(v) });
    }
    for (const v of t.each('land')) {
      const c = String(v.properties.class);
      if (v.type === 3) { if (GREEN.test(c)) area('green', t, v); else if (/^(sand|beach)$/.test(c)) area('sand', t, v); }
      else if (c === 'tree') { const at = t.lines(v)[0][0]; if (t.has(at)) out.push({ t: 'tree', at }); }
      else if (c === 'tree_row') for (const l of t.lines(v)) for (const q of clipLine(l, t.box)) for (let i = 1; i < q.length; i++) {
        const [a, b] = [q[i - 1], q[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8));
        for (let k = 0; k < n; k++) out.push({ t: 'tree', at: [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n] });
      }
    }
    for (const v of t.each('water')) {
      const p = v.properties, c = String(p.class); if ((num(p.level) ?? 0) < 0) continue;
      if (v.type === 3) area('water', t, v);
      else if (v.type === 2 && /^(river|canal|stream)$/.test(c)) for (const l of t.lines(v)) for (const pts of clipLine(l, t.box)) out.push({ t: 'road', pts, cls: 'water', width: c === 'river' ? 10 : c === 'canal' ? 7 : 2.5 });
    }
    for (const v of t.each('infrastructure')) if (v.type === 3 && v.properties.class === 'pier') area('plaza', t, v);
  }
  return out;
}

function places(tiles: Tile[]): Feat[] {
  const out: Feat[] = [];
  for (const t of tiles) for (const v of t.each('place')) {
    const p = v.properties, name = String(p['@name'] ?? ''), c = String(p.basic_category);
    if ((num(p.confidence) ?? 0) < 0.75 || /permanently_closed/.test(String(p.operating_status))) continue;
    let poi: Poi | undefined;
    if (/"grocery_store"/.test(String(p.taxonomy))) poi = 'supermarket';
    else if (c === 'convenience_store') poi = 'convenience';
    else if (c === 'pharmacy_and_drug_store') poi = 'pharmacy';
    else if (c === 'police_station') poi = 'police';
    else if (c === 'fire_station') poi = 'fire';
    else if (/^(elementary|middle|high)_school$/.test(c)) poi = /バス停|bus stop/i.test(name) ? undefined : 'school';
    // Most things filed as "hospital" are one-doctor clinics. Believe the name, not the label.
    else if (c === 'hospital') poi = /hospital|病院|综合医院|綜合醫院/i.test(name) && !/前|clinic/i.test(name) ? 'hospital' : 'clinic';
    else if (/^(primary_care_or_general_clinic|walk_in_clinic|pediatric_clinic)$/.test(c)) poi = 'clinic';
    if (!poi) continue;
    const at = t.lines(v)[0][0]; if (t.has(at)) out.push({ t: 'poi', poi, at });
  }
  return out;
}
