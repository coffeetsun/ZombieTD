import * as THREE from 'three';
import type { Steps } from '../../core/steps.ts';
import { type BuildingRange, buildingSteps, type Chunk } from '../../sim/city/buildings.ts';
import { type GroundMeshes, groundSteps } from '../../sim/city/ground.ts';
import type { MeshData } from '../../sim/city/mesh.ts';
import type { PlaceFile } from '../../sim/place/shape.ts';
import { QUALITY, type Quality } from '../quality.ts';
import { FRAMES, type Pace, spread } from '../spread.ts';
import { Cutaway } from './cutaway.ts';
import { bridgeMaterial, buildingMaterial, cityMaterial, SKY } from './material.ts';

export interface City {
  setQuality(quality: Quality): void;
  /** Call once for each frame, when the camera is where it will be, `dt` seconds after the last. Endless time settles what moves. */
  update(camera: THREE.PerspectiveCamera, focus: { x: number; z: number }, dt: number): void;
  dispose(): void;
  /** The buildings of one chunk. */
  ranges(chunk: number): readonly BuildingRange[];
  /** `cut` is how many buildings are cut down, wholly or partly. */
  stats(): { chunks: number; chunksShown: number; cut: number };
}

const CHUNK = 200;
/** The haze closes this share of the way from where it begins to where buildings are left out, so none is seen to go. */
const CLOSED = 0.6;
/** Toward the sun in the middle of the morning. */
const SUN = new THREE.Vector3(0.55, 0.72, 0.42).normalize();
const SHADOW_MAP = 2048;

export async function buildCity(
  scene: THREE.Scene,
  place: PlaceFile,
  quality: Quality,
  onProgress: (done: number, total: number) => void,
  pace: Pace = FRAMES,
): Promise<City> {
  const { ground, chunks } = await spread(citySteps(place), onProgress, pace);
  return new BuiltCity(scene, place, quality, ground, chunks);
}

/** The ground first, then the buildings, counted as one piece of work. */
function* citySteps(place: PlaceFile): Steps<{ ground: GroundMeshes; chunks: Chunk[] }> {
  const total = place.ground.length + place.streets.length + place.buildings.length;
  const ground = yield* counted(groundSteps(place), 0, total);
  const { chunks } = yield* counted(buildingSteps(place, CHUNK), total - place.buildings.length, total);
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

function geometryOf({ positions, normals, colours, indexes }: MeshData): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3, true));
  geometry.setIndex(new THREE.BufferAttribute(indexes, 1));
  geometry.computeBoundingSphere();
  return geometry;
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
  private readonly chunks: { mesh: THREE.Mesh; ranges: BuildingRange[]; box: [number, number, number, number] }[];
  private readonly sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  private readonly fog = new THREE.Fog(SKY, 1, 2);
  private readonly before: Pick<THREE.Scene, 'fog' | 'background'>;
  private readonly scene: THREE.Scene;
  private readonly cutaway: Cutaway;
  private readonly person = new THREE.Vector3();
  private quality: Quality;

  constructor(scene: THREE.Scene, place: PlaceFile, quality: Quality, ground: GroundMeshes, chunks: Chunk[]) {
    this.scene = scene;
    this.quality = quality;
    this.addGround(place.radius, ground);

    this.cutaway = new Cutaway(place, chunks.flatMap((c) => c.ranges));
    const walls = buildingMaterial(place.radius, this.cutaway.texture);
    this.chunks = chunks.map(({ mesh, facts, ranges }) => {
      const geometry = geometryOf(mesh);
      geometry.setAttribute('facts', new THREE.BufferAttribute(facts, 3));
      geometry.setAttribute('building', new THREE.BufferAttribute(numbersOf(mesh, ranges), 1));
      const built = this.add(geometry, walls);
      built.castShadow = built.receiveShadow = true;
      const box = ranges.reduce<[number, number, number, number]>(
        ([a, b, c, d], { box: [x0, z0, x1, z1] }) => [Math.min(a, x0), Math.min(b, z0), Math.max(c, x1), Math.max(d, z1)],
        [Infinity, Infinity, -Infinity, -Infinity],
      );
      return { mesh: built, ranges, box };
    });

    this.group.add(new THREE.HemisphereLight(0xdfeaf2, 0x8a8276, 1.7), this.sun, this.sun.target);
    this.sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    this.before = { fog: scene.fog, background: scene.background };
    scene.fog = this.fog;
    scene.background = new THREE.Color(SKY);
    scene.add(this.group);
    this.setQuality(quality);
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
    const flat = (data: MeshData, order: number, inWater: 'draw' | 'skip' | 'any'): void => {
      if (data.indexes.length === 0) return;
      const material = cityMaterial(radius);
      material.depthWrite = false;
      if (inWater !== 'any') {
        material.stencilWrite = true;
        material.stencilRef = 1;
        material.stencilFunc = inWater === 'draw' ? THREE.EqualStencilFunc : THREE.NotEqualStencilFunc;
      }
      const mesh = this.add(geometryOf(data), material);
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
      const decks = this.add(geometryOf(meshes.bridges), bridgeMaterial(radius, this.person));
      decks.castShadow = decks.receiveShadow = true;
    }
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    this.sun.castShadow = QUALITY[quality].shadows;
  }

  update(camera: THREE.PerspectiveCamera, { x, z }: { x: number; z: number }, dt: number): void {
    this.person.set(x, 1, z);
    this.cutaway.update(camera.position, { x, z }, dt);
    const { draw, fog } = QUALITY[this.quality];
    const away = Math.hypot(camera.position.x - x, camera.position.y, camera.position.z - z);
    this.fog.near = fog + away;
    this.fog.far = this.fog.near + (draw - fog) * CLOSED + away * 0.5;
    for (const { mesh, box } of this.chunks) {
      const off = Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - z, 0, z - box[3]));
      mesh.visible = off < draw + away;
    }
    this.placeSun(x, z, away);
  }

  /** The shadows cover what is looked at closely. Further out they cover more, and are coarser. */
  private placeSun(x: number, z: number, away: number): void {
    const half = Math.min(700, Math.max(45, away * 1.6));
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
    this.sun.position.set(sx, 0, sz).addScaledVector(SUN, 1000);
  }

  ranges(chunk: number): readonly BuildingRange[] {
    return this.chunks[chunk]?.ranges ?? [];
  }

  stats(): { chunks: number; chunksShown: number; cut: number } {
    return { cut: this.cutaway.cut, chunks: this.chunks.length, chunksShown: this.chunks.filter((c) => c.mesh.visible).length };
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.scene.fog = this.before.fog;
    this.scene.background = this.before.background;
    const things = new Set<{ dispose(): void }>([this.sun, this.cutaway]);
    for (const child of this.group.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      things.add(child.geometry as THREE.BufferGeometry);
      things.add(child.material as THREE.Material);
    }
    for (const thing of things) thing.dispose();
    this.group.clear();
  }
}
