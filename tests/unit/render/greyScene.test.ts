import * as THREE from 'three';
import { expect, test } from 'vitest';
import { buildGreyScene } from '../../../src/render/greyScene.ts';

test('the plain scene behind the title lets go of its shadows while a place is open', () => {
  const scene = new THREE.Scene();
  const grey = buildGreyScene(scene);
  const suns: THREE.DirectionalLight[] = [];
  scene.traverse((o) => void (o instanceof THREE.DirectionalLight && suns.push(o)));
  const [sun] = suns as [THREE.DirectionalLight];
  // The renderer gives it one when it draws.
  const map = new THREE.WebGLRenderTarget(8, 8);
  let gone = false;
  map.addEventListener('dispose', () => void (gone = true));
  sun.shadow.map = map;
  grey.show(false);
  expect(gone).toBe(true);
  expect(sun.shadow.map).toBeNull();
  expect(scene.children.every((c) => !c.visible)).toBe(true);
  grey.show(true);
  expect(scene.children.some((c) => c.visible)).toBe(true);
});
