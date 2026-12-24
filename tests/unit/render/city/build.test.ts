import * as THREE from 'three';
import { expect, test } from 'vitest';
import { buildCity, type City } from '../../../../src/render/city/build.ts';
import { rad } from '../../../../src/render/orbit.ts';
import { QUALITY } from '../../../../src/render/quality.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

/** 30 buildings in two chunks, with a street, a lake and a bridge. */
const thirty = (): PlaceFile =>
  town({
    buildings: Array.from({ length: 30 }, (_, i) => solid(`b${i}`, [square((i % 15) * 12 + 5, i < 15 ? 50 : 650, 8)])),
    streets: [street([0, 0, 100, 0]), street([0, 20, 100, 20], { level: 'bridge' })],
    ground: [{ rings: [square(-60, -60, 40)], cls: 'water' }],
  });

const quiet = (): void => undefined;
const meshes = (scene: THREE.Scene): THREE.Mesh[] => {
  const found: THREE.Mesh[] = [];
  scene.traverse((o) => o instanceof THREE.Mesh && found.push(o));
  return found;
};
const camera = (distance: number): THREE.PerspectiveCamera => {
  const c = new THREE.PerspectiveCamera(34, 1, 1, 3000);
  c.position.set(0, distance * 0.7, distance * 0.7);
  return c;
};
const shown = (city: City): number => city.stats().chunksShown;

test('one mesh for each chunk, and one for each kind of ground', async () => {
  const scene = new THREE.Scene();
  const city = await buildCity(scene, thirty(), 'high', quiet);
  // Ground, streets, water, its mask, bridges, and two chunks with their trims and the shade along their feet; and the sky, two kinds of rain, and the empty one that keeps the shader for open doors ready.
  expect(meshes(scene)).toHaveLength(15);
  expect(city.stats().chunks).toBe(2);
  expect([...city.ranges(0), ...city.ranges(1)]).toHaveLength(30);
});

test('a place without water or bridges makes no empty meshes', async () => {
  const scene = new THREE.Scene();
  await buildCity(scene, town({ buildings: [solid('a', [square(0, 0, 9)])] }), 'high', quiet);
  expect(meshes(scene)).toHaveLength(8);
});

test('progress goes up to the end, and the work lets go in between', async () => {
  const seen: [number, number][] = [];
  let pauses = 0;
  let now = 0;
  await buildCity(new THREE.Scene(), thirty(), 'high', (done, total) => seen.push([done, total]), {
    pace: { now: () => (now += 7), pause: async () => void pauses++ },
  });
  expect(pauses).toBeGreaterThan(1);
  const parts = seen.map(([done, total]) => done / total);
  expect(parts).toEqual(parts.toSorted((a, b) => a - b));
  expect(parts.at(-1)).toBe(1);
});

test('taking it away leaves nothing behind', async () => {
  const scene = new THREE.Scene();
  const before = scene.children.length;
  const city = await buildCity(scene, thirty(), 'high', quiet);
  let gone = 0;
  const geometries = new Set(meshes(scene).map((m) => m.geometry));
  const materials = new Set(meshes(scene).flatMap((m) => m.material));
  for (const thing of [...geometries, ...materials]) thing.addEventListener('dispose', () => gone++);
  city.dispose();
  expect(gone).toBe(geometries.size + materials.size);
  expect(meshes(scene)).toHaveLength(0);
  expect(scene.children).toHaveLength(before);
  expect(scene.fog).toBeNull();
});

test('a lower level drops far chunks, and looking from far away brings them back', async () => {
  const city = await buildCity(new THREE.Scene(), thirty(), 'high', quiet);
  city.update(camera(14), { x: 0, z: 0 }, 0.016);
  expect(shown(city)).toBe(2);
  city.setQuality('low');
  city.update(camera(14), { x: 0, z: 0 }, 0.016);
  expect(shown(city)).toBe(1);
  city.update(camera(900), { x: 0, z: 0 }, 0.016);
  expect(shown(city)).toBe(2);
});

test('only high has shadows, and fog begins further out the further away the camera is', async () => {
  const scene = new THREE.Scene();
  const city = await buildCity(scene, thirty(), 'high', quiet);
  const sun = (): THREE.DirectionalLight => {
    let found: THREE.DirectionalLight | null = null;
    scene.traverse((o) => o instanceof THREE.DirectionalLight && (found = o));
    if (!found) throw new Error('no sun');
    return found;
  };
  const fog = (): THREE.Fog => scene.fog as THREE.Fog;
  city.update(camera(14), { x: 0, z: 0 }, 0.016);
  expect(sun().castShadow).toBe(true);
  const near = fog().near;
  expect(near).toBeGreaterThanOrEqual(500);
  expect(near).toBeLessThan(530);
  city.update(camera(1000), { x: 0, z: 0 }, 0.016);
  expect(fog().near).toBeGreaterThan(1300);
  city.setQuality('medium');
  city.update(camera(14), { x: 0, z: 0 }, 0.016);
  expect(sun().castShadow).toBe(false);
  expect(fog().near).toBeLessThan(400);
});

test('walls and ground are not drawn by the same program', async () => {
  const scene = new THREE.Scene();
  await buildCity(scene, thirty(), 'high', quiet);
  const lit = new Set(meshes(scene).map((m) => m.material as THREE.Material).filter((m) => m instanceof THREE.MeshLambertMaterial));
  expect(new Set([...lit].map((m) => m.customProgramCacheKey())).size).toBe(4);
});

test('a building in front of the person is cut, and each corner knows its building', async () => {
  const scene = new THREE.Scene();
  const city = await buildCity(scene, town({ buildings: [solid('far', [square(60, 60, 8)]), solid('near', [square(-3, 3, 6)])] }), 'high', quiet);
  city.update(camera(14), { x: 0, z: 0 }, 1);
  expect(city.stats().cut).toBe(1);
  const numbers = meshes(scene).flatMap((m) => [...(m.geometry.getAttribute('building')?.array ?? [])]);
  expect(new Set(numbers)).toEqual(new Set([0, 1]));
});

test('at every level the haze has closed before buildings are left out', async () => {
  const scene = new THREE.Scene();
  const city = await buildCity(scene, thirty(), 'high', quiet);
  for (const quality of ['high', 'medium', 'low'] as const) {
    city.setQuality(quality);
    city.update(camera(14.5), { x: 0, z: 0 }, 0.016);
    // Toward the side of a wide screen, the haze sees a building as nearer than it is.
    expect((scene.fog as THREE.Fog).far, quality).toBeLessThanOrEqual((QUALITY[quality].draw + 14.5) * Math.cos(Math.atan(Math.tan(rad(20)) * 1.43)));
    expect((scene.fog as THREE.Fog).far).toBeGreaterThan((scene.fog as THREE.Fog).near);
  }
});

test('only the block of a building whose doors can open pays for the holes in its walls', async () => {
  const scene = new THREE.Scene();
  const city = await buildCity(scene, thirty(), 'high', quiet);
  const holed = (): number => meshes(scene).filter((m) => (m.material as THREE.Material).customProgramCacheKey().includes('open') && m.geometry.getAttribute('position').count > 3).length;
  expect(holed()).toBe(0);
  city.setOpen([20]);
  expect(holed()).toBe(1);
  city.setOpen([0, 20]);
  expect(holed()).toBe(2);
  city.setOpen([]);
  expect(holed()).toBe(0);
});

test('whatever gets a shader ready has normals, or walls that use it after would be striped with their own shadow', async () => {
  const scene = new THREE.Scene();
  await buildCity(scene, thirty(), 'high', quiet);
  for (const m of meshes(scene).filter((m) => m.material instanceof THREE.MeshLambertMaterial)) expect(m.geometry.getAttribute('normal')).toBeDefined();
});
