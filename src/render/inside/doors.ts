import * as THREE from 'three';
import { insideIndex } from '../../content/surfaces.ts';
import { PLACES } from '../../art/furniture/pictures.ts';
import type { InnerLeaf, Leaves } from '../../sim/building/insideMesh.ts';
import { OPEN, WIDE_OPEN } from '../../sim/building/leaves.ts';
import { SURFACE } from '../../sim/city/mesh.ts';
import type { LeafLine } from '../../sim/building/pickInside.ts';

/** Metres from a door at which it opens, and seconds that takes. */
const [NEAR, SWING] = [1.5, 0.28];
/**
 * How a door stands that can be shut, by its place in the plan's doors. Null for one that nobody can shut: it opens to
 * whoever comes, and falls to behind them. One that is `struck` is shut, and somebody beats on it just now.
 */
export type How = 'open' | 'shut' | 'struck' | 'broken';
export type Stand = (door: number) => How | null;
export const NOBODY_ASKS: Stand = () => null;

/** How far a shut door gives when it is struck: of all that it opens, and as an angle for one that swings. */
const [GIVES, SHAKES] = [0.12, 0.055];
/** Metres to its side at which somebody is still before it. */
const ASIDE = 0.35;
const TEXELS = 32;
/** A door has no more leaves than this. */
const MOST = 3;

/** How far open each door is. Pure, for tests: `y` is the height of the feet. */
export function openness(before: number, leaf: Pick<Leaves, 'x' | 'z' | 'y' | 'nx' | 'nz' | 'width'>, person: { x: number; y: number; z: number }, dt: number): number {
  const [px, pz] = [person.x - leaf.x, person.z - leaf.z];
  // Before it or behind it, not on the other side of the wall beside it.
  const near = Math.abs(person.y - leaf.y) < 1 && Math.abs(px * leaf.nx + pz * leaf.nz) < NEAR && Math.abs(px * leaf.nz - pz * leaf.nx) < leaf.width / 2 + ASIDE;
  return near ? Math.min(1, before + dt / SWING) : Math.max(0, before - dt / SWING);
}

/** The leaves of all doors of one floor that wear tiles of one stack, as one mesh whose corners move. */
export class DoorLeaves {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private readonly open: number[];
  /** Those that were beaten in, and lie on the floor behind their door. */
  private readonly fallen: boolean[];
  private readonly list: readonly Leaves[];
  private readonly positions: THREE.BufferAttribute;

  constructor(list: readonly Leaves[], material: THREE.Material) {
    this.list = list;
    this.open = list.map(() => 0);
    this.fallen = list.map(() => false);
    const quads = list.length * MOST;
    const geometry = new THREE.BufferGeometry();
    this.positions = new THREE.BufferAttribute(new Float32Array(quads * 12), 3);
    const [normals, uvs] = [new Float32Array(quads * 12), new Float32Array(quads * 8)];
    const [tiles, more, tints] = [new Uint8Array(quads * 16), new Uint8Array(quads * 16), new Uint8Array(quads * 16).fill(255)];
    const facts = new Float32Array(quads * 16);
    const wall = new Float32Array(quads * 4);
    const index: number[] = [];
    list.forEach((l, i) => {
      const tile = l.tile ?? insideIndex('lift-door');
      const count = this.leavesOf(l);
      for (let part = 0; part < MOST; part++) {
        const first = (i * MOST + part) * 4;
        const each = (l.box.to - l.box.from) / count;
        const nth = Math.min(part, count - 1);
        const [from, to] = [l.box.from + each * nth, l.box.from + each * (nth + 1)];
        for (let k = 0; k < 4; k++) {
          const n = first + k;
          normals.set([l.nx, 0, l.nz], n * 3);
          uvs[n * 2] = (k === 0 || k === 3 ? from : to) / TEXELS;
          tiles[n * 4] = tile;
          more[n * 4 + 2] = SURFACE.wall;
          tints.set([...l.tint, 255], n * 4);
          facts.set([l.y, 3, ...l.luck], n * 4);
          wall[n] = l.wall;
        }
        index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    });
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('uvs', new THREE.BufferAttribute(uvs, 2));
    for (const [name, data] of Object.entries({ tiles, more, tints, facts })) geometry.setAttribute(name, new THREE.BufferAttribute(data, 4));
    geometry.setAttribute('building', new THREE.BufferAttribute(wall, 1));
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    list.forEach((_, i) => this.lay(i));
  }

  private leavesOf(l: Leaves): 1 | 2 | 3 {
    return l.kind === 'slide' ? (l.panes ?? 2) : l.kind === 'swing' && l.width > 1 ? 2 : 1;
  }

  /** Puts the corners of a door where they are now. */
  private lay(i: number): void {
    const l = this.list[i] as Leaves;
    const open = this.open[i] as number;
    const eased = open * open * (3 - 2 * open);
    // Right as somebody outside sees it.
    const [rx, rz] = [l.nz, -l.nx];
    const count = this.leavesOf(l);
    // A little in from the face of the wall, or in the middle of an inner one. What slides at the street does so before the glass beside it.
    const deep = l.kind !== 'slide' ? 0.015 : l.outer === null ? 0 : -0.02;
    const wide = l.width / count;
    for (let part = 0; part < MOST; part++) {
      const first = (i * MOST + part) * 4;
      if (part >= count) {
        for (let k = 0; k < 4; k++) this.positions.setXYZ(first + k, l.x, l.y - 60, l.z);
        continue;
      }
      // One of three slides behind the last.
      const behind = l.kind === 'slide' && count === 3 && part === 1 ? 0.03 : 0;
      const [cx, cz] = [l.x - l.nx * (deep + behind), l.z - l.nz * (deep + behind)];
      // From the left end of a leaf to its right one.
      let [a, b] = [-l.width / 2 + wide * part, -l.width / 2 + wide * (part + 1)];
      let [ax, az, bx, bz] = [cx + rx * a, cz + rz * a, cx + rx * b, cz + rz * b];
      let foot = l.y;
      if (this.fallen[i]) {
        // Flat on the floor, a little askew, each part of it beside the other.
        const [askew, deep2, y] = [part === 0 ? 0.12 : -0.2, l.high - 0.1, l.y + 0.05 + part * 0.02];
        const [ix, iz] = [-l.nx * deep2 + rx * askew, -l.nz * deep2 + rz * askew];
        this.positions.setXYZ(first, ax, y, az);
        this.positions.setXYZ(first + 1, bx, y, bz);
        this.positions.setXYZ(first + 2, bx + ix, y, bz + iz);
        this.positions.setXYZ(first + 3, ax + ix, y, az + iz);
        continue;
      }
      if (l.kind === 'swing') {
        // Each from its hinge at the side of the door to its edge.
        const side = part === 0 ? -1 : 1;
        const [c, s] = [Math.cos(eased * WIDE_OPEN), Math.sin(eased * WIDE_OPEN)];
        const [hx, hz] = side < 0 ? [ax, az] : [bx, bz];
        const [ex, ez] = [hx + (-rx * side * c - l.nx * s) * wide, hz + (-rz * side * c - l.nz * s) * wide];
        [ax, az, bx, bz] = side < 0 ? [hx, hz, ex, ez] : [ex, ez, hx, hz];
      } else if (l.kind === 'slide') {
        const by = eased * wide * (count === 1 ? 0.96 : count === 2 ? (part === 0 ? -0.96 : 0.96) : part === 0 ? -0.96 : part === 1 ? 1.94 : 0.98);
        [a, b] = [a + by, b + by];
        [ax, az, bx, bz] = [cx + rx * a, cz + rz * a, cx + rx * b, cz + rz * b];
      } else foot = l.y + eased * (l.high - 0.15);
      const top = l.y + l.high;
      this.positions.setXYZ(first, ax, foot, az);
      this.positions.setXYZ(first + 1, bx, foot, bz);
      this.positions.setXYZ(first + 2, bx, top, bz);
      this.positions.setXYZ(first + 3, ax, top, az);
    }
    this.positions.needsUpdate = true;
  }

  /** Opens the ones beside the person and closes the rest. The doors of a lift stay shut until `ready` says that its car is there. */
  update(person: { x: number; y: number; z: number }, dt: number, ready: (core: number) => boolean = () => true, stand: Stand = NOBODY_ASKS): void {
    this.list.forEach((l, i) => {
      const before = this.open[i] as number;
      const how = l.core === undefined ? stand(l.door) : null;
      const fell = how === 'broken' && !this.fallen[i];
      if (fell) this.fallen[i] = true;
      const now = how !== null ? stepTo(before, how === 'shut' ? 0 : how === 'struck' ? GIVES : 1, dt / SWING) : l.tile === null && !ready(l.core ?? -1) ? Math.max(0, before - dt / SWING) : openness(before, l, person, dt);
      if (now === before && !fell) return;
      this.open[i] = now;
      this.lay(i);
    });
  }

  /** Where those stand that can be shut, each part of them. `levelOf` says how high a wall is drawn. */
  *lines(stand: Stand, levelOf: (wall: number) => number): Generator<LeafLine> {
    for (const [i, l] of this.list.entries()) {
      const how = l.core === undefined ? stand(l.door) : null;
      if (how === null || how === 'broken') continue;
      for (let part = 0; part < this.leavesOf(l); part++) yield lineAt(this.positions, (i * MOST + part) * 4, 1, l, levelOf(l.wall));
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
  }
}

/** From the corner at `first` to the one after it, as a line on the floor. */
function lineAt(p: THREE.BufferAttribute, first: number, next: number, { door, y, high }: Pick<Leaves, 'door' | 'y' | 'high'>, level: number): LeafLine {
  return { door, ax: p.getX(first), az: p.getZ(first), bx: p.getX(first + next), bz: p.getZ(first + next), foot: y, top: Math.min(level, y + high) };
}

const stepTo = (from: number, to: number, by: number): number => (Math.abs(to - from) <= by ? to : from + Math.sign(to - from) * by);

/** Metres from an inner door at which it opens, and how long it takes to open and to fall shut again, in seconds. */
const [REACH, EARLY, PUSH, FALL] = [1.05, 1.6, 0.26, 0.75];
const LEAF_THICK = 0.04;

/** How an inner door stands: how far it is open, and which way it was pushed, or 0 when nobody is there. */
export interface Swing {
  angle: number;
  way: -1 | 0 | 1;
}

/**
 * An inner door swings away from whoever comes near, stays like that until they are past, and goes back to how it was
 * left. One that has something behind it swings the other way, sooner, so that it is out of the way in time.
 */
export function swingStep(s: Swing, l: Pick<InnerLeaf, 'x' | 'z' | 'y' | 'nx' | 'nz' | 'width' | 'into' | 'rest'>, person: { x: number; y: number; z: number }, dt: number): Swing {
  const [px, pz] = [person.x - l.x, person.z - l.z];
  const ahead = px * l.nx + pz * l.nz;
  const aside = Math.abs(px * l.nz - pz * l.nx);
  const side = ahead > 0 ? 1 : 0;
  const reach = l.into[1 - side] ? REACH : EARLY;
  const near = Math.abs(person.y - l.y) < 1 && aside < l.width / 2 + ASIDE && Math.abs(ahead) < reach + (s.way === 0 ? 0 : 0.25);
  let { way } = s;
  if (!near) way = 0;
  else if (way === 0) way = Math.abs(l.rest) > 0.95 ? (l.rest > 0 ? 1 : -1) : l.into[1 - side] ? (side === 1 ? -1 : 1) : side === 1 ? 1 : -1;
  const goal = way === 0 ? l.rest : way * OPEN;
  const most = (dt * OPEN) / (way === 0 ? FALL : PUSH);
  const off = goal - s.angle;
  return { angle: Math.abs(off) <= most ? goal : s.angle + Math.sign(off) * most, way };
}

/**
 * The same for a door that can be shut. Shut it is shut, whoever stands before it. Open it stands as it was found until
 * somebody goes through, who pushes it before them; and it stays like that.
 */
export function hungStep(s: Swing, l: Pick<InnerLeaf, 'x' | 'z' | 'y' | 'nx' | 'nz' | 'width' | 'into' | 'rest'>, how: How, person: { x: number; y: number; z: number }, dt: number): Swing {
  let { way } = s;
  if (how === 'shut' || how === 'struck') way = 0;
  else if (way === 0) {
    const pushed = swingStep({ angle: s.angle, way: 0 }, l, person, dt).way;
    // One that somebody opened, and that is not ajar as it was found, stands open whoever is near.
    way = pushed !== 0 ? pushed : l.rest === 0 ? (l.into[1] ? 1 : -1) : 0;
  }
  const goal = how === 'shut' ? 0 : how === 'struck' ? (l.into[1] ? SHAKES : -SHAKES) : way === 0 ? l.rest : way * OPEN;
  return { angle: stepTo(s.angle, goal, (dt * OPEN) / PUSH), way };
}

/** The leaves of the doors between the rooms of one floor, as one mesh whose corners move. They wear furniture's pictures. */
export class InnerLeaves {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private readonly list: readonly InnerLeaf[];
  private readonly swings: Swing[];
  /** How far open those are that slide. */
  private readonly slid: number[];
  private readonly fallen: boolean[];
  private readonly positions: THREE.BufferAttribute;

  constructor(list: readonly InnerLeaf[], material: THREE.Material) {
    this.list = list;
    this.swings = list.map((l) => ({ angle: l.rest, way: 0 }));
    this.slid = list.map(() => 0);
    this.fallen = list.map(() => false);
    const corners = list.length * SIDES * 4;
    this.positions = new THREE.BufferAttribute(new Float32Array(corners * 3), 3);
    const [uvs, tiles, more, tints, building] = [new Uint8Array(corners * 2), new Uint8Array(corners), new Uint8Array(corners * 4), new Uint8Array(corners * 4).fill(255), new Uint16Array(corners)];
    const index: number[] = [];
    list.forEach((l, i) => {
      const { tile, region: [x, y, w, h], card } = PLACES[`leaf-${l.look}`] as (typeof PLACES)[string];
      for (let side = 0; side < SIDES; side++) {
        const first = (i * SIDES + side) * 4;
        // Both faces show all of it from the hinge on, its edge and its top one line of it.
        const [u0, u1, v0, v1] = side < 2 ? [x, x + w, y, y + h] : side === 2 ? [x + w - 1, x + w, y, y + h] : [x, x + w, y, y + 1];
        uvs.set([u0, v0, u1, v0, u1, v1, u0, v1], first * 2);
        for (let k = 0; k < 4; k++) {
          tiles[first + k] = insideIndex(tile);
          more[(first + k) * 4] = card ? 1 : 0;
          building[first + k] = l.wall;
        }
        index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('uvs', new THREE.BufferAttribute(uvs, 2));
    geometry.setAttribute('tiles', new THREE.BufferAttribute(tiles, 1));
    geometry.setAttribute('more', new THREE.BufferAttribute(more, 4));
    geometry.setAttribute('tints', new THREE.BufferAttribute(tints, 4));
    geometry.setAttribute('building', new THREE.BufferAttribute(building, 1));
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    list.forEach((_, i) => this.lay(i));
  }

  private lay(i: number): void {
    const l = this.list[i] as InnerLeaf;
    const angle = (this.swings[i] as Swing).angle;
    // From the hinge along the leaf, and across it.
    const [rx, rz] = [-l.nz * l.hinge, l.nx * l.hinge];
    const open = this.slid[i] as number;
    const by = open * open * (3 - 2 * open);
    const [hx, hz] = [l.x + (rx * l.width) / 2 + (l.slides?.dx ?? 0) * by, l.z + (rz * l.width) / 2 + (l.slides?.dz ?? 0) * by];
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const [ax, az] = [-rx * c + l.nx * s, -rz * c + l.nz * s];
    const wide = l.width - 0.02;
    const [tx, tz] = [(-az * LEAF_THICK) / 2, (ax * LEAF_THICK) / 2];
    const [foot, top] = [l.y + 0.02, l.y + l.high - 0.02];
    if (this.fallen[i]) return this.lie(i, l);
    const put = (k: number, along: number, way: 1 | -1, y: number): void => void this.positions.setXYZ(i * SIDES * 4 + k, hx + ax * along + tx * way, y, hz + az * along + tz * way);
    for (const [side, way] of [[0, 1], [1, -1]] as const) {
      put(side * 4, 0.01, way, top);
      put(side * 4 + 1, wide, way, top);
      put(side * 4 + 2, wide, way, foot);
      put(side * 4 + 3, 0.01, way, foot);
    }
    for (const [k, way, y] of [[8, 1, top], [9, -1, top], [10, -1, foot], [11, 1, foot]] as const) put(k, wide, way, y);
    for (const [k, along, way] of [[12, 0.01, 1], [13, wide, 1], [14, wide, -1], [15, 0.01, -1]] as const) put(k, along, way, top);
    this.positions.needsUpdate = true;
  }

  /** Beaten in: flat on the floor of the room that it was pushed into. */
  private lie(i: number, l: InnerLeaf): void {
    const way = (this.swings[i] as Swing).way || 1;
    const [ux, uz] = [-l.nz, l.nx];
    const [half, deep] = [l.width / 2 - 0.02, l.high - 0.05];
    const at = (k: number, u: number, v: number, y: number): void => {
      // A little askew.
      const [a, b] = [u + v * 0.13, v + 0.12];
      this.positions.setXYZ(i * SIDES * 4 + k, l.x + ux * a + l.nx * way * b, l.y + y, l.z + uz * a + l.nz * way * b);
    };
    for (const [first, y] of [[0, 0.075], [4, 0.03]] as const) for (const [k, u, v] of [[0, -half, deep], [1, half, deep], [2, half, 0], [3, -half, 0]] as const) at(first + k, u, v, y);
    for (const [first, u] of [[8, half], [12, -half]] as const) for (const [k, v, y] of [[0, deep, 0.075], [1, deep, 0.03], [2, 0, 0.03], [3, 0, 0.075]] as const) at(first + k, u, v, y);
    this.positions.needsUpdate = true;
  }

  update(person: { x: number; y: number; z: number }, dt: number, stand: Stand = NOBODY_ASKS): void {
    this.list.forEach((l, i) => {
      const how = stand(l.door);
      if (how !== null) return this.hung(i, l, how, person, dt);
      if (l.slides) {
        const was = this.slid[i] as number;
        const is = openness(was, { ...l.slides, y: l.y, nx: l.nx, nz: l.nz }, person, dt);
        if (is === was) return;
        this.slid[i] = is;
        return this.lay(i);
      }
      const before = this.swings[i] as Swing;
      // Most stand still, and nobody is near them.
      if (before.way === 0 && before.angle === l.rest && Math.abs(person.x - l.x) + Math.abs(person.z - l.z) > 3) return;
      const now = swingStep(before, l, person, dt);
      this.swings[i] = now;
      if (now.angle !== before.angle) this.lay(i);
    });
  }

  private hung(i: number, l: InnerLeaf, how: How, person: { x: number; y: number; z: number }, dt: number): void {
    if (l.slides) {
      const was = this.slid[i] as number;
      const is = stepTo(was, how === 'shut' ? 0 : how === 'struck' ? GIVES / 2 : 1, dt / SWING);
      if (is === was) return;
      this.slid[i] = is;
      return this.lay(i);
    }
    const before = this.swings[i] as Swing;
    const now = hungStep(before, l, how, person, dt);
    const fell = how === 'broken' && !this.fallen[i];
    if (fell) this.fallen[i] = true;
    this.swings[i] = now;
    if (now.angle !== before.angle || fell) this.lay(i);
  }

  /** The same as of the doors that are drawn apart. */
  *lines(stand: Stand, levelOf: (wall: number) => number): Generator<LeafLine> {
    for (const [i, l] of this.list.entries()) {
      const how = stand(l.door);
      if (how !== null && how !== 'broken') yield lineAt(this.positions, i * SIDES * 4, 1, l, levelOf(l.wall));
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
  }
}
/** Two faces, the edge with the handle, and the top. */
const SIDES = 4;
