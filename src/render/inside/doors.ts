import * as THREE from 'three';
import { insideIndex } from '../../content/surfaces.ts';
import type { Leaves } from '../../sim/building/insideMesh.ts';
import { SURFACE } from '../../sim/city/mesh.ts';

/** Metres from a door at which it opens, and seconds that takes. */
const [NEAR, SWING] = [1.5, 0.28];
/** Metres to its side at which somebody is still before it. */
const ASIDE = 0.35;
/** Radians. */
const WIDE_OPEN = 1.75;
const TEXELS = 32;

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
  private readonly list: readonly Leaves[];
  private readonly positions: THREE.BufferAttribute;

  constructor(list: readonly Leaves[], material: THREE.Material) {
    this.list = list;
    this.open = list.map(() => 0);
    const quads = list.length * 2;
    const geometry = new THREE.BufferGeometry();
    this.positions = new THREE.BufferAttribute(new Float32Array(quads * 12), 3);
    const [normals, uvs] = [new Float32Array(quads * 12), new Float32Array(quads * 8)];
    const [tiles, more, tints] = [new Uint8Array(quads * 16), new Uint8Array(quads * 16), new Uint8Array(quads * 16).fill(255)];
    const facts = new Float32Array(quads * 16);
    const wall = new Float32Array(quads * 4);
    const index: number[] = [];
    list.forEach((l, i) => {
      const tile = l.tile ?? insideIndex('lift-door');
      for (let half = 0; half < 2; half++) {
        const first = (i * 2 + half) * 4;
        const middle = (l.box.from + l.box.to) / 2;
        const [from, to] = this.leavesOf(l) === 2 ? (half === 0 ? [l.box.from, middle] : [middle, l.box.to]) : [l.box.from, l.box.to];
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

  private leavesOf(l: Leaves): 1 | 2 {
    return l.kind === 'slide' || (l.kind === 'swing' && l.width > 1) ? 2 : 1;
  }

  /** Puts the corners of a door where they are now. */
  private lay(i: number): void {
    const l = this.list[i] as Leaves;
    const open = this.open[i] as number;
    const eased = open * open * (3 - 2 * open);
    // Right as somebody outside sees it.
    const [rx, rz] = [l.nz, -l.nx];
    const two = this.leavesOf(l) === 2;
    // A little in from the face of the wall, or in the middle of an inner one.
    const deep = l.kind === 'slide' ? 0 : 0.015;
    const [cx, cz] = [l.x - l.nx * deep, l.z - l.nz * deep];
    for (let half = 0; half < 2; half++) {
      const first = (i * 2 + half) * 4;
      if (!two && half === 1) {
        for (let k = 0; k < 4; k++) this.positions.setXYZ(first + k, cx, l.y - 60, cz);
        continue;
      }
      const wide = two ? l.width / 2 : l.width;
      // Each leaf from its hinge to its edge. The first is the left one.
      const side = half === 0 ? -1 : 1;
      const hinge = (l.width / 2) * side;
      let [hx, hz] = [cx + rx * hinge, cz + rz * hinge];
      let [ex, ez] = [-rx * side * wide, -rz * side * wide];
      let foot = l.y;
      if (l.kind === 'swing') {
        const [c, s] = [Math.cos(eased * WIDE_OPEN), Math.sin(eased * WIDE_OPEN)];
        [ex, ez] = [(-rx * side * c - l.nx * s) * wide, (-rz * side * c - l.nz * s) * wide];
      } else if (l.kind === 'slide') {
        const by = eased * wide * 0.96;
        [hx, hz] = [hx + rx * side * by, hz + rz * side * by];
      } else foot = l.y + eased * (l.high - 0.15);
      const [a, b] = half === 0 ? [[hx, hz], [hx + ex, hz + ez]] : [[hx + ex, hz + ez], [hx, hz]];
      const top = l.y + l.high;
      this.positions.setXYZ(first, a?.[0] as number, foot, a?.[1] as number);
      this.positions.setXYZ(first + 1, b?.[0] as number, foot, b?.[1] as number);
      this.positions.setXYZ(first + 2, b?.[0] as number, top, b?.[1] as number);
      this.positions.setXYZ(first + 3, a?.[0] as number, top, a?.[1] as number);
    }
    this.positions.needsUpdate = true;
  }

  /** Opens the ones beside the person and closes the rest. `held` keeps doors of lifts shut while one rides. */
  update(person: { x: number; y: number; z: number }, dt: number, held = false): void {
    this.list.forEach((l, i) => {
      const before = this.open[i] as number;
      const now = held && l.kind === 'slide' ? Math.max(0, before - dt / SWING) : openness(before, l, person, dt);
      if (now === before) return;
      this.open[i] = now;
      this.lay(i);
    });
  }

  dispose(): void {
    this.mesh.geometry.dispose();
  }
}
