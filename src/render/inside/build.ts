import * as THREE from 'three';
import { type Core, longOf, offBox, stairBox } from '../../sim/building/cores.ts';
import { FOOT, type InsideMesh, type Part } from '../../sim/building/insideMesh.ts';
import { contains } from '../../core/poly.ts';
import { type City, geometryOf, warmUp } from '../city/build.ts';
import { buildingMaterial, roomMaterial } from '../city/material.ts';
import { wallsToCut, WallLevels, WHOLE } from './cut.ts';
import { DoorLeaves } from './doors.ts';

/** A floor as `game` hands it over. */
export interface FloorToDraw {
  building: number;
  floor: number;
  base: number;
  top: number;
  mesh: InsideMesh;
  stairs: Part | null;
  cores: readonly Core[];
}

/** Where the person is, and which floor of which building is looked at. Null outside. */
export interface Looking {
  x: number;
  y: number;
  z: number;
  inside: { building: number; floor: number } | null;
}

const ACROSS = 128;

const partGeometry = ({ mesh, wallOf }: Part): THREE.BufferGeometry => {
  const geometry = geometryOf(mesh, true);
  geometry.setAttribute('building', new THREE.BufferAttribute(wallOf, 1));
  return geometry;
};

/** One floor of one building on the screen. */
class FloorView {
  readonly group = new THREE.Group();
  private readonly rooms: THREE.Mesh;
  private readonly shell: THREE.Mesh | null;
  private readonly stairs: THREE.Mesh | null;
  private readonly street: DoorLeaves | null;
  private readonly lifts: DoorLeaves | null;
  private readonly levels: WallLevels;
  private readonly texture: THREE.DataTexture;
  private readonly materials: THREE.Material[];
  readonly data: FloorToDraw;

  /** How high each stair is drawn, by one more than its core's id. */
  private readonly stairLevels = new Float32Array(ACROSS).fill(WHOLE);
  private readonly stairTexture = new THREE.DataTexture(this.stairLevels, ACROSS, 1, THREE.RedFormat, THREE.FloatType);

  constructor(data: FloorToDraw, city: Pick<City, 'light' | 'radius'>) {
    this.data = data;
    const { mesh } = data;
    const rows = Math.ceil((mesh.walls.length + 1) / ACROSS);
    this.levels = new WallLevels(mesh.walls, ACROSS * rows);
    this.texture = new THREE.DataTexture(this.levels.levels, ACROSS, rows, THREE.RedFormat, THREE.FloatType);
    this.texture.needsUpdate = true;
    const { light, radius } = city;
    this.stairTexture.needsUpdate = true;
    const plain = roomMaterial(radius, light, this.texture);
    const steps = roomMaterial(radius, light, this.stairTexture, 'stairs');
    const outer = roomMaterial(radius, light, this.texture, 'leaves');
    const facade = buildingMaterial(radius, light, this.texture);
    this.materials = [plain, steps, outer, facade];
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => {
      const made = new THREE.Mesh(geometry, material);
      made.matrixAutoUpdate = false;
      this.group.add(made);
      return made;
    };
    this.rooms = add(partGeometry(mesh.rooms), plain);
    this.shell = mesh.shell.mesh.indexes.length > 0 ? add(partGeometry(mesh.shell), facade) : null;
    this.stairs = data.stairs ? add(partGeometry(data.stairs), steps) : null;
    const leaves = (slide: boolean, material: THREE.Material): DoorLeaves | null => {
      const list = mesh.leaves.filter((l) => (l.kind === 'slide') === slide);
      if (list.length === 0) return null;
      const made = new DoorLeaves(list, material);
      this.group.add(made.mesh);
      return made;
    };
    this.street = leaves(false, outer);
    this.lifts = leaves(true, plain);
  }

  /** Which room of it a spot is in. */
  private roomAt(x: number, z: number): number | null {
    return this.data.mesh.plan.rooms.find((r) => contains([r.ring, ...r.holes], x, z))?.id ?? null;
  }

  update(camera: THREE.Vector3, at: Looking, cityTop: number, dt: number, riding: boolean): void {
    const { building, floor } = this.data;
    const here = at.inside?.building === building;
    const seen = here && at.inside?.floor === floor;
    const below = here && at.inside?.floor === floor + 1;
    this.group.visible = seen || below || !here;
    if (!this.group.visible) return;
    if (this.shell) this.shell.visible = seen;
    if (this.stairs) this.stairs.visible = seen || below;
    const changed = seen ? this.levels.update(wallsToCut(this.data.mesh.walls, camera, at, this.roomAt(at.x, at.z)), dt) : this.levels.flatten(here ? WHOLE : cityTop);
    if (changed) this.texture.needsUpdate = true;
    if (this.stairs?.visible) this.cutStairs(camera, at);
    this.street?.update(at, dt);
    this.lifts?.update(at, dt, riding);
  }

  /** A stair between the camera and the person is cut above their waist, like walls. */
  private cutStairs(camera: THREE.Vector3, at: Looking): void {
    const [dx, dz] = [camera.x - at.x, camera.z - at.z];
    const far = Math.hypot(dx, dz) || 1;
    // Beyond this the line of sight passes over any stair.
    const reach = Math.min(1, (this.data.top - this.data.base + 1) / Math.max(0.5, camera.y - at.y));
    for (const c of this.data.cores) {
      let between = false;
      for (let t = 0; t <= reach && !between; t += 0.3 / far) between = offBox(c, [0, -c.lane, longOf(c), c.lane], at.x + dx * t, at.z + dz * t) < 0.35;
      const level = between && offBox(c, stairBox(c), at.x, at.z) < 6 ? at.y + FOOT + 0.02 : WHOLE;
      if (this.stairLevels[c.id + 1] === level) continue;
      this.stairLevels[c.id + 1] = level;
      this.stairTexture.needsUpdate = true;
    }
  }

  dispose(): void {
    this.stairTexture.dispose();
    for (const m of [this.rooms, this.shell, this.stairs]) m?.geometry.dispose();
    this.street?.dispose();
    this.lifts?.dispose();
    for (const m of this.materials) m.dispose();
    this.texture.dispose();
  }
}

/** The insides that are on the screen: the floor the person is on, what is under it, and what is seen through doors. */
export class InsideView {
  private readonly group = new THREE.Group();
  private readonly views = new Map<FloorToDraw, FloorView>();
  private readonly scene: THREE.Scene;
  private readonly city: City;
  private readonly kept: { dispose(): void }[];
  private entered = '';
  private open = '';

  constructor(scene: THREE.Scene, city: City) {
    this.scene = scene;
    this.city = city;
    scene.add(this.group);
    // These stay for as long as the city does, or each shader would go with the last floor that wore it.
    const none = new THREE.DataTexture(new Float32Array(ACROSS).fill(WHOLE), ACROSS, 1, THREE.RedFormat, THREE.FloatType);
    none.needsUpdate = true;
    this.kept = [none];
    for (const what of ['rooms', 'stairs', 'leaves'] as const) {
      const mesh = warmUp(roomMaterial(city.radius, city.light, none, what));
      mesh.receiveShadow = false;
      this.kept.push(mesh.geometry, mesh.material as THREE.Material);
      this.group.add(mesh);
    }
  }

  /** One frame: `floors` are all that there are. */
  update(floors: readonly FloorToDraw[], camera: THREE.Vector3, at: Looking, dt: number, riding = false): void {
    for (const [data, view] of this.views) {
      if (floors.includes(data)) continue;
      this.group.remove(view.group);
      view.dispose();
      this.views.delete(data);
    }
    for (const data of floors) {
      if (this.views.has(data)) continue;
      const view = new FloorView(data, this.city);
      this.views.set(data, view);
      this.group.add(view.group);
    }
    this.enter(floors, at);
    for (const view of this.views.values()) view.update(camera, at, this.city.topOf(view.data.building), dt, riding);
  }

  /** Tells the city what it need not draw, only when that changed. */
  private enter(floors: readonly FloorToDraw[], { inside }: Looking): void {
    const here = inside && floors.find((f) => f.building === inside.building && f.floor === inside.floor);
    // Until the floor is there the building stays as it was.
    if (!inside || here) {
      const name = here ? `${here.building} ${here.base}` : '';
      if (name !== this.entered) {
        this.city.enter(here ? { building: here.building, from: Math.max(0, here.base) } : null);
        this.city.setBuried(here ? here.floor < 0 : false);
        this.entered = name;
      }
    }
    const open = floors.filter((f) => f.floor === 0).map((f) => f.building);
    if (open.join() !== this.open) this.city.setOpen(open);
    this.open = open.join();
  }

  stats(): { floors: number } {
    return { floors: this.views.size };
  }

  dispose(): void {
    this.scene.remove(this.group);
    for (const view of this.views.values()) view.dispose();
    this.views.clear();
    for (const k of this.kept) k.dispose();
  }
}
