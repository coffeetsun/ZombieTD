import { expect, test } from 'vitest';
import { contains } from '../../../../src/core/poly.ts';
import { buildBuildings } from '../../../../src/sim/city/buildings.ts';
import { SURFACES, type SurfaceId, tileIndex } from '../../../../src/content/surfaces.ts';
import { flaws, type Triangle, triangles } from '../../../helpers/mesh.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

type Shape = Parameters<typeof solid>;
const build = (...shapes: Shape[]) => buildBuildings(town({ buildings: shapes.map((s) => solid(...s)) }), 200);
const allTriangles = (...shapes: Shape[]): Triangle[] => build(...shapes).chunks.flatMap((c) => triangles(c.mesh));
const walls = (list: Triangle[]) => list.filter((t) => t.normal[1] === 0);
const roofs = (list: Triangle[]) => list.filter((t) => t.normal[1] === 1);
const under = (list: Triangle[]) => list.filter((t) => t.normal[1] === -1);
const corners = (list: Triangle[]) => list.flatMap((t) => t.points);

test('a box has four walls and a roof, all inside the box and facing out', () => {
  const { chunks } = build(['a', [square(0, 0, 10)]]);
  expect(chunks).toHaveLength(1);
  const mesh = chunks[0]?.mesh;
  if (!mesh) throw new Error('no mesh');
  expect(flaws(mesh)).toEqual([]);
  const list = triangles(mesh);
  expect(walls(list)).toHaveLength(8);
  expect(roofs(list)).toHaveLength(2);
  for (const [x, y, z] of corners(list)) {
    expect(x >= 0 && x <= 10 && z >= 0 && z <= 10 && (y === 0 || y === 9 || Math.abs(y - 9.6) < 1e-5)).toBe(true);
  }
  for (const t of walls(list)) expect((t.middle[0] - 5) * t.normal[0] + (t.middle[2] - 5) * t.normal[2]).toBeGreaterThan(0);
});

test('a ring that turns the other way faces out all the same', () => {
  const list = allTriangles(['a', [[0, 0, 0, 10, 10, 10, 10, 0]]]);
  for (const t of walls(list)) expect((t.middle[0] - 5) * t.normal[0] + (t.middle[2] - 5) * t.normal[2]).toBeGreaterThan(0);
  expect(roofs(list)).toHaveLength(2);
});

test('a hole has walls that face into it and no roof over it', () => {
  const rings = [square(0, 0, 20), square(8, 8, 4)];
  const list = allTriangles(['a', rings]);
  const inner = walls(list).filter((t) => t.middle[0] > 7 && t.middle[0] < 13 && t.middle[2] > 7 && t.middle[2] < 13);
  expect(inner).toHaveLength(8);
  for (const t of inner) expect((t.middle[0] - 10) * t.normal[0] + (t.middle[2] - 10) * t.normal[2]).toBeLessThan(0);
  expect(roofs(list).length).toBeGreaterThan(0);
  for (const t of roofs(list)) expect(contains(rings, t.middle[0], t.middle[2])).toBe(true);
});

test('a raised part has an underside and nothing below it', () => {
  const list = allTriangles(['a', [square(0, 0, 10)], 12, { parts: [{ rings: [square(0, 0, 10)], base: 6, height: 12 }] }]);
  expect(Math.min(...corners(list).map((p) => p[1]))).toBe(6);
  expect(under(list)).toHaveLength(2);
  for (const t of under(list)) expect(t.middle[1]).toBe(6);
  // One that stands on the ground needs none.
  expect(under(allTriangles(['b', [square(0, 0, 10)]]))).toEqual([]);
});

test('with parts, the main outline is not drawn', () => {
  const list = allTriangles(['a', [square(0, 0, 50)], 12, { parts: [{ rings: [square(0, 0, 10)], base: 0, height: 12 }] }]);
  expect(Math.max(...corners(list).map((p) => p[0]))).toBe(10);
});

test('ranges cover every index once, and say where each building is', () => {
  const { chunks } = build(['a', [square(0, 0, 10)]], ['b', [square(20, 0, 5)], 30], ['c', [square(500, 500, 5)]], ['d', [square(40, 0, 5, 8)]]);
  expect(chunks).toHaveLength(2);
  const seen: number[] = [];
  for (const { mesh, ranges } of chunks) {
    let next = 0;
    for (const r of ranges) {
      expect(r.firstIndex).toBe(next);
      next += r.indexCount;
      seen.push(r.building);
    }
    expect(next).toBe(mesh.indexes.length);
  }
  expect(seen.toSorted()).toEqual([0, 1, 2, 3]);
  expect(chunks.flatMap((c) => c.ranges).find((r) => r.building === 1)).toMatchObject({ minY: 0, maxY: 30.6, box: [20, 0, 25, 5] });
});

test('buildings go into chunks by where their middle is', () => {
  const { chunks } = build(['a', [square(190, -30, 15)]], ['b', [square(195, -30, 15)]]);
  expect(chunks.map((c) => [c.cx, c.cz])).toEqual([[0, -1], [1, -1]]);
});

test('broken and tiny shapes give nothing, and do not throw', () => {
  expect(allTriangles(['a', [[0, 0, 5, 5]]], ['b', [[0, 0, 5, 5, 0, 0]]], ['c', [square(0, 0, 0.7)]], ['d', []], ['e', [[0, 0, 5, 0, 10, 0]]])).toEqual([]);
  // A tiny hole is filled in.
  expect(walls(allTriangles(['a', [square(0, 0, 10), square(4, 4, 0.5)]]))).toHaveLength(8);
});

test('ugly outlines never reach outside themselves', () => {
  const bow = [0, 0, 10, 10, 10, 0, 0, 12];
  const pinched = [0, 0, 10, 0, 10, 10, 5, 0, 0, 10];
  const round = Array.from({ length: 200 }, (_, i) => [50 + 20 * Math.cos((i * Math.PI) / 100), 50 + 20 * Math.sin((i * Math.PI) / 100)]).flat();
  const list = allTriangles(['a', [bow]], ['b', [pinched]], ['c', [round]]);
  for (const p of corners(list)) for (const v of p) expect(v >= 0 && v <= 70).toBe(true);
  const disc = roofs(list).filter((t) => t.middle[0] > 25);
  expect(disc).toHaveLength(198);
});

/** What is written at the corners of one building's walls, or of what lies flat on it. */
const written = (chunk: ReturnType<typeof build>['chunks'][number], building: number, wall: boolean): { facts: Set<string>; tiles: Set<string>; bays: Set<number> } => {
  const { mesh, ranges } = chunk;
  const r = ranges.find((range) => range.building === building);
  const from = r?.firstIndex ?? 0;
  const used = [...mesh.indexes.slice(from, from + (r?.indexCount ?? 0))].filter((v) => (mesh.normals[v * 3 + 1] === 0) === wall);
  const four = (list: ArrayLike<number>, v: number): string => Array.from({ length: 4 }, (_, i) => list[v * 4 + i]).join();
  return { facts: new Set(used.map((v) => four(mesh.facts, v))), tiles: new Set(used.map((v) => four(mesh.tiles, v))), bays: new Set(used.map((v) => mesh.walls[v * 4] ?? -1)) };
};

test('walls know their storeys, their bays and where the solid begins', () => {
  const { chunks } = build(['a', [square(0, 0, 13)], 10.5, { floors: [4.5, 3, 3] }], ['b', [square(20, 0, 10)], 12, { floors: [4, 4, 4], parts: [{ rings: [square(20, 0, 10)], base: 4, height: 12 }] }]);
  const chunk = chunks[0];
  if (!chunk) throw new Error('no chunk');
  expect(chunk.mesh.facts).toHaveLength((chunk.mesh.positions.length / 3) * 4);
  expect(written(chunk, 0, true).facts).toEqual(new Set(['0,4.5,3,3']));
  expect(written(chunk, 0, true).bays).toEqual(new Set([4]));
  expect(written(chunk, 1, true).facts).toEqual(new Set(['4,0,4,2']));
});

const tile = (id: SurfaceId): number => tileIndex(id);
const partOf = (layer: number): string => SURFACES[layer] ?? '';

test('a wall holds the tiles of its style, and flats over a shop have a shop on the street', () => {
  const place = town({
    buildings: [solid('a', [square(-5, 6, 12)], 12, { kind: 'flats', shops: [0] }), solid('b', [square(-5, 18.3, 12)], 12, { kind: 'flats' })],
    streets: [street([-50, 0, 50, 0])],
  });
  const [chunk] = buildBuildings(place, 1000).chunks.filter((c) => c.ranges.length === 2);
  if (!chunk) throw new Error('no chunk');
  const walls = [...written(chunk, 0, true).tiles].map((t) => t.split(',').map((n) => partOf(Number(n))));
  const street0 = walls.filter(([ground]) => ground?.startsWith('front-'));
  expect(street0).toHaveLength(1);
  const [ground, upper, top, blank] = street0[0] ?? [];
  expect(ground).toMatch(/^front-.*-open$/);
  expect(upper).toMatch(/^flats-.*-upper$/);
  expect(top).toBe(upper?.replace('upper', 'top'));
  expect(blank).toBe(upper?.replace('upper', 'blank'));
  // Where the two stand back to back there is no window.
  expect(walls.some((parts) => parts.every((p) => p.endsWith('-blank')))).toBe(true);
});

test('bays are counted from left to right, seen from outside, whichever way the ring turns', () => {
  for (const ring of [square(0, 0, 12), [0, 0, 0, 12, 12, 12, 12, 0]]) {
    const mesh = build(['a', [ring]]).chunks[0]?.mesh;
    if (!mesh) throw new Error('no mesh');
    const n = mesh.normals;
    const at = (i: number) => ({ x: mesh.positions[i * 3] ?? 0, z: mesh.positions[i * 3 + 2] ?? 0, u: mesh.uvs[i * 2] ?? 0 });
    for (let t = 0; t < mesh.indexes.length; t += 3) {
      const [a, b, c] = [mesh.indexes[t], mesh.indexes[t + 1], mesh.indexes[t + 2]] as [number, number, number];
      if (n[a * 3 + 1] !== 0) continue;
      // To the right of somebody who looks at the wall.
      const [rx, rz] = [n[a * 3 + 2] ?? 0, -(n[a * 3] ?? 0)];
      for (const [p, q] of [[a, b], [b, c]] as const) {
        const [s, e] = [at(p), at(q)];
        expect(e.u - s.u).toBeCloseTo((e.x - s.x) * rx + (e.z - s.z) * rz, 4);
      }
    }
  }
});

test('a flat roof has a parapet 0.6 m high, and a house a pitched roof without one', () => {
  const flat = allTriangles(['a', [square(0, 0, 10)], 9]);
  expect(Math.max(...corners(walls(flat)).map((p) => p[1]))).toBeCloseTo(9.6, 5);
  const { chunks } = build(['h', [square(0, 0, 10, 8)], 6, { kind: 'house' }]);
  const mesh = chunks[0]?.mesh;
  if (!mesh) throw new Error('no mesh');
  expect(flaws(mesh)).toEqual([]);
  const top = Math.max(...corners(triangles(mesh)).map((p) => p[1]));
  expect(top).toBeCloseTo(8.4, 5);
  const layers = new Set(mesh.tiles.filter((_, i) => i % 4 === 0));
  expect(layers.has(tile('roof-tile-a')) || layers.has(tile('roof-tile-b'))).toBe(true);
  // The roof reaches 0.3 m past the walls.
  expect(Math.min(...corners(triangles(mesh)).map((p) => p[2]))).toBeCloseTo(-0.3, 5);
});

test('trims hold no broken triangles, and belong to buildings of the same chunk', () => {
  const { chunks } = build(['a', [square(0, 0, 30, 12)], 24, { kind: 'flats' }], ['b', [square(0, 40, 9)], 9, { kind: 'shop' }]);
  for (const c of chunks) {
    expect(flaws(c.trim)).toEqual([]);
    expect(c.trim.indexes.length).toBeGreaterThan(0);
    expect(c.trimOf.length).toBe(c.trim.positions.length / 3);
    for (const n of c.trimOf) expect(c.ranges.some((r) => r.building === n)).toBe(true);
  }
});

test('the same place gives the same bytes', () => {
  const shapes: Shape[] = [['a', [square(0, 0, 20), square(5, 5, 5)]], ['b', [square(300, 0, 7)], 40]];
  expect(build(...shapes)).toEqual(build(...shapes));
});
