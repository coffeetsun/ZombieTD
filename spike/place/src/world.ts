// Turns a Place into merged geometry, plus the footprint maths for walking, see-through walls and taps.
import * as THREE from 'three';
import { Body, P, Place, hash, inPoly, signedArea } from './place';
import { Poi, S } from './strings';

const rgb = (s: string) => { const c = new THREE.Color(s); return [c.r, c.g, c.b]; };
const TINT = { home: rgb('#a8a49c'), shop: rgb('#b9803f'), health: rgb('#6f9ca3'), school: rgb('#a8734f'), other: rgb('#7d8494') };
const FLAT = { ground: rgb('#46523f'), green: rgb('#4d6e38'), water: rgb('#27475c'), sand: rgb('#9a8c68'), plaza: rgb('#74706a'), rail: rgb('#4b4039'), zebra: rgb('#b9b7ae'), kerb: rgb('#6a6c6c'), path: rgb('#77715f'), road: rgb('#3b3d44'), line: rgb('#8d8560') };
const TILE = 400;

// ---------- buildings ----------
class Mesher {
  pos: number[] = []; nor: number[] = []; col: number[] = []; win: number[] = []; bid: number[] = []; idx: number[] = [];
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: number[], u: number, w: number, b: number) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.col.push(c[0], c[1], c[2]); this.win.push(u, w); this.bid.push(b);
    return this.pos.length / 3 - 1;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('color', f(this.col, 3));
    g.setAttribute('aWin', f(this.win, 2)); g.setAttribute('aBid', f(this.bid, 1)); g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}
function triangulate(rings: P[][], put: (p: P) => number, idx: number[]) {
  const v = rings.map(r => r.map(p => new THREE.Vector2(p[0], p[1]))), all = rings.flat(), at = all.map(put);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) {
    const A = all[a], B = all[b], C = all[c];
    const up = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) > 0;
    idx.push(at[a], at[up ? b : c], at[up ? c : b]);
  }
}
export class Buildings {
  meshes: THREE.Mesh[] = [];
  private fade: Uint8Array<ArrayBuffer>; private goal: Uint8Array; private tex: THREE.DataTexture;
  constructor(public list: Body[], private count: number, scene: THREE.Scene) {
    const side = Math.max(1, Math.ceil(Math.sqrt(count)));
    this.fade = new Uint8Array(side * side); this.goal = new Uint8Array(side * side);
    this.tex = new THREE.DataTexture(this.fade, side, side, THREE.RedFormat); this.tex.unpackAlignment = 1; this.tex.needsUpdate = true;
    const mat = this.material();
    const tiles = new Map<string, Mesher>();
    list.forEach(b => {
      const i = b.g, k = Math.floor(b.c[0] / TILE) + ',' + Math.floor(b.c[1] / TILE);
      let m = tiles.get(k); if (!m) tiles.set(k, m = new Mesher());
      const shade = 0.82 + hash(i + 11) * 0.36, c = TINT[b.kind].map(x => x * shade), roof = c.map(x => x * 1.1);
      for (const r of b.rings) {
        let u = 0;
        for (let q = 0; q < r.length; q++) {
          const a = r[q], z = r[(q + 1) % r.length], dx = z[0] - a[0], dz = z[1] - a[1], len = Math.hypot(dx, dz);
          if (len < 0.01) continue;
          // Long walls get whole windows; the short pieces of a curve share one running count.
          const long = len >= 4, u0 = long ? 0 : u, u1 = long ? Math.round(len / 3) : (u += len / 3);
          const nx = dz / len, nz = -dx / len;
          const i0 = m.v(a[0], b.base, a[1], nx, 0, nz, c, u0, 0, i), i1 = m.v(a[0], b.height, a[1], nx, 0, nz, c, u0, b.levels, i);
          const i2 = m.v(z[0], b.height, z[1], nx, 0, nz, c, u1, b.levels, i), i3 = m.v(z[0], b.base, z[1], nx, 0, nz, c, u1, 0, i);
          m.idx.push(i0, i1, i2, i0, i2, i3);
        }
      }
      triangulate(b.rings, p => m!.v(p[0], b.height, p[1], 0, 1, 0, roof, -9, -9, i), m.idx);
    });
    for (const m of tiles.values()) { const mesh = new THREE.Mesh(m.geometry(), mat); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); this.meshes.push(mesh); }
  }
  private material() {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = s => {
      s.uniforms.tFade = { value: this.tex };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 aWin; attribute float aBid; uniform sampler2D tFade;
        varying vec2 vWin; varying float vY; flat varying float vFade; flat varying float vBid;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWin = aWin; vY = position.y; vBid = aBid;
        int w = textureSize(tFade, 0).x, i = int(aBid + 0.5); vFade = texelFetch(tFade, ivec2(i % w, i / w), 0).r;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vWin; varying float vY; flat varying float vFade; flat varying float vBid;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
        float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        // See-through: screen-door holes, but the foot of the wall stays so the outline still reads.
        if (vFade > 0.0 && vY > 0.5 && bayer4(gl_FragCoord.xy) < vFade * 0.9) discard;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float lit = 0.0;
        if (vWin.y > -1.0) {
          vec2 f = fract(vWin), fw = fwidth(vWin) + 1e-4;
          vec2 e = smoothstep(vec2(0.22, 0.30) - fw, vec2(0.22, 0.30) + fw, f) * (1.0 - smoothstep(vec2(0.78, 0.80) - fw, vec2(0.78, 0.80) + fw, f));
          float win = mix(0.28, e.x * e.y, 1.0 - smoothstep(0.3, 0.8, max(fw.x, fw.y)));
          float on = step(0.93, h21(floor(vWin) + vBid * 0.37));
          diffuseColor.rgb *= 1.0 - 0.68 * win;
          diffuseColor.rgb *= 0.78 + 0.22 * smoothstep(0.0, 9.0, vY);
          lit = on * win * (1.0 - smoothstep(0.3, 0.8, max(fw.x, fw.y)));
        }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.95, 0.58, 0.2) * lit;`);
    };
    return m;
  }
  isFaded(i: number) { return this.goal[i] > 0; }
  /** Mark everything standing between the eye and the person (or just beside them). */
  look(eye: THREE.Vector3, at: THREE.Vector3) {
    this.goal.fill(0);
    const d = Math.hypot(at.x - eye.x, at.z - eye.z) || 1, sx = -(at.z - eye.z) / d, sz = (at.x - eye.x) / d;
    for (const [side, y] of [[0, 0.3], [0, 2], [-4, 0.5], [4, 0.5]]) {
      const tx = at.x + sx * side, tz = at.z + sz * side;
      for (const b of this.list) if (!this.goal[b.g] && hit(b, eye, tx, y, tz) < 1) this.goal[b.g] = 255;
    }
  }
  step(dt: number) {
    let ch = false; const k = Math.max(1, Math.round(dt * 1100));
    for (let i = 0; i < this.count; i++) { const g = this.goal[i], f = this.fade[i]; if (g !== f) { this.fade[i] = g > f ? Math.min(g, f + k) : Math.max(g, f - k); ch = true; } }
    if (ch) this.tex.needsUpdate = true;
  }
  /** First solid building on the line from the eye to a ground point: how far along, or 1. */
  firstHit(eye: THREE.Vector3, x: number, z: number) {
    let t = 1; this.list.forEach(b => { if (!this.isFaded(b.g)) t = Math.min(t, hit(b, eye, x, 0, z)); }); return t;
  }
}
/** Where the 3D segment eye -> (x,y,z) first enters the building's body, as 0..1, or 1 if it does not. */
function hit(b: Body, e: THREE.Vector3, x: number, y: number, z: number): number {
  const [x0, z0, x1, z1] = b.box;
  if (Math.max(e.x, x) < x0 || Math.min(e.x, x) > x1 || Math.max(e.z, z) < z0 || Math.min(e.z, z) > z1 || b.height < y) return 1;
  const dx = x - e.x, dz = z - e.z, dy = y - e.y, ts: number[] = [];
  for (const r of b.rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const ax = r[j][0], az = r[j][1], bx = r[i][0] - ax, bz = r[i][1] - az, den = dx * bz - dz * bx;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((ax - e.x) * bz - (az - e.z) * bx) / den, u = ((ax - e.x) * dz - (az - e.z) * dx) / den;
    if (t >= 0 && t <= 1 && u >= 0 && u < 1) ts.push(t);
  }
  if (inPoly([e.x, e.z], b.rings)) ts.push(0);
  ts.sort((p, q) => p - q); if (ts.length % 2) ts.push(1);
  for (let i = 0; i < ts.length; i += 2) { // inside the outline between ts[i] and ts[i+1]; the line only goes down
    const top = Math.max(ts[i], (b.height - e.y) / dy), low = Math.min(ts[i + 1], (b.base - e.y) / dy);
    if (top < low) return top;
  }
  return 1;
}

// ---------- flat things: one mesh, painted in order, no depth fighting ----------
export function flatMesh(p: Place): THREE.Mesh {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], R = p.radius * 1.5;
  const put = (c: number[]) => (q: P) => { pos.push(q[0], 0, q[1]); col.push(c[0], c[1], c[2]); return pos.length / 3 - 1; };
  const disc = (c: P, r: number, n: number, color: number[]) => {
    const v = put(color), m = v(c), ring = Array.from({ length: n }, (_, i) => v([c[0] + r * Math.cos(i * 2 * Math.PI / n), c[1] + r * Math.sin(i * 2 * Math.PI / n)]));
    ring.forEach((a, i) => idx.push(m, ring[(i + 1) % n], a));
  };
  const strip = (pts: P[], w: number, color: number[], ends = true) => {
    const v = put(color); let prev: number[] | undefined;
    pts.forEach((q, i) => {
      if (Math.hypot(...q) > R) { prev = undefined; return; }
      const a = pts[i - 1] ?? q, b = pts[i + 1] ?? q;
      const un = (s: P, e: P): P => { const l = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1; return [-(e[1] - s[1]) / l, (e[0] - s[0]) / l]; };
      const n1 = i ? un(a, q) : un(q, b), n2 = i < pts.length - 1 ? un(q, b) : n1;
      let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
      const k = w / 2 / Math.max(0.6, mx * n1[0] + mz * n1[1]);
      const cur = [v([q[0] + mx * k, q[1] + mz * k]), v([q[0] - mx * k, q[1] - mz * k])];
      if (prev) idx.push(prev[0], cur[0], prev[1], cur[0], cur[1], prev[1]);
      prev = cur;
    });
    if (ends) for (const q of [pts[0], pts[pts.length - 1]]) if (Math.hypot(...q) <= R) disc(q, w / 2, 10, color);
  };
  const fill = (rings: P[][], c: number[]) => triangulate(rings, put(c), idx);

  disc([0, 0], R, 64, FLAT.ground);
  const size = (a: { rings: P[][] }) => Math.abs(signedArea(a.rings[0]));
  for (const type of ['green', 'sand', 'plaza', 'water'] as const) for (const a of p.areas.filter(a => a.type === type).sort((a, b) => size(b) - size(a))) fill(a.rings, FLAT[type]);
  const rs = p.roads.filter(r => r.pts.length > 1).sort((a, b) => a.rank - b.rank);
  for (const r of rs) if (r.rank < 0) strip(r.pts, r.width, FLAT.water);
  for (const r of rs) if (r.rank >= 3) strip(r.pts, r.width + 4, FLAT.kerb); // pavement both sides
  for (const r of rs) if (r.rank >= 0 && r.cls !== 'crosswalk') {
    const c = r.cls === 'rail' ? FLAT.rail : r.rank < 2 || r.cls === 'pedestrian' ? FLAT.path : FLAT.road;
    strip(r.pts, r.width, c);
  }
  for (const r of rs) if (r.rank >= 5) dashes(r.pts, 3, 8, q => strip(q, 0.25, FLAT.line, false));
  for (const r of rs) if (r.cls === 'crosswalk') dashes(r.pts, 0.5, 1, q => strip(q, 3.6, FLAT.zebra, false));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: false, depthWrite: false }));
  m.renderOrder = -10; m.receiveShadow = true; m.frustumCulled = false;
  return m;
}
function dashes(pts: P[], on: number, every: number, out: (q: P[]) => void) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (d: number): P => [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l];
    for (let d = every / 4; d + on < l; d += every) out([at(d), at(d + on)]);
  }
}

export function treeMesh(trees: P[]): THREE.InstancedMesh | undefined {
  if (!trees.length) return;
  const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#5a7038', flatShading: true }), trees.length);
  const o = new THREE.Object3D();
  trees.forEach((t, i) => { const s = 1.7 + hash(i + 5) * 1.5; o.position.set(t[0], s * 1.15, t[1]); o.scale.set(s, s * 1.3, s); o.rotation.y = i; o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = true; m.frustumCulled = false;
  return m;
}

// ---------- tags: one draw call, constant size on screen ----------
export function tagMesh(p: Place): THREE.Mesh {
  const names = Object.keys(S.poi) as Poi[], W = 256, H = 64;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H * names.length;
  const g = cv.getContext('2d')!; g.font = '600 38px "PingFang SC","Noto Sans SC","Noto Sans CJK SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  names.forEach((n, i) => {
    const w = g.measureText(S.poi[n]).width + 32; g.fillStyle = 'rgba(15,17,22,.82)'; g.beginPath(); g.roundRect((W - w) / 2, i * H + 4, w, H - 8, 8); g.fill();
    g.fillStyle = '#f0ece2'; g.fillText(S.poi[n], W / 2, i * H + H / 2 + 2);
  });
  const at: number[] = [], row: number[] = [];
  const add = (x: number, y: number, z: number, poi: Poi, stack: number) => { at.push(x, y, z); row.push(names.indexOf(poi), stack); };
  for (const b of p.buildings) [...b.pois].forEach((q, i) => add(b.at[0], Math.min(b.top, 14), b.at[1], q, i));
  for (const l of p.loose) add(l.at[0], 3, l.at[1], l.poi, 0);
  const geo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index; geo.setAttribute('position', quad.getAttribute('position')); geo.setAttribute('uv', quad.getAttribute('uv'));
  geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 3)); geo.setAttribute('aRow', new THREE.InstancedBufferAttribute(new Float32Array(row), 2));
  geo.instanceCount = at.length / 3;
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { map: { value: new THREE.CanvasTexture(cv) }, view: { value: new THREE.Vector2(1, 1) }, me: { value: new THREE.Vector3() } },
    vertexShader: `attribute vec3 aAt; attribute vec2 aRow; uniform vec2 view; uniform vec3 me; varying vec2 vUv; varying float vA;
      void main(){ vUv = vec2(uv.x, 1.0 - (aRow.x + 1.0 - uv.y) / ${names.length.toFixed(1)});
        vA = 1.0 - smoothstep(180.0, 300.0, distance(me.xz, aAt.xz));
        vec4 c = projectionMatrix * viewMatrix * vec4(aAt, 1.0);
        c.xy += (position.xy * vec2(96.0, 24.0) + vec2(0.0, aRow.y * 25.0)) * 2.0 / view * c.w;
        gl_Position = vA <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : c; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vA; void main(){ gl_FragColor = texture2D(map, vUv); gl_FragColor.a *= vA; }`,
  }));
  m.frustumCulled = false; m.renderOrder = 10;
  return m;
}

// ---------- walking ----------
const CELL = 12, key = (x: number, z: number) => (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096;
export class Walls {
  private cells = new Map<number, number[]>(); private seg: number[] = [];
  constructor(private p: Place) {
    for (const b of p.bodies) if (b.base < 2.5) for (const r of b.rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [ax, az] = r[j], [bx, bz] = r[i], id = this.seg.length; this.seg.push(ax, az, bx, bz);
      for (let x = Math.floor((Math.min(ax, bx) - 1) / CELL); x <= Math.floor((Math.max(ax, bx) + 1) / CELL); x++)
        for (let z = Math.floor((Math.min(az, bz) - 1) / CELL); z <= Math.floor((Math.max(az, bz) + 1) / CELL); z++) {
          const k = key(x * CELL, z * CELL), a = this.cells.get(k); if (a) a.push(id); else this.cells.set(k, [id]);
        }
    }
  }
  private near(x: number, z: number, r: number, f: (nx: number, nz: number, d: number) => void) {
    for (const s of this.cells.get(key(x, z)) ?? []) {
      const [ax, az, bx, bz] = [this.seg[s], this.seg[s + 1], this.seg[s + 2], this.seg[s + 3]], dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), nx = x - ax - t * dx, nz = z - az - t * dz, d = Math.hypot(nx, nz);
      if (d < r) f(nx, nz, d);
    }
  }
  inside(p: P) { return this.p.bodies.some(b => b.base < 2.5 && p[0] >= b.box[0] && p[0] <= b.box[2] && p[1] >= b.box[1] && p[1] <= b.box[3] && inPoly(p, b.rings)); }
  /** One small step (keep it well under the radius); slides along walls. */
  move(at: P, dx: number, dz: number, r = 0.6): P {
    let x = at[0] + dx, z = at[1] + dz;
    for (let i = 0; i < 4; i++) { let hit = false; this.near(x, z, r, (nx, nz, d) => { if (hit || d < 1e-6) return; hit = true; x += nx / d * (r - d + 1e-4); z += nz / d * (r - d + 1e-4); }); if (!hit) return this.inside([x, z]) && !this.inside(at) ? at : [x, z]; } // in a gap narrower than the person, being pushed off one wall can land inside the next
    let bad = false; this.near(x, z, r - 0.02, () => { bad = true; });
    return bad || this.inside([x, z]) ? at : [x, z];
  }
  /** The nearest free spot on a street to the chosen point. */
  start(): P {
    const c: [number, P][] = [];
    for (const r of this.p.roads) if (r.rank >= 0 && r.rank < 8 && r.cls !== 'rail') for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3));
      for (let k = 0; k <= n; k++) { const q: P = [ax + (bx - ax) * k / n, az + (bz - az) * k / n]; c.push([Math.hypot(...q) + (r.rank < 3 ? 12 : 0), q]); }
    }
    c.sort((a, b) => a[0] - b[0]);
    for (let a = 0; a < 400; a++) c.push([0, [Math.cos(a) * a, Math.sin(a) * a]]);
    for (const [, q] of c) { let ok = true; this.near(q[0], q[1], 1, () => { ok = false; }); if (ok && !this.inside(q)) return q; }
    return [0, 0];
  }
}

// ---------- the person: a pixel drawing made here ----------
const POSES: string[][] = [
  // front, back, side; the last rows are legs and are swapped per step
  ['....hhhh....', '...hhhhhh...', '...hffffh...', '...fefef....', '...ffffff...', '....ffff....', '..jjjyyjjj..', '.jjjjyyjjjj.', '.jjjjyyjjjj.', '.jjbjyyjbjj.', '.ffbbbbbbff.', '...pppppp...'],
  ['....hhhh....', '...hhhhhh...', '...hhhhhh...', '...hhhhhh...', '...fhhhhf...', '....ffff....', '..jjrrrrjj..', '.jjrrrrrrjj.', '.jjrkkkkrjj.', '.jjrrrrrrjj.', '.ffrrrrrrff.', '...pppppp...'],
  ['....hhhh....', '...hhhhhh...', '...hhhfff...', '...hhffef...', '...hhffff...', '....ffff....', '..rrjjjj....', '.rrrjjjjj...', '.rkrjjjjj...', '.rrrjjjjj...', '.rrrbbfb....', '....pppp....'],
];
const LEGS = [['...pp..pp...', '...pp..pp...', '...pp..pp...', '...ss..ss...'], ['...pp..pp...', '...pp..pp...', '...ss..pp...', '.......ss...'], ['...pp..pp...', '...pp..pp...', '...pp..ss...', '...ss.......']];
const SIDE = [['....pppp....', '.....pp.....', '.....pp.....', '.....sss....'], ['....pppp....', '...pp.ppp...', '..pp...pp...', '..ss....ss..'], ['....pppp....', '....ppp.....', '...ppp.p....', '...s..ss....']];
const PAL: Record<string, string> = { h: '#2b211d', f: '#e0ab86', e: '#1d1512', j: '#d9952b', y: '#f2ead8', b: '#4a3a2c', p: '#3d4a66', s: '#1f1c1b', r: '#6d7a4c', k: '#4c5735' };
export function personTexture() {
  const c = document.createElement('canvas'); c.width = 14 * 3; c.height = 18 * 3; const g = c.getContext('2d')!;
  for (let d = 0; d < 3; d++) for (let f = 0; f < 3; f++) {
    const rows = [...POSES[d], ...(d === 2 ? SIDE : LEGS)[f]], ox = f * 14 + 1, oy = d * 18 + 1;
    const each = (fn: (x: number, y: number, ch: string) => void) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') fn(x, y, ch); }));
    g.fillStyle = '#120e0c'; each((x, y) => { g.fillRect(ox + x - 1, oy + y, 3, 1); g.fillRect(ox + x, oy + y - 1, 1, 3); });
    each((x, y, ch) => { g.fillStyle = PAL[ch]; g.fillRect(ox + x, oy + y, 1, 1); });
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / 3, 1 / 3);
  return t;
}
