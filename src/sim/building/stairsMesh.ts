import { insideIndex, type InsideId } from '../../content/surfaces.ts';
import { type Brush, CUT, FLOOR, MeshBuilder, type MeshData, plain, type Point } from '../city/mesh.ts';
import { at, type Core, longOf } from './cores.ts';
import { turnHeight } from './floorWalk.ts';
import type { Frame } from './frame.ts';
import type { Storey } from './storeys.ts';

/** About how high one step is, in metres. */
const STEP = 0.17;
const SLAB = 0.14;
const RAIL = 0.92;
const POST = 0.04;

const wears = (tile: InsideId): Brush => plain(insideIndex(tile), [255, 255, 255], CUT.follow);

/** How many steps one flight of this height has. */
export const stepsIn = (rise: number): number => Math.max(2, Math.round(rise / STEP));

/** Every stair from one storey up to the next, as it is seen from both. For each corner one more than the core's id, or 0 for the rails around holes. */
export function stairsMesh(frame: Frame, storey: Storey): { mesh: MeshData; wallOf: Float32Array } | null {
  const mesh = new MeshBuilder();
  const coreOf: number[] = [];
  const note = (n: number): void => {
    while (coreOf.length < mesh.corners) coreOf.push(n);
  };
  for (const c of frame.cores) {
    if (c.from <= storey.floor && c.to > storey.floor) stair(mesh, c, storey);
    note(c.id + 1);
    if (c.from < storey.floor && c.to >= storey.floor) guard(mesh, c, storey);
    note(0);
  }
  return mesh.corners > 0 ? { mesh: mesh.done(), wallOf: Float32Array.from(coreOf) } : null;
}

type Uv = (p: Point, i: number) => readonly [number, number];
const FLAT: Uv = ([x, , z]) => [x / 3, z / 3];

function stair(mesh: MeshBuilder, c: Core, storey: Storey): void {
  const { turns, tall } = turnHeight(c, storey.height);
  const long = longOf(c);
  const p = (u: number, y: number, v: number): Point => {
    const [x, z] = at(c, u, v);
    return [x, y, z];
  };
  const up: Point = [0, 1, 0];
  const [cos, sin] = [Math.cos(c.turn), Math.sin(c.turn)];
  const along = (way: 1 | -1): Point => [cos * way, 0, sin * way];
  const across = (way: 1 | -1): Point => [-sin * way, 0, cos * way];
  for (let k = 0; k < turns; k++) {
    const base = storey.base + FLOOR + k * tall;
    for (const [side, foot] of [[-1, base], [1, base + tall / 2]] as const) {
      const [v0, v1] = side < 0 ? [-c.lane, 0] : [0, c.lane];
      const n = stepsIn(tall / 2);
      const [rise, deep] = [tall / 2 / n, c.run / n];
      // The first flight climbs away from the front, the second back toward it.
      const u = (i: number): number => (side < 0 ? c.land + deep * i : c.land + c.run - deep * i);
      for (let i = 0; i < n; i++) {
        const y = foot + rise * (i + 1);
        // The last step is the landing itself.
        mesh.brush = wears('tread');
        if (i < n - 1) mesh.face([p(u(i), y, v0), p(u(i + 1), y, v0), p(u(i + 1), y, v1), p(u(i), y, v1)], up, (_, q) => [q === 0 || q === 1 ? 0 : (v1 - v0) / 3, q === 0 || q === 3 ? 0.005 : 0.08]);
        mesh.brush = wears('stair-side');
        mesh.face([p(u(i), y - rise, v0), p(u(i), y, v0), p(u(i), y, v1), p(u(i), y - rise, v1)], along(side < 0 ? -1 : 1), (_, q) => [q > 1 ? (v1 - v0) / 3 : 0, q === 1 || q === 2 ? 0 : rise / 3]);
        // Both cheeks, down to the slab.
        for (const [v, way] of [[v0, -1], [v1, 1]] as const) mesh.face([p(u(i), y - rise - SLAB, v), p(u(i), y, v), p(u(i + 1), y, v), p(u(i + 1), y - SLAB, v)], across(way), ([x, h, z]) => [(x + z) / 3, h / 3]);
      }
      mesh.face([p(u(0), foot - SLAB, v0), p(u(n), foot + tall / 2 - SLAB, v0), p(u(n), foot + tall / 2 - SLAB, v1), p(u(0), foot - SLAB, v1)], [0, -1, 0], FLAT);
      // The rail between the flights.
      const v = side * 0.03;
      rail(mesh, (t, y) => p(u(n * t), foot + (tall / 2) * t + y, v), c.run);
    }
    landing(base + tall / 2, c.land + c.run, long, -1);
    // Between two turns there is a landing at the front as well.
    if (k > 0) landing(base, 0, c.land, 1);
  }

  function landing(y: number, u0: number, u1: number, way: 1 | -1): void {
    mesh.brush = wears('floor-concrete');
    mesh.face([p(u0, y, -c.lane), p(u1, y, -c.lane), p(u1, y, c.lane), p(u0, y, c.lane)], up, FLAT);
    mesh.brush = wears('stair-side');
    mesh.face([p(u0, y - SLAB, -c.lane), p(u1, y - SLAB, -c.lane), p(u1, y - SLAB, c.lane), p(u0, y - SLAB, c.lane)], [0, -1, 0], FLAT);
    const edge = way > 0 ? u1 : u0;
    mesh.face([p(edge, y - SLAB, -c.lane), p(edge, y, -c.lane), p(edge, y, c.lane), p(edge, y - SLAB, c.lane)], along(way), ([x, h, z]) => [(x + z) / 3, h / 3]);
    for (const [v, w] of [[-c.lane, -1], [c.lane, 1]] as const) mesh.face([p(u0, y - SLAB, v), p(u0, y, v), p(u1, y, v), p(u1, y - SLAB, v)], across(w), ([x, h, z]) => [(x + z) / 3, h / 3]);
  }
}

/** A rail along a line: `spot` gives a point so far along it and so high above its foot. */
function rail(mesh: MeshBuilder, spot: (t: number, y: number) => Point, long: number): void {
  mesh.brush = wears('handrail');
  const way = ([a, b]: readonly [Point, Point]): Point => [b[2] - a[2], 0, a[0] - b[0]];
  const toward = way([spot(0, 0), spot(1, 0)]);
  mesh.face([spot(0, RAIL - 0.07), spot(1, RAIL - 0.07), spot(1, RAIL), spot(0, RAIL)], toward, (_, i) => [i === 1 || i === 2 ? long / 3 : 0, i < 2 ? 0.2 : 0]);
  const posts = Math.max(1, Math.round(long / 0.8));
  for (let k = 0; k <= posts; k++) {
    const [a, b] = [Math.max(0, k / posts - POST / 2 / long), Math.min(1, k / posts + POST / 2 / long)];
    mesh.face([spot(a, 0), spot(b, 0), spot(b, RAIL - 0.05), spot(a, RAIL - 0.05)], toward, (_, i) => [i === 1 || i === 2 ? 0.02 : 0, i < 2 ? 0.9 : 0.4]);
  }
}

/** Around the hole that a stair comes up through, where it has no walls, and across its first lane where nothing goes further up. */
function guard(mesh: MeshBuilder, c: Core, storey: Storey): void {
  const y = storey.base + FLOOR;
  const long = longOf(c);
  const line = (u0: number, v0: number, u1: number, v1: number): void =>
    rail(mesh, (t, high) => {
      const [x, z] = at(c, u0 + (u1 - u0) * t, v0 + (v1 - v0) * t);
      return [x, y + high, z];
    }, Math.hypot(u1 - u0, v1 - v0));
  if (c.to === storey.floor) line(c.land, -c.lane, c.land, 0);
  if (!c.open) return;
  line(c.land, -c.lane, long, -c.lane);
  line(c.land, c.lane, long, c.lane);
  line(long, -c.lane, long, c.lane);
}
