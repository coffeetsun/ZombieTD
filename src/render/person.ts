import * as THREE from 'three';
import { drawSheet, type Sheet } from '../art/person/sheet.ts';
import type { Look } from '../sim/person/look.ts';

/** Metres. Everything beside them is at the same scale. */
export const TALL = 1.75;
/** Drawings a second when walking, and when running. */
const WALK_RATE = 8;
const RUN_RATE = 13;
const RUNNING = 2.5;
/** Seconds for one breath in or out. */
const BREATH = 0.9;

type Way = { x: number; z: number };

/** Which row of the sheet shows somebody who faces this way, for a camera at this yaw. */
export function rowFor(heading: Way, yaw: number): { row: Sheet['rows'][number]; flip: boolean } {
  const away = -heading.x * Math.sin(yaw) - heading.z * Math.cos(yaw);
  const right = heading.x * Math.cos(yaw) - heading.z * Math.sin(yaw);
  if (Math.abs(right) >= Math.abs(away)) return { row: 'side', flip: right < 0 };
  return { row: away > 0 ? 'up' : 'down', flip: false };
}

/** Which column of the sheet to show after this many seconds of walking or standing. */
export function cellFor(seconds: number, speed: number): number {
  if (speed < 0.05) return Math.floor(seconds / BREATH) % 2;
  return 2 + (Math.floor(seconds * (speed > RUNNING ? RUN_RATE : WALK_RATE)) % 6);
}

export interface PersonView {
  /** Puts them on the ground there. `dt` is in seconds. */
  place(at: Way, heading: Way, speed: number, dt: number, camera: { yaw: number; pitch: number }): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

export function createPerson(scene: THREE.Scene, look: Look): PersonView {
  const sheet = drawSheet(look);
  const texture = new THREE.DataTexture(sheet.pixels, sheet.width, sheet.height, THREE.RGBAFormat);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const wide = (TALL * sheet.cell.w) / sheet.cell.h;
  const geometry = new THREE.PlaneGeometry(wide, TALL).translate(0, TALL / 2, 0);
  const quad = new THREE.Mesh(geometry, personMaterial(texture));
  quad.name = 'person';
  quad.rotation.order = 'YXZ';
  quad.frustumCulled = false;

  const shadow = softShadow();
  const group = new THREE.Group();
  group.add(shadow, quad);
  scene.add(group);

  const show = (row: number, col: number, flip: boolean): void => {
    const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
    const [left, right] = [col / 8, (col + 1) / 8];
    // The sheet's first row of pixels is at the bottom of the texture's space.
    const [top, bottom] = [row / 3, (row + 1) / 3];
    const [a, b] = flip ? [right, left] : [left, right];
    uv.setXY(0, a, top);
    uv.setXY(1, b, top);
    uv.setXY(2, a, bottom);
    uv.setXY(3, b, bottom);
    uv.needsUpdate = true;
  };

  let seconds = 0;
  let moving = false;
  let shown = '';
  return {
    place(at, heading, speed, dt, camera) {
      const walks = speed >= 0.05;
      seconds = walks === moving ? seconds + dt : 0;
      moving = walks;
      group.position.set(at.x, 0, at.z);
      quad.rotation.set(-camera.pitch, camera.yaw, 0);
      const { row, flip } = rowFor(heading, camera.yaw);
      const col = cellFor(seconds, speed);
      const next = `${row} ${col} ${flip}`;
      if (next !== shown) show(sheet.rows.indexOf(row), col, flip);
      shown = next;
    },
    setVisible(visible) {
      group.visible = visible;
    },
    dispose() {
      scene.remove(group);
      for (const mesh of [quad, shadow]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      texture.dispose();
    },
  };
}

/**
 * The drawing leans back to face the camera, or from above it would look squashed. But it must not lean into the wall
 * behind, so what is in front of what is decided as if it stood upright.
 */
function personMaterial(map: THREE.Texture): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 standing = modelMatrix * vec4(position.x, 0.0, 0.0, 1.0);
      standing.y += position.y;
      standing = projectionMatrix * viewMatrix * standing;
      gl_Position.z = standing.z / standing.w * gl_Position.w;`,
    );
  };
  return material;
}

/** A round shade under the feet, darkest in the middle. */
function softShadow(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const geometry = new THREE.CircleGeometry(0.46, 20).rotateX(-Math.PI / 2);
  const corners = geometry.getAttribute('position').count;
  const colours = new Float32Array(corners * 4);
  colours[3] = 0.55;
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 4));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  mesh.position.y = 0.03;
  // Before the person, who stands on it.
  mesh.renderOrder = -1;
  return mesh;
}
