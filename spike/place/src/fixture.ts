// AN INVENTED TOWN. It is no real place: it sits at 0,0 in the open Atlantic.
import type { Feat, P, Raw } from './place';
import type { Poi } from './strings';

export function fixture(size: 'small' | 'dense'): Raw {
  let s = 7; const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const radius = size === 'dense' ? 1000 : 600, feats: Feat[] = [], ct = Math.cos(0.3), st = Math.sin(0.3); let id = 0;
  const xy = (p: number[]): P => [p[0] * ct - p[1] * st, p[0] * st + p[1] * ct];
  const rect = (x: number, z: number, w: number, d: number) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
  const house = (rings: number[][][], o: object) => { feats.push({ t: 'building', id: 'b' + ++id, polys: [rings.map(r => r.map(xy))], ...o }); return 'b' + id; };
  const road = (p: number[][], cls: string, o: object = {}) => feats.push({ t: 'road', pts: p.map(xy), cls, ...o });
  const area = (p: number[][], type: 'green' | 'water') => feats.push({ t: 'area', type, polys: [[p.map(xy)]] });
  const poi = (x: number, z: number, poi: Poi) => feats.push({ t: 'poi', poi, at: xy([x, z]) });
  const tree = (x: number, z: number) => feats.push({ t: 'tree', at: xy([x, z]) });

  const BX = 110, BZ = 80, n = Math.ceil(radius / BZ) + 1;
  for (let i = -n; i <= n; i++) {
    const L = radius * 1.1;
    road([[-L, i * BZ], [0, i * BZ + 3], [L, i * BZ]], i === 0 ? 'primary' : i % 3 ? 'residential' : 'secondary');
    if (Math.abs(i * BX) < L) road([[i * BX, -L], [i * BX, L]], i % 4 ? 'residential' : 'tertiary');
  }
  road([[-12, -8], [-12, 10]], 'footway', { sub: 'crosswalk' });
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const x0 = i * BX + 10, z0 = j * BZ + 10, W = BX - 20, D = BZ - 20, far = Math.hypot(x0 + W / 2, z0 + D / 2);
    if (far > radius) continue;
    if (i === 1 && j === 0) { // park with a pond and trees
      area(rect(x0, z0, W, D), 'green'); area([[x0 + 20, z0 + 20], [x0 + 45, z0 + 14], [x0 + 60, z0 + 28], [x0 + 40, z0 + 44], [x0 + 22, z0 + 38]], 'water');
      for (let k = 0; k < 45; k++) tree(x0 + rnd() * W, z0 + rnd() * D);
      road([[x0, z0], [x0 + W, z0 + D]], 'footway'); continue;
    }
    if (i === -1 && j === 0) { // flats round a yard, and a canopy
      house([rect(x0, z0, 60, 50), rect(x0 + 16, z0 + 14, 28, 22)], { floors: 7, sub: 'residential', cls: 'apartments' }); poi(x0 + 5, z0 + 5, 'convenience');
      house([rect(x0 + 68, z0 + 10, 18, 8)], { h: 4, cls: 'roof' }); continue;
    }
    if (i === 0 && j === 0) { house([rect(x0, z0, 56, 34)], { sub: 'commercial', cls: 'supermarket' }); house([rect(x0 + 64, z0, 22, 26)], { h: 10 }); poi(x0 + 70, z0 + 9, 'clinic'); house([rect(x0, z0 + 42, 86, 14)], { floors: 3, sub: 'commercial', cls: 'retail' }); continue; }
    if (i === 0 && j === -1) { // a stepped tower in parts, and a round one
      const b = house([rect(x0, z0 + 14, 34, 34)], { h: 92, sub: 'commercial', cls: 'office', parts: true });
      house([rect(x0, z0 + 14, 34, 34)], { h: 30, part: b }); house([rect(x0 + 6, z0 + 20, 22, 22)], { h: 92, base: 30, part: b });
      house([Array.from({ length: 28 }, (_, k) => [x0 + 65 + 17 * Math.cos(k * Math.PI / 14), z0 + 32 + 17 * Math.sin(k * Math.PI / 14)])], { h: 61.5, sub: 'commercial', cls: 'office' }); continue;
    }
    if (i === -2 && j === 0) { feats.push({ t: 'ground', poi: 'school', polys: [[rect(x0, z0, W, D).map(xy)]] }); house([rect(x0, z0, 66, 14)], { floors: 4 }); house([rect(x0, z0 + 14, 14, 34)], { floors: 4 }); area(rect(x0 + 24, z0 + 24, 50, 30), 'green'); continue; }
    if (i === -1 && j === -1) { house([[[x0, z0], [x0 + 40, z0], [x0 + 40, z0 + 20], [x0 + 20, z0 + 20], [x0 + 20, z0 + 50], [x0, z0 + 50]]], { h: 14 }); poi(x0 + 8, z0 + 8, 'police'); house([rect(x0 + 52, z0, 34, 48)], { h: 38, sub: 'medical', cls: 'hospital' }); continue; }
    const high = j < 0 && far < radius * 0.55, cols = size === 'dense' ? 6 : high ? 2 : 5;
    for (let c = 0; c < cols; c++) for (let r = 0; r < 2; r++) {
      if (rnd() < 0.06) continue;
      const cw = W / cols, w = cw * (0.7 + rnd() * 0.24), d = 18 + rnd() * 9, x = x0 + c * cw, z = z0 + r * 32;
      const [sub, cls] = pick(high ? [['commercial', 'commercial'], ['commercial', 'office'], ['residential', 'apartments']] : [['residential', 'house'], ['residential', 'house'], ['residential', 'terrace'], ['', ''], ['commercial', 'retail'], ['residential', 'apartments']]);
      const q = rnd(), o: any = { sub, cls };
      if (q < 0.25) o.h = high ? 24 + Math.round(rnd() * rnd() * 130) : 6 + Math.round(rnd() * 9); else if (q < 0.6) o.floors = high ? 8 + Math.floor(rnd() * 22) : 2 + Math.floor(rnd() * 4);
      house([rnd() < 0.3 ? [[x, z], [x + w, z], [x + w, z + d], [x + w / 2, z + d], [x + w / 2, z + d * 0.6], [x, z + d * 0.6]] : rect(x, z, w, d)], o);
    }
    for (let k = 0; k < 3; k++) tree(x0 + rnd() * W, z0 - 3);
  }
  return { v: 2, lat: 0, lon: 0, radius, name: '', feats, bytes: 0, reqs: 0, ms: 0, release: '', from: 'fixture' };
}
