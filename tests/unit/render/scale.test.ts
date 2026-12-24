import * as THREE from 'three';
import { expect, test } from 'vitest';
import { DEFAULT_ORBIT } from '../../../src/render/orbit.ts';
import { TALL } from '../../../src/render/person.ts';
import { aimCamera, LENS } from '../../../src/render/stage.ts';

test('a person fills about a sixth of the screen height at the default view', () => {
  expect(TALL).toBe(1.75);
  const camera = new THREE.PerspectiveCamera(LENS, 1194 / 834, 1, 3000);
  aimCamera(camera, DEFAULT_ORBIT);
  camera.updateMatrixWorld();
  // The person is drawn facing the camera, so their height is measured along its upright.
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const [feet, head] = [0, TALL].map((h) => up.clone().multiplyScalar(h).project(camera).y) as [number, number];
  expect((head - feet) / 2).toBeGreaterThan(0.155);
  expect((head - feet) / 2).toBeLessThan(0.18);
});
