import * as THREE from 'three';
import type { Colour } from '../core/colour.ts';
import type { Rig } from '../sim/climb/ways.ts';
import type { PaneDoor } from '../sim/climb/windows.ts';

/** What of the climbing is seen in the world: ladders, ropes, and how panes stand that are not simply shut. */

export interface PaneShown {
  pane: Pick<PaneDoor, 'name' | 'x' | 'z' | 'nx' | 'nz' | 'width' | 'sill' | 'head'>;
  is: 'open' | 'broken' | 'barred';
  padded: boolean;
  /** Seen from the room behind it, or from the street. */
  within: boolean;
}

type P = readonly [number, number, number];
const STEEL: Colour = [186, 192, 196];
const RUNG: Colour = [212, 214, 212];
const FOOT: Colour = [54, 56, 62];
const HEMP: readonly [Colour, Colour] = [[196, 164, 108], [164, 130, 82]];
const FRAME: Colour = [226, 224, 216];
const GLASS: Colour = [150, 186, 200];
const DARK: Colour = [30, 33, 42];
const AIR: Colour = [178, 204, 214];
const BARS: Colour = [72, 76, 82];
const PAD: readonly [Colour, Colour] = [[122, 92, 78], [146, 112, 92]];
/** Metres between two rungs, half the width of a ladder, and how thick its rails, a rope and the frame of a wing are. */
const [RUNGS, HALF, RAIL, ROPE, BAR] = [0.28, 0.21, 0.045, 0.024, 0.05];
/** How far before the wall what lies on it is drawn, and as the inside's glass lies, how far behind it. */
const [BEFORE, BEHIND] = [0.03, 0.105];

/** Boxes and flat pieces with a colour of their own, the sides darker than the top. */
class Pieces {
  readonly positions: number[] = [];
  readonly colours: number[] = [];

  private face(a: P, b: P, c: P, d: P, [r, g, bl]: Colour, light: number): void {
    for (const p of [a, b, c, a, c, d]) {
      this.positions.push(...p);
      const own = new THREE.Color().setRGB((r * light) / 255, (g * light) / 255, (bl * light) / 255, THREE.SRGBColorSpace);
      this.colours.push(own.r, own.g, own.b);
    }
  }
  quad(a: P, b: P, c: P, d: P, colour: Colour, light = 1): void {
    this.face(a, b, c, d, colour, light);
  }
  tri(a: P, b: P, c: P, colour: Colour): void {
    this.face(a, b, c, c, colour, 1);
  }
  /** A bar from one spot to another, so thick across `u` and across what stands square to both. */
  bar(from: P, to: P, u: P, thick: number, deep: number, colour: Colour): void {
    const w = [to[0] - from[0], to[1] - from[1], to[2] - from[2]] as const;
    const long = Math.hypot(...w) || 1;
    const [wx, wy, wz] = [w[0] / long, w[1] / long, w[2] / long];
    const v = [wy * u[2] - wz * u[1], wz * u[0] - wx * u[2], wx * u[1] - wy * u[0]] as const;
    const at = (o: P, a: number, b: number): P => [o[0] + (u[0] * a * thick) / 2 + (v[0] * b * deep) / 2, o[1] + (u[1] * a * thick) / 2 + (v[1] * b * deep) / 2, o[2] + (u[2] * a * thick) / 2 + (v[2] * b * deep) / 2];
    const sides = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    for (let i = 0; i < 4; i++) {
      const [p, q] = [sides[i], sides[(i + 1) % 4]] as [readonly [number, number], readonly [number, number]];
      const [nx, ny] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const up = u[1] * nx + v[1] * ny;
      this.face(at(from, ...p), at(from, ...q), at(to, ...q), at(to, ...p), colour, 0.84 + 0.16 * up + 0.05 * nx);
    }
    for (const [o, l] of [[from, 0.7], [to, 1]] as const) this.face(at(o, ...sides[0]), at(o, ...sides[1]), at(o, ...sides[2]), at(o, ...sides[3]), colour, l);
  }
  geometry(): THREE.BufferGeometry {
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    return out;
  }
}

function ladder(to: Pieces, { foot, top, climb: { nx, nz } }: Rig): void {
  const side: P = [-nz, 0, nx];
  const at = (t: number, off: number, out = 0): P => [foot[0] + (top[0] - foot[0]) * t + side[0] * off + nx * out, foot[1] + (top[1] - foot[1]) * t, foot[2] + (top[2] - foot[2]) * t + side[2] * off + nz * out];
  const long = Math.hypot(top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]);
  // Its upper half slides behind the lower one.
  const half = Math.min(0.62, 2.7 / long);
  for (const way of [-1, 1] as const) {
    to.bar(at(0, way * HALF, 0.03), at(half, way * HALF, 0.03), side, RAIL, RAIL * 1.7, STEEL);
    to.bar(at(half - 0.35 / long, way * (HALF - 0.05), -0.03), at(1, way * (HALF - 0.05), -0.03), side, RAIL * 0.9, RAIL * 1.5, [166, 172, 178]);
    to.bar(at(0, way * HALF, 0.03), at(0.09 / long, way * HALF, 0.03), side, RAIL * 1.5, RAIL * 2.2, FOOT);
  }
  for (let y = RUNGS; y < long - 0.08; y += RUNGS) {
    const lower = y / long < half;
    const w = lower ? HALF : HALF - 0.05;
    to.bar(at(y / long, -w, lower ? 0.03 : -0.03), at(y / long, w, lower ? 0.03 : -0.03), [nx, 0, nz], 0.035, 0.035, RUNG);
  }
}

function rope(to: Pieces, { foot, top, tied, climb: { nx, nz } }: Rig): void {
  const side: P = [-nz, 0, nx];
  const lay = (a: P, b: P): void => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(1, Math.round(long / 0.12));
    for (let i = 0; i < n; i++) {
      const p = (k: number): P => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n];
      to.bar(p(i), p(i + 1), side, i % 2 === 0 ? ROPE * 1.5 : ROPE * 1.15, i % 2 === 0 ? ROPE * 1.5 : ROPE * 1.15, HEMP[i % 2] as Colour);
    }
  };
  const over: P = [top[0] + nx * 0.06, top[1] + 0.03, top[2] + nz * 0.06];
  const [out, end]: [P, P] = [[foot[0], top[1] - 0.3, foot[2]], [foot[0], Math.max(0.03, foot[1]), foot[2]]];
  if (tied) {
    lay([tied[0], tied[1], tied[2]], [top[0] - nx * 0.1, top[1] + 0.03, top[2] - nz * 0.1]);
    // The knot.
    for (const [k, y] of [[0, 0.05], [1, -0.04]] as const) to.bar([tied[0] - 0.05, tied[1] + y, tied[2]], [tied[0] + 0.05, tied[1] + y, tied[2]], [0, 0, 1], 0.08, 0.06, HEMP[k] as Colour);
  }
  lay([top[0] - nx * 0.1, top[1] + 0.03, top[2] - nz * 0.1], over);
  lay(over, out);
  lay(out, end);
  if (foot[1] > 0.1) return;
  // What is left of it lies on the ground.
  for (let i = 0; i < 9; i++) {
    const p = (k: number): P => [foot[0] + Math.cos(k * 0.8) * (0.1 + k * 0.018), 0.04, foot[2] + Math.sin(k * 0.8) * (0.1 + k * 0.018)];
    lay(p(i), p(i + 1));
  }
}

function pane(to: Pieces, { pane: p, is, padded, within }: PaneShown): void {
  const side: P = [-p.nz, 0, p.nx];
  const way = within ? -1 : 1;
  const off = within ? -BEHIND : BEFORE;
  const half = p.width / 2;
  const at = (u: number, y: number, out: number): P => [p.x + side[0] * u + p.nx * out, y, p.z + side[2] * u + p.nz * out];
  if (is === 'barred') {
    if (within) return;
    const n = Math.max(3, Math.round(p.width / 0.14));
    for (let i = 0; i <= n; i++) to.bar(at(-half + (p.width * i) / n, p.sill + 0.02, 0.08), at(-half + (p.width * i) / n, p.head - 0.02, 0.08), side, 0.022, 0.022, BARS);
    for (const y of [p.sill + 0.06, (p.sill + p.head) / 2, p.head - 0.06]) to.bar(at(-half - 0.05, y, 0.08), at(half + 0.05, y, 0.08), [p.nx, 0, p.nz], 0.03, 0.03, BARS);
    return;
  }
  // The hole: dark from the street, and from the room the air outside.
  const [a, b] = [way * -half, way * half];
  to.quad(at(a, p.sill, off), at(b, p.sill, off), at(b, p.head, off), at(a, p.head, off), within ? AIR : DARK);
  if (is === 'open') {
    // Its wing stands open into the room, and from the street it is seen behind the hole; it is drawn swung out where one sees it best.
    const [hx, depth] = [half - 0.02, (p.width - 0.04) * 0.96];
    const swing = (u: number, y: number): P => at(hx - u * 0.26, y, off + way * u * 0.966);
    const across: P = [side[0] * 0.966 + p.nx * way * 0.26, 0, side[2] * 0.966 + p.nz * way * 0.26];
    const [low, high] = [p.sill + 0.03, p.head - 0.03];
    for (const [u0, y0, u1, y1] of [[0, low, 0, high], [depth, low, depth, high], [0, low, depth, low], [0, high, depth, high]] as const) to.bar(swing(u0, y0), swing(u1, y1), across, BAR * 0.7, BAR, FRAME);
    to.quad(swing(BAR / 2, low), swing(depth - BAR / 2, low), swing(depth - BAR / 2, high), swing(BAR / 2, high), GLASS, 0.95);
    to.quad(swing(BAR / 2, high), swing(depth - BAR / 2, high), swing(depth - BAR / 2, low), swing(BAR / 2, low), GLASS, 0.8);
    return;
  }
  // Splinters stand in the frame all around, and none in the middle.
  const more = off + way * 0.012;
  const luck = (n: number): number => {
    const v = Math.sin(n * 12.9898 + p.x * 7.13 + p.z * 3.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const [w, h] = [p.width, p.head - p.sill];
  const n = Math.max(3, Math.round(w / 0.2));
  const shard = (q: P, r: P, s: P): void => (way > 0 ? to.tri(q, r, s, GLASS) : to.tri(r, q, s, GLASS));
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [-half + (w * i) / n, -half + (w * (i + 1)) / n];
    if (!padded) shard(at(u0, p.sill, more), at(u1, p.sill, more), at(u0 + (u1 - u0) * luck(i), p.sill + h * (0.08 + 0.16 * luck(i + 30)), more));
    shard(at(u1, p.head, more), at(u0, p.head, more), at(u0 + (u1 - u0) * luck(i + 60), p.head - h * (0.08 + 0.2 * luck(i + 90)), more));
  }
  const m = Math.max(3, Math.round(h / 0.22));
  for (let i = 0; i < m; i++) {
    const [y0, y1] = [p.sill + (h * i) / m, p.sill + (h * (i + 1)) / m];
    shard(at(-half, y1, more), at(-half, y0, more), at(-half + w * (0.05 + 0.13 * luck(i + 120)), y0 + (y1 - y0) * luck(i + 150), more));
    shard(at(half, y0, more), at(half, y1, more), at(half - w * (0.05 + 0.13 * luck(i + 180)), y0 + (y1 - y0) * luck(i + 210), more));
  }
  if (!padded) return;
  // A blanket over the sill, that hangs down on this side.
  for (let i = 0; i < 4; i++) {
    const [u0, u1] = [way * (-half - 0.04 + ((w + 0.08) * i) / 4), way * (-half - 0.04 + ((w + 0.08) * (i + 1)) / 4)];
    to.quad(at(u0, p.sill - 0.34, off + way * 0.05), at(u1, p.sill - 0.34, off + way * 0.05), at(u1, p.sill + 0.05, off + way * 0.05), at(u0, p.sill + 0.05, off + way * 0.05), PAD[i % 2] as Colour, 0.95);
  }
}

/** One mesh for ladders and ropes and one for panes on either side of a wall, made again only when something changes. */
export class ClimbingView {
  private readonly scene: THREE.Scene;
  private readonly meshes: Record<'out' | 'in', THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>;
  private name = '';

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    const mesh = (name: string): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> => {
      const own = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      own.name = name;
      own.frustumCulled = false;
      own.visible = false;
      scene.add(own);
      return own;
    };
    this.meshes = { out: mesh('climbing'), in: mesh('panes') };
  }

  /** The light of the street, and of the room that is looked into. */
  setLight(outside: Colour, inside: Colour): void {
    for (const [mesh, [r, g, b]] of [[this.meshes.out, outside], [this.meshes.in, inside]] as const) mesh.material.color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  }

  update(rigs: readonly Rig[], panes: readonly PaneShown[]): void {
    const name = `${rigs.map((r) => r.climb.name).join()} ${panes.map((p) => `${p.pane.name}${p.is}${p.padded}${p.within}`).join()}`;
    if (name === this.name) return;
    this.name = name;
    const [out, within] = [new Pieces(), new Pieces()];
    for (const r of rigs) (r.kind === 'ladder' ? ladder : rope)(out, r);
    for (const p of panes) pane(p.within ? within : out, p);
    for (const [mesh, pieces] of [[this.meshes.out, out], [this.meshes.in, within]] as const) {
      mesh.geometry.dispose();
      mesh.geometry = pieces.geometry();
      mesh.visible = pieces.positions.length > 0;
    }
  }

  /** Triangles on the screen, for the budget. */
  stats(): { triangles: number } {
    return { triangles: Object.values(this.meshes).reduce((n, m) => n + (m.geometry.getAttribute('position')?.count ?? 0) / 3, 0) };
  }

  dispose(): void {
    for (const mesh of Object.values(this.meshes)) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
