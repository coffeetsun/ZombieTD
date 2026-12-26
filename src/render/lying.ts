import * as THREE from 'three';
import { ATLAS, cellOfThing, MARK, paintMarks, plainAtlas } from '../art/things/atlas.ts';
import { fileOf, pictureAt } from '../art/things/sheets.ts';
import { THINGS } from '../content/things.ts';
import type { Colour } from '../core/colour.ts';
import type { Pile } from '../sim/things/stuff.ts';

/** Piles on one floor, and how high it is, in metres. */
export interface LyingOn {
  piles: readonly Pile[];
  y(pile: Pile): number;
}

/** The most pictures that lie about at once, the nearest first, and how far away the furthest is, in metres. */
const [MOST, FAR] = [900, 45];
/** Metres that a picture lies over the floor, and how much more each one on top of another. */
const [OVER, ON_TOP] = [0.028, 0.012];
/** The person has to go so far before others are looked for. */
const MOVED = 4;

/** Metres across a picture: a thing seen from above, a little larger than it is so that it can be told and tapped. */
export const sizeOf = (bulk: number): number => Math.max(0.24, Math.min(0.72, Math.cbrt(bulk / 1000) * 1.9));
/** More than one shows as two, and many as three. */
const shown = (n: number): number => (n === 1 ? 1 : n < 5 ? 2 : 3);

/** Everything that was put down, as small pictures lying flat: one mesh for all of it. */
export class Lying {
  private readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly cells = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  private readonly texture: THREE.DataTexture;
  private readonly scene: THREE.Scene;
  /** When the drawn pictures are on the sheet, or it is known that they do not come. */
  readonly ready: Promise<void>;
  private made = '';
  private from = { x: Infinity, z: Infinity };

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    const sheet = plainAtlas();
    this.texture = new THREE.DataTexture(sheet, ATLAS, ATLAS, THREE.RGBAFormat);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;
    const material = new THREE.MeshBasicMaterial({ map: this.texture, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
    // Each has its own cell of the sheet, whose first row is at the bottom of the texture's space.
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>', `#include <uv_vertex>\n  vMapUv = (cell + vec2(uv.x, 1.0 - uv.y) * ${(1 - 0.02).toFixed(3)} + 0.01) * ${(MARK / ATLAS).toFixed(8)};`);
    };
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    flat.setAttribute('cell', this.cells);
    this.mesh = new THREE.InstancedMesh(flat, material, MOST);
    this.mesh.name = 'lying';
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    // Until the drawn ones are here, or if they never come, the plain ones do.
    this.ready = this.paintDrawn(sheet).catch(() => undefined);
  }

  private async paintDrawn(sheet: Uint8ClampedArray): Promise<void> {
    const url = fileOf('marks');
    if (!url) return;
    const img = await pictureAt(url);
    const pen = new OffscreenCanvas(img.width, img.height).getContext('2d', { willReadFrequently: true });
    pen?.drawImage(img, 0, 0);
    const marks = pen?.getImageData(0, 0, img.width, img.height);
    if (!marks) return;
    paintMarks(sheet, marks.data, marks.width);
    this.texture.needsUpdate = true;
  }

  /** Shows what lies on these floors. `version` tells when any of it has changed. */
  update(on: readonly LyingOn[], version: string, at: { x: number; z: number }): void {
    if (version === this.made && Math.hypot(at.x - this.from.x, at.z - this.from.z) < MOVED) return;
    this.made = version;
    this.from = { x: at.x, z: at.z };
    const near = on.flatMap(({ piles, y }) => piles.map((p) => ({ p, y, far: Math.hypot(p.x - at.x, p.z - at.z) }))).filter((o) => o.far < FAR).sort((a, b) => a.far - b.far);
    const [place, turn, spot, scale] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
    const up = new THREE.Vector3(0, 1, 0);
    // Where so much lies that not all of it would be drawn, each pile is one picture.
    const full = near.reduce((sum, { p }) => sum + shown(p.n), 0) > MOST;
    let n = 0;
    for (const { p, y } of near) {
      const many = full ? 1 : shown(p.n);
      if (n + many > MOST) break;
      const size = sizeOf(THINGS[p.id].bulk);
      const [col, row] = cellOfThing(p.id);
      const foot = y(p);
      for (let i = 0; i < many; i++) {
        // Each lies a little askew, the same way whenever it is drawn.
        const askew = Math.sin(p.x * 12.9898 + p.z * 78.233 + i * 4.7);
        turn.setFromAxisAngle(up, askew * 0.5);
        const [dx, dz] = i === 0 ? [0, 0] : [Math.cos(askew * 9 + i * 2.4) * size * 0.26, Math.sin(askew * 9 + i * 2.4) * size * 0.26];
        place.compose(spot.set(p.x + dx, foot + OVER + i * ON_TOP, p.z + dz), turn, scale.set(size, 1, size));
        this.mesh.setMatrixAt(n, place);
        this.cells.setXY(n, col, row);
        n++;
      }
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.cells.needsUpdate = true;
  }

  /** The light that they lie in. */
  setLight([r, g, b]: Colour): void {
    this.mesh.material.color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  }

  dispose(): void {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
    this.texture.dispose();
  }
}
