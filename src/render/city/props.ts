import * as THREE from 'three';
import { modelsOf } from '../../art/props/models.ts';
import { CAR_COLOURS, hasLights, PROP_KINDS, type PropKind, TREE_SHAPES } from '../../content/props.ts';
import { type Colour, colourOf } from '../../core/colour.ts';
import type { Prop } from '../../sim/city/props.ts';
import type { MeshData } from '../../sim/city/mesh.ts';
import type { Quality } from '../quality.ts';
import type { Light } from './material.ts';
import { poolMaterial, propMaterial } from './material.ts';

/** How far each kind is drawn, in metres past the person, and how many of each of its models at most. */
interface Reach {
  far: number;
  most: number;
  /** It is still drawn when the camera is far away, because it changes what the place looks like from above. */
  above: boolean;
  shadow: boolean;
}
const small = (far: number, most: number): Reach => ({ far, most, above: false, shadow: false });
const REACH: Record<PropKind, Reach> = {
  tree: { far: 420, most: 220, above: true, shadow: true },
  car: { far: 320, most: 90, above: true, shadow: true },
  bush: { far: 110, most: 320, above: false, shadow: true },
  lamp: { far: 260, most: 220, above: false, shadow: true },
  tank: { far: 380, most: 110, above: true, shadow: true },
  busStop: { far: 160, most: 20, above: false, shadow: true },
  acUnit: small(150, 320),
  vent: small(110, 200),
  bin: small(80, 60),
  bench: small(90, 60),
  bicycle: small(80, 100),
  hydrant: small(70, 40),
  bollard: small(70, 60),
  vending: { far: 130, most: 60, above: false, shadow: true },
  railing: small(170, 420),
  plant: { far: 380, most: 160, above: true, shadow: true },
  skylight: { far: 300, most: 120, above: true, shadow: false },
  duct: small(200, 90),
  hatch: small(150, 40),
  flowers: small(90, 260),
  swing: { far: 130, most: 12, above: false, shadow: true },
  slide: { far: 130, most: 12, above: false, shadow: true },
  climber: { far: 180, most: 12, above: false, shadow: true },
  seesaw: small(90, 12),
  spring: small(70, 16),
  bars: small(110, 12),
  stepper: small(80, 16),
  table: small(100, 40),
  parkLamp: { far: 170, most: 90, above: false, shadow: true },
  goal: { far: 200, most: 12, above: false, shadow: false },
  hoop: { far: 160, most: 12, above: false, shadow: true },
  net: small(130, 8),
  fountain: { far: 170, most: 8, above: false, shadow: true },
  statue: { far: 160, most: 16, above: false, shadow: true },
  grave: small(90, 200),
  hedge: { far: 170, most: 260, above: false, shadow: true },
  stoneWall: { far: 150, most: 200, above: false, shadow: true },
  tap: small(60, 12),
  taxi: { far: 320, most: 24, above: true, shadow: true },
  taxiSign: small(120, 12),
  barrier: { far: 160, most: 10, above: false, shadow: true },
  booth: { far: 160, most: 10, above: false, shadow: true },
  parasol: { far: 260, most: 40, above: true, shadow: true },
  lounger: { far: 160, most: 60, above: true, shadow: false },
  carport: { far: 220, most: 40, above: true, shadow: true },
};
/** The share of those distances and counts at each level. */
const SHARE: Record<Quality, number> = { high: 1, medium: 0.55, low: 0.3 };
/** The things around the person are chosen again when they, or the camera's distance, have moved this far. */
const MOVED = 12;
/** How many parked cars throw light before them. */
const HEADLIGHTS = 40;
/** Metres from the person to the sides of what the sun's shadows are drawn for, with the camera so far away. */
export const shadowReach = (away: number): number => Math.min(700, Math.max(45, away * 1.6));
/** How much further its corners are, and metres that a shadow reaches in from outside, with the way gone since things were chosen. */
const [CORNER, LONG_SHADOW] = [1.45, 34];
/** Above this, in metres from camera to person, only what shows from above is drawn. */
const ABOVE = 170;
/** From further than this trees and cars are a few pixels, and fewer of them are drawn. */
const DOTS = 330;
/** And from further than this their shadows are not missed. */
const SHADOWS = 110;

const GREENS: readonly Colour[] = [[255, 255, 255], [236, 244, 214], [220, 232, 226], [255, 238, 206], [206, 222, 200]];
const MACHINES: readonly Colour[] = [[206, 84, 76], [236, 236, 232], [92, 122, 178]];
const FRAMES: readonly Colour[] = [[200, 80, 72], [96, 130, 170], [230, 226, 214], [90, 92, 98], [120, 156, 128]];

const TAXI: Colour = [232, 196, 104];
export const paintOf = ({ kind, variant, x, z }: Pick<Prop, 'kind' | 'variant' | 'x' | 'z'>): Colour => {
  if (kind === 'taxi') return TAXI;
  if (kind === 'car') return colourOf(CAR_COLOURS[Math.floor(variant / 6) % CAR_COLOURS.length] as string);
  const pick = (list: readonly Colour[]): Colour => list[variant % list.length] as Colour;
  if (kind === 'tree' || kind === 'bush') return GREENS[Math.abs(Math.round(x * 7 + z * 13)) % GREENS.length] as Colour;
  return kind === 'vending' ? pick(MACHINES) : kind === 'bicycle' ? pick(FRAMES) : [255, 255, 255];
};

/** Trees come in two sizes, and no two are quite as tall. */
const scaleOf = ({ kind, variant, x, z }: Prop): number => {
  if (kind !== 'tree' && kind !== 'bush') return 1;
  const own = 0.9 + ((Math.abs(Math.round(x * 31 + z * 17)) % 100) / 100) * 0.28;
  return kind === 'bush' ? own : own * (variant >= TREE_SHAPES.length ? 0.82 : 1.22);
};

interface Model {
  kind: PropKind;
  mesh: THREE.InstancedMesh;
  paint: THREE.InstancedBufferAttribute;
  building: THREE.InstancedBufferAttribute;
  props: Prop[];
  /** A ball that holds the model whichever way it stands: how high its middle is, and how large it is, in metres. */
  ball: { y: number; r: number };
  /** Those that are drawn, the nearest first only when there are too many. */
  shown: readonly Prop[];
}

/** Everything that stands in the streets and on roofs. Each model is drawn once for all of its kind that are near. */
export class PropField {
  readonly group = new THREE.Group();
  private readonly models: Model[] = [];
  private readonly pools: THREE.InstancedMesh | null = null;
  private readonly lamps: Prop[];
  /** Parked cars with their lights on. */
  private readonly lit: Prop[];
  private readonly things: { dispose(): void }[] = [];
  private at = { x: Infinity, z: Infinity, away: 0 };
  private quality: Quality = 'high';

  constructor(props: readonly Prop[], radius: number, light: Light, levels: THREE.DataTexture) {
    const material = propMaterial(radius, light, levels);
    this.things.push(material);
    for (const kind of PROP_KINDS) {
      const own = props.filter((p) => p.kind === kind);
      if (own.length === 0) continue;
      const shapes = modelsOf(kind);
      shapes.forEach((data, which) => {
        const mine = own.filter((p) => p.variant % shapes.length === which);
        if (mine.length > 0) this.models.push(this.model(kind, data, mine, material));
      });
    }
    this.lamps = props.filter((p) => p.kind === 'lamp' || p.kind === 'parkLamp');
    this.lit = props.filter((p) => (p.kind === 'car' || p.kind === 'taxi') && hasLights(p));
    if (this.lamps.length + this.lit.length > 0) {
      const disc = new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2);
      const glow = poolMaterial(light);
      this.pools = new THREE.InstancedMesh(disc, glow, Math.min(this.lamps.length, REACH.lamp.most) + Math.min(this.lit.length, HEADLIGHTS));
      this.pools.frustumCulled = false;
      this.pools.renderOrder = 1;
      this.things.push(disc, glow, this.pools);
      this.group.add(this.pools);
    }
  }

  private model(kind: PropKind, data: MeshData, props: Prop[], material: THREE.Material): Model {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    geometry.setAttribute('uvs', new THREE.BufferAttribute(data.uvs, 2));
    for (const name of ['tiles', 'more', 'tints', 'facts'] as const) geometry.setAttribute(name, new THREE.BufferAttribute(data[name], 4));
    geometry.setIndex(new THREE.BufferAttribute(data.indexes, 1));
    const count = Math.min(props.length, REACH[kind].most);
    const paint = new THREE.InstancedBufferAttribute(new Uint8Array(count * 4), 4);
    const building = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    geometry.setAttribute('paint', paint);
    geometry.setAttribute('standsOn', building);
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = kind;
    // Those chosen are always around the person.
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = REACH[kind].shadow;
    if (kind === 'tree' || kind === 'bush') mesh.customDepthMaterial = this.leafShadow(material);
    this.things.push(geometry, mesh);
    this.group.add(mesh);
    return { kind, mesh, paint, building, props, ball: ballOf(data.positions), shown: [] };
  }

  /**
   * Each kind of thing is a call of its own, and from high up or in a large hall most of what is around the person is beside
   * the picture: a kind that has nothing in it is left out. What throws a shadow stays, because that may fall into it.
   */
  look(camera: THREE.Camera): void {
    this.seen.setFromProjectionMatrix(this.lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const { mesh, shown, ball } of this.models) mesh.visible = (mesh.castShadow && this.quality === 'high' && shown.length > 0) || shown.some((p) => this.isSeen(p, ball));
  }
  private readonly seen = new THREE.Frustum();
  private readonly lens = new THREE.Matrix4();
  private readonly one = new THREE.Sphere();
  private isSeen(p: Prop, ball: Model['ball']): boolean {
    const scale = scaleOf(p);
    this.one.center.set(p.x, p.y + ball.y * scale, p.z);
    this.one.radius = ball.r * scale;
    return this.seen.intersectsSphere(this.one);
  }

  private leaves: THREE.Material | null = null;

  /** Leaves throw the shadow of leaves, and not of cards. */
  private leafShadow(material: THREE.Material): THREE.Material {
    if (this.leaves) return this.leaves;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    depth.onBeforeCompile = (shader) => {
      const own = material.userData as { tiles?: THREE.Texture };
      shader.uniforms.uTiles = { value: own.tiles };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 tiles;\nattribute vec4 more;\nattribute vec2 uvs;\nvarying vec3 vPick;\nflat varying float vCut;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPick = vec3(uvs, tiles.x);\nvCut = more.z;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray uTiles;\nvarying vec3 vPick;\nflat varying float vCut;')
        .replace('#include <map_fragment>', '#include <map_fragment>\nif (vCut > 5.5 && texture(uTiles, vec3(vPick.xy, floor(vPick.z + 0.5))).a < 0.4) discard;');
    };
    this.leaves = depth;
    this.things.push(depth);
    return depth;
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    this.at.x = Infinity;
  }

  /** Cars that are not where they were parked: whoever drives them away draws them. */
  private away: ReadonlySet<Prop> = new Set();
  private awayAt = -1;
  setAway(away: ReadonlySet<Prop>, version: number): void {
    if (this.awayAt === version) return;
    this.awayAt = version;
    // The set may be the same one with others in it.
    this.away = new Set(away);
    this.at.x = Infinity;
  }

  /** Chooses what is drawn again when the person has gone some way. */
  update(x: number, z: number, away: number): void {
    if (Math.hypot(x - this.at.x, z - this.at.z) < MOVED && Math.abs(away - this.at.away) < 6 + this.at.away * 0.15) return;
    this.at = { x, z, away };
    const share = SHARE[this.quality] * (away > DOTS ? 0.45 : 1);
    const matrix = new THREE.Matrix4();
    const place = (p: Prop, scale: number, y = p.y): THREE.Matrix4 => {
      const [c, s] = [Math.cos(p.turn) * scale, Math.sin(p.turn) * scale];
      return matrix.set(c, 0, -s, p.x, 0, scale, 0, y, s, 0, c, p.z, 0, 0, 0, 1);
    };
    for (const model of this.models) {
      const { kind, mesh, paint, building, props } = model;
      const { far, most, above } = REACH[kind];
      const there = (kind === 'car' || kind === 'taxi') && this.away.size > 0 ? props.filter((p) => !this.away.has(p)) : props;
      const shown = above || away < ABOVE ? near(there, x, z, far * share + away * (above ? 1 : 0.4), Math.min(mesh.instanceMatrix.count, Math.ceil(most * share))) : [];
      model.shown = shown;
      mesh.visible = shown.length > 0;
      mesh.count = shown.length;
      mesh.castShadow = REACH[kind].shadow && away < SHADOWS;
      // The sun's light covers what is near: what stands outside it comes last, and is left out when shadows are drawn.
      const cast = shadowReach(away) * CORNER + LONG_SHADOW;
      const inside = shown.filter((p) => Math.hypot(p.x - x, p.z - z) < cast);
      if (mesh.castShadow && inside.length < shown.length) {
        const those = new Set(inside);
        shown.splice(0, shown.length, ...inside, ...shown.filter((p) => !those.has(p)));
      }
      mesh.onBeforeShadow = () => void (mesh.count = inside.length);
      mesh.onAfterShadow = () => void (mesh.count = shown.length);
      shown.forEach((p, i) => {
        mesh.setMatrixAt(i, place(p, scaleOf(p)));
        paint.setXYZW(i, ...paintOf(p), (kind === 'car' || kind === 'taxi') && hasLights(p) ? 255 : 0);
        building.setX(i, p.over !== undefined ? -2 - p.over : (p.building ?? -1));
      });
      for (const attribute of [mesh.instanceMatrix, paint, building]) attribute.needsUpdate = true;
    }
    if (this.pools) {
      const lit = near(this.lamps, x, z, 200 + away, Math.min(this.lamps.length, REACH.lamp.most));
      const cars = near(this.away.size > 0 ? this.lit.filter((p) => !this.away.has(p)) : this.lit, x, z, 120 + away, Math.min(this.lit.length, HEADLIGHTS));
      lit.forEach((p, i) => {
        const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
        // The lamps of a park shine all round, and less far.
        if (p.kind === 'parkLamp') this.pools?.setMatrixAt(i, matrix.makeScale(0.62, 1, 0.62).setPosition(p.x, 0.05, p.z));
        else this.pools?.setMatrixAt(i, matrix.makeTranslation(p.x + c * 1.5, 0.05, p.z + s * 1.5));
      });
      // In front of a car the light is longer than wide.
      cars.forEach((p, i) => {
        const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
        this.pools?.setMatrixAt(lit.length + i, matrix.set(c * 0.55, 0, -s * 0.24, p.x + c * 4.6, 0, 1, 0, 0.06, s * 0.55, 0, c * 0.24, p.z + s * 4.6, 0, 0, 0, 1));
      });
      this.pools.count = lit.length + cars.length;
      this.pools.instanceMatrix.needsUpdate = true;
    }
  }

  setNight(night: number): void {
    if (this.pools) this.pools.visible = night > 0.02;
  }

  dispose(): void {
    for (const thing of this.things) thing.dispose();
  }
}

function ballOf(positions: ArrayLike<number>): Model['ball'] {
  let [low, high, wide] = [Infinity, -Infinity, 0];
  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = [positions[i] as number, positions[i + 1] as number, positions[i + 2] as number];
    [low, high, wide] = [Math.min(low, y), Math.max(high, y), Math.max(wide, Math.hypot(x, z))];
  }
  return { y: (low + high) / 2, r: Math.hypot((high - low) / 2, wide) };
}

/** The nearest things within reach, at most so many. */
function near(props: readonly Prop[], x: number, z: number, reach: number, most: number): Prop[] {
  const inReach = props.filter((p) => Math.abs(p.x - x) < reach && Math.abs(p.z - z) < reach && Math.hypot(p.x - x, p.z - z) < reach);
  if (inReach.length <= most) return inReach;
  const off = new Map(inReach.map((p) => [p, (p.x - x) ** 2 + (p.z - z) ** 2]));
  return inReach.sort((a, b) => (off.get(a) as number) - (off.get(b) as number)).slice(0, most);
}
