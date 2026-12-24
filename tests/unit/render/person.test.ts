import * as THREE from 'three';
import { expect, test } from 'vitest';
import { cellFor, createPerson, rowFor } from '../../../src/render/person.ts';
import { defaultLook } from '../../../src/sim/person/look.ts';

const NORTH = { x: 0, z: -1 };
const EAST = { x: 1, z: 0 };

test('the drawing turns with the walk and with the camera', () => {
  // The camera at yaw 0 stands to the south and looks north.
  expect(rowFor(NORTH, 0)).toEqual({ row: 'up', flip: false });
  expect(rowFor({ x: 0, z: 1 }, 0)).toEqual({ row: 'down', flip: false });
  expect(rowFor(EAST, 0)).toEqual({ row: 'side', flip: false });
  expect(rowFor({ x: -1, z: 0 }, 0)).toEqual({ row: 'side', flip: true });
  // From the east, looking west, north is to the right.
  expect(rowFor(NORTH, Math.PI / 2)).toEqual({ row: 'side', flip: false });
  expect(rowFor(EAST, Math.PI / 2)).toEqual({ row: 'down', flip: false });
});

test('walking goes through six drawings, eight a second, and standing breathes', () => {
  const walked = Array.from({ length: 8 }, (_, i) => cellFor((i + 0.5) / 8, 1.4));
  expect(walked).toEqual([2, 3, 4, 5, 6, 7, 2, 3]);
  expect(new Set(Array.from({ length: 40 }, (_, i) => cellFor(i / 8, 0)))).toEqual(new Set([0, 1]));
});

test('they stand where they are put, 1.75 m tall, with their feet on the ground', () => {
  const scene = new THREE.Scene();
  const person = createPerson(scene, defaultLook());
  person.place({ x: 12, z: -7 }, NORTH, 0, 0.1, { yaw: 0.3, pitch: 0 });
  scene.updateMatrixWorld(true);
  let quad: THREE.Mesh | null = null;
  scene.traverse((o) => o instanceof THREE.Mesh && o.name === 'person' && (quad = o));
  if (!quad) throw new Error('nobody there');
  const box = new THREE.Box3().setFromObject(quad);
  expect(box.min.y).toBeCloseTo(0, 5);
  expect(box.max.y).toBeCloseTo(1.75, 5);
  expect((box.min.x + box.max.x) / 2).toBeCloseTo(12, 5);
  expect((box.min.z + box.max.z) / 2).toBeCloseTo(-7, 5);
  person.dispose();
  expect(scene.children).toHaveLength(0);
});
