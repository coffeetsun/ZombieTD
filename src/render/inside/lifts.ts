import * as THREE from 'three';
import { PLACES } from '../../art/furniture/pictures.ts';
import { insideIndex } from '../../content/surfaces.ts';
import { at, type Core, INNER, liftBox } from '../../sim/building/cores.ts';
import type { Leaves, Standing } from '../../sim/building/insideMesh.ts';
import { CUT } from '../../sim/city/mesh.ts';

/** Where the car of a lift is, and which way it goes. */
export interface CarNow {
  at: number;
  way: -1 | 0 | 1;
}
export type CarsNow = (core: number) => CarNow;

/** What the sign over a lift says: which way it goes, and the floor. The ground floor is 1, and basements are B1 and B2. */
export function signOf({ at: now, way }: CarNow): string[] {
  const floor = Math.round(now);
  const name = floor < 0 ? `b${-floor}` : `${floor + 1}`;
  return [way > 0 ? 'up' : way < 0 ? 'down' : 'still', ...name];
}

/** Texels of one figure of a sign, and how many places it has. */
const [WIDE, HIGH, PLACES_OF, TEXELS] = [6, 9, 4, 32];
/** One sign over the door outside, and one in the car on the wall across from it. */
const SIDES = 2;
/** Metres over the door, and off the wall. */
const [OVER, OFF] = [0.1, 0.02];
/** Strips of light on the walls of the car while it passes floors: on its back and on both sides. */
const BARS = 3;
const QUADS = SIDES * PLACES_OF + BARS;

type Spot = [x: number, z: number];
/** The walls of a car as whoever stands in it sees them, from left to right, without the one with the door. The first is across from it. */
function facesOf(core: Core, l: Pick<Leaves, 'x' | 'z'>): [Spot, Spot][] {
  const box = liftBox(core);
  if (!box) return [];
  const [u0, v0, u1, v1] = [box[0] + OFF, box[1] + OFF, box[2] - OFF, box[3] - OFF];
  const ends = ([[u0, v1, u0, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v0, u1, v0]] as const).map(([a, b, c, d]): [Spot, Spot] => [at(core, a, b), at(core, c, d)]);
  const off = ([p, q]: [Spot, Spot]): number => Math.hypot((p[0] + q[0]) / 2 - l.x, (p[1] + q[1]) / 2 - l.z);
  return ends.sort((p, q) => off(q) - off(p)).slice(0, BARS);
}

/** The signs over the lifts of one floor, and the light that passes in the one somebody rides in. */
export class LiftSigns {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private readonly list: readonly { leaf: Leaves; core: Core }[];
  private readonly positions: THREE.BufferAttribute;
  private readonly uvs: THREE.BufferAttribute;
  private readonly tiles: THREE.BufferAttribute;
  private readonly said: string[];
  private readonly tall: number;
  private moving = false;

  constructor(leaves: readonly Leaves[], cores: readonly Core[], walls: readonly Standing[], tall: number, material: THREE.Material) {
    this.tall = tall;
    this.list = leaves.flatMap((leaf) => {
      const core = cores.find((c) => c.id === leaf.core);
      return core && leaf.high + OVER + HIGH / TEXELS < tall - 0.05 ? [{ leaf, core }] : [];
    });
    this.said = this.list.map(() => '');
    const corners = this.list.length * QUADS * 4;
    this.positions = new THREE.BufferAttribute(new Float32Array(corners * 3), 3);
    this.uvs = new THREE.BufferAttribute(new Uint8Array(corners * 2), 2);
    this.tiles = new THREE.BufferAttribute(new Uint8Array(corners), 1);
    const [more, tints, building, index] = [new Uint8Array(corners * 4), new Uint8Array(corners * 4).fill(255), new Uint16Array(corners), [] as number[]];
    /** The number of the wall that a spot is at: what hangs there goes with it. */
    const wallAt = (x: number, z: number): number => 1 + walls.findIndex((w) => {
      const [dx, dz] = [w.bx - w.ax, w.bz - w.az];
      const long = Math.hypot(dx, dz) || 1;
      const t = ((x - w.ax) * dx + (z - w.az) * dz) / long;
      return t > 0 && t < long && Math.abs((x - w.ax) * dz - (z - w.az) * dx) / long < 0.35;
    });
    this.list.forEach(({ leaf, core }, i) => {
      const faces = facesOf(core, leaf);
      for (let q = 0; q < QUADS; q++) {
        const first = (i * QUADS + q) * 4;
        const face = q < SIDES * PLACES_OF ? faces[0] : faces[q - SIDES * PLACES_OF];
        const wall = q < PLACES_OF || !face ? leaf.wall : wallAt((face[0][0] + face[1][0]) / 2, (face[0][1] + face[1][1]) / 2);
        for (let k = 0; k < 4; k++) {
          more[(first + k) * 4 + 3] = CUT.gone;
          building[first + k] = wall;
        }
        index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('uvs', this.uvs);
    geometry.setAttribute('tiles', this.tiles);
    geometry.setAttribute('more', new THREE.BufferAttribute(more, 4));
    geometry.setAttribute('tints', new THREE.BufferAttribute(tints, 4));
    geometry.setAttribute('building', new THREE.BufferAttribute(building, 1));
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.list.forEach((_, i) => this.passLight(i, null));
  }

  private quad(n: number, picture: string, [a, b, c, d]: readonly (readonly [number, number, number])[]): void {
    const { tile, region: [x, y, w, h] } = PLACES[picture] as (typeof PLACES)[string];
    const first = n * 4;
    ([a, b, c, d] as [number, number, number][]).forEach((p, k) => {
      this.positions.setXYZ(first + k, ...p);
      this.tiles.setX(first + k, insideIndex(tile));
      this.uvs.setXY(first + k, k === 1 || k === 2 ? x + w : x, k > 1 ? y + h : y);
    });
  }

  /** Writes what the sign says on both sides of the door. What it does not need of its places lies out of sight. */
  private write(i: number, said: readonly string[]): void {
    const { leaf: l, core } = this.list[i] as (typeof this.list)[number];
    const [wide, foot] = [WIDE / TEXELS, l.y + l.high + OVER];
    for (let side = 0; side < SIDES; side++) {
      // To the right of whoever reads it.
      let [cx, cz] = [l.x + l.nx * (INNER / 2 + OFF), l.z + l.nz * (INNER / 2 + OFF)];
      let [rx, rz] = [l.nz, -l.nx];
      const [back] = facesOf(core, l);
      if (side === 1 && back) {
        const [[ax, az], [bx, bz]] = back;
        const long = Math.hypot(bx - ax, bz - az) || 1;
        [cx, cz, rx, rz] = [(ax + bx) / 2, (az + bz) / 2, (bx - ax) / long, (bz - az) / long];
      }
      for (let k = 0; k < PLACES_OF; k++) {
        const from = (k - said.length / 2) * wide;
        const y = k < said.length ? foot : -60;
        const p = (u: number, up: number): [number, number, number] => [cx + rx * u, y + up, cz + rz * u];
        this.quad(i * QUADS + side * PLACES_OF + k, `lift-${said[k] ?? 'still'}`, [p(from, HIGH / TEXELS), p(from + wide, HIGH / TEXELS), p(from + wide, 0), p(from, 0)]);
      }
    }
  }

  /** The light of a floor that goes by, on the walls of the car. */
  private passLight(i: number, now: number | null): void {
    const { leaf: l, core } = this.list[i] as (typeof this.list)[number];
    const down = now === null ? 0 : 1 - (now - Math.floor(now));
    const y = now === null ? -60 : l.y + 0.1 + down * Math.min(2.2, this.tall - 0.3);
    facesOf(core, l).forEach(([p, q], k) => this.quad(i * QUADS + SIDES * PLACES_OF + k, 'lift-bar', [[p[0], y + 0.09, p[1]], [q[0], y + 0.09, q[1]], [q[0], y, q[1]], [p[0], y, p[1]]]));
  }

  /** `riding` is the core of the lift that somebody goes in. */
  update(cars: CarsNow, riding: number | null): void {
    let changed = false;
    this.list.forEach(({ core }, i) => {
      const said = signOf(cars(core.id));
      if (said.join() !== this.said[i]) {
        this.said[i] = said.join();
        this.write(i, said);
        changed = true;
      }
      if (riding === core.id || this.moving) {
        this.passLight(i, riding === core.id ? cars(core.id).at : null);
        changed = true;
      }
    });
    this.moving = riding !== null;
    if (!changed) return;
    for (const a of [this.positions, this.uvs, this.tiles]) a.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
  }
}
