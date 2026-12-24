import { expect, test } from 'vitest';
import { Cutaway, hitsSolid, toCut } from '../../../../src/render/city/cutaway.ts';
import type { BuildingRange } from '../../../../src/sim/city/buildings.ts';
import { solid, square, town } from '../../../helpers/places.ts';

const range = (building: number, x: number, z: number, w: number, maxY = 20, minY = 0): BuildingRange => ({ building, firstIndex: 0, indexCount: 0, minY, maxY, box: [x, z, x + w, z + w] });
/** The person is in the middle and the camera to the south of them, looking down at 45 degrees. */
const PERSON = { x: 0, z: 0 };
const CAMERA = { x: 0, y: 11, z: 10 };

test('a building between the camera and the person is cut', () => {
  expect(toCut([range(7, -3, 2, 6)], CAMERA, PERSON)).toEqual([7]);
});

test('one beside the line, behind the person, or too low to be in the way is not', () => {
  expect(toCut([range(1, 5, 2, 6)], CAMERA, PERSON)).toEqual([]);
  expect(toCut([range(2, -3, -8, 6)], CAMERA, PERSON)).toEqual([]);
  expect(toCut([range(3, -1, 5, 1, 3)], CAMERA, PERSON)).toEqual([]);
  // A roof high over the line, with nothing under it.
  expect(toCut([range(4, -1, 3, 2, 30, 20)], CAMERA, PERSON)).toEqual([]);
});

test('one that the camera is in, or right beside, is cut', () => {
  expect(toCut([range(5, -20, 9, 40, 50)], CAMERA, PERSON)).toEqual([5]);
  expect(toCut([range(6, 1.5, 9, 10, 50)], CAMERA, PERSON)).toEqual([6]);
  expect(toCut([range(6, 2.5, 9, 10, 50)], CAMERA, PERSON)).toEqual([]);
});

test('from far away nothing is cut', () => {
  const between = range(7, -3, 20, 6, 60);
  expect(toCut([between], { x: 0, y: 40, z: 40 }, PERSON)).toEqual([7]);
  expect(toCut([between], { x: 0, y: 177, z: 177 }, PERSON)).toEqual([]);
});

test('one that begins before the camera can see it is cut', () => {
  const near = range(6, 3.5, 9, 10, 50);
  expect(toCut([near], CAMERA, PERSON)).toEqual([]);
  expect(toCut([near], { ...CAMERA, near: 2.4 }, PERSON)).toEqual([6]);
});

test('a closer look can say that only the box is in the way', () => {
  // An L around the person's corner: its box holds them, its walls do not hide them.
  const rings = [[-10, -10, 10, -10, 10, -2, -2, -2, -2, 10, -10, 10]];
  const parts = [{ rings, base: 0, height: 20 }];
  const around = range(0, -10, -10, 20);
  expect(toCut([around], CAMERA, PERSON)).toEqual([0]);
  const closer = (_: number, from: typeof CAMERA, to: typeof CAMERA): boolean => hitsSolid(parts, from, to);
  expect(toCut([around], CAMERA, PERSON, closer)).toEqual([]);
  expect(toCut([around], { x: -14, y: 11, z: 0 }, PERSON, closer)).toEqual([0]);
});

test('a line goes through a solid, over it, under it and through its courtyard', () => {
  const block = [{ rings: [square(0, 0, 20), square(5, 5, 10)], base: 4, height: 10 }];
  const at = (x: number, y: number, z = 10) => ({ x, y, z });
  expect(hitsSolid(block, at(-5, 6), at(10, 6))).toBe(true);
  expect(hitsSolid(block, at(-5, 12), at(30, 11))).toBe(false);
  expect(hitsSolid(block, at(-5, 2), at(30, 3))).toBe(false);
  expect(hitsSolid(block, at(6, 6), at(14, 6))).toBe(false);
  expect(hitsSolid(block, at(2, 6), at(3, 6))).toBe(true);
  // Straight down through a roof.
  expect(hitsSolid(block, at(2, 20), at(2, 1))).toBe(true);
});

test('6,000 buildings take under a millisecond', () => {
  const many = Array.from({ length: 6000 }, (_, i) => range(i, (i % 78) * 20 - 780, Math.floor(i / 78) * 20 - 780, 15));
  for (let i = 0; i < 200; i++) toCut(many, CAMERA, PERSON);
  const began = performance.now();
  for (let i = 0; i < 100; i++) toCut(many, { ...CAMERA, x: i / 10 }, PERSON);
  expect((performance.now() - began) / 100).toBeLessThan(1);
});

test('a cut eases in and out over 0.15 s, down to one metre', () => {
  const place = town({ buildings: [solid('a', [square(50, 50, 9)]), solid('b', [square(-3, 2, 6)], 21)] });
  const cutaway = new Cutaway(place, [range(0, 50, 50, 9, 9), range(1, -3, 2, 6, 21)]);
  const level = (): number => cutaway.levelOf(1);
  expect(level()).toBeGreaterThan(1000);
  cutaway.update(CAMERA, PERSON, 0.05);
  const first = level();
  expect(first).toBeLessThan(21);
  expect(first).toBeGreaterThan(1);
  cutaway.update(CAMERA, PERSON, 0.05);
  expect(level()).toBeLessThan(first);
  cutaway.update(CAMERA, PERSON, 0.06);
  expect(level()).toBe(1);
  expect(cutaway.levelOf(0)).toBeGreaterThan(1000);
  // The person walks away, and it rises again.
  cutaway.update({ x: 0, y: 11, z: -90 }, { x: 0, z: -100 }, 0.05);
  expect(level()).toBeGreaterThan(1);
  cutaway.update({ x: 0, y: 11, z: -90 }, { x: 0, z: -100 }, 0.2);
  expect(level()).toBeGreaterThan(1000);
  cutaway.update(CAMERA, PERSON, Infinity);
  expect(level()).toBe(1);
});

test('a person whom only the parapet hides is seen again', () => {
  // The line to their feet goes 0.3 m over the roof, and through the wall around it.
  const place = town({ buildings: [solid('a', [square(-3, 1, 6)], 1.2)] });
  const cutaway = new Cutaway(place, [range(0, -3, 1, 6, 1.8)]);
  cutaway.update({ x: 0, y: 11, z: 10 }, PERSON, Infinity);
  expect(cutaway.levelOf(0)).toBeLessThan(1.3);
});
