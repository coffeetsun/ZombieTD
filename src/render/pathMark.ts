import * as THREE from 'three';
import type { Spot } from '../sim/city/levels.ts';

/** Metres between two dots, how many are shown, and how large one is. */
const EVERY = 0.75;
const MOST = 40;
const DOT = 0.11;
/** The mark at the end is a picture of this many texels, this many metres wide. */
const TEXELS = 24;
const WIDE = 0.96;
/** Over the ground, and over a deck, whose slope would hide part of a flat mark. */
const OVER = 0.05;

const REACHED = new THREE.Color('#ffd98a');
const SHORT = new THREE.Color('#ff7d5c');

export interface PathMark {
  /** Shows a way from the person on. `reached` is false when it does not go where it was meant to. Null hides it. */
  show(points: readonly Spot[] | null, reached: boolean, heightAt: (s: Spot) => number): void;
  /** The mark at the end beats, `dt` seconds after the last frame. Seen from `away` metres it is large enough to find. */
  update(dt: number, away: number): void;
  dispose(): void;
}

/** Four corners of a square, with a gap between them: a ring in pixels. Two drawings, one a little wider. */
function ringPicture(wider: number): Uint8Array {
  const data = new Uint8Array(TEXELS * TEXELS * 4);
  const middle = (TEXELS - 1) / 2;
  for (let y = 0; y < TEXELS; y++) {
    for (let x = 0; x < TEXELS; x++) {
      const off = Math.hypot(x - middle, y - middle);
      const ring = off > 7.2 + wider && off < 9.6 + wider && Math.min(Math.abs(x - middle), Math.abs(y - middle)) > 2;
      const heart = off < 2.2;
      data.set([255, 255, 255, ring || heart ? 255 : 0], (y * TEXELS + x) * 4);
    }
  }
  return data;
}

/** The dotted line that a person follows, and the mark where it ends. */
export function createPathMark(scene: THREE.Scene): PathMark {
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const paint = (opacity: number, map: THREE.Texture | null): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, fog: false });
  const dots = new THREE.InstancedMesh(flat, paint(0.5, null), MOST);
  dots.frustumCulled = false;
  const pictures = [0, 1.6].map((wider) => {
    const texture = new THREE.DataTexture(ringPicture(wider), TEXELS, TEXELS, THREE.RGBAFormat);
    texture.magFilter = texture.minFilter = THREE.NearestFilter;
    texture.needsUpdate = true;
    return texture;
  }) as [THREE.DataTexture, THREE.DataTexture];
  const end = new THREE.Mesh(flat, paint(0.95, pictures[0]));
  end.scale.set(WIDE, 1, WIDE);
  const group = new THREE.Group();
  group.name = 'path';
  group.add(dots, end);
  group.visible = false;
  // Over everything that lies flat on the ground, and under the person.
  dots.renderOrder = end.renderOrder = 2;
  scene.add(group);
  const place = new THREE.Matrix4();
  let beat = 0;

  return {
    show(points, reached, heightAt) {
      const last = points?.at(-1);
      group.visible = last !== undefined;
      if (!points || !last) return;
      dots.material.color = end.material.color = reached ? REACHED : SHORT;
      end.position.set(last.x, heightAt(last) + OVER, last.z);
      let total = 0;
      for (let i = 1; i < points.length; i++) total += Math.hypot((points[i] as Spot).x - (points[i - 1] as Spot).x, (points[i] as Spot).z - (points[i - 1] as Spot).z);
      // Dots are counted from the end, so that they lie still while the person walks.
      let [count, gone, at] = [0, 0, total % EVERY];
      for (let i = 1; i < points.length && count < MOST; i++) {
        const [a, b] = [points[i - 1] as Spot, points[i] as Spot];
        const long = Math.hypot(b.x - a.x, b.z - a.z);
        for (; at <= gone + long && at < total - WIDE / 2 && count < MOST; at += EVERY) {
          if (at < 0.45) continue;
          const t = (at - gone) / (long || 1);
          const spot: Spot = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, level: b.level };
          place.makeRotationY(Math.atan2(b.x - a.x, b.z - a.z)).scale(SIZE).setPosition(spot.x, heightAt(spot) + OVER, spot.z);
          dots.setMatrixAt(count++, place);
        }
        gone += long;
      }
      dots.count = count;
      dots.instanceMatrix.needsUpdate = true;
    },
    update(dt, away) {
      if (!group.visible) return;
      const wide = WIDE * Math.max(1, away / 25);
      end.scale.set(wide, 1, wide);
      beat = (beat + dt) % 1;
      const picture = pictures[beat < 0.5 ? 0 : 1];
      if (end.material.map !== picture) end.material.map = picture;
    },
    dispose() {
      scene.remove(group);
      flat.dispose();
      dots.dispose();
      dots.material.dispose();
      end.material.dispose();
      for (const p of pictures) p.dispose();
    },
  };
}

const SIZE = new THREE.Vector3(DOT, 1, DOT * 1.6);
