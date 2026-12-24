// AN INVENTED TOWN, in the shape Overpass answers with. It is no real place: it sits at 0,0 in the open Atlantic.
import type { Raw } from './osm';

export function fixture(size: 'small' | 'dense'): Raw {
  let s = 7; const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const radius = size === 'dense' ? 1000 : 600;
  const elements: any[] = []; let id = 1000;
  const turn = 0.3, ct = Math.cos(turn), st = Math.sin(turn);
  const ll = (x: number, z: number) => ({ lat: -(x * st + z * ct) / 110574, lon: (x * ct - z * st) / 111320 });
  const geo = (p: number[][], close = true) => (close ? [...p, p[0]] : p).map(q => ll(q[0], q[1]));
  const way = (p: number[][], tags: any, close = true) => elements.push({ type: 'way', id: ++id, tags, geometry: geo(p, close) });
  const node = (x: number, z: number, tags: any) => elements.push({ type: 'node', id: ++id, ...ll(x, z), tags });
  const rect = (x: number, z: number, w: number, d: number) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];

  const BX = 110, BZ = 80, n = Math.ceil(radius / BZ) + 1;
  for (let i = -n; i <= n; i++) {
    const L = radius * 1.1;
    way([[-L, i * BZ], [0, i * BZ + 3], [L, i * BZ]], { highway: i === 0 ? 'primary' : i % 3 ? 'residential' : 'secondary' }, false);
    if (Math.abs(i * BX) < L) way([[i * BX, -L], [i * BX, L]], { highway: i % 4 ? 'residential' : 'tertiary' }, false);
  }
  way([[-300, 40], [300, -40]], { highway: 'footway', tunnel: 'yes' }, false); // must not show
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const x0 = i * BX + 10, z0 = j * BZ + 10, W = BX - 20, D = BZ - 20, far = Math.hypot(x0 + W / 2, z0 + D / 2);
    if (far > radius) continue;
    if (i === 1 && j === 0) { // park with a pond and trees
      way(rect(x0, z0, W, D), { leisure: 'park' });
      way([[x0 + 20, z0 + 20], [x0 + 45, z0 + 14], [x0 + 60, z0 + 28], [x0 + 40, z0 + 44], [x0 + 22, z0 + 38]], { natural: 'water' });
      for (let k = 0; k < 45; k++) node(x0 + rnd() * W, z0 + rnd() * D, { natural: 'tree' });
      way([[x0, z0], [x0 + W, z0 + D]], { highway: 'footway' }, false);
      continue;
    }
    if (i === -1 && j === 0) { // flats with a yard, as a relation whose outline comes in two pieces
      const o = rect(x0, z0, 60, 50), h = rect(x0 + 16, z0 + 14, 28, 22);
      elements.push({ type: 'relation', id: ++id, tags: { type: 'multipolygon', building: 'apartments', 'building:levels': '7' }, members: [
        { type: 'way', ref: ++id, role: 'outer', geometry: geo([o[0], o[1], o[2]], false) },
        { type: 'way', ref: ++id, role: 'outer', geometry: geo([o[0], o[3], o[2]], false) },
        { type: 'way', ref: ++id, role: 'inner', geometry: geo(h) }] });
      node(x0 + 5, z0 + 5, { shop: 'convenience' });
      way(rect(x0 + 68, z0 + 10, 18, 8), { building: 'roof', height: '4' });
      continue;
    }
    if (i === 0 && j === 0) { way(rect(x0, z0, 56, 34), { building: 'supermarket', shop: 'supermarket' }); way(rect(x0 + 64, z0, 22, 26), { building: 'yes', amenity: 'clinic', height: "33'" }); way(rect(x0, z0 + 42, 86, 14), { building: 'retail', 'building:levels': '3' }); continue; }
    if (i === 0 && j === -1) { // office towers, one round
      way(rect(x0, z0 + 14, 34, 34), { building: 'office', height: '92 m', 'building:levels': '24' });
      way(Array.from({ length: 28 }, (_, k) => [x0 + 65 + 17 * Math.cos(k * Math.PI / 14), z0 + 32 + 17 * Math.sin(k * Math.PI / 14)]), { building: 'office', height: '61.5' });
      continue;
    }
    if (i === -2 && j === 0) { way(rect(x0, z0, W, D), { amenity: 'school' }); way(rect(x0, z0, 66, 14), { building: 'yes', 'building:levels': '4' }); way(rect(x0, z0 + 14, 14, 34), { building: 'yes', 'building:levels': '4' }); way(rect(x0 + 24, z0 + 24, 50, 30), { leisure: 'pitch' }); continue; }
    if (i === -1 && j === -1) { way([[x0, z0], [x0 + 40, z0], [x0 + 40, z0 + 20], [x0 + 20, z0 + 20], [x0 + 20, z0 + 50], [x0, z0 + 50]], { building: 'yes', amenity: 'police', height: '14' }); way(rect(x0 + 52, z0, 34, 48), { building: 'hospital', height: '38', amenity: 'hospital' }); continue; }
    const tall = j < 0 && far < radius * 0.55, cols = size === 'dense' ? 6 : tall ? 2 : 5;
    for (let c = 0; c < cols; c++) for (let r = 0; r < 2; r++) {
      if (rnd() < 0.06) continue;
      const cw = W / cols, w = cw * (0.7 + rnd() * 0.24), d = 18 + rnd() * 9, x = x0 + c * cw, z = z0 + r * 32;
      const tags: any = { building: tall ? pick(['commercial', 'office', 'apartments']) : pick(['house', 'house', 'terrace', 'yes', 'retail', 'apartments']) };
      const q = rnd(); if (q < 0.25) tags.height = String(tall ? 24 + Math.round(rnd() * rnd() * 130) : 6 + Math.round(rnd() * 9)); else if (q < 0.6) tags['building:levels'] = String(tall ? 8 + Math.floor(rnd() * 22) : 2 + Math.floor(rnd() * 4));
      way(rnd() < 0.3 ? [[x, z], [x + w, z], [x + w, z + d], [x + w / 2, z + d], [x + w / 2, z + d * 0.6], [x, z + d * 0.6]] : rect(x, z, w, d), tags);
    }
    for (let k = 0; k < 3; k++) node(x0 + rnd() * W, z0 - 3, { natural: 'tree' });
  }
  const text = JSON.stringify({ elements });
  return { lat: 0, lon: 0, radius, name: '', text, bytes: text.length, ms: 0, from: 'fixture' };
}
