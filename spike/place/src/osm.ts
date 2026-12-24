// Search, fetch, cache and parse. Nothing here logs or stores the place outside this device's IndexedDB.
import { S, Poi } from './strings';

export type P = [number, number]; // local metres: x east, z south
export type Kind = 'home' | 'shop' | 'health' | 'school' | 'other';
export interface Building {
  osm: number; rings: P[][]; // rings[0] outer, rest holes
  height: number; base: number; levels: number; src: 'real' | 'levels' | 'guess';
  kind: Kind; pois: Set<Poi>; box: [number, number, number, number]; c: P;
}
export interface Road { pts: P[]; width: number; rank: number; cls: string; area: boolean }
export interface Area { rings: P[][]; type: 'green' | 'water' }
export interface Place { buildings: Building[]; roads: Road[]; areas: Area[]; trees: P[]; loose: { poi: Poi; at: P }[]; radius: number }
export interface Raw { lat: number; lon: number; radius: number; name: string; text: string; bytes: number; ms: number; from: 'net' | 'cache' | 'fixture' }

// ---- search ----
export async function search(q: string): Promise<{ name: string; lat: number; lon: number }[]> {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=6&accept-language=zh-CN&q=' + encodeURIComponent(q));
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()).map((x: any) => ({ name: x.display_name, lat: +x.lat, lon: +x.lon }));
}

// ---- fetch ----
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
function query(lat: number, lon: number, r: number) {
  const a = `(around:${r},${lat},${lon})`;
  const both = (f: string) => `way${f}${a};relation${f}["type"="multipolygon"]${a};`;
  return `[out:json][timeout:50];(` +
    both('["building"]') + `way["highway"]${a};` +
    both('["natural"~"^(water|wood|scrub|grassland)$"]') + `way["waterway"~"^(river|canal|stream)$"]${a};` + both('["waterway"="riverbank"]') +
    both('["leisure"~"^(park|garden|pitch|playground|golf_course)$"]') +
    both('["landuse"~"^(grass|forest|meadow|recreation_ground|cemetery|village_green)$"]') +
    both('["amenity"~"^(school|hospital|clinic|police|fire_station)$"]') +
    `node["natural"="tree"]${a};` +
    `node["amenity"~"^(hospital|clinic|doctors|pharmacy|police|school|fire_station)$"]${a};` +
    `node["shop"~"^(supermarket|convenience)$"]${a};` +
    `);out geom qt;`;
}
export async function fetchPlace(lat: number, lon: number, radius: number, name: string, say: (s: string) => void): Promise<Raw> {
  const why: string[] = [];
  for (let i = 0; i < ENDPOINTS.length; i++) {
    say(S.connecting(i + 1, ENDPOINTS.length));
    const t0 = performance.now(), ctl = new AbortController();
    let timer = setTimeout(() => ctl.abort(), 60000);
    try {
      const r = await fetch(ENDPOINTS[i], { method: 'POST', body: new URLSearchParams({ data: query(lat, lon, radius) }), signal: ctl.signal });
      if (!r.ok) { why.push(S.busy + ' ' + r.status); continue; }
      const reader = r.body!.getReader(), parts: Uint8Array<ArrayBuffer>[] = [];
      let bytes = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        clearTimeout(timer); timer = setTimeout(() => ctl.abort(), 30000);
        parts.push(value); bytes += value.length;
        say(S.downloading((bytes / 1e6).toFixed(1)));
      }
      const text = await new Blob(parts).text();
      let j: any; try { j = JSON.parse(text); } catch { why.push(S.badData); continue; }
      // Overpass answers 200 with a "remark" when it ran out of time or memory half way.
      if (!Array.isArray(j.elements) || /error/i.test(j.remark ?? '')) { why.push(S.badData); continue; }
      return { lat, lon, radius, name, text, bytes, ms: performance.now() - t0, from: 'net' };
    } catch (e) {
      why.push((e as Error).name === 'AbortError' ? S.timeout : S.network);
    } finally { clearTimeout(timer); ctl.abort(); }
  }
  throw new Error(S.fetchFail(why.join('、')));
}

// ---- cache: only the last area ----
function db(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open('spike-place', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('last');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
export async function saveLast(raw: Raw) {
  const d = await db();
  await new Promise<void>((ok, no) => {
    const t = d.transaction('last', 'readwrite'); t.objectStore('last').put(raw, 'area');
    t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error);
  });
  d.close();
}
export async function loadLast(): Promise<Raw | undefined> {
  const d = await db();
  const v = await new Promise<Raw | undefined>((ok, no) => {
    const r = d.transaction('last').objectStore('last').get('area');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  d.close();
  return v;
}

// ---- geometry helpers ----
export const signedArea = (r: P[]) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
export function inRing(p: P, r: P[]) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
export const inPoly = (p: P, rings: P[][]) => inRing(p, rings[0]) && !rings.slice(1).some(h => inRing(p, h));
export const hash = (n: number) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

/** Cut a ring to a square, so a whole river or bay does not come along. */
function clip(r: P[], m: number): P[] {
  for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
    const out: P[] = [], inside = (p: P) => p[ax] * s <= m;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[j], b = r[i];
      if (inside(a) !== inside(b)) { const t = (m * s - a[ax]) / (b[ax] - a[ax]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      if (inside(b)) out.push(b);
    }
    r = out;
  }
  return r;
}
function metres(s?: string): number | undefined {
  if (!s) return;
  const m = s.replace(',', '.').match(/^\s*(\d+(?:\.\d+)?)\s*(m|ft|feet|')?/i);
  if (!m) return;
  return /ft|feet|'/i.test(m[2] ?? '') ? +m[1] * 0.3048 : +m[1];
}

const HOME = /^(apartments|residential|house|detached|semidetached_house|terrace|dormitory|bungalow|hotel)$/;
const SHOP = /^(retail|supermarket|commercial|kiosk|mall|shop)$/;
const HEALTH = /^(hospital|clinic|doctors|pharmacy)$/;
const SCHOOL = /^(school|university|kindergarten|college)$/;
function kindOf(t: any): Kind {
  if (HEALTH.test(t.building) || HEALTH.test(t.amenity)) return 'health';
  if (SCHOOL.test(t.building) || SCHOOL.test(t.amenity)) return 'school';
  if (SHOP.test(t.building) || t.shop) return 'shop';
  return HOME.test(t.building) ? 'home' : 'other';
}
function poiOf(t: any): Poi | undefined {
  const a = t.amenity, b = t.building;
  if (t.shop === 'supermarket' || b === 'supermarket') return 'supermarket';
  if (t.shop === 'convenience') return 'convenience';
  if (a === 'hospital' || b === 'hospital') return 'hospital';
  if (a === 'clinic' || a === 'doctors' || b === 'clinic') return 'clinic';
  if (a === 'pharmacy') return 'pharmacy';
  if (a === 'police') return 'police';
  if (a === 'school' || b === 'school') return 'school';
  if (a === 'fire_station' || b === 'fire_station') return 'fire';
}
function guess(b: string, area: number, id: number): number {
  const v = hash(id), g = (lo: number, hi: number) => (lo + Math.floor(v * (hi - lo + 1))) * 3;
  if (/^(house|detached|semidetached_house|terrace|bungalow)$/.test(b)) return g(2, 3);
  if (/^(garage|garages|shed|hut|kiosk|carport|roof|service|toilets)$/.test(b)) return 3;
  if (/^(apartments|dormitory|hotel)$/.test(b)) return g(4, 8);
  if (/^(office|commercial|hospital)$/.test(b)) return g(4, 7);
  if (/^(retail|supermarket|industrial|warehouse|church|temple|mosque)$/.test(b)) return g(2, 3);
  if (SCHOOL.test(b)) return g(3, 4);
  return area < 60 ? 3 : area < 250 ? g(2, 3) : area < 1200 ? g(3, 5) : g(4, 6);
}

const ROADS: Record<string, [number, number]> = { // width m, draw order
  motorway: [14, 9], trunk: [13, 8], primary: [12, 7], secondary: [10, 6], tertiary: [8.5, 5], unclassified: [6.5, 4], residential: [6.5, 4],
  living_street: [5.5, 3], pedestrian: [6, 3], service: [4, 2], road: [6, 3], busway: [7, 5], track: [3, 1], cycleway: [2.2, 1], footway: [2, 0], path: [1.6, 0], steps: [2, 0],
};

export function parse(raw: Raw): Place {
  const els: any[] = JSON.parse(raw.text).elements;
  const kx = 111320 * Math.cos(raw.lat * Math.PI / 180), kz = 110574;
  const xz = (g: any): P => [(g.lon - raw.lon) * kx, (raw.lat - g.lat) * kz];
  const same = (a: P, b: P) => Math.abs(a[0] - b[0]) < 0.02 && Math.abs(a[1] - b[1]) < 0.02;
  const tidy = (r: P[]) => { const o: P[] = []; for (const p of r) if (!o.length || !same(o[o.length - 1], p)) o.push(p); while (o.length > 1 && same(o[0], o[o.length - 1])) o.pop(); return o; };
  const line = (e: any): P[] => (e.geometry ?? []).filter(Boolean).map(xz);
  /** Join the loose member ways of a multipolygon into closed rings. */
  const join = (ways: P[][]): P[][] => {
    const left = ways.filter(w => w.length > 1).map(w => w.slice()), rings: P[][] = [];
    while (left.length) {
      const cur = left.pop()!;
      for (let grew = true; grew && !same(cur[0], cur[cur.length - 1]);) {
        grew = false;
        for (let i = 0; i < left.length; i++) {
          const w = left[i], end = cur[cur.length - 1];
          if (same(w[0], end)) cur.push(...w.slice(1)); else if (same(w[w.length - 1], end)) cur.push(...w.reverse().slice(1)); else continue;
          left.splice(i, 1); grew = true; break;
        }
      }
      if (same(cur[0], cur[cur.length - 1])) rings.push(tidy(cur));
    }
    return rings.filter(r => r.length > 2);
  };
  /** Polygons of any element: a closed way is one, a relation can be several. */
  const polys = (e: any): P[][][] => {
    if (e.type === 'way') { const l = line(e); return l.length > 3 && same(l[0], l[l.length - 1]) ? [[tidy(l)]].filter(p => p[0].length > 2) : []; }
    const mem = (role: (r: string) => boolean) => join((e.members ?? []).filter((m: any) => m.type === 'way' && role(m.role)).map(line));
    const outs = mem(r => r !== 'inner').map(r => [r]), ins = mem(r => r === 'inner');
    for (const h of ins) outs.find(o => inRing(h[0], o[0]))?.push(h);
    return outs;
  };

  const usedByRelation = new Set<number>();
  for (const e of els) if (e.type === 'relation' && e.tags?.building) for (const m of e.members ?? []) if (m.role !== 'inner') usedByRelation.add(m.ref);

  const buildings: Building[] = [], roads: Road[] = [], areas: Area[] = [], trees: P[] = [];
  const nodes: { poi: Poi; at: P }[] = [], grounds: { poi: Poi; ring: P[][] }[] = [];
  for (const e of els) {
    const t = e.tags ?? {};
    if (e.type === 'node') {
      if (t.natural === 'tree') trees.push(xz(e));
      const poi = poiOf(t); if (poi) nodes.push({ poi, at: xz(e) });
      continue;
    }
    if (t.building && t.building !== 'no') {
      if (e.type === 'way' && usedByRelation.has(e.id)) continue;
      if (t.location === 'underground' || +t.layer < 0) continue;
      for (const rings of polys(e)) {
        const area = Math.abs(signedArea(rings[0])); if (area < 4) continue;
        const h = metres(t.height), lv = parseFloat(t['building:levels']);
        const src = h && h > 1 ? 'real' : lv > 0 ? 'levels' : 'guess';
        let height = Math.min(900, src === 'real' ? h! : src === 'levels' ? lv * 3 : guess(t.building, area, e.id));
        let base = metres(t.min_height) ?? (parseFloat(t['building:min_level']) || 0) * 3;
        if (t.building === 'roof' && !base) { base = Math.max(3, height - 1); }
        if (base >= height) height = base + 1;
        rings.forEach((r, i) => { if (signedArea(r) > 0 !== (i === 0)) r.reverse(); });
        const xs = rings[0].map(p => p[0]), zs = rings[0].map(p => p[1]);
        const box: Building['box'] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
        const poi = poiOf(t);
        buildings.push({ osm: e.id, rings, height, base, src, levels: Math.max(1, Math.round((height - base) / (lv > 0 && src === 'real' ? Math.min(6, Math.max(2.4, height / lv)) : 3.2))), kind: kindOf(t), pois: new Set(poi ? [poi] : []), box, c: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] });
      }
      continue;
    }
    if (t.highway) {
      if (/^(yes|building_passage)$/.test(t.tunnel) && t.tunnel !== 'building_passage' || +t.layer < 0 || t.indoor === 'yes' || !ROADS[t.highway]) continue;
      const [w, rank] = ROADS[t.highway];
      const lanes = parseFloat(t.lanes), width = Math.min(40, metres(t.width) ?? (lanes > 0 && rank > 3 ? lanes * 3.2 + 0.6 : t.oneway === 'yes' && rank > 4 ? w * 0.7 : w));
      const pts = tidy(line(e)), l = line(e);
      const closed = l.length > 3 && same(l[0], l[l.length - 1]);
      if (closed && t.area !== 'yes') pts.push(pts[0]);
      if (pts.length > 1) roads.push({ pts, width: Math.max(1.2, width), rank, cls: t.highway, area: closed && t.area === 'yes' });
      continue;
    }
    const ground = poiOf(t);
    if (ground) { for (const ring of polys(e)) grounds.push({ poi: ground, ring }); }
    const water = t.natural === 'water' || t.waterway === 'riverbank';
    if (t.waterway && !water) { roads.push({ pts: line(e), width: metres(t.width) ?? (t.waterway === 'river' ? 12 : t.waterway === 'canal' ? 8 : 2.5), rank: -1, cls: 'water', area: false }); continue; }
    if (water || t.leisure || t.landuse || t.natural)
      for (const p of polys(e)) {
        const rings = p.map(r => tidy(clip(r, raw.radius * 1.3))).filter(r => r.length > 2);
        if (rings.length && rings[0].length > 2) areas.push({ rings, type: water ? 'water' : 'green' });
      }
  }

  // Shops and clinics are very often a point inside a building, not the building itself.
  const loose: Place['loose'] = [];
  const at = (p: P) => buildings.find(b => p[0] >= b.box[0] && p[0] <= b.box[2] && p[1] >= b.box[1] && p[1] <= b.box[3] && inPoly(p, b.rings));
  const KIND: Record<Poi, Kind> = { supermarket: 'shop', convenience: 'shop', hospital: 'health', clinic: 'health', pharmacy: 'health', police: 'other', school: 'school', fire: 'other' };
  for (const n of nodes) { const b = at(n.at); if (b) { b.pois.add(n.poi); if (b.kind === 'other') b.kind = KIND[n.poi]; } else loose.push(n); }
  // School and hospital grounds: tint what stands on them, one tag for the lot.
  for (const g of grounds) {
    const on = buildings.filter(b => inPoly(b.c, g.ring));
    for (const b of on) if (b.kind === 'other') b.kind = KIND[g.poi];
    if (on.some(b => b.pois.has(g.poi))) continue;
    const big = on.sort((a, b) => Math.abs(signedArea(b.rings[0])) - Math.abs(signedArea(a.rings[0])))[0];
    if (big) big.pois.add(g.poi);
    else { const r = g.ring[0]; loose.push({ poi: g.poi, at: [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length] }); }
  }
  return { buildings, roads, areas, trees, loose, radius: raw.radius };
}
