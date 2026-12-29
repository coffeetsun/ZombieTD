import * as THREE from 'three';
import { expect, test } from 'vitest';
import type { PropKind } from '../../../../src/content/props.ts';
import { buildCity } from '../../../../src/render/city/build.ts';
import type { Quality } from '../../../../src/render/quality.ts';
import type { Prop } from '../../../../src/sim/city/props.ts';
import { solid, square, town } from '../../../helpers/places.ts';

const standing = (kind: PropKind, x: number, z: number): Prop => ({ kind, x, y: 0, z, turn: 0, variant: 0, blocks: 0 });

/** The camera 20 m south of the middle and 15 m up, looking north and down, and which kinds of things are drawn. */
async function drawn(quality: Quality, props: Prop[], turned = false): Promise<string[]> {
  const scene = new THREE.Scene();
  const city = await buildCity(scene, town({ buildings: [solid('a', [square(200, 200, 9)])] }), quality, () => undefined, { props });
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 3000);
  camera.position.set(0, 15, 20);
  camera.lookAt(0, 0, turned ? 40 : 0);
  city.update(camera, { x: 0, z: 0 }, 0.02);
  camera.updateMatrixWorld();
  scene.onBeforeRender({} as THREE.WebGLRenderer, scene, camera, new THREE.BufferGeometry(), new THREE.Material(), new THREE.Group());
  const kinds = new Set(props.map((p) => p.kind));
  const found: string[] = [];
  scene.traverseVisible((o) => kinds.has(o.name as PropKind) && found.push(o.name));
  return found.sort();
}

test('things of the street that are all beside or behind the picture cost no call', async () => {
  const props = [standing('bin', 0, 0), standing('bench', 0, 35), standing('busStop', 50, 0)];
  expect(await drawn('medium', props)).toEqual(['bin']);
  expect(await drawn('low', props)).toEqual(['bin']);
  // Somebody who turns round sees the other.
  expect(await drawn('medium', props, true)).toEqual(['bench']);
});

test('one that is only partly in the picture is drawn, and so is a kind with one of many in it', async () => {
  // The crown of a tree reaches into the picture where its trunk does not.
  expect(await drawn('medium', [standing('tree', 0, 14)])).toEqual(['tree']);
  expect(await drawn('medium', [...Array.from({ length: 9 }, (_, i) => standing('bin', i, 40)), standing('bin', 1, -20)])).toEqual(['bin']);
});

test('at High what throws a shadow stays, because its shadow may fall into the picture', async () => {
  const props = [standing('bin', 0, 35), standing('busStop', 0, 35)];
  expect(await drawn('high', props)).toEqual(['busStop']);
});
