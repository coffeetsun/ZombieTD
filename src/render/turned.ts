import * as THREE from 'three';
import { FIGURE, LIE, REACHES, REEL, STANDS, turnedInks, WALKS, WIND } from '../art/person/turned.ts';
import { drawMarks, MARK_CELLS, MARK_INKS } from '../art/person/marks.ts';
import type { Colour } from '../core/colour.ts';
import { createRng } from '../core/rng.ts';
import type { Body } from '../sim/zombie/body.ts';
import { Figures, Inks } from './figures.ts';
import { rowFor, TALL } from './person.ts';
import type { Torch } from './city/build.ts';
import type { Quality } from './quality.ts';

/** What of one of them their drawing needs. */
export type Drawn = Pick<Body, 'seen' | 'who' | 'origin' | 'hx' | 'hz' | 'speed' | 'state' | 'reaches' | 'act' | 'taken' | 'tough'>;
/** One of the turned where they are drawn this frame. */
export interface Placed {
  body: Drawn;
  /** How far they are down on the ground, from 0 to 1, the way from their feet to their head, and whether they lie on their back. */
  down?: { by: number; hx: number; hz: number; up: boolean } | null;
  /** They lie there for good. */
  dead?: boolean;
  x: number;
  /** Where their feet are. */
  y: number;
  z: number;
  /** In a room: they stand in its light. */
  indoors: boolean;
  /** Behind a roof or a wall that is not cut: only what looks out of a door of it is seen, so others come first. */
  hidden: boolean;
  /** What is over their head: that they have noticed somebody, or heard something. */
  mark: 'noticed' | 'heard' | null;
  /** Seconds since that began. */
  marked: number;
}

/** So many are drawn at each level, and so many figures there is room for. */
export const DRAWN: Readonly<Record<Quality, number>> = { high: 150, medium: 80, low: 40 };
const FIGURES: Readonly<Record<Quality, number>> = { high: 32, medium: 24, low: 18 };
/** As many bodies as there ever are have colours, and the dead. */
const BODIES = 704;
/** Cells of figures that are drawn in one frame: a third of a millisecond each. */
const CELLS = 5;
const MARKS = 40;
/** Drawings of a walk for each metre that they go, and seconds of one blow. */
const [STRIDE, BLOW] = [4.4, 0.62];
/** Metres that whoever is behind a wall counts as further away, and who lies there for good. */
const [BEHIND, DEAD_FAR] = [40, 14];
/** The share of what one takes from which on a heavier mark shows; any hit shows at once. */
const HEAVY_SHOWS = 0.45;
/** Seconds that a struck body flinches visually after a blow lands. */
export const FLINCH = 0.22;

/** How visibly marked a body is from blows: 0 untouched, 1 struck, 2 badly beaten or dead. */
export const struckLevel = (taken: number, tough: number, dead = false): number => (dead || taken >= HEAVY_SHOWS * tough ? 2 : taken > 0 ? 1 : 0);

/** Which of them are drawn: the nearest of those on the screen. By their place in the list, the nearest first. `seen` turns the world into the screen. */
export function nearestSeen(list: readonly Placed[], person: { x: number; y: number; z: number }, seen: THREE.Matrix4, most: number): number[] {
  const e = seen.elements as unknown as number[];
  const at = (i: number, x: number, y: number, z: number): number => (e[i] as number) * x + (e[i + 4] as number) * y + (e[i + 8] as number) * z + (e[i + 12] as number);
  const out: { i: number; far: number }[] = [];
  for (const [i, { x, y, z, hidden, dead }] of list.entries()) {
    const w = at(3, x, y + TALL / 2, z);
    // Somebody is as wide as this on the screen, at that distance.
    const wide = w + 1.6;
    if (w < 0.5 || Math.abs(at(0, x, y + TALL / 2, z)) > wide || Math.abs(at(1, x, y + TALL / 2, z)) > wide + 1) continue;
    out.push({ i, far: Math.hypot(x - person.x, y - person.y, z - person.z) + (hidden ? BEHIND : 0) + (dead ? DEAD_FAR : 0) });
  }
  return out.sort((a, b) => a.far - b.far).slice(0, most).map((o) => o.i);
}

/** How one of them is moving, eased: the rules move them ten times a second. */
interface Going {
  hx: number;
  hz: number;
  /** Metres a second. */
  fast: number;
  /** Metres that they have gone, for their steps. */
  gone: number;
  /** Last seen harm taken, and seconds left of the hit flinch. */
  taken: number;
  flinch: number;
}

/** Which column of a figure to show. */
export function turnedCol({ reaches, state, origin, act }: Pick<Body, 'reaches' | 'state' | 'origin'> & Partial<Pick<Body, 'act'>>, { fast, gone, flinch = 0 }: Pick<Going, 'fast' | 'gone'> & { flinch?: number }, time: number): number {
  if (act?.is === 'winds') return WIND;
  if (act?.is === 'staggers' || act?.is === 'falls' || act?.is === 'rises' || flinch > FLINCH * 0.45) return REEL;
  if (act?.is === 'lies') return LIE;
  if (reaches || state === 'beating') return STANDS + WALKS + (Math.floor(time / BLOW + (origin.nth % 7) * 0.29) % REACHES);
  return fast < 0.09 ? 0 : STANDS + (Math.floor(gone * STRIDE + (origin.nth % 4)) % WALKS);
}

/** Everybody who turned and is near, as one mesh, the shade under their feet as another. */
export class TurnedView {
  private readonly scene: THREE.Scene;
  private readonly group = new THREE.Group();
  private readonly figures: Figures;
  private readonly inks: Inks<Drawn>;
  private readonly bodies: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material>;
  private readonly shades: THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>;
  private readonly most: number;
  private readonly going = new WeakMap<Drawn, Going>();
  private readonly seed: number;
  private readonly told = {
    uTurn: { value: new THREE.Matrix3() },
    uYaw: { value: new THREE.Vector2(1, 0) },
    uOut: { value: new THREE.Color(1, 1, 1) },
    uIn: { value: new THREE.Color(1, 1, 1) },
    uNight: { value: 0 },
    /** The person's own lamp, as `Light` has it. */
    uTorch: { value: new THREE.Vector4() },
    uTorchTo: { value: new THREE.Vector4(0, 1, 10, 1) },
    uPerson: { value: new THREE.Vector3() },
  };
  private time = 0;
  private drawn = 0;

  constructor(scene: THREE.Scene, quality: Quality, seed: number) {
    this.scene = scene;
    this.seed = seed;
    this.most = DRAWN[quality];
    this.figures = new Figures(FIGURES[quality] + 1, drawMarks(new Uint8Array(FIGURE.width * FIGURE.height)));
    this.inks = new Inks(BODIES, MARK_INKS);
    const room = this.most + MARKS;
    const wide = (TALL * 48) / 72;
    const geometry = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(wide, TALL).translate(0, TALL / 2, 0);
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('uv', plane.getAttribute('uv'));
    for (const name of ['at', 'cell', 'lean'] as const) {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
    }
    geometry.instanceCount = 0;
    this.bodies = new THREE.Mesh(geometry, turnedMaterial(this.figures.texture, this.inks.texture, this.told));
    this.bodies.name = 'turned';
    this.shades = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), shadeMaterial(), this.most);
    this.shades.count = 0;
    // Before the person and them, who stand on it.
    this.shades.renderOrder = -1;
    for (const mesh of [this.bodies, this.shades]) mesh.frustumCulled = mesh.matrixAutoUpdate = false;
    this.group.add(this.shades, this.bodies);
    scene.add(this.group);
  }

  /** The light outside and in rooms, white in full day, and how far it is night, from 0 to 1. */
  setLight(outside: Colour, inside: Colour, night: number, torch: Torch | null = null): void {
    this.told.uTorch.value.set(torch?.x ?? 0, torch?.y ?? 0, torch?.z ?? 0, torch?.bright ?? 0);
    if (torch) this.told.uTorchTo.value.set(torch.wx, torch.wz, torch.reach, torch.ahead ? 1 : 0);
    const [out, within] = [this.told.uOut.value, this.told.uIn.value];
    out.setRGB(outside[0] / 255, outside[1] / 255, outside[2] / 255, THREE.SRGBColorSpace);
    within.setRGB(inside[0] / 255, inside[1] / 255, inside[2] / 255, THREE.SRGBColorSpace);
    this.told.uNight.value = night;
  }

  /** One frame. With `sure` every figure is drawn at once that is needed. */
  update(list: readonly Placed[], person: { x: number; y: number; z: number }, camera: THREE.PerspectiveCamera, { yaw, pitch }: { yaw: number; pitch: number }, dt: number, sure = false): void {
    this.time += dt;
    this.told.uPerson.value.set(person.x, person.y, person.z);
    // As the person's own drawing is turned: around the upright, and then back to face the camera.
    this.told.uTurn.value.setFromMatrix4(TURN.makeRotationFromEuler(EULER.set(-pitch, yaw, 0, 'YXZ')));
    this.told.uYaw.value.set(Math.cos(yaw), -Math.sin(yaw));
    camera.updateMatrixWorld();
    const seen = SEEN.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const shown = nearestSeen(list, person, seen, this.most);
    // Those who are drawn come first, and then the others around, who may be a moment later.
    const rest = [...list.keys()].sort((a, b) => far(list[a] as Placed, person) - far(list[b] as Placed, person));
    this.figures.update([...shown, ...rest].map((i) => ({ figure: (list[i] as Placed).body.seen.figure, look: (list[i] as Placed).body.seen.look })), CELLS, sure);
    this.inks.keep(new Set(list.map((p) => p.body)));
    for (const { body } of list) this.goes(body, dt);

    const [at, cell, lean] = (['at', 'cell', 'lean'] as const).map((name) => this.bodies.geometry.getAttribute(name)) as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
    let [n, shades, marks] = [0, 0, 0];
    for (const i of shown) {
      const { body, x, y, z, indoors, down = null, dead = false } = list[i] as Placed;
      const layer = this.figures.layerOf(body.seen.figure);
      const struck = struckLevel(body.taken, body.tough, dead);
      const row = this.inks.rowOf(body, () => turnedInks(body.seen.look, createRng(this.seed).fork('hurt', body.who.id), struck), struck);
      if (layer === null || row === null) continue;
      const going = this.going.get(body) as Going;
      const { row: way, flip } = rowFor({ x: going.hx, z: going.hz }, yaw);
      at.setXYZW(n, x, y, z, indoors ? 1 : 0);
      const high = y + (y > 0.02 && !indoors ? 0.08 : 0.03);
      if (down && down.by > 0.5) {
        // Seen from above: on their back, or on their face.
        cell.setXYZW(n, LIE, down.up ? 0 : 1, layer, row);
        // The shade is as long as they are.
        this.shades.setMatrixAt(shades++, PUT.makeBasis(LONG.set(down.hx * 2.1, 0, down.hz * 2.1), UP, ACROSS.set(-down.hz * 0.95, 0, down.hx * 0.95)).setPosition(x + down.hx * TALL * 0.45, high, z + down.hz * TALL * 0.45));
      } else {
        cell.setXYZW(n, turnedCol(body, going, this.time), WAYS.indexOf(way) * (flip ? -1 : 1) - (flip ? 100 : 0), layer, row);
        // On a ramp the shade would sink into it.
        this.shades.setMatrixAt(shades++, PUT.makeTranslation(x, high, z));
      }
      lean.setXYZW(n, down?.hx ?? 0, down?.hz ?? 0, down?.by ?? 0, dead ? 0 : going.flinch / FLINCH);
      n++;
    }
    for (const i of shown) {
      const { mark, marked, x, y, z } = list[i] as Placed;
      if (!mark || marks >= MARKS) continue;
      marks++;
      // It jumps up as it comes.
      const up = 0.34 * Math.sin(Math.min(1, marked / 0.22) * Math.PI * 0.62);
      // Over their head as they are drawn, which leans back with them.
      at.setXYZW(n, x, y, z, 2 + 1.42 + up);
      cell.setXYZW(n, MARK_CELLS[mark], 0, 0, 0);
      lean.setXYZW(n, 0, 0, 0, 0);
      n++;
    }
    this.drawn = shades;
    this.bodies.geometry.instanceCount = n;
    this.shades.count = shades;
    this.group.visible = n > 0;
    at.needsUpdate = cell.needsUpdate = lean.needsUpdate = this.shades.instanceMatrix.needsUpdate = true;
  }

  private goes(body: Drawn, dt: number): void {
    let g = this.going.get(body);
    if (!g) this.going.set(body, (g = { hx: body.hx, hz: body.hz, fast: body.speed, gone: 0, taken: body.taken, flinch: 0 }));
    if (body.taken > g.taken && dt > 0) g.flinch = FLINCH;
    else g.flinch = Math.max(0, g.flinch - dt);
    g.taken = body.taken;
    const share = 1 - Math.exp(-dt / 0.16);
    [g.hx, g.hz] = [g.hx + (body.hx - g.hx) * share, g.hz + (body.hz - g.hz) * share];
    g.fast += (body.speed - g.fast) * share;
    g.gone += g.fast * dt;
  }

  stats(): { drawn: number; figures: number; people: number } {
    return { drawn: this.drawn, figures: this.figures.ready, people: this.inks.used };
  }

  dispose(): void {
    this.scene.remove(this.group);
    for (const mesh of [this.bodies, this.shades]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.figures.dispose();
    this.inks.dispose();
  }
}

const WAYS = ['down', 'up', 'side', 'near', 'far'] as const;
const [LONG, UP, ACROSS] = [new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Vector3()];
const [TURN, SEEN, PUT, EULER] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Euler()];
const far = (a: Placed, b: { x: number; z: number }): number => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

/**
 * The same as the person's material, for many at once: the drawing leans back to face the camera, and what is in front
 * of what is decided as if it stood upright. A pixel is a place in a palette, and everybody has a palette of their own.
 */
function turnedMaterial(figures: THREE.DataArrayTexture, inks: THREE.DataTexture, told: Record<string, { value: unknown }>): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, told, { uFigures: { value: figures }, uInks: { value: inks } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
      attribute vec4 at;
      attribute vec4 cell;
      attribute vec4 lean;
      uniform mat3 uTurn;
      uniform vec2 uYaw;
      uniform vec3 uPerson;
      varying vec2 vPixel;
      flat varying ivec4 vCell;
      varying float vFar;
      flat varying float vRoom;
      uniform vec4 uTorch;
      uniform vec4 uTorchTo;
      flat varying float vTorch;
      flat varying float vFlinch;`)
      .replace('#include <begin_vertex>', `
      bool turnedOver = cell.y < 0.0;
      float row = turnedOver ? -cell.y - 100.0 : cell.y;
      vPixel = vec2(turnedOver ? 48.0 - uv.x * 48.0 : uv.x * 48.0, (1.0 - uv.y) * 72.0);
      vCell = ivec4(int(cell.x), int(row + 0.5), int(cell.z), int(cell.w));
      vRoom = min(at.w, 2.0);
      vFar = distance(at.xyz, uPerson);
      vFlinch = lean.w;
      vec2 off = at.xz - uTorch.xz;
      float away = length(off);
      vTorch = uTorch.w * max(max(0.0, 1.0 - away / 3.2) * 0.6, (uTorchTo.w > 0.5 ? smoothstep(0.7, 0.93, dot(off, uTorchTo.xy) / max(0.01, away)) : 1.0) * sqrt(max(0.0, 1.0 - away / uTorchTo.z)));
      vec3 drawn = position + vec3(sin(lean.w * 28.0) * 0.05 * lean.w, max(0.0, at.w - 2.0), 0.0);
      vec3 upright = uTurn * drawn;
      // One that falls goes from facing the camera to lying flat, as long as before all the way.
      vec3 flatOut = vec3(lean.x, 0.0, lean.y) * drawn.y + vec3(-lean.y, 0.0, lean.x) * drawn.x;
      vec3 between = mix(upright, flatOut, lean.z);
      vec3 transformed = at.xyz + (lean.z > 0.0 ? between * (length(drawn) / max(length(between), 0.001)) + vec3(0.0, 0.07 * lean.z, 0.0) : upright);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 standing = projectionMatrix * viewMatrix * vec4(at.xyz + vec3(uYaw.x, 0.0, uYaw.y) * drawn.x + vec3(0.0, drawn.y, 0.0), 1.0);
      gl_Position.z = mix(standing.z / standing.w * gl_Position.w, gl_Position.z, step(0.5, lean.z));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
      precision mediump sampler2DArray;
      uniform sampler2DArray uFigures;
      uniform sampler2D uInks;
      uniform vec3 uOut;
      uniform vec3 uIn;
      uniform float uNight;
      varying vec2 vPixel;
      flat varying ivec4 vCell;
      varying float vFar;
      flat varying float vRoom;
      flat varying float vTorch;
      flat varying float vFlinch;
      int slotAt(ivec2 p) {
        if (p.x < 0 || p.y < 0 || p.x > 47 || p.y > 71) return 0;
        return int(texelFetch(uFigures, ivec3(vCell.x * 48 + p.x, vCell.y * 72 + p.y, vCell.z), 0).r * 255.0 + 0.5);
      }`)
      .replace('#include <map_fragment>', `
      ivec2 here = ivec2(floor(vPixel));
      int slot = slotAt(here);
      if (slot == 0) discard;
      diffuseColor = vec4(texelFetch(uInks, ivec2(slot, vCell.w), 0).rgb, 1.0);
      if (vRoom < 1.5) {
        // At night the line around them catches a little cold light, as the person's does, and further off they are darker.
        if (slot == 1 && vRoom < 0.5 && min(min(slotAt(here + ivec2(1, 0)), slotAt(here - ivec2(1, 0))), min(slotAt(here + ivec2(0, 1)), slotAt(here - ivec2(0, 1)))) == 0) diffuseColor.rgb += vec3(0.03, 0.05, 0.1) * uNight;
        diffuseColor.rgb *= max(vRoom > 0.5 ? uIn : uOut * (1.0 - 0.55 * uNight * smoothstep(9.0, 42.0, vFar)), vec3(0.95, 0.9, 0.78) * vTorch);
        if (vFlinch > 0.01 && slot > 1) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.9, 0.85), vFlinch * 0.28);
      }`);
  };
  material.customProgramCacheKey = () => 'turned';
  return material;
}

/** A round shade under the feet, darkest in the middle. */
function shadeMaterial(): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vOff;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOff = position.xz / 0.46;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vOff;').replace('#include <map_fragment>', 'diffuseColor.a = 0.55 * max(0.0, 1.0 - length(vOff));');
  };
  material.customProgramCacheKey = () => 'shade';
  return material;
}
