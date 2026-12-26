import * as THREE from 'three';
import { expect, test } from 'vitest';
import { DoorLeaves, hungStep, InnerLeaves, type Stand, type Swing } from '../../../../src/render/inside/doors.ts';
import type { InnerLeaf, Leaves } from '../../../../src/sim/building/insideMesh.ts';

const NOBODY = { x: 50, y: 0, z: 50 };
const leaf: InnerLeaf = { look: 'wood', hinge: 1, rest: 0, into: [true, true], x: 0, z: 0, nx: 0, nz: 1, y: 0, width: 0.9, high: 2.1, wall: 3, door: 7 };
const front: Leaves = { x: 0, z: 0, nx: 0, nz: 1, y: 0, width: 1, high: 2.1, kind: 'swing', tile: 0, box: { from: 0, to: 29, top: 29 }, tint: [255, 255, 255], luck: [0, 0], wall: 2, outer: null, own: true, door: 4 };
const material = new THREE.MeshBasicMaterial();
const always = (how: NonNullable<ReturnType<Stand>>): Stand => () => how;
const highest = (mesh: THREE.Mesh, corners: number): number => Math.max(...Array.from({ length: corners }, (_, i) => mesh.geometry.getAttribute('position').getY(i)));

test('a door that is shut stays shut whoever stands before it, and one that was opened stays open when they are gone', () => {
  let s: Swing = { angle: 0, way: 0 };
  const go = (how: 'open' | 'shut', z: number): void => {
    for (let n = 0; n < 60; n++) s = hungStep(s, leaf, how, { x: 0, y: 0, z }, 1 / 60);
  };
  go('shut', -0.6);
  expect(s.angle).toBe(0);
  // They push it before them, out of their way.
  go('open', -0.6);
  expect(s.angle).toBeGreaterThan(1.4);
  go('open', 40);
  expect(s.angle).toBeGreaterThan(1.4);
  go('shut', 40);
  expect(s.angle).toBe(0);
});

test('a door that was found ajar stays so until somebody goes through', () => {
  let s: Swing = { angle: 0.5, way: 0 };
  const ajar = { ...leaf, rest: 0.5 };
  for (let n = 0; n < 30; n++) s = hungStep(s, ajar, 'open', NOBODY, 1 / 60);
  expect(s.angle).toBe(0.5);
  for (let n = 0; n < 60; n++) s = hungStep(s, ajar, 'open', { x: 0, y: 0, z: -0.5 }, 1 / 60);
  expect(s.angle).toBeGreaterThan(1.4);
});

test('a broken door lies on the floor, and nobody can point at it', () => {
  const inner = new InnerLeaves([leaf], material);
  const outer = new DoorLeaves([front], material);
  for (const l of [inner, outer]) {
    l.update(NOBODY, 1, ...((l === outer ? [undefined, always('shut')] : [always('shut')]) as never[]));
    expect(highest(l.mesh, 4)).toBeGreaterThan(2);
    expect([...l.lines(always('shut'), () => 1)]).toMatchObject([{ foot: 0, top: 1 }]);
    l.update(NOBODY, 1, ...((l === outer ? [undefined, always('broken')] : [always('broken')]) as never[]));
    expect(highest(l.mesh, 4)).toBeLessThan(0.12);
    expect([...l.lines(always('broken'), () => 1)]).toEqual([]);
  }
});

test('where a leaf can be pointed at is where it is drawn: across the door when shut, along the wall of the room when open', () => {
  const inner = new InnerLeaves([leaf], material);
  const [shut] = inner.lines(always('shut'), () => 99);
  expect(Math.abs((shut?.bx ?? 0) - (shut?.ax ?? 0))).toBeCloseTo(0.87, 1);
  expect(shut?.top).toBe(2.1);
  inner.update({ x: 0, y: 0, z: -0.6 }, 1, always('open'));
  const [open] = inner.lines(always('open'), () => 99);
  expect(Math.abs((open?.bz ?? 0) - (open?.az ?? 0))).toBeGreaterThan(0.8);
});

test('a door that is struck gives a little in its frame, falls back, and can be pointed at all the while', () => {
  const inner = new InnerLeaves([leaf], material);
  const outer = new DoorLeaves([front], material);
  const deepest = (mesh: THREE.Mesh, corners: number): number => Math.max(...Array.from({ length: corners }, (_, i) => Math.abs(mesh.geometry.getAttribute('position').getZ(i))));
  for (const l of [inner, outer]) {
    const go = (how: 'shut' | 'struck', seconds: number): number => {
      for (let t = 0; t < seconds; t += 1 / 60) l.update(NOBODY, 1 / 60, ...((l === outer ? [undefined, always(how)] : [always(how)]) as never[]));
      return deepest(l.mesh, 4);
    };
    const still = go('shut', 1);
    const struck = go('struck', 0.1);
    expect(struck - still).toBeGreaterThan(0.025);
    expect(struck - still).toBeLessThan(0.12);
    expect([...l.lines(always('struck'), () => 1)].length).toBeGreaterThan(0);
    expect(go('shut', 0.2)).toBeCloseTo(still, 5);
  }
});
