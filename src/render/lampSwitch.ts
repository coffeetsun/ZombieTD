import * as THREE from 'three';
import type { Colour } from '../core/colour.ts';

/** Where a switch is on its wall, which way it looks, and whether the lamp burns. */
export interface SwitchAt {
  x: number;
  z: number;
  nx: number;
  nz: number;
  on: boolean;
}
/** Metres over the floor: under the height that walls are cut to. */
export const SWITCH_HIGH = 0.88;
const [WIDE, TALL, DEEP] = [0.13, 0.16, 0.025];

/** The switch of the room that the person is in, beside its door: a white plate with a rocker, which glows a little while the lamp is out. */
export class LampSwitch {
  private readonly scene: THREE.Scene;
  private readonly group = new THREE.Group();
  private readonly plate = new THREE.Mesh(new THREE.BoxGeometry(DEEP, TALL, WIDE), new THREE.MeshBasicMaterial());
  private readonly rocker = new THREE.Mesh(new THREE.BoxGeometry(DEEP, TALL * 0.55, WIDE * 0.5), new THREE.MeshBasicMaterial());

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.rocker.position.x = DEEP * 0.6;
    this.group.name = 'switch';
    this.group.add(this.plate, this.rocker);
    this.group.visible = false;
    scene.add(this.group);
  }

  /** One frame: `floor` is the height of the floor, `light` that of the room, and `glows` whether there is power behind it. */
  update(at: SwitchAt | null, floor: number, [r, g, b]: Colour, glows: boolean): void {
    this.group.visible = at !== null;
    if (!at) return;
    this.group.position.set(at.x, floor + SWITCH_HIGH, at.z);
    this.group.rotation.y = -Math.atan2(at.nz, at.nx);
    this.plate.material.color.setRGB((r / 255) * 0.92, (g / 255) * 0.92, (b / 255) * 0.88, THREE.SRGBColorSpace);
    if (glows && !at.on) this.rocker.material.color.setRGB(0.95, 0.62, 0.25, THREE.SRGBColorSpace);
    else this.rocker.material.color.setRGB((r / 255) * 0.72, (g / 255) * 0.72, (b / 255) * 0.7, THREE.SRGBColorSpace);
  }

  dispose(): void {
    this.scene.remove(this.group);
    for (const mesh of [this.plate, this.rocker]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
