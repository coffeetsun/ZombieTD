import * as THREE from 'three';
import { expect, test } from 'vitest';
import { FIGURE, INKS, LIE, REEL, STANDS, turnedInks, WALKS } from '../../../src/art/person/turned.ts';
import { createRng } from '../../../src/core/rng.ts';
import { Figures, Inks } from '../../../src/render/figures.ts';
import { FLINCH, nearestSeen, type Placed, struckLevel, turnedCol } from '../../../src/render/turned.ts';
import { figureOf } from '../../../src/sim/person/crowd.ts';
import type { Body } from '../../../src/sim/zombie/body.ts';

const look = (n: number) => figureOf(1, 'street', n);
const wants = (...ns: number[]) => ns.map((n) => ({ figure: `street ${n}`, look: look(n) }));
const none = new Uint8Array(FIGURE.width * FIGURE.height);

test('figures are drawn a few cells a frame, the nearest first, and another of the same clothes stands in until then', () => {
  const figures = new Figures(4, none);
  expect(figures.layerOf('street 0')).toBeNull();
  let frames = 0;
  while (figures.ready < 1) {
    figures.update(wants(0, 1), 5);
    frames++;
  }
  expect(frames).toBeGreaterThan(5);
  expect(figures.layerOf('street 0')).toBe(1);
  expect(figures.layerOf('street 1')).toBe(1);
  expect(figures.layerOf('desk 3')).toBe(1);
  figures.update(wants(0, 1), 0, true);
  expect(figures.layerOf('street 1')).toBe(2);
});

test('when there is no more room those go that nobody asked for longest, and never one that is asked for now', () => {
  const figures = new Figures(4, none);
  figures.update(wants(0, 1, 2), 0, true);
  expect(figures.ready).toBe(3);
  // More than there is room for: the first three stay as they are.
  figures.update(wants(0, 1, 2, 3), 0, true);
  expect([0, 1, 2].map((n) => figures.layerOf(`street ${n}`))).toEqual([1, 2, 3]);
  figures.update(wants(0, 2, 3), 0, true);
  expect(figures.layerOf('street 3')).toBe(2);
  expect(figures.layerOf('street 0')).toBe(1);
});

test('everybody has a row of colours of their own, and gives it back', () => {
  const inks = new Inks<object>(3, new Uint8Array(INKS * 4));
  const [a, b, c] = [{}, {}, {}];
  const make = (): Uint8Array => new Uint8Array(INKS * 4).fill(9);
  const rows = [inks.rowOf(a, make), inks.rowOf(b, make)];
  expect(new Set(rows)).toEqual(new Set([1, 2]));
  expect(inks.rowOf(a, make)).toBe(rows[0]);
  expect(inks.rowOf(c, make)).toBeNull();
  inks.keep(new Set([b]));
  expect(inks.rowOf(c, make)).toBe(rows[0]);
});

const placed = (x: number, z: number, more: Partial<Placed> = {}): Placed => ({ body: {} as Body, x, y: 0, z, indoors: false, hidden: false, mark: null, marked: 0, ...more });
test('the nearest of those on the screen are drawn, and whoever is behind a wall comes later', () => {
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 1000);
  camera.position.set(0, 10, 10);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const seen = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  // One right behind the camera, one far to the side, and three before it.
  const list = [placed(0, 60), placed(200, 0), placed(0, -4), placed(1, 0), placed(0.5, 0, { hidden: true })];
  expect(nearestSeen(list, { x: 0, y: 0, z: 0 }, seen, 10)).toEqual([3, 2, 4]);
  expect(nearestSeen(list, { x: 0, y: 0, z: 0 }, seen, 1)).toEqual([3]);
});

test('they stand while they stand, go step by step as far as they get, and reach at arm\'s length and at doors', () => {
  const of = (more: Partial<Body>): Pick<Body, 'reaches' | 'state' | 'origin'> => ({ reaches: false, state: 'still', origin: { from: '', nth: 0 }, ...more });
  expect(turnedCol(of({}), { fast: 0, gone: 3 }, 1)).toBe(0);
  const walk = [0, 0.25, 0.5, 0.75].map((gone) => turnedCol(of({ state: 'drawn' }), { fast: 0.7, gone }, 1));
  expect(new Set(walk).size).toBe(WALKS);
  expect(Math.min(...walk)).toBe(STANDS);
  for (const b of [of({ reaches: true, state: 'hunting' }), of({ state: 'beating' })]) expect(turnedCol(b, { fast: 0.7, gone: 1 }, 1)).toBeGreaterThanOrEqual(STANDS + WALKS);
  expect(turnedCol(of({ state: 'hunting' }), { fast: 0.7, gone: 1, flinch: FLINCH }, 1)).toBe(REEL);
  // One that lies there and is kicked does not stand for a moment.
  expect(turnedCol(of({ act: { is: 'lies' } as never }), { fast: 0, gone: 0, flinch: FLINCH }, 1)).toBe(LIE);
});

test('a struck body gets a different 512-byte palette after a blow', () => {
  expect(struckLevel(0, 100)).toBe(0);
  expect(struckLevel(5, 100)).toBe(1);
  expect(struckLevel(50, 100)).toBe(2);
  expect(struckLevel(0, 100, true)).toBe(3);

  const inks = new Inks<object>(4, new Uint8Array(INKS * 4));
  const body = {};
  const whoLook = look(0);
  const before = turnedInks(whoLook, createRng(7).fork('hurt', 'z1'), 0);
  const after = turnedInks(whoLook, createRng(7).fork('hurt', 'z1'), 1);
  expect(before.byteLength).toBe(512);
  expect(after.byteLength).toBe(512);
  expect(Buffer.compare(before, after)).not.toBe(0);

  const row = inks.rowOf(body, () => before, 0);
  expect(row).not.toBeNull();
  const data = inks.texture.image.data as Uint8Array;
  const sliceBefore = data.slice((row as number) * 512, ((row as number) + 1) * 512);
  expect(inks.rowOf(body, () => after, 1)).toBe(row);
  const sliceAfter = data.slice((row as number) * 512, ((row as number) + 1) * 512);
  expect(Buffer.compare(sliceBefore, sliceAfter)).not.toBe(0);
});
