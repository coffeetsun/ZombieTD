import type { MeshData } from '../../src/sim/city/mesh.ts';

export type Point = [x: number, y: number, z: number];
export interface Triangle {
  points: [Point, Point, Point];
  normal: Point;
  middle: Point;
}

export function vertices(mesh: MeshData): Point[] {
  const p = mesh.positions;
  return Array.from({ length: p.length / 3 }, (_, i): Point => [p[i * 3] ?? 0, p[i * 3 + 1] ?? 0, p[i * 3 + 2] ?? 0]);
}

/** The triangles, with the normal written at their first corner. */
export function triangles(mesh: MeshData): Triangle[] {
  const all = vertices(mesh);
  const at = (i: number): Point => all[mesh.indexes[i] ?? -1] ?? [Number.NaN, Number.NaN, Number.NaN];
  const n = mesh.normals;
  return Array.from({ length: mesh.indexes.length / 3 }, (_, t) => {
    const points: [Point, Point, Point] = [at(t * 3), at(t * 3 + 1), at(t * 3 + 2)];
    const v = mesh.indexes[t * 3] ?? -1;
    const mean = (k: 0 | 1 | 2): number => (points[0][k] + points[1][k] + points[2][k]) / 3;
    return { points, normal: [n[v * 3] ?? 0, n[v * 3 + 1] ?? 0, n[v * 3 + 2] ?? 0], middle: [mean(0), mean(1), mean(2)] };
  });
}

/** Which way the corners say the triangle faces. Not of unit length: twice its area. */
export function facing({ points: [a, b, c] }: Triangle): Point {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}

/** What is wrong with a mesh, or nothing. */
export function flaws(mesh: MeshData): string[] {
  const out: string[] = [];
  const count = mesh.positions.length / 3;
  if (mesh.normals.length !== count * 3 || mesh.uvs.length !== count * 2 || [mesh.tiles, mesh.more, mesh.tints, mesh.facts, mesh.walls].some((l) => l.length !== count * 4)) out.push('lists of different lengths');
  if (mesh.positions.some((v) => !Number.isFinite(v))) out.push('a position is not a number');
  if (mesh.uvs.some((v) => !Number.isFinite(v)) || mesh.facts.some((v) => !Number.isFinite(v)) || mesh.walls.some((v) => !Number.isFinite(v))) out.push('a fact is not a number');
  if (mesh.normals.some((v) => !Number.isFinite(v))) out.push('a normal is not a number');
  for (let i = 0; i < count; i++) {
    const long = Math.hypot(mesh.normals[i * 3] ?? 0, mesh.normals[i * 3 + 1] ?? 0, mesh.normals[i * 3 + 2] ?? 0);
    if (Math.abs(long - 1) > 1e-4) {
      out.push(`normal ${i} is ${long} long`);
      break;
    }
  }
  if (mesh.indexes.length % 3 !== 0 || mesh.indexes.some((i) => i >= count)) out.push('an index points nowhere');
  for (const t of triangles(mesh)) {
    const f = facing(t);
    if (f[0] * t.normal[0] + f[1] * t.normal[1] + f[2] * t.normal[2] < -1e-3) {
      out.push(`a triangle at ${t.middle} faces away from its normal`);
      break;
    }
  }
  return out;
}
