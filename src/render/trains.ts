import * as THREE from 'three';
import { carMesh, leavesMesh } from '../art/trains/car.ts';
import { CAR, liveriesOf } from '../content/trains.ts';
import type { Region } from '../content/regions.ts';
import type { Colour } from '../core/colour.ts';
import { type Car, carAt, inCar, type Train, type TrainDoor } from '../sim/city/trains.ts';
import { geometryOf } from './city/build.ts';
import { type Light, trainMaterial, type Without } from './city/material.ts';
import { type Quality, QUALITY } from './quality.ts';

/** The most cars that are drawn at once: more than stand at any landmark's platforms. Where there are more, the nearest are. */
const CARS = 96;
const DOORS = CARS * CAR.doors.length * 2;
/** Seconds that the leaves of a door take, and metres from which on nobody sees them move. */
const OPENS = 0.7;

const packed = ([r, g, b]: Colour): number => Math.round(r) * 65_536 + Math.round(g) * 256 + Math.round(b);

/** What `car.x` of an instance says of it, in bits: a cab at its front, one at its rear, wheels, and whether it is below ground. Then the chair in each of its cabs, while somebody sits on it. */
const flagsOf = (c: Car, t: Train): number => (c.cabs[1] ? 1 : 0) + (c.cabs[0] ? 2 : 0) + (t.up > 0.5 ? 4 : 0) + (t.building !== null ? 8 : 0);

/** The trains that stand at platforms: one mesh for all cars and one for all their doors. It is apart from the city, because those below ground are seen when the city is not. */
export class TrainsView {
  private readonly cars: THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>;
  private readonly doors: THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>;
  private readonly person = new THREE.Vector3();
  private readonly aboard = { value: -9 };
  private readonly scene: THREE.Scene;
  private readonly region: Region;
  /** How far open each door stands, from 0 to 1. */
  private readonly shares = new Map<string, number>();
  private quality: Quality;
  private readonly frustum = new THREE.Frustum();
  private readonly ball = new THREE.Sphere(new THREE.Vector3(), CAR.pitch / 2 + 1);

  constructor(scene: THREE.Scene, radius: number, light: Light, without: Without, region: Region, quality: Quality) {
    [this.scene, this.region, this.quality] = [scene, region, quality];
    const material = trainMaterial(radius, light, this.person, this.aboard, without);
    const mesh = (geometry: THREE.BufferGeometry, most: number): THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material> => {
      for (const name of ['livery', 'car']) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage));
      const out = new THREE.InstancedMesh(geometry, material, most);
      out.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      out.count = 0;
      out.frustumCulled = false;
      scene.add(out);
      return out;
    };
    this.cars = mesh(geometryOf(carMesh()), CARS);
    this.cars.name = 'trains';
    this.cars.castShadow = this.cars.receiveShadow = true;
    this.doors = mesh(geometryOf(leavesMesh()), DOORS);
    this.doors.name = 'train doors';
    this.doors.receiveShadow = true;
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
  }

  /** How many cars are on the screen. */
  stats(): { cars: number } {
    return { cars: this.cars.count };
  }

  /** Draws those that are given, as far as they are in sight. `isOpen` says how a door toward the platform stands; the others are always shut. */
  update(trains: readonly { train: Train; doors: readonly TrainDoor[] }[], at: { x: number; y: number; z: number }, camera: THREE.Camera, isOpen: (door: TrainDoor) => boolean, dt: number, /** The train that somebody drives, and in which of its cabs they sit. */ driven: { train: string; way: 1 | -1 } | null = null): void {
    this.person.set(at.x, at.y + 1.2, at.z);
    this.aboard.value = trains.findIndex(({ train }) => Math.abs(at.y - (train.cars[0]?.y ?? 0)) < 2.5 && carAt(train, at.x, at.z) !== null);
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let far = QUALITY[this.quality].draw * 0.6;
    const all = trains.reduce((sum, { train }) => sum + train.cars.length, 0);
    if (all > CARS) far = Math.min(far, trains.flatMap(({ train }) => train.cars.map((c) => Math.hypot(c.x - at.x, c.z - at.z))).sort((a, b) => a - b)[CARS] as number);
    const liveries = liveriesOf(this.region);
    let [cars, leaves] = [0, 0];
    const m = new THREE.Matrix4();
    for (const [n, { train, doors }] of trains.entries()) {
      const { body, band, doors: own, seats } = liveries[train.livery % liveries.length] as (typeof liveries)[number];
      const colours = [packed(body), packed(band), packed(own), packed(seats)] as const;
      for (const [k, c] of train.cars.entries()) {
        this.ball.center.set(c.x, c.y + 1, c.z);
        if (cars >= CARS || Math.hypot(c.x - at.x, c.z - at.z) > far || !this.frustum.intersectsSphere(this.ball)) continue;
        // Along it, up, and to its right.
        m.set(c.dx, 0, -c.dz, c.x, c.rise, 1, 0, c.y, c.dz, 0, c.dx, c.z, 0, 0, 0, 1);
        const chair = driven?.train !== train.id ? 0 : driven.way > 0 && c.cabs[1] ? 16 : driven.way < 0 && c.cabs[0] ? 32 : 0;
        this.put(this.cars, cars++, m, colours, flagsOf(c, train) + chair, n, 0);
        for (const [nth, u] of CAR.doors.entries()) for (const side of [1, -1] as const) {
          const door = side === train.side ? doors[k * CAR.doors.length + nth] : undefined;
          const [x, z] = inCar(c, u, 0);
          // The model has the leaves at its right: for the left it is turned half round.
          const way = side === 1 ? -1 : 1;
          m.set(c.dx * way, 0, -c.dz * way, x, c.rise * way, 1, 0, c.y + u * c.rise, c.dz * way, 0, c.dx * way, z, 0, 0, 0, 1);
          this.put(this.doors, leaves++, m, colours, flagsOf(c, train) & 8, n, door ? this.shareOf(door.name, isOpen(door), dt) : 0);
        }
      }
    }
    for (const [mesh, count] of [[this.cars, cars], [this.doors, leaves]] as const) {
      mesh.count = count;
      mesh.visible = count > 0;
      if (count === 0) continue;
      mesh.instanceMatrix.needsUpdate = true;
      for (const name of ['livery', 'car']) (mesh.geometry.getAttribute(name) as THREE.InstancedBufferAttribute).needsUpdate = true;
    }
  }

  private put(mesh: THREE.InstancedMesh, i: number, m: THREE.Matrix4, colours: readonly [number, number, number, number], flags: number, train: number, open: number): void {
    mesh.setMatrixAt(i, m);
    (mesh.geometry.getAttribute('livery') as THREE.InstancedBufferAttribute).setXYZW(i, ...colours);
    (mesh.geometry.getAttribute('car') as THREE.InstancedBufferAttribute).setXYZW(i, flags, train, open, 0);
  }

  /** Doors slide: the first time they are seen they stand as they are. */
  private shareOf(name: string, open: boolean, dt: number): number {
    const goal = open ? 1 : 0;
    const had = this.shares.get(name) ?? goal;
    const step = Number.isFinite(dt) ? dt / OPENS : 1;
    const now = had < goal ? Math.min(goal, had + step) : Math.max(goal, had - step);
    this.shares.set(name, now);
    return now;
  }

  dispose(): void {
    for (const mesh of [this.cars, this.doors]) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.cars.material.dispose();
  }
}
