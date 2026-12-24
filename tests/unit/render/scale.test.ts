import * as THREE from 'three';
import { expect, test } from 'vitest';
import { DEFAULT_ORBIT } from '../../../src/render/orbit.ts';
import { aimCamera, LENS } from '../../../src/render/stage.ts';

test('a person fills about a sixth of the screen height at the default view', () => {
  const camera = new THREE.PerspectiveCamera(LENS, 1194 / 834, 1, 3000);
  aimCamera(camera, DEFAULT_ORBIT);
  camera.updateMatrixWorld();
  const heights = [-0.25, 0.25].flatMap((x) =>
    [0, 1.75].flatMap((y) => [-0.15, 0.15].map((z) => new THREE.Vector3(x, y, z).project(camera).y)),
  );
  const share = (Math.max(...heights) - Math.min(...heights)) / 2;
  expect(share).toBeGreaterThan(0.155);
  expect(share).toBeLessThan(0.18);
});
