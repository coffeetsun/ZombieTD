import * as THREE from 'three';
import { cabinOf, packedCabin } from '../art/props/cabin.ts';
import { dentedModel } from '../art/props/dents.ts';
import { modelsOf } from '../art/props/models.ts';
import { bicycleModel, motorbikeModel, scooterModel } from '../art/props/wheels.ts';
import { CAR_BODIES } from '../content/props.ts';
import type { VehicleKind } from '../content/vehicles.ts';
import type { Colour } from '../core/colour.ts';
import type { MeshData } from '../sim/city/mesh.ts';
import type { Dents } from '../sim/vehicle/crash.ts';
import type { Pose, Vehicle } from '../sim/vehicle/fleet.ts';
import { geometryOf } from './city/build.ts';
import { CAB, type Light, poolMaterial, type Seat, vehicleMaterial } from './city/material.ts';
import { paintOf } from './city/props.ts';
import type { Quality } from './quality.ts';

/** How a vehicle is drawn: where it is, how high, and how it leans. */
export interface DrawnVehicle {
  v: Vehicle;
  at: Pose;
  high: number;
  /** How much higher its front stands for each metre, and how far it leans to its right, in radians. */
  climbs: number;
  leans: number;
  /** Its lamps burn. */
  lit: boolean;
  /** How it is dented, whether on its left, which panes are gone (`Condition.glass`), and whether somebody sits in it. */
  dents: Dents;
  hitLeft: boolean;
  glass: number;
  aboard: boolean;
}

/** The most of each model that are drawn, metres from which on two wheels are left out, and cars, and the share of both at each level. */
const [MOST, SMALL, FAR] = [48, 95, 300];
const SHARE: Readonly<Record<Quality, number>> = { high: 1, medium: 0.7, low: 0.45 };
const BIKES: readonly Colour[] = [[200, 80, 72], [96, 130, 170], [230, 226, 214], [90, 92, 98], [120, 156, 128], [206, 168, 92]];
/** What says of one that it stands on a floor below ground. */
const BELOW = -1.3;
/** Light of head lamps on the ground. */
const LAMPS = 6;

/** The model of one, and of a car what its corners say of its inside. */
const modelOf = (kind: VehicleKind, taxi: boolean, dents: Dents): MeshData => {
  if (kind === 'bicycle') return bicycleModel();
  if (kind === 'scooter') return scooterModel();
  if (kind === 'motorbike') return motorbikeModel();
  const which = taxi ? 0 : CAR_BODIES.findIndex((b) => b.name === kind);
  const body = CAR_BODIES[which] as (typeof CAR_BODIES)[number];
  const model = dentedModel(modelsOf(taxi ? 'taxi' : 'car')[which] as MeshData, body, dents);
  const inside = packedCabin(cabinOf(body));
  return { ...model, facts: model.facts.map((_, i) => inside[i % 4] as number) };
};

interface Drawn {
  mesh: THREE.InstancedMesh;
  paint: THREE.InstancedBufferAttribute;
  stands: THREE.InstancedBufferAttribute;
  cab: THREE.InstancedBufferAttribute;
}

/**
 * What is ridden and driven, as far as the street has it not: two wheels, and every car that somebody has moved. One mesh a
 * model, as for the things of the street, but apart from the city: below ground the city is not drawn, and a car may be there.
 */
export class VehiclesView {
  private readonly scene: THREE.Scene;
  private readonly material: THREE.Material;
  private readonly levels: THREE.DataTexture;
  private readonly models = new Map<string, Drawn>();
  private readonly seat: Seat = { card: { value: new THREE.Texture() }, light: { value: new THREE.Color(1, 1, 1) }, hand: { value: 1 } };
  private readonly nobody = this.seat.card.value;
  private readonly pools: THREE.InstancedMesh;
  private quality: Quality;
  private readonly frustum = new THREE.Frustum();
  private readonly ball = new THREE.Sphere();
  private night = 0;
  private readonly below = { value: new THREE.Color(1, 1, 1) };

  constructor(scene: THREE.Scene, radius: number, light: Light, quality: Quality) {
    [this.scene, this.quality] = [scene, quality];
    this.levels = new THREE.DataTexture(new Float32Array([1e6]), 1, 1, THREE.RedFormat, THREE.FloatType);
    this.levels.needsUpdate = true;
    this.material = vehicleMaterial(radius, light, this.levels, this.below, this.seat);
    this.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), poolMaterial(light), LAMPS);
    this.pools.frustumCulled = false;
    this.pools.renderOrder = 1;
    this.pools.count = 0;
    scene.add(this.pools);
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
  }
  /** How dark the street is, and the light of the floor that somebody is on, for what stands there. */
  setLight(night: number, [r, g, b]: Colour): void {
    this.night = night;
    this.below.value.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  }

  /** Who sits in the car that somebody is in, as they are seen from the camera, in this light, and on which side its wheel is. */
  setSeat(card: THREE.Texture | null, [r, g, b]: Colour, right: boolean): void {
    this.seat.card.value = card ?? this.nobody;
    this.seat.light.value.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    this.seat.hand.value = right ? 1 : -1;
  }

  private meshOf(v: Vehicle, dents: Dents): Drawn {
    const name = `${v.taxi ? 'taxi' : v.kind}${dents > 0 ? ` dented ${dents}` : ''}`;
    const had = this.models.get(name);
    if (had) return had;
    const geometry = geometryOf(modelOf(v.kind, v.taxi, dents));
    const paint = new THREE.InstancedBufferAttribute(new Uint8Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('paint', paint);
    const stands = new THREE.InstancedBufferAttribute(new Float32Array(MOST).fill(-1), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('standsOn', stands);
    const cab = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('cab', cab);
    const mesh = new THREE.InstancedMesh(geometry, this.material, MOST);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = `vehicles ${name}`;
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.count = 0;
    this.scene.add(mesh);
    const own = { mesh, paint, stands, cab };
    this.models.set(name, own);
    return own;
  }

  /** How many are on the screen. */
  stats(): { drawn: number } {
    let drawn = 0;
    for (const { mesh } of this.models.values()) drawn += mesh.count;
    return { drawn };
  }

  /** Whether one that stands in the street is out of sight, with its shadow. Each model that is drawn at all is a call. */
  private isHidden({ v, at, high }: DrawnVehicle): boolean {
    if (v.at !== v.home || v.facts.is !== 'car') return false;
    this.ball.center.set(at.x, high + 0.8, at.z);
    this.ball.radius = this.quality === 'high' ? 14 : 3;
    return !this.frustum.intersectsSphere(this.ball);
  }

  /** Draws the nearest of those that are given. `list` is sorted by nobody. */
  update(list: readonly DrawnVehicle[], person: { x: number; z: number }, camera: THREE.Camera): void {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const { mesh } of this.models.values()) mesh.count = 0;
    const share = SHARE[this.quality];
    const near = list.map((d) => ({ d, far: Math.hypot(d.at.x - person.x, d.at.z - person.z) })).filter(({ d, far }) => far < (d.v.facts.is === 'car' ? FAR : SMALL) * share && !this.isHidden(d)).sort((a, b) => a.far - b.far);
    const m = new THREE.Matrix4();
    let lamps = 0;
    for (const { d } of near) {
      const { mesh, paint, stands, cab } = this.meshOf(d.v, d.dents);
      if (mesh.count >= MOST * share) continue;
      const i = mesh.count++;
      place(m, d);
      // The model has its dents on the right.
      const over = d.dents > 0 && d.hitLeft;
      if (over) m.multiply(OVER);
      cab.setX(i, (d.glass & 1 ? CAB.screen : 0) + (d.glass & 2 ? CAB.window : 0) + (d.aboard ? CAB.aboard : 0) + (over ? CAB.over : 0));
      mesh.setMatrixAt(i, m);
      const colour = d.v.facts.is === 'car' ? paintOf({ kind: d.v.taxi ? 'taxi' : 'car', variant: d.v.variant, x: 0, z: 0 }) : (BIKES[d.v.variant % BIKES.length] as Colour);
      stands.setX(i, d.at.inside ? BELOW : -1);
      paint.setXYZW(i, ...colour, d.lit ? 255 : 0);
      if (d.lit && d.dents < 3 && lamps < LAMPS && this.night > 0.02) {
        const [c, s] = [Math.cos(d.at.turn), Math.sin(d.at.turn)];
        const ahead = d.v.facts.long / 2 + 5.4;
        // One lamp lights half as wide, and before its own side.
        const one = d.dents > 0 ? (d.hitLeft ? 1 : -1) : 0;
        const wide = d.v.facts.is === 'car' ? (one === 0 ? 0.4 : 0.26) : 0.26;
        this.pools.setMatrixAt(lamps++, m.set(c * 0.95, 0, -s * wide, d.at.x + c * ahead - s * one * 0.8, 0, 1, 0, d.high + 0.07, s * 0.95, 0, c * wide, d.at.z + s * ahead + c * one * 0.8, 0, 0, 0, 1));
      }
    }
    for (const { mesh, paint, stands, cab } of this.models.values()) {
      mesh.visible = mesh.count > 0;
      if (mesh.count === 0) continue;
      mesh.instanceMatrix.needsUpdate = true;
      paint.needsUpdate = stands.needsUpdate = cab.needsUpdate = true;
    }
    this.pools.count = lamps;
    this.pools.visible = lamps > 0;
    this.pools.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const { mesh } of this.models.values()) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.scene.remove(this.pools);
    this.pools.geometry.dispose();
    (this.pools.material as THREE.Material).dispose();
    this.pools.dispose();
    this.material.dispose();
    this.levels.dispose();
    this.nobody.dispose();
  }
}

const OVER = new THREE.Matrix4().makeScale(1, 1, -1);
/** Along it, up from its floor, and to its right: x of the model is ahead, z to the right. */
function place(m: THREE.Matrix4, { at, high, climbs, leans }: DrawnVehicle): void {
  const [c, s] = [Math.cos(at.turn), Math.sin(at.turn)];
  const slope = 1 / Math.hypot(1, climbs);
  const ahead = new THREE.Vector3(c * slope, climbs * slope, s * slope);
  const right = new THREE.Vector3(-s, 0, c);
  const up = new THREE.Vector3().crossVectors(right, ahead);
  const [cl, sl] = [Math.cos(leans), Math.sin(leans)];
  const u = up.clone().multiplyScalar(cl).addScaledVector(right, sl);
  const r = right.clone().multiplyScalar(cl).addScaledVector(up, -sl);
  m.makeBasis(ahead, u, r).setPosition(at.x, high, at.z);
}
