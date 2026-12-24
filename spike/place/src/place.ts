// Search, the saved copy, and turning loose map features into a Place. Knows nothing about tiles.
import { S, Poi } from './strings';

export type P = [number, number]; // local metres: x east, z south
export type Kind = 'home' | 'shop' | 'health' | 'school' | 'other';
export type Src = 'real' | 'levels' | 'guess';

/** What a map source (Overture tiles, or the invented town) hands over: plain data, already in local metres. */
export type Feat =
  | { t: 'building'; id: string; polys: P[][][]; h?: number; floors?: number; base?: number; sub?: string; cls?: string; parts?: boolean; part?: string }
  | { t: 'road'; pts: P[]; cls: string; sub?: string; width?: number; oneway?: boolean }
  | { t: 'area'; type: Area['type']; polys: P[][][] }
  | { t: 'ground'; poi: Poi; polys: P[][][] }
  | { t: 'poi'; poi: Poi; at: P }
  | { t: 'tree'; at: P };
export interface Raw { v: 2; lat: number; lon: number; radius: number; name: string; feats: Feat[]; bytes: number; reqs: number; ms: number; release: string; from: 'net' | 'cache' | 'fixture' }

/** One solid. A building (g) can be several: stacked parts, or pieces cut by a tile edge. */
export interface Body { g: number; rings: P[][]; height: number; base: number; levels: number; kind: Kind; box: [number, number, number, number]; c: P }
export interface Building { src: Src; kind: Kind; pois: Set<Poi>; at: P; top: number }
export interface Road { pts: P[]; width: number; rank: number; cls: string }
export interface Area { rings: P[][]; type: 'green' | 'sand' | 'plaza' | 'water' }
export interface Place { buildings: Building[]; bodies: Body[]; roads: Road[]; areas: Area[]; trees: P[]; loose: { poi: Poi; at: P }[]; radius: number }

// ---- search: Nominatim, on submit only ----
export async function search(q: string): Promise<{ name: string; lat: number; lon: number; wide: boolean }[]> {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=6&accept-language=zh-CN&q=' + encodeURIComponent(q));
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()).map((x: any) => {
    const [s, n, w, e] = (x.boundingbox ?? [0, 0, 0, 0]).map(Number);
    return { name: x.display_name, lat: +x.lat, lon: +x.lon, wide: Math.hypot(n - s, (e - w) * Math.cos(+x.lat * Math.PI / 180)) * 111 > 6 };
  });
}

// ---- saved copy: only the last area ----
function db(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open('spike-place', 2);
    r.onupgradeneeded = () => { if (r.result.objectStoreNames.contains('last')) r.result.deleteObjectStore('last'); r.result.createObjectStore('last'); };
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
const idHash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return hash(h); };
const same = (a: P, b: P) => Math.abs(a[0] - b[0]) < 0.02 && Math.abs(a[1] - b[1]) < 0.02;
export const tidy = (r: P[]) => { const o: P[] = []; for (const p of r) if (!o.length || !same(o[o.length - 1], p)) o.push(p); while (o.length > 1 && same(o[0], o[o.length - 1])) o.pop(); return o; };
export type Box = [number, number, number, number]; // x0 z0 x1 z1
export function clipRing(r: P[], b: Box): P[] {
  for (const [ax, s, m] of [[0, 1, b[2]], [0, -1, -b[0]], [1, 1, b[3]], [1, -1, -b[1]]] as const) {
    const out: P[] = [], inside = (p: P) => p[ax] * s <= m;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const p = r[j], q = r[i];
      if (inside(p) !== inside(q)) { const t = (m * s - p[ax]) / (q[ax] - p[ax]); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
      if (inside(q)) out.push(q);
    }
    r = out;
  }
  return r;
}
export const clipPoly = (rings: P[][], b: Box): P[][] => { const o = rings.map(r => tidy(clipRing(r, b))); return o[0].length > 2 ? o.filter(r => r.length > 2) : []; };
export function clipLine(pts: P[], b: Box): P[][] {
  const out: P[][] = []; let cur: P[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az; let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, ax - b[0]], [dx, b[2] - ax], [-dz, az - b[1]], [dz, b[3] - az]]) { if (p === 0) { if (q < 0) t0 = 2; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p); }
    if (t0 >= t1) { if (cur.length > 1) out.push(cur); cur = []; continue; }
    if (!cur.length || t0 > 0) { if (cur.length > 1) out.push(cur); cur = [[ax + dx * t0, az + dz * t0]]; }
    cur.push([ax + dx * t1, az + dz * t1]);
    if (t1 < 1) { out.push(cur); cur = []; }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

// ---- features to a place ----
function kindOf(sub = '', cls = ''): Kind {
  if (sub === 'medical') return 'health';
  if (sub === 'education') return 'school';
  if (/^(retail|commercial|supermarket|kiosk)$/.test(cls)) return 'shop';
  if (sub === 'residential' || cls === 'hotel') return 'home';
  return sub === 'commercial' && cls !== 'office' ? 'shop' : 'other';
}
function guess(sub: string, cls: string, area: number, v: number): number {
  const g = (lo: number, hi: number) => (lo + Math.floor(v * (hi - lo + 1))) * 3;
  if (/^(house|detached|semidetached_house|semi|terrace|bungalow)$/.test(cls)) return g(2, 3);
  if (sub === 'outbuilding' || /^(garage|garages|shed|hut|kiosk|carport|roof|service|toilets|guardhouse|shelter)$/.test(cls)) return 3;
  if (/^(apartments|dormitory|hotel)$/.test(cls)) return g(4, 8);
  if (/^(office|commercial|hospital)$/.test(cls)) return g(4, 7);
  if (/^(retail|supermarket|train_station)$/.test(cls) || /^(industrial|religious)$/.test(sub)) return g(2, 3);
  if (sub === 'education') return g(3, 4);
  return area < 60 ? 3 : area < 250 ? g(2, 3) : area < 1200 ? g(3, 5) : g(4, 6);
}
const ROADS: Record<string, [number, number]> = { // width m, draw order
  motorway: [14, 9], trunk: [13, 8], primary: [12, 7], secondary: [10, 6], tertiary: [8.5, 5], unclassified: [6.5, 4], residential: [6.5, 4],
  living_street: [5.5, 3], pedestrian: [6, 3], service: [4, 2], unknown: [4, 2], rail: [3.2, 1], track: [3, 1], cycleway: [2.2, 1], footway: [2, 0], path: [1.6, 0], steps: [2, 0], bridleway: [2, 0], water: [4, -1],
};
const KIND: Record<Poi, Kind> = { supermarket: 'shop', convenience: 'shop', hospital: 'health', clinic: 'health', pharmacy: 'health', police: 'other', school: 'school', fire: 'other' };

export function build(raw: Raw): Place {
  const R = raw.radius, buildings: Building[] = [], roads: Road[] = [], areas: Area[] = [], trees: P[] = [], loose: Place['loose'] = [];
  type B = Extract<Feat, { t: 'building' }>;
  const main: B[] = [], parts = new Map<string, B[]>(), bodies: Body[] = [];
  const boxOf = (r: P[]): Box => { const x = r.map(p => p[0]), z = r.map(p => p[1]); return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]; };
  const near = (f: B) => f.polys.some(p => p[0].some(q => Math.hypot(...q) < R));
  const total = (f: B) => f.polys.reduce((s, p) => s + Math.abs(signedArea(p[0])), 0);
  for (const f of raw.feats) {
    if (f.t === 'building') { if (f.part) { const a = parts.get(f.part); if (a) a.push(f); else parts.set(f.part, [f]); } else if (near(f) && total(f) > 4) main.push(f); }
    else if (f.t === 'tree') { if (Math.hypot(...f.at) < R) trees.push(f.at); }
    else if (f.t === 'area') { for (const p of f.polys) { const rings = clipPoly(p, [-1.06 * R, -1.06 * R, 1.06 * R, 1.06 * R]); if (rings.length) areas.push({ rings, type: f.type }); } }
    else if (f.t === 'road') {
      const cls = f.sub === 'crosswalk' ? 'crosswalk' : f.cls, [w, rank] = ROADS[f.cls] ?? ROADS.unknown;
      const width = Math.min(40, f.width ?? (f.oneway && rank > 4 ? w * 0.65 : w));
      for (const pts of clipLine(f.pts, [-1.06 * R, -1.06 * R, 1.06 * R, 1.06 * R])) { const q = tidy(pts); if (pts.length > 2 && same(pts[0], pts[pts.length - 1])) q.push(q[0]); if (q.length > 1) roads.push({ pts: q, width, rank, cls }); }
    }
  }

  const outline: { box: Box; f: B }[] = [];
  const add = (g: number, polys: P[][][], base: number, height: number, kind: Kind, floors?: number) => {
    if (height - base < 0.5) height = base + 0.5;
    for (const p of polys) {
      const rings = p.map(r => r.slice()); rings.forEach((r, i) => { if (signedArea(r) > 0 !== (i === 0)) r.reverse(); });
      const box = boxOf(rings[0]), perFloor = floors ? Math.min(6, Math.max(2.4, (height - base) / floors)) : 3.2;
      bodies.push({ g, rings, base, height, levels: Math.max(1, Math.round((height - base) / perFloor)), kind, box, c: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] });
    }
  };
  const tall = (f: B, or: () => number): [number, Src] => f.h && f.h > 1 ? [Math.min(900, f.h), 'real'] : f.floors ? [f.floors * 3, 'levels'] : [or(), 'guess'];
  for (const f of main) {
    const big = f.polys.slice().sort((a, b) => Math.abs(signedArea(b[0])) - Math.abs(signedArea(a[0])))[0], bx = boxOf(big[0]);
    const [top, src] = tall(f, () => guess(f.sub ?? '', f.cls ?? '', total(f), idHash(f.id)));
    buildings.push({ src, kind: kindOf(f.sub, f.cls), pois: new Set(f.cls === 'hospital' ? ['hospital'] : f.cls === 'supermarket' ? ['supermarket'] : f.cls === 'fire_station' ? ['fire'] : []), at: [(bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2], top });
    const all = f.polys.map(p => boxOf(p[0])); outline.push({ f, box: [Math.min(...all.map(b => b[0])), Math.min(...all.map(b => b[1])), Math.max(...all.map(b => b[2])), Math.max(...all.map(b => b[3]))] });
  }

  // Shops and clinics are points; the building around the point gets the tag.
  const inside = (p: P, i: number) => { const { box, f } = outline[i]; return p[0] >= box[0] && p[0] <= box[2] && p[1] >= box[1] && p[1] <= box[3] && f.polys.some(q => inPoly(p, q)); };
  for (const f of raw.feats) if (f.t === 'poi' && Math.hypot(...f.at) < R) {
    const i = outline.findIndex((_, k) => inside(f.at, k));
    if (i < 0) { loose.push({ poi: f.poi, at: f.at }); continue; }
    buildings[i].pois.add(f.poi); if (buildings[i].kind === 'other') buildings[i].kind = KIND[f.poi];
  }
  // School and hospital grounds: tint what stands on them, one tag for the lot.
  for (const f of raw.feats) if (f.t === 'ground') {
    const on = buildings.filter(b => f.polys.some(p => inPoly(b.at, p)));
    for (const b of on) if (b.kind === 'other') b.kind = KIND[f.poi];
    if (on.length && !on.some(b => b.pois.has(f.poi))) on.reduce((a, b) => b.top > a.top ? b : a).pois.add(f.poi);
  }

  // Solids. A building drawn as stacked parts uses the parts, so towers keep their steps.
  main.forEach((f, g) => {
    const b = buildings[g], ps = f.parts ? parts.get(f.id) : undefined, base = f.base ?? (f.cls === 'roof' ? Math.max(3, b.top - 1) : 0);
    if (!ps?.length) return add(g, f.polys, base >= b.top ? 0 : base, b.top, b.kind, f.floors);
    let low = Infinity, foot = 0;
    for (const p of ps) { const [h] = tall(p, () => b.top), z = Math.min(p.base ?? 0, h - 0.5); add(g, p.polys, z, h, b.kind, p.h ? undefined : p.floors); if (z < 3) foot += total(p); else low = Math.min(low, z); b.top = Math.max(b.top, h); }
    if (foot < total(f) * 0.5 && low < Infinity) add(g, f.polys, 0, low, b.kind); // only the upper parts were drawn: stand them on something
  });
  return { buildings, bodies, roads, areas, trees, loose, radius: R };
}
