import * as THREE from 'three';
import type { Steps } from '../../core/steps.ts';
import type { Door } from '../../sim/building/doors.ts';
import { type BuildingRange, buildingSteps, type Chunk } from '../../sim/city/buildings.ts';
import type { CarPlan } from '../../sim/city/cars.ts';
import { type GroundMeshes, groundSteps } from '../../sim/city/ground.ts';
import type { MeshData } from '../../sim/city/mesh.ts';
import type { PlaceFile } from '../../sim/place/shape.ts';
import { shutAt, type Sky, skyAt, sunAt } from '../../sim/world/sun.ts';
import { QUALITY, type Quality } from '../quality.ts';
import { Dome } from '../sky.ts';
import { FRAMES, type Pace, spread } from '../spread.ts';
import { Rain } from '../weather.ts';
import { Cutaway } from './cutaway.ts';
import type { Prop } from '../../sim/city/props.ts';
import { PropField, shadowReach } from './props.ts';
import { stationSigns } from '../../sim/city/stationMesh.ts';
import { Signs } from './signs.ts';
import { fewerCorners } from '../../core/poly.ts';
import { bridgeMaterial, buildingMaterial, createLight, footMaterial, groundMaterial, landTexture, type Light, OPEN, spillMaterial, WITHOUT, type Without } from './material.ts';

export interface City {
  /** How the city is lit from now on. `minute` is the minute of the day, for where the sun is. */
  setSky(sky: Sky, minute: number): void;
  /** How far it is night, from 0 to 1. */
  night(): number;
  /** From 0 to 1, how much of what runs on the mains shines: windows, lamps, signs and machines. */
  setPower(power: number): void;
  /** The lamp that the person carries: where it is, which way it shines, how far and how bright. Null when it is out. */
  setTorch(torch: Torch | null): void;
  /** How much is drawn just now. */
  level(): Quality;
  setQuality(quality: Quality): void;
  /** Call once for each frame, when the camera is where it will be, `dt` seconds after the last. Endless time settles what moves. */
  update(camera: THREE.PerspectiveCamera, focus: { x: number; z: number; y?: number }, dt: number): void;
  /** Somebody went into a building: from this height up it is not drawn, because the inside is. Null when nobody is in one. */
  enter(at: { building: number; from: number } | null): void;
  /** These buildings have their doors drawn apart, so that they can open. */
  setOpen(buildings: readonly number[]): void;
  /** Whether the person is on a platform: its roof is left out around them. */
  setOnPlatform(on: boolean): void;
  /** Parked cars that are somewhere else by now, and how often that has changed. */
  setAway(away: ReadonlySet<Prop>, version: number): void;
  /** Below the street there is nothing of the city. */
  setBuried(buried: boolean): void;
  /** What insides are lit and drawn with, as the city is. */
  readonly light: Light;
  /** The outline of the building that somebody is in. */
  readonly without: Without;
  readonly radius: number;
  /** How high a building is drawn now, in metres: more than any when it is whole. */
  topOf(building: number): number;
  /** Somebody climbs on this building at such a height, or with `Infinity` stands on its roof: it is not cut lower. */
  hold(building: number | null, to?: number): void;
  dispose(): void;
  /** The buildings of one chunk. */
  ranges(chunk: number): readonly BuildingRange[];
  /** `cut` is how many buildings are cut down, wholly or partly. */
  stats(): { chunks: number; chunksShown: number; cut: number };
}

/** A lamp in somebody's hand: `ahead` for one that throws a cone. */
export interface Torch {
  x: number;
  y: number;
  z: number;
  wx: number;
  wz: number;
  reach: number;
  bright: number;
  ahead: boolean;
}

const CHUNK = 200;
/** The haze closes this share of the way from where it begins to where buildings are left out, so none is seen to go. */
const CLOSED = 0.6;
/** A surface that faces a light of this strength shows its own colour. */
const FULL = Math.PI;
/** The sun is never drawn lower than this, or shadows would be endless. */
const LOWEST_SUN = (8 * Math.PI) / 180;
const SHADOW_MAP = 2048;
/** What three.js would make by itself, with half of its bytes: 16 bits are steps of 3 cm over the 1,800 m that the sun looks through, less than the shadows are held off by. */
function shadowMap(): THREE.WebGLRenderTarget {
  const map = new THREE.WebGLRenderTarget(SHADOW_MAP, SHADOW_MAP);
  const depth = new THREE.DepthTexture(SHADOW_MAP, SHADOW_MAP, THREE.UnsignedShortType);
  depth.format = THREE.DepthFormat;
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  map.depthTexture = depth;
  return map;
}
/** Metres around somebody on a platform in which its roof is not drawn. */
const ROOFLESS = 17;
/** What is around a basement. */
const EARTH = '#171310';
/** Metres from the person to a block from which on its balconies throw no shadows of their own: a tower has thousands of edges, and from there they are a few pixels. */
const TRIM_SHADOWS = 45;
/** A room by night with its lamps out: with the glow of the town outside, and once that is gone. */
const [UNLIT, BLACK] = [new THREE.Color(0.19, 0.19, 0.235), new THREE.Color(0.062, 0.07, 0.1)];

export async function buildCity(
  scene: THREE.Scene,
  place: PlaceFile,
  quality: Quality,
  onProgress: (done: number, total: number) => void,
  { seed = 1, pace = FRAMES, props = [], doors = [], cars }: { seed?: number; pace?: Pace; props?: readonly Prop[]; doors?: readonly Door[]; cars?: CarPlan } = {},
): Promise<City> {
  const { ground, chunks } = await spread(citySteps(place, seed, doors, cars), onProgress, pace);
  return new BuiltCity(scene, place, quality, ground, chunks, props, new Set(doors.flatMap((d) => (d.kind === 'open' ? [d.building] : []))));
}

/** The ground first, then the buildings, counted as one piece of work. */
function* citySteps(place: PlaceFile, seed: number, doors: readonly Door[], cars?: CarPlan): Steps<{ ground: GroundMeshes; chunks: Chunk[] }> {
  const total = place.ground.length + place.streets.length + place.buildings.length;
  const ground = yield* counted(groundSteps(place, cars), 0, total);
  const { chunks } = yield* counted(buildingSteps(place, CHUNK, seed, doors), total - place.buildings.length, total);
  yield { done: Math.max(1, total), total: Math.max(1, total) };
  return { ground, chunks };
}

function* counted<T>(steps: Steps<T>, before: number, total: number): Steps<T> {
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
    yield { done: before + next.value.done, total };
  }
}

export function geometryOf({ positions, normals, uvs, tiles, more, tints, facts, walls, indexes }: MeshData, isBuilding = false): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uvs', new THREE.BufferAttribute(uvs, 2));
  for (const [name, list] of Object.entries({ tiles, more, tints, facts, ...(isBuilding ? { walls } : {}) })) geometry.setAttribute(name, new THREE.BufferAttribute(list, 4));
  geometry.setIndex(new THREE.BufferAttribute(indexes, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Draws nothing with a material, so that its shader is made while the place opens and not in the middle of play. It has
 * normals like all that wear the material after it: three.js keeps the first shader, and one made without them does not
 * hold shadows off the surface that throws them.
 */
export function warmUp(material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  // Once is enough: its material keeps the shader.
  mesh.onAfterRender = () => void (mesh.visible = false);
  return mesh;
}

/** For each corner of a chunk, which building it belongs to. */
function numbersOf({ positions, indexes }: MeshData, ranges: readonly BuildingRange[]): Float32Array {
  const numbers = new Float32Array(positions.length / 3);
  for (const { building, firstIndex, indexCount } of ranges) {
    for (let i = firstIndex; i < firstIndex + indexCount; i++) numbers[indexes[i] as number] = building;
  }
  return numbers;
}

class BuiltCity implements City {
  private readonly group = new THREE.Group();
  private readonly walls: THREE.Material;
  /** The same with holes for doors that can open. */
  private readonly holed: THREE.Material;
  private readonly chunkOf = new Map<number, number>();
  private readonly chunks: { mesh: THREE.Mesh; trim: THREE.Mesh | null; flat: THREE.Mesh[]; ranges: BuildingRange[]; box: [number, number, number, number] }[];
  private readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  private readonly around = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  private readonly fog = new THREE.Fog(0xffffff, 1, 2);
  readonly light = createLight();
  readonly radius: number;
  private readonly open = { value: new Int32Array(OPEN).fill(-1) };
  private entered: number | null = null;
  private readonly place: PlaceFile;
  readonly without: Without = { corners: Array.from({ length: WITHOUT }, () => new THREE.Vector2()), count: { value: 0 }, from: { value: 0 } };
  private buried = false;
  private readonly toSun = new THREE.Vector3(0, 1, 0);
  private sky = skyAt(720, 'clear');
  private readonly before: Pick<THREE.Scene, 'fog' | 'background'>;
  private readonly scene: THREE.Scene;
  private readonly cutaway: Cutaway;
  private readonly field: PropField;
  private readonly onLook: THREE.Scene['onBeforeRender'] = (_renderer, _scene, camera) => this.field.look(camera);
  private readonly signs: Signs;
  private readonly dome = new Dome();
  private readonly rain = new Rain(this.without);
  private readonly person = new THREE.Vector3();
  private quality: Quality;

  constructor(scene: THREE.Scene, place: PlaceFile, quality: Quality, ground: GroundMeshes, chunks: Chunk[], props: readonly Prop[], open: ReadonlySet<number>) {
    this.scene = scene;
    this.quality = quality;
    this.radius = place.radius;
    this.place = place;
    this.addGround(place.radius, ground);

    this.cutaway = new Cutaway(place, chunks.flatMap((c) => c.ranges), open);
    const walls = (this.walls = buildingMaterial(place.radius, this.light, this.cutaway.texture, this.person));
    this.holed = buildingMaterial(place.radius, this.light, this.cutaway.texture, this.person, this.open);
    chunks.forEach((c, n) => c.ranges.forEach((r) => this.chunkOf.set(r.building, n)));
    const feet = footMaterial();
    const shine = spillMaterial(this.light);
    this.chunks = chunks.map(({ mesh, trim, trimOf, shade, spill, ranges }) => {
      const geometry = geometryOf(mesh, true);
      geometry.setAttribute('building', new THREE.BufferAttribute(numbersOf(mesh, ranges), 1));
      const built = this.add(geometry, walls);
      built.name = 'walls';
      built.castShadow = built.receiveShadow = true;
      let more: THREE.Mesh | null = null;
      if (trim.indexes.length > 0) {
        const edges = geometryOf(trim, true);
        edges.setAttribute('building', new THREE.BufferAttribute(trimOf, 1));
        more = this.add(edges, walls);
        more.name = 'trim';
        more.castShadow = more.receiveShadow = true;
      }
      const strips = ({ positions, dark, indexes }: Chunk['shade'], material: THREE.Material, order: number): THREE.Mesh[] => {
        if (indexes.length === 0) return [];
        const strip = new THREE.BufferGeometry();
        strip.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        strip.setAttribute('dark', new THREE.BufferAttribute(dark, 1));
        strip.setIndex(new THREE.BufferAttribute(indexes, 1));
        const laid = this.add(strip, material);
        laid.name = order < 0 ? 'foot' : 'spill';
        laid.renderOrder = order;
        return [laid];
      };
      const flat = [...strips(shade, feet, -1), ...strips(spill, shine, 1)];
      const box = ranges.reduce<[number, number, number, number]>(
        ([a, b, c, d], { box: [x0, z0, x1, z1] }) => [Math.min(a, x0), Math.min(b, z0), Math.max(c, x1), Math.max(d, z1)],
        [Infinity, Infinity, -Infinity, -Infinity],
      );
      return { mesh: built, trim: more, flat, ranges, box };
    });

    this.group.add(warmUp(this.holed));
    this.field = new PropField(props, place.radius, this.light, this.cutaway.texture);
    // The camera is where it will be only when the frame is drawn.
    scene.onBeforeRender = this.onLook;
    this.signs = new Signs([...chunks.flatMap((c) => c.signs), ...stationSigns(place)], place.radius, this.light, this.cutaway.texture);
    if (this.signs.mesh) this.group.add(this.signs.mesh);
    this.group.add(this.around, this.sun, this.sun.target, this.field.group, this.dome.mesh, this.rain.group);
    this.sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    this.sun.shadow.map = shadowMap();
    // Drawn once at any hour: a map that never was, as in a game that opens at night, takes the whole city out of the picture.
    this.sun.shadow.needsUpdate = true;
    this.before = { fog: scene.fog, background: scene.background };
    scene.fog = this.fog;
    scene.background = new THREE.Color();
    scene.add(this.group);
    this.setQuality(quality);
    this.setSky(this.sky, 720);
  }

  private add(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    return mesh;
  }

  /**
   * The flat layers are painted over each other in order and leave no depth behind, so they never flicker, however
   * far away. The water's outline goes first, into the stencil: the land is painted around it and the water within.
   */
  private addGround(radius: number, meshes: GroundMeshes): void {
    this.landMap = landTexture(meshes.land);
    const flat = (data: MeshData, order: number, inWater: 'draw' | 'skip' | 'any'): void => {
      if (data.indexes.length === 0) return;
      const material = groundMaterial(radius, this.light, meshes.land, this.landMap);
      material.depthWrite = false;
      if (inWater !== 'any') {
        material.stencilWrite = true;
        material.stencilRef = 1;
        material.stencilFunc = inWater === 'draw' ? THREE.EqualStencilFunc : THREE.NotEqualStencilFunc;
      }
      const mesh = this.add(geometryOf(data), material);
      mesh.name = 'ground';
      mesh.renderOrder = order;
      mesh.receiveShadow = true;
    };
    if (meshes.waterMask.indexes.length > 0) {
      const mask = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp });
      this.add(geometryOf(meshes.waterMask), mask).renderOrder = -5;
    }
    flat(meshes.ground, -4, 'skip');
    flat(meshes.water, -3, 'draw');
    flat(meshes.streets, -2, 'any');
    if (meshes.bridges.indexes.length > 0) {
      const decks = this.add(geometryOf(meshes.bridges), bridgeMaterial(radius, this.light, this.person, this.landMap, this.without, this.roofless));
      decks.castShadow = decks.receiveShadow = true;
    }
  }

  level(): Quality {
    return this.quality;
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    this.field.setQuality(quality);
    this.rain.setQuality(quality);
    this.shade();
  }

  /**
   * Shadows fade while the sun is low and are not worked out at all when it is down. The light itself keeps its
   * shadow, because taking it away would have every surface's shader made again in the middle of play.
   */
  private shade(): void {
    this.sun.castShadow = QUALITY[this.quality].shadows;
    const strong = Math.max(0, Math.min(1, (this.sunHigh - LOWEST_SUN) / LOWEST_SUN));
    this.sun.shadow.intensity = strong;
    this.sun.shadow.autoUpdate = strong > 0;
  }

  enter(at: { building: number; from: number } | null): void {
    if (at) this.cutaway.enter(at.building, at.from);
    else if (this.entered !== null) this.cutaway.enter(this.entered, null);
    this.entered = at?.building ?? null;
    const ring = at ? fewerCorners(this.place.buildings[at.building]?.rings[0] ?? [], WITHOUT) : [];
    this.without.count.value = ring.length / 2;
    this.without.from.value = (at?.from ?? 0) - 0.2;
    for (let i = 0; i < ring.length; i += 2) this.without.corners[i / 2]?.set(ring[i] as number, ring[i + 1] as number);
  }

  setOpen(buildings: readonly number[]): void {
    this.open.value.fill(-1);
    this.open.value.set(buildings.slice(0, OPEN));
    const open = new Set(buildings.map((b) => this.chunkOf.get(b)));
    this.chunks.forEach((c, n) => (c.mesh.material = open.has(n) ? this.holed : this.walls));
  }

  private readonly roofless = { value: 0 };
  setAway(away: ReadonlySet<Prop>, version: number): void {
    this.field.setAway(away, version);
  }

  setOnPlatform(on: boolean): void {
    this.roofless.value = on ? ROOFLESS : 0;
  }

  setBuried(buried: boolean): void {
    this.buried = buried;
    this.group.visible = !buried;
    if (buried) (this.scene.background as THREE.Color).set(EARTH);
    else this.setSky(this.sky, this.minute);
  }

  night(): number {
    return this.light.uNight.value;
  }

  private sunHigh = 1;
  private minute = 720;
  private landMap!: THREE.DataTexture;

  setSky(sky: Sky, minute: number): void {
    this.sky = sky;
    this.minute = minute;
    const colour = (to: THREE.Color, [r, g, b]: Sky['sun']): THREE.Color => to.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    colour(this.sun.color, sky.sun);
    this.sun.intensity = sky.sunStrength * FULL;
    colour(this.around.color, sky.sky);
    colour(this.around.groundColor, sky.ground);
    this.around.intensity = sky.ambient * FULL;
    colour(this.fog.color, sky.fog);
    if (!this.buried) colour(this.scene.background as THREE.Color, sky.fog);
    // The sun goes in small steps, or the edges of all shadows would creep all the time.
    const { azimuth, elevation } = sunAt(Math.round(minute * 2) / 2);
    // While the sun is down its place is taken by the moon, across the sky from it.
    const high = Math.max(LOWEST_SUN, Math.abs(elevation));
    const way = elevation < 0 ? -1 : 1;
    this.toSun.set(Math.sin(azimuth) * Math.cos(high) * way, Math.sin(high), -Math.cos(azimuth) * Math.cos(high) * way);
    this.sunHigh = elevation;
    this.light.uLit.value = sky.windowsLit;
    this.light.uNight.value = Math.max(0, Math.min(1, (0.2 - elevation) / 0.24));
    this.light.uShut.value = shutAt(minute);
    this.light.uWet.value = sky.wet;
    // Only the sun does this: the moon is too faint.
    this.light.uToSun.value.copy(this.toSun);
    const beam = elevation > 0 ? sky.sunStrength * Math.min(1, elevation / 0.2) * 0.42 : 0;
    colour(this.light.uBeam.value, sky.sun).multiplyScalar(beam);
    this.lightRooms(sky);
    this.field.setNight(this.light.uNight.value);
    this.dome.setSky(sky, this.toSun, this.light.uNight.value);
    this.rain.setRain(sky.rain, sky.fog);
    if (this.buried) this.rain.group.visible = false;
    this.shade();
  }

  /** Rooms are as bright as the sky by day, a little less, and dim and warm by lamps at night. Which of them burn is each floor's own. */
  private lightRooms(sky: Sky): void {
    const day = Math.min(1, sky.ambient + sky.sunStrength * 0.35);
    const [r, g, b] = sky.sky;
    const night = this.light.uNight.value;
    this.light.uDay.value.setRGB(((r / 255) * 0.35 + 0.6) * day, ((g / 255) * 0.35 + 0.58) * day, ((b / 255) * 0.35 + 0.54) * day);
    this.light.uIndoor.value.copy(this.light.uDay.value).lerp(this.light.uLamps.value, night);
  }

  setPower(power: number): void {
    this.light.uPower.value = power;
    this.light.uDark.value.copy(BLACK).lerp(UNLIT, power);
  }

  setTorch(torch: Torch | null): void {
    this.light.uTorch.value.set(torch?.x ?? 0, torch?.y ?? 0, torch?.z ?? 0, torch?.bright ?? 0);
    if (torch) this.light.uTorchTo.value.set(torch.wx, torch.wz, torch.reach, torch.ahead ? 1 : 0);
  }

  update(camera: THREE.PerspectiveCamera, { x, z, y = 0 }: { x: number; z: number; y?: number }, dt: number): void {
    this.person.set(x, y + 1, z);
    const { x: ex, y: ey, z: ez } = camera.position;
    this.cutaway.update({ x: ex, y: ey, z: ez, near: camera.near }, { x, z, y }, dt);
    const played = Number.isFinite(dt) ? dt : 0;
    this.light.uTime.value = (this.light.uTime.value + played) % 3600;
    this.dome.update(camera, played);
    this.rain.update(camera, x, z, played);
    const { draw, fog, trim: near } = QUALITY[this.quality];
    const away = Math.hypot(camera.position.x - x, camera.position.y, camera.position.z - z);
    // The haze of the level, or that of the weather where it is nearer.
    this.fog.near = Math.min(fog + away, this.sky.fogStart * 0.6 + away * 0.65);
    this.fog.far = Math.min(this.fog.near + (draw - fog) * CLOSED + away * 0.5, away * 1.1 + this.sky.fogEnd * 0.6);
    for (const { mesh, trim, flat, box } of this.chunks) {
      const off = Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - z, 0, z - box[3]));
      mesh.visible = off < draw + away;
      for (const strip of flat) strip.visible = off < near * 1.5 && away < near * 1.5;
      if (!trim) continue;
      trim.visible = off < near - away * 0.4 && away < near * 0.85;
      trim.castShadow = off < TRIM_SHADOWS;
    }
    this.field.update(x, z, away);
    this.signs.update(x, z, away);
    this.placeSun(x, z, away);
  }

  /** The shadows cover what is looked at closely. Further out they cover more, and are coarser. */
  private placeSun(x: number, z: number, away: number): void {
    const half = shadowReach(away);
    const { shadow } = this.sun;
    const box = shadow.camera;
    // A little at a time, or the edges of shadows would crawl with every step and zoom.
    const size = 2 ** (Math.ceil(Math.log2(half) * 2) / 2);
    if (box.right !== size) {
      box.left = box.bottom = -size;
      box.right = box.top = size;
      box.near = 1;
      box.far = 1800;
      box.updateProjectionMatrix();
      shadow.normalBias = (size / SHADOW_MAP) * 3;
    }
    const grid = size / 8;
    const [sx, sz] = [Math.round(x / grid) * grid, Math.round(z / grid) * grid];
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx, 0, sz).addScaledVector(this.toSun, 1000);
  }

  readonly hold = (building: number | null, to?: number): void => this.cutaway.hold(building, to);
  readonly topOf = (building: number): number => this.cutaway.levelOf(building);

  ranges(chunk: number): readonly BuildingRange[] {
    return this.chunks[chunk]?.ranges ?? [];
  }

  stats(): { chunks: number; chunksShown: number; cut: number } {
    return { cut: this.cutaway.cut, chunks: this.chunks.length, chunksShown: this.chunks.filter((c) => c.mesh.visible).length };
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.scene.fog = this.before.fog;
    if (this.scene.onBeforeRender === this.onLook) this.scene.onBeforeRender = () => undefined;
    this.scene.background = this.before.background;
    const things = new Set<{ dispose(): void }>([this.sun, this.cutaway, this.walls, this.holed, this.landMap, this.field, this.signs, this.rain]);
    for (const child of this.group.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      things.add(child.geometry as THREE.BufferGeometry);
      things.add(child.material as THREE.Material);
    }
    for (const thing of things) thing.dispose();
    this.group.clear();
  }
}
