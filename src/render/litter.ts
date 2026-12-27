import * as THREE from 'three';
import type { Colour } from '../core/colour.ts';
import type { Placed } from '../sim/building/furnish.ts';
import { furnitureMaterial, type Light } from './city/material.ts';
import { WHOLE } from './inside/cut.ts';
import { LIES, lyingGeometry } from './inside/furniture.ts';
import type { Quality } from './quality.ts';

/** Metres from the person to which things that lie in the street are drawn, and how many at most. */
export const LITTER: Readonly<Record<Quality, { within: number; most: number }>> = { high: { within: 75, most: 260 }, medium: { within: 55, most: 130 }, low: { within: 38, most: 60 } };
/** It is made again when they have gone so far, in metres. */
const MOVED = 9;

/** What lies in the streets around the person, as one mesh. It wears the pictures of the things in rooms, in the light of the street. */
export class Litter {
  private readonly scene: THREE.Scene;
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private readonly levels = new THREE.DataTexture(new Float32Array([WHOLE]), 1, 1, THREE.RedFormat, THREE.FloatType);
  private readonly pools = new THREE.DataTexture(new Uint8Array([0, 0]), 1, 1, THREE.RGFormat);
  private readonly shade = { value: new THREE.Color(1, 1, 1) };
  private readonly most: number;
  readonly within: number;
  private list: readonly Placed[] = [];
  private at = { x: Infinity, z: Infinity };

  constructor(scene: THREE.Scene, city: { light: Light; radius: number }, quality: Quality) {
    this.scene = scene;
    ({ most: this.most, within: this.within } = LITTER[quality]);
    this.levels.needsUpdate = this.pools.needsUpdate = true;
    const material = furnitureMaterial(city.radius, { ...city.light, uIndoor: this.shade as Light['uIndoor'] }, { levels: this.levels, pools: this.pools, box: new THREE.Vector4(0, 0, 0, 0), map: this.pools, mapBox: new THREE.Vector4(0, 0, 0, 0), lights: this.pools, torchRoom: { value: -2 } });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.name = 'litter';
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** The light of the street. What lies on the ground is a little darker than who stands on it. */
  setLight([r, g, b]: Colour, night: number): void {
    this.shade.value.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).multiplyScalar(0.8 - 0.4 * night);
  }

  /** One frame: what there is, and where the person is. Null hides all of it. */
  update(list: readonly Placed[] | null, person: { x: number; z: number }): void {
    this.mesh.visible = list !== null && list.length > 0;
    if (!list || (list === this.list && Math.hypot(person.x - this.at.x, person.z - this.at.z) < MOVED)) return;
    [this.list, this.at] = [list, { x: person.x, z: person.z }];
    const far = (p: Placed): number => (p.x - person.x) ** 2 + (p.z - person.z) ** 2;
    const near = list.length <= this.most ? list : list.toSorted((a, b) => far(a) - far(b)).slice(0, this.most);
    this.mesh.geometry.dispose();
    if (near.length > 0) this.mesh.geometry = lyingGeometry(near, { base: 0.024 - LIES, lamps: [0], wear: [0] });
  }

  dispose(): void {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.levels.dispose();
    this.pools.dispose();
  }
}
