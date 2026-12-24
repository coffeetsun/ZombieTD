import * as THREE from 'three';
import { PALETTE, RAMPS, type RampName } from '../../content/palette.ts';
import { hash32 } from '../../core/rng.ts';
import type { SignSpot } from '../../sim/city/buildings.ts';
import { type Light, signMaterial } from './material.ts';

/** Texels to a metre, as on every wall. */
const DENSE = 32;
const HIGH = 0.8;
/** The most signs with a name at once, and how they lie in their picture. */
const [COLUMNS, ROWS] = [3, 27];
export const MOST_SIGNS = COLUMNS * ROWS - 1;
const [SLOT_W, SLOT_H] = [340, 28];
const [WIDTH, HEIGHT] = [1024, 768];
/** Signs are chosen again when the person has gone this far, in metres. */
const MOVED = 15;
const FAR = 220;

/** Ground and letters. */
const LOOKS: readonly (readonly [RampName, number, RampName, number])[] = [
  ['paint', 2, 'ink', 0],
  ['red', 1, 'paint', 2],
  ['blue', 0, 'paint', 2],
  ['green', 0, 'warmLight', 3],
  ['ink', 0, 'warmLight', 2],
  ['warmLight', 2, 'red', 0],
  ['wood', 0, 'plaster', 3],
  ['metal', 0, 'paint', 2],
];
const css = (ramp: RampName, at: number): string => `rgb(${(PALETTE[RAMPS[ramp][at] as number] ?? [0, 0, 0]).join()})`;

/** The names of the shops around the person, in plain letters, each on a board over its front. */
export class Signs {
  readonly mesh: THREE.Mesh | null = null;
  private readonly spots: readonly SignSpot[];
  private readonly ctx: CanvasRenderingContext2D | null = null;
  private readonly texture: THREE.CanvasTexture | null = null;
  /** Which sign each slot of the picture holds, and how wide it was drawn, in texels. */
  private readonly slots: ({ spot: SignSpot; wide: number } | null)[] = Array.from({ length: MOST_SIGNS }, () => null);
  private at = { x: Infinity, z: Infinity };

  constructor(spots: readonly SignSpot[], radius: number, light: Light, levels: THREE.DataTexture) {
    this.spots = spots;
    // Tests build cities where there is nothing to draw letters with.
    if (spots.length === 0 || typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.anisotropy = 4;
    texture.flipY = false;
    this.texture = texture;
    const geometry = new THREE.BufferGeometry();
    const corners = MOST_SIGNS * 8;
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners * 3), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(corners * 3), 3));
    geometry.setAttribute('uvs', new THREE.BufferAttribute(new Float32Array(corners * 2), 2));
    geometry.setAttribute('building', new THREE.BufferAttribute(new Float32Array(corners), 1));
    for (const name of ['tiles', 'more', 'facts']) geometry.setAttribute(name, new THREE.BufferAttribute(new Uint8Array(corners * 4), 4));
    geometry.setAttribute('tints', new THREE.BufferAttribute(new Uint8Array(corners * 4).fill(255), 4));
    this.mesh = new THREE.Mesh(geometry, signMaterial(radius, light, levels, texture));
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  update(x: number, z: number, away: number): void {
    const { mesh, texture } = this;
    if (!mesh || !texture) return;
    mesh.visible = away < 140;
    if (!mesh.visible || Math.hypot(x - this.at.x, z - this.at.z) < MOVED) return;
    this.at = { x, z };
    const off = (s: SignSpot): number => Math.hypot(s.x - x, s.z - z);
    const wanted = new Set(this.spots.filter((s) => off(s) < FAR).sort((a, b) => off(a) - off(b)).slice(0, MOST_SIGNS));
    let drawn = false;
    this.slots.forEach((slot, i) => {
      if (slot && !wanted.has(slot.spot)) this.slots[i] = null;
      else if (slot) wanted.delete(slot.spot);
    });
    for (const spot of wanted) {
      const free = this.slots.indexOf(null);
      if (free < 0) break;
      this.slots[free] = { spot, wide: this.draw(spot, free) };
      drawn = true;
    }
    if (drawn) texture.needsUpdate = true;
    this.lay(mesh.geometry);
  }

  /** Paints one name, and says how wide the board is. */
  private draw({ name, wide }: SignSpot, slot: number): number {
    const { ctx } = this;
    if (!ctx) return 0;
    const [ox, oy] = [(slot % COLUMNS) * SLOT_W, Math.floor(slot / COLUMNS) * SLOT_H];
    const [ground, g, letters, l] = LOOKS[hash32('sign', name) % LOOKS.length] as (typeof LOOKS)[number];
    const most = Math.min(SLOT_W - 4, Math.floor(wide * DENSE) - 8);
    ctx.font = 'bold 18px system-ui, sans-serif';
    let text = name;
    while (text.length > 1 && ctx.measureText(text).width > most - 16) text = text.slice(0, -1);
    const w = Math.max(40, Math.min(most, Math.ceil(ctx.measureText(text).width) + 20));
    const h = Math.round(HIGH * DENSE);
    ctx.fillStyle = css(ground, g);
    ctx.fillRect(ox, oy, SLOT_W, SLOT_H);
    ctx.fillStyle = css(letters, l);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, ox + Math.round(w / 2), oy + Math.round(h / 2) + 1);
    // Letters have hard edges, like everything else.
    const image = ctx.getImageData(ox, oy, w, h);
    const [a, b] = [PALETTE[RAMPS[ground][g] as number] ?? [0, 0, 0], PALETTE[RAMPS[letters][l] as number] ?? [0, 0, 0]];
    for (let i = 0; i < image.data.length; i += 4) {
      const to = (c: readonly number[]): number => Math.abs((image.data[i] as number) - (c[0] as number)) + Math.abs((image.data[i + 1] as number) - (c[1] as number)) + Math.abs((image.data[i + 2] as number) - (c[2] as number));
      image.data.set(to(b) < to(a) * 1.2 ? b : a, i);
    }
    ctx.putImageData(image, ox, oy);
    ctx.fillStyle = css(letters, l);
    ctx.fillRect(ox + 1, oy + 1, w - 2, 1);
    ctx.fillRect(ox + 1, oy + h - 2, w - 2, 1);
    return w;
  }

  /** A board for each name: its face, and its top edge. */
  private lay(geometry: THREE.BufferGeometry): void {
    const [position, normal, uvs, building] = ['position', 'normal', 'uvs', 'building'].map((name) => geometry.getAttribute(name) as THREE.BufferAttribute) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
    const index: number[] = [];
    this.slots.forEach((slot, n) => {
      if (!slot) return;
      const { spot, wide } = slot;
      const half = wide / DENSE / 2;
      const { x, y, z, nx, nz } = spot;
      // To the right of somebody who reads it.
      const [rx, rz] = [nz, -nx];
      const h = Math.round(HIGH * DENSE);
      const [ox, oy] = [(n % COLUMNS) * SLOT_W, Math.floor(n / COLUMNS) * SLOT_H];
      const at = n * 8;
      const put = (i: number, side: number, up: number, back: number, u: number, v: number, face: boolean): void => {
        position.setXYZ(at + i, x + rx * half * side - nx * back, y + up, z + rz * half * side - nz * back);
        normal.setXYZ(at + i, face ? nx : 0, face ? 0 : 1, face ? nz : 0);
        uvs.setXY(at + i, u / WIDTH, v / HEIGHT);
        building.setX(at + i, spot.building);
      };
      put(0, -1, HIGH, 0, ox, oy, true);
      put(1, 1, HIGH, 0, ox + wide, oy, true);
      put(2, 1, 0, 0, ox + wide, oy + h, true);
      put(3, -1, 0, 0, ox, oy + h, true);
      put(4, -1, HIGH, 0.14, ox + 0.5, oy + 0.5, false);
      put(5, 1, HIGH, 0.14, ox + 0.5, oy + 0.5, false);
      put(6, 1, HIGH, 0, ox + 0.5, oy + 0.5, false);
      put(7, -1, HIGH, 0, ox + 0.5, oy + 0.5, false);
      for (const f of [0, 4]) index.push(at + f, at + f + 3, at + f + 2, at + f, at + f + 2, at + f + 1);
    });
    geometry.setIndex(index);
    for (const attribute of [position, normal, uvs, building]) attribute.needsUpdate = true;
  }

  dispose(): void {
    this.mesh?.geometry.dispose();
    (this.mesh?.material as THREE.Material | undefined)?.dispose();
    this.texture?.dispose();
  }
}

/** Bytes of graphics memory the names take, with their smaller copies. */
export const SIGN_BYTES = Math.round(WIDTH * HEIGHT * 4 * (4 / 3));
