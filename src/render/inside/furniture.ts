import * as THREE from 'three';
import { type Model, modelOf } from '../../art/furniture/models.ts';
import { type Piece, type PieceId, pieceOf, stops } from '../../content/furniture.ts';
import { PALETTE, type RampName, inRamp } from '../../content/palette.ts';
import { CUT, FLOOR, fillRings } from '../../sim/city/mesh.ts';
import type { Placed } from '../../sim/building/furnish.ts';
import { FOOT, type Standing } from '../../sim/building/insideMesh.ts';
import type { FloorPlan } from '../../sim/building/plan.ts';
import { groundOf } from '../../sim/building/room.ts';
import type { Quality } from '../quality.ts';
import type { Hanging } from './cut.ts';

/**
 * What stands in the rooms of one floor. There are a hundred different things, most of them a few times: one mesh for
 * each would be too many to draw, so all that is on a patch of floor is one mesh, and patches further off are left out.
 */

/** Metres along each side of a patch. */
const PATCH = 14;
/** Metres from the person to the nearest edge of a patch that is still drawn. */
const REACH: Record<Quality, number> = { high: 20, medium: 13, low: 9 };
/** Patches that are drawn at most, the nearest: each is a call. */
const MOST: Record<Quality, number> = { high: 34, medium: 12, low: 8 };
/** The floor of a room lies this much over the foot of its storey. */
export const LIES = FLOOR + 0.012;
/** Metres around a lamp that it shines: `lampMaterial` has the same. */
const SHINES = 2.6;
/** So many meshes of light and they are joined. */
const JOIN = 3;
/** Corners made in one go: about a millisecond. */
const AT_ONCE = 9000;

export interface Things {
  plan: FloorPlan;
  /** For each room when its lamps are on: they are once this share of windows in the city is lit. */
  lamps: readonly number[];
  /** For each room how worn what stands in it is. */
  wear: readonly number[];
  base: number;
  top: number;
  walls: readonly Standing[];
}

const COLOURS = new Map<string, readonly number[]>();
const colourOfFinish = (piece: Piece, finish: number): readonly number[] => {
  const name = piece.finishes[finish % piece.finishes.length] as string;
  const known = COLOURS.get(name);
  if (known) return known;
  const [ramp, at] = name.split(' ') as [RampName, string];
  const colour = PALETTE[inRamp(ramp, Number(at))] as readonly number[];
  COLOURS.set(name, colour);
  return colour;
};

export interface Item {
  p: Placed;
  piece: Piece;
  model: Model;
  /** The number of what it is cut down with: 0 is nothing. */
  number: number;
  cut: number;
}
interface Patch {
  items: Item[];
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  mesh: THREE.Mesh | null;
  /** The soft dark under its things. That of all patches in reach is one mesh. */
  shade: Shade | null;
  /** More came after its mesh was made. */
  stale: boolean;
}

interface Shade {
  positions: Float32Array<ArrayBuffer>;
  dark: Float32Array<ArrayBuffer>;
  indexes: Uint32Array<ArrayBuffer>;
}

/** A patch while its mesh is made: of what was there when that began. */
interface Work {
  patch: Patch;
  items: readonly Item[];
  at: number;
  into: Arrays;
}

/** The things of a floor with their models and what they are cut down with. More may come while the floor is furnished. */
export interface Laid {
  things: Things;
  /** High things come down for the camera as walls do. Each has a number after those of the walls. */
  high: Standing[];
  /** For each of them the place in the list of the wall behind it, or -1. */
  behind: number[];
  /** What hangs from the ceiling goes when it is in the way of the person, by its place in `high`. */
  hanging: { box: Hanging; at: number }[];
  /** How many numbers there are at most, walls and all. */
  most: number;
}
export const nothingLaid = (things: Things, most: number): Laid => ({ things, high: [], behind: [], hanging: [], most });

/** Which wall a thing has its back to, by its place in the list. */
function wallBehind(walls: readonly Standing[], p: Placed, deep: number): number {
  const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
  // Its back, and what may stand with its side to a wall.
  let [best, off] = [-1, 0.42];
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i] as Standing;
    if (!w.rooms.includes(p.room)) continue;
    const [dx, dz] = [w.bx - w.ax, w.bz - w.az];
    const long = Math.hypot(dx, dz) || 1;
    if (Math.abs(c * dx + s * dz) / long > 0.1) continue;
    const [bx, bz] = [p.x - c * (deep / 2) - w.ax, p.z - s * (deep / 2) - w.az];
    const along = (bx * dx + bz * dz) / long;
    const far = Math.abs(bx * dz - bz * dx) / long;
    if (along > -0.3 && along < long + 0.3 && far < off) [best, off] = [i, far];
  }
  return best;
}

/** Things that stand on legs or wheels: the floor under them is not as dark. */
const OPEN: ReadonlySet<string> = new Set(['bicycle', 'clothes-horse', 'chair', 'chair-soft', 'chair-office', 'stool', 'bench', 'easel', 'exercise-bike', 'rocking-chair', 'deck-chair', 'shower', 'trolley']);

/** Gives models and numbers to what came to a floor. */
export function layOut(laid: Laid, placed: readonly Placed[]): Item[] {
  const { walls, base } = laid.things;
  return placed.map((p): Item => {
    const piece = pieceOf(p.piece);
    const [w, d, h] = piece.size;
    let [number, cut]: [number, number] = [0, CUT.follow];
    const foot = base + LIES + p.y;
    if (piece.hangs !== undefined && !piece.hung) [number, cut] = [wallBehind(walls, p, d) + 1, CUT.gone];
    else if ((piece.hung || p.y + h > FOOT + 0.02) && walls.length + laid.high.length + 1 < laid.most) {
      const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
      if (piece.hung) {
        laid.hanging.push({ box: { x: p.x, z: p.z, half: Math.max(w, d) / 2, foot, top: foot + h }, at: laid.high.length });
        cut = CUT.gone;
      }
      laid.high.push({ ax: p.x - (s * w) / 2, az: p.z + (c * w) / 2, bx: p.x + (s * w) / 2, bz: p.z - (c * w) / 2, base: piece.hung ? foot - FOOT : base, top: foot + h, rooms: [-1, -1] });
      laid.behind.push(wallBehind(walls, p, d));
      number = walls.length + laid.high.length;
    }
    return { p, piece, model: modelOf(p.piece as PieceId, p.finish), number, cut };
  });
}

export class Furniture {
  readonly group = new THREE.Group();
  /** By the place of a thing in the floor's list: the number of what it is cut down with, and whether it goes altogether then. */
  readonly cutBy: { number: number; goes: boolean }[] = [];
  private readonly cells = new Map<string, Patch>();
  private readonly things: Things;
  private readonly materials: Materials;
  private readonly waiting: Patch[] = [];
  private work: Work | null = null;
  private readonly glows: THREE.Mesh[] = [];
  /** The shade under all that is shown, and of which patches it is. */
  private shade: THREE.Mesh | null = null;
  private shaded: readonly Patch[] | null = null;

  constructor(things: Things, materials: Materials) {
    [this.things, this.materials] = [things, materials];
  }

  /** What came to the floor. A patch that is there already is made once more, and shown as it was until then. */
  add(items: readonly Item[]): void {
    if (items.length === 0) return;
    const touched = new Set<Patch>();
    for (const item of items) {
      const { p } = item;
      this.cutBy.push({ number: item.number, goes: item.cut === CUT.gone });
      const name = `${Math.floor(p.x / PATCH)} ${Math.floor(p.z / PATCH)}`;
      const patch = this.cells.get(name) ?? { items: [], x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity, mesh: null, shade: null, stale: false };
      this.cells.set(name, patch);
      patch.items.push(item);
      touched.add(patch);
      [patch.x0, patch.z0, patch.x1, patch.z1] = [Math.min(patch.x0, p.x), Math.min(patch.z0, p.z), Math.max(patch.x1, p.x), Math.max(patch.z1, p.z)];
    }
    for (const patch of touched) {
      patch.shade = this.shadeOf(patch);
      this.shaded = null;
      if (this.work?.patch === patch) patch.stale = true;
      else if (!this.waiting.includes(patch)) this.waiting.push(patch);
    }
    this.layGlow(items, this.materials.glow);
  }

  private drop(mesh: THREE.Mesh | null): void {
    if (!mesh) return;
    this.group.remove(mesh);
    mesh.geometry.dispose();
  }

  /** A soft dark edge on the floor around what stands on it. */
  private shadeOf({ items }: Patch): Shade | null {
    const { base } = this.things;
    const own = items.filter(({ p, piece }) => stops(piece, p.y));
    if (own.length === 0) return null;
    const [positions, dark, indexes] = [new Float32Array(own.length * 24), new Float32Array(own.length * 8), new Uint32Array(own.length * 30)];
    own.forEach(({ p, piece }, i) => {
      const [w, d] = piece.size;
      const full = p.piece === 'table-chess' ? 0.2 : OPEN.has(p.piece) || piece.is === 'table' ? 0.55 : 1;
      const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
      for (const [k, more] of [[0, -0.02], [4, 0.13]] as const) {
        ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).forEach(([a, b], n) => {
          const [u, v] = [a * (w / 2 + more), b * (d / 2 + more)];
          positions.set([p.x + c * v - s * u, base + LIES + 0.006, p.z + s * v + c * u], (i * 8 + k + n) * 3);
          dark[i * 8 + k + n] = k === 0 ? full : 0;
        });
      }
      const n = i * 8;
      for (let e = 0; e < 4; e++) indexes.set([n + e, n + ((e + 1) % 4), n + 4 + ((e + 1) % 4), n + e, n + 4 + ((e + 1) % 4), n + 4 + e], i * 30 + e * 6);
      indexes.set([n, n + 1, n + 2, n, n + 2, n + 3], i * 30 + 24);
    });
    return { positions, dark, indexes };
  }

  /** Lays the shade of these patches in one mesh, when it is not of just these already. */
  private layShade(patches: readonly Patch[]): void {
    const { shaded } = this;
    if (shaded && patches.length === shaded.length && patches.every((p, i) => p === shaded[i])) return;
    this.shaded = patches;
    this.drop(this.shade);
    this.shade = null;
    const parts = patches.flatMap((p) => p.shade ?? []);
    if (parts.length === 0) return;
    const corners = parts.reduce((s, p) => s + p.dark.length, 0);
    const [positions, dark, indexes] = [new Float32Array(corners * 3), new Float32Array(corners), new Uint32Array(parts.reduce((s, p) => s + p.indexes.length, 0))];
    let [corner, index] = [0, 0];
    for (const part of parts) {
      positions.set(part.positions, corner * 3);
      dark.set(part.dark, corner);
      for (let i = 0; i < part.indexes.length; i++) indexes[index + i] = (part.indexes[i] as number) + corner;
      corner += part.dark.length;
      index += part.indexes.length;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('dark', new THREE.BufferAttribute(dark, 1));
    geometry.setIndex(new THREE.BufferAttribute(indexes, 1));
    this.shade = this.lay(geometry, this.materials.shade, 1);
  }

  /** The light of each lamp on the floor of its room. Where a wall is near the floor is laid out once more for it, so no light goes through. */
  private layGlow(items: readonly Item[], material: THREE.Material): void {
    const { plan, lamps, base } = this.things;
    const [positions, offs, on, indexes]: [number[], number[], number[], number[]] = [[], [], [], []];
    for (const { p, piece } of items) {
      const room = plan.rooms[p.room];
      if (piece.is !== 'light' || !room) continue;
      const rings = [room.ring, ...room.holes];
      const ground = groundOf(rings);
      const open = ground.has(p.x, p.z) && ground.off(p.x, p.z) > SHINES;
      const triangles = open ? [0, 1, 2, 0, 2, 3] : fillRings(rings);
      if (!triangles) continue;
      const n = positions.length / 3;
      const flat = open ? [p.x - SHINES, p.z - SHINES, p.x - SHINES, p.z + SHINES, p.x + SHINES, p.z + SHINES, p.x + SHINES, p.z - SHINES] : rings.flat();
      for (let i = 0; i < flat.length; i += 2) {
        const [x, z] = [flat[i] as number, flat[i + 1] as number];
        positions.push(x, base + LIES + 0.02, z);
        offs.push(x - p.x, z - p.z);
        on.push(lamps[p.room] ?? 1);
      }
      indexes.push(...triangles.map((t) => t + n));
    }
    if (indexes.length === 0) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('off', new THREE.Float32BufferAttribute(offs, 2));
    geometry.setAttribute('lampAt', new THREE.Float32BufferAttribute(on, 1));
    geometry.setIndex(indexes);
    this.glows.push(this.lay(geometry, material, 2));
  }

  private lay(geometry: THREE.BufferGeometry, material: THREE.Material, order: number): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = order === 1 ? 'shade' : 'glow';
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = order;
    this.group.add(mesh);
    return mesh;
  }

  /** Makes what is near and not there yet, a little each frame, or all of it when `whole`, and shows what is in reach. */
  update(at: { x: number; z: number }, away: number, quality: Quality, night: number, whole: boolean): void {
    const off = (p: Patch): number => Math.hypot(Math.max(p.x0 - at.x, 0, at.x - p.x1), Math.max(p.z0 - at.z, 0, at.z - p.z1));
    // From high up more of the floor is in the picture.
    const wide = REACH[quality] + Math.max(0, away - 14) * (quality === 'high' ? 0.6 : 0.4);
    // In a mall there are more of them in reach than there may be calls.
    const inReach = [...this.cells.values()].map(off).filter((o) => o < wide).sort((a, b) => a - b);
    const reach = inReach.length > MOST[quality] ? (inReach[MOST[quality]] as number) : wide;
    const shown: Patch[] = [];
    for (const p of this.cells.values()) {
      const seen = off(p) < reach;
      if (p.mesh) p.mesh.visible = seen;
      if (seen) shown.push(p);
    }
    this.layShade(shown);
    if (this.glows.length > JOIN) this.joinGlows();
    for (const g of this.glows) g.visible = night > 0.02;
    do {
      if (!this.work) {
        const next = this.waiting.map((p, i) => ({ i, far: off(p) })).filter((w) => w.far < reach + 4).sort((a, b) => a.far - b.far)[0];
        if (!next) return;
        const patch = this.waiting.splice(next.i, 1)[0] as Patch;
        const items = [...patch.items];
        this.work = { patch, items, at: 0, into: arraysFor(items) };
      }
      if (this.write(this.work)) {
        const { patch, into } = this.work;
        this.drop(patch.mesh);
        patch.mesh = this.meshOf(into);
        patch.mesh.visible = off(patch) < reach;
        this.work = null;
        if (patch.stale) this.waiting.push(patch);
        patch.stale = false;
      }
    } while (whole);
  }

  /** Copies models to their places. True when the patch is done. */
  private write(work: Work): boolean {
    const { items } = work;
    const until = work.into.corner + AT_ONCE;
    while (work.at < items.length && work.into.corner < until) copyInto(work.into, items[work.at++] as Item, this.things);
    return work.at >= items.length;
  }

  private meshOf(into: Arrays): THREE.Mesh {
    const mesh = new THREE.Mesh(geometryOf(into), this.materials.things);
    mesh.name = 'things';
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    return mesh;
  }

  /** Light that came room by room is one mesh in the end. */
  private joinGlows(): void {
    const all = this.glows.splice(0, Infinity);
    const joined = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['off', 2], ['lampAt', 1]] as const) {
      const lists = all.map((m) => m.geometry.getAttribute(name).array as Float32Array);
      const out = new Float32Array(lists.reduce((s, l) => s + l.length, 0));
      let at = 0;
      for (const l of lists) {
        out.set(l, at);
        at += l.length;
      }
      joined.setAttribute(name, new THREE.BufferAttribute(out, size));
    }
    const indexes: number[] = [];
    let first = 0;
    for (const m of all) {
      const index = m.geometry.getIndex();
      for (let i = 0; index && i < index.count; i++) indexes.push(index.getX(i) + first);
      first += m.geometry.getAttribute('position').count;
      this.drop(m);
    }
    joined.setIndex(indexes);
    this.glows.push(this.lay(joined, this.materials.glow, 2));
  }

  dispose(): void {
    for (const m of [...this.glows, this.shade, ...[...this.cells.values()].map((p) => p.mesh)]) m?.geometry.dispose();
  }
}

/** Copies the model of one thing to where it stands. */
function copyInto(into: Arrays, { p, piece, model, number, cut }: Item, { base, lamps, wear }: Pick<Things, 'base' | 'lamps' | 'wear'>): void {
  const { positions, uvs, tiles, more, tints, building, indexes } = into;
  const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
  const n = model.positions.length / 3;
  const first = into.corner;
  const colour = colourOfFinish(piece, p.finish);
  const [r, g, b] = colour as [number, number, number];
  // What was left on shines whether or not there is a lamp.
  const lamp = piece.on ? 0 : Math.round((lamps[p.room] ?? 1) * 255);
  const old = Math.round((wear[p.room] ?? 0) * 255);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [model.positions[i * 3] as number, model.positions[i * 3 + 1] as number, model.positions[i * 3 + 2] as number];
    const k = first + i;
    positions[k * 3] = p.x + c * x - s * z;
    positions[k * 3 + 1] = base + LIES + p.y + y;
    positions[k * 3 + 2] = p.z + s * x + c * z;
    uvs[k * 2] = model.texels[i * 2] as number;
    uvs[k * 2 + 1] = model.texels[i * 2 + 1] as number;
    tiles[k] = model.layers[i] as number;
    more[k * 4] = model.cards[i] as number;
    more[k * 4 + 1] = lamp;
    more[k * 4 + 2] = old;
    more[k * 4 + 3] = cut;
    tints[k * 4] = r;
    tints[k * 4 + 1] = g;
    tints[k * 4 + 2] = b;
    building[k] = number;
  }
  for (let i = 0; i < model.indexes.length; i++) indexes[into.index + i] = (model.indexes[i] as number) + first;
  into.corner += n;
  into.index += model.indexes.length;
}

function geometryOf({ positions, uvs, tiles, more, tints, building, indexes }: Arrays): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uvs', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('tiles', new THREE.BufferAttribute(tiles, 1));
  geometry.setAttribute('more', new THREE.BufferAttribute(more, 4));
  geometry.setAttribute('tints', new THREE.BufferAttribute(tints, 4));
  geometry.setAttribute('building', new THREE.BufferAttribute(building, 1));
  geometry.setIndex(new THREE.BufferAttribute(indexes, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** Things that lie about, low enough never to be cut, as one mesh. */
export function lyingGeometry(placed: readonly Placed[], things: Pick<Things, 'base' | 'lamps' | 'wear'>): THREE.BufferGeometry {
  const items = placed.map((p): Item => ({ p, piece: pieceOf(p.piece), model: modelOf(p.piece as PieceId, p.finish), number: 0, cut: CUT.follow }));
  const into = arraysFor(items);
  for (const item of items) copyInto(into, item, things);
  return geometryOf(into);
}

export interface Materials {
  things: THREE.Material;
  shade: THREE.Material;
  glow: THREE.Material;
}

interface Arrays {
  positions: Float32Array<ArrayBuffer>;
  uvs: Uint8Array<ArrayBuffer>;
  tiles: Uint8Array<ArrayBuffer>;
  more: Uint8Array<ArrayBuffer>;
  tints: Uint8Array<ArrayBuffer>;
  building: Uint16Array<ArrayBuffer>;
  indexes: Uint32Array<ArrayBuffer>;
  /** How far they are written. */
  corner: number;
  index: number;
}
function arraysFor(items: readonly Item[]): Arrays {
  const n = items.reduce((s, i) => s + i.model.positions.length / 3, 0);
  const m = items.reduce((s, i) => s + i.model.indexes.length, 0);
  return { positions: new Float32Array(n * 3), uvs: new Uint8Array(n * 2), tiles: new Uint8Array(n), more: new Uint8Array(n * 4), tints: new Uint8Array(n * 4), building: new Uint16Array(n), indexes: new Uint32Array(m), corner: 0, index: 0 };
}
