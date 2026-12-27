import * as THREE from 'three';
import { expect, test } from 'vitest';
import { drawWoundsOverlay } from '../../../src/art/person/sheet.ts';
import { type Weather, WEATHERS } from '../../../src/content/sky.ts';
import { PLACES } from '../../../src/content/wounds.ts';
import { skyAt } from '../../../src/sim/world/sun.ts';
import { cellBox, cellFor, personLight, createPerson, rowFor } from '../../../src/render/person.ts';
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

test('between two sides there is the way in between, and it does not flicker when somebody goes along the line', () => {
  const at = (degrees: number) => ({ x: Math.sin((degrees * Math.PI) / 180), z: -Math.cos((degrees * Math.PI) / 180) });
  // Degrees from away from the camera, turning to the right.
  expect([0, 45, 90, 135, 180, 225, 270, 315].map((d) => rowFor(at(d), 0))).toEqual([
    { row: 'up', flip: false }, { row: 'far', flip: false }, { row: 'side', flip: false }, { row: 'near', flip: false },
    { row: 'down', flip: false }, { row: 'near', flip: true }, { row: 'side', flip: true }, { row: 'far', flip: true },
  ]);
  expect([15, 30, 60, 75].map((d) => rowFor(at(d), 0).row)).toEqual(['up', 'far', 'far', 'side']);
  // Two keys held: exactly half way, whichever way the camera looks.
  for (let yaw = 0; yaw < 6.2; yaw += 0.7) {
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    const [ahead, right] = [{ x: -s, z: -c }, { x: c, z: -s }];
    expect(rowFor({ x: ahead.x + right.x, z: ahead.z + right.z }, yaw)).toEqual({ row: 'far', flip: false });
    expect(rowFor({ x: -ahead.x - right.x, z: -ahead.z - right.z }, yaw)).toEqual({ row: 'near', flip: true });
  }
});

test('walking goes through six drawings, eight a second, running through six others, and standing breathes', () => {
  expect(new Set(Array.from({ length: 60 }, (_, i) => cellFor(i / 40, 3.6)))).toEqual(new Set([8, 9, 10, 11, 12, 13]));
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
  // Without half of the uppermost of 72 rows of pixels.
  expect(box.max.y).toBeCloseTo((1.75 * 71.5) / 72, 5);
  expect((box.min.x + box.max.x) / 2).toBeCloseTo(12, 5);
  expect((box.min.z + box.max.z) / 2).toBeCloseTo(-7, 5);
  person.dispose();
  expect(scene.children).toHaveLength(0);
});

test('the person is as light as the world by day, and never darker than 55% at night', () => {
  const at = (hour: number, weather: Weather) => Math.max(...personLight(skyAt(hour * 60, weather))) / 255;
  expect(at(12, 'clear')).toBeGreaterThan(0.95);
  for (const weather of WEATHERS) for (let hour = 0; hour < 24; hour++) expect(at(hour, weather)).toBeGreaterThanOrEqual(0.55);
  expect(at(0, 'clear')).toBeLessThan(at(12, 'clear') - 0.2);
});

test('a drawing never shows a line of the one beside it on the sheet, even as a small float', () => {
  const sheet = { width: 14 * 48, height: 5 * 72, cell: { w: 48, h: 72 } } as const;
  for (let row = 0; row < 5; row++) for (let col = 0; col < 14; col++) {
    const { left, right, top, bottom } = cellBox(sheet, row, col);
    const pixel = (share: number, of: number): number => Math.floor(Math.fround(share) * of);
    expect([pixel(left, sheet.width), pixel(right, sheet.width), pixel(top, sheet.height), pixel(bottom, sheet.height)]).toEqual([col * 48, col * 48 + 47, row * 72, row * 72 + 71]);
  }
});

test('wound and bandage overlays draw marks for every place without rebuilding the base sheet', () => {
  const empty = drawWoundsOverlay([]);
  expect(empty.width).toBe(48);
  expect(empty.height).toBe(360);
  expect(empty.pixels.some((v) => v !== 0)).toBe(false);

  for (const place of PLACES) {
    const raw = drawWoundsOverlay([{ place, bound: false }]);
    const bound = drawWoundsOverlay([{ place, bound: true }]);
    expect(raw.pixels.some((v) => v !== 0)).toBe(true);
    expect(bound.pixels.some((v) => v !== 0)).toBe(true);
    expect(raw.pixels.some((v, i) => v !== bound.pixels[i])).toBe(true);
  }
});
