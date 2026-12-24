import { expect, test } from 'vitest';
import { contains } from '../../../../src/core/poly.ts';
import { buildBuildings } from '../../../../src/sim/city/buildings.ts';
import { flaws, type Triangle, triangles } from '../../../helpers/mesh.ts';
import { solid, square, town } from '../../../helpers/places.ts';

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
    expect(x >= 0 && x <= 10 && z >= 0 && z <= 10 && (y === 0 || y === 9)).toBe(true);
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
  expect(chunks.flatMap((c) => c.ranges).find((r) => r.building === 1)).toMatchObject({ minY: 0, maxY: 30, box: [20, 0, 25, 5] });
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

test('walls know their floors, and roofs have none', () => {
  const { chunks } = build(['a', [square(0, 0, 10)], 10.5, { floors: [4.5, 3, 3] }], ['b', [square(20, 0, 10)], 12, { floors: [12], parts: [{ rings: [square(20, 0, 10)], base: 6, height: 12 }] }]);
  const chunk = chunks[0];
  if (!chunk) throw new Error('no chunk');
  const { mesh, facts, ranges } = chunk;
  expect(facts).toHaveLength(mesh.positions.length);
  const of = (building: number, wall: boolean): Set<string> => {
    const r = ranges.find((range) => range.building === building);
    const from = r?.firstIndex ?? 0;
    const used = [...mesh.indexes.slice(from, from + (r?.indexCount ?? 0))].filter((v) => (mesh.normals[v * 3 + 1] === 0) === wall);
    return new Set(used.map((v) => [...facts.slice(v * 3, v * 3 + 3)].join()));
  };
  expect(of(0, true)).toEqual(new Set(['4.5,3,0']));
  expect(of(0, false)).toEqual(new Set(['0,0,0']));
  expect(of(1, true)).toEqual(new Set(['12,12,6']));
});

test('roofs are lighter than walls, and a kind has its own colour', () => {
  const light = (list: Uint8Array, v: number) => (list[v * 3] ?? 0) + (list[v * 3 + 1] ?? 0) + (list[v * 3 + 2] ?? 0);
  const { chunks } = build(['a', [square(0, 0, 10)], 9, { kind: 'hospital' }]);
  const mesh = chunks[0]?.mesh;
  if (!mesh) throw new Error('no mesh');
  const wall = mesh.normals.findIndex((n, i) => i % 3 === 1 && n === 0);
  const roof = mesh.normals.findIndex((n, i) => i % 3 === 1 && n === 1);
  expect(light(mesh.colours, (roof - 1) / 3)).toBeGreaterThan(light(mesh.colours, (wall - 1) / 3));
  expect(mesh.colours[0] ?? 0).toBeGreaterThan((mesh.colours[2] ?? 0) * 1.5);
});

test('the same place gives the same bytes', () => {
  const shapes: Shape[] = [['a', [square(0, 0, 20), square(5, 5, 5)]], ['b', [square(300, 0, 7)], 40]];
  expect(build(...shapes)).toEqual(build(...shapes));
});
