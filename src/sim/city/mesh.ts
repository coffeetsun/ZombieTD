import earcut, { deviation } from 'earcut';
import { area } from '../../core/poly.ts';

/** A shape ready to draw: corners, which way each faces, colours, and triangles as indexes into the corners. */
export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  /** Red, green and blue as they are written in the tables. */
  colours: Uint8Array;
  indexes: Uint32Array;
}

export type Colour = readonly [r: number, g: number, b: number];

export const colourOf = (hex: string): Colour => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

export const shade = ([r, g, b]: Colour, by: number): Colour => {
  const channel = (v: number): number => Math.min(255, Math.round(v * by));
  return [channel(r), channel(g), channel(b)];
};

/** The first colour with this share of the second in it. */
export const blend = (a: Colour, b: Colour, share: number): Colour => {
  const channel = (i: 0 | 1 | 2): number => Math.round(a[i] + (b[i] - a[i]) * share);
  return [channel(0), channel(1), channel(2)];
};

/** Smaller rings than this, in square metres, are not worth drawing. */
const SMALLEST = 1;
/** A flat shape whose triangles miss its area by more than this share came from a broken outline. */
const WORST_MISS = 0.01;

/** The ring without repeated points, or null when it is broken or tiny. */
export function soundRing(ring: readonly number[]): number[] | null {
  const out: number[] = [];
  for (let i = 0; i + 1 < ring.length; i += 2) {
    const [x, z] = [ring[i] as number, ring[i + 1] as number];
    if (x !== out.at(-2) || z !== out.at(-1)) out.push(x, z);
  }
  while (out.length > 2 && out[0] === out.at(-2) && out[1] === out.at(-1)) out.length -= 2;
  return out.length >= 6 && Math.abs(area(out)) >= SMALLEST ? out : null;
}

/** An outline and its holes without what is broken or tiny. Null when the outline itself is. */
export function soundRings(rings: readonly (readonly number[])[]): number[][] | null {
  const outer = soundRing(rings[0] ?? []);
  return outer && [outer, ...rings.slice(1).map(soundRing).filter((hole) => hole !== null)];
}

/** The inside of an outline as triangles: corner numbers over all the rings in a row. Null when it cannot be filled. */
export function fillRings(rings: readonly number[][]): number[] | null {
  const flat = rings.flat();
  const holes: number[] = [];
  let corners = 0;
  rings.forEach((ring, i) => {
    if (i > 0) holes.push(corners);
    corners += ring.length / 2;
  });
  const triangles = earcut(flat, holes);
  return triangles.length > 0 && deviation(flat, holes, 2, triangles) <= WORST_MISS ? triangles : null;
}

/**
 * Land or water as triangles. It is never given up, because what is not drawn still blocks. Shapes cut in the circle
 * of a place may have holes that share its rim, which cannot be filled: there the outline moves out by a hair.
 */
export function fillArea(rings: readonly number[][], radius: number): { rings: number[][]; triangles: number[] } | null {
  const outer = rings[0] as number[];
  const holes = rings.slice(1);
  const moved = outer.map((v, i) => {
    const k = i - (i % 2);
    return Math.hypot(outer[k] as number, outer[k + 1] as number) > radius * 0.999 ? v * 1.0005 : v;
  });
  for (const tried of [[outer, ...holes], [moved, ...holes], [outer]]) {
    const triangles = fillRings(tried);
    if (triangles) return { rings: tried, triangles };
  }
  const triangles = earcut(outer);
  return triangles.length > 0 ? { rings: [outer], triangles } : null;
}

/** Puts a mesh together, corner by corner. */
export class MeshBuilder {
  private positions = new Float32Array(3 * 1024);
  private normals = new Float32Array(3 * 1024);
  private colours = new Uint8Array(3 * 1024);
  private indexes = new Uint32Array(3 * 1024);
  corners = 0;
  indexCount = 0;

  corner(x: number, y: number, z: number, nx: number, ny: number, nz: number, [r, g, b]: Colour): number {
    const at = this.corners * 3;
    if (at === this.positions.length) {
      this.positions = grown(this.positions, new Float32Array(at * 2));
      this.normals = grown(this.normals, new Float32Array(at * 2));
      this.colours = grown(this.colours, new Uint8Array(at * 2));
    }
    this.positions[at] = x;
    this.positions[at + 1] = y;
    this.positions[at + 2] = z;
    this.normals[at] = nx;
    this.normals[at + 1] = ny;
    this.normals[at + 2] = nz;
    this.colours[at] = r;
    this.colours[at + 1] = g;
    this.colours[at + 2] = b;
    return this.corners++;
  }

  triangle(a: number, b: number, c: number): void {
    if (this.indexCount === this.indexes.length) this.indexes = grown(this.indexes, new Uint32Array(this.indexCount * 2));
    this.indexes[this.indexCount++] = a;
    this.indexes[this.indexCount++] = b;
    this.indexes[this.indexCount++] = c;
  }

  /** A triangle of level corners, turned to face up (1) or down (-1). One with no area is left out. */
  level(a: number, b: number, c: number, way: 1 | -1 = 1): void {
    const p = this.positions;
    const [ax, az] = [p[a * 3] as number, p[a * 3 + 2] as number];
    const [ux, uz] = [(p[b * 3] as number) - ax, (p[b * 3 + 2] as number) - az];
    const [vx, vz] = [(p[c * 3] as number) - ax, (p[c * 3 + 2] as number) - az];
    const up = (uz * vx - ux * vz) * way;
    if (up > 0) this.triangle(a, b, c);
    else if (up < 0) this.triangle(a, c, b);
  }

  /** An upright wall from a to b. It faces the left of someone walking from a to b, seen from above with south down. */
  wall(ax: number, az: number, bx: number, bz: number, low: number | readonly [number, number], high: number | readonly [number, number], colour: Colour): void {
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-6) return;
    const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
    const [lowA, lowB] = typeof low === 'number' ? [low, low] : low;
    const [highA, highB] = typeof high === 'number' ? [high, high] : high;
    const a0 = this.corner(ax, lowA, az, nx, 0, nz, colour);
    const a1 = this.corner(ax, highA, az, nx, 0, nz, colour);
    const b1 = this.corner(bx, highB, bz, nx, 0, nz, colour);
    const b0 = this.corner(bx, lowB, bz, nx, 0, nz, colour);
    this.triangle(a0, a1, b1);
    this.triangle(a0, b1, b0);
  }

  /** Walls along every ring. They face out of the shape, into its holes, or the other way round when `inward`. */
  walls(rings: readonly number[][], low: number, high: number, colour: Colour, inward = false, skip?: (ax: number, az: number, bx: number, bz: number) => boolean): void {
    rings.forEach((ring, i) => {
      const forward = area(ring) > 0 !== (i > 0) !== inward;
      for (let j = 0; j < ring.length; j += 2) {
        const k = (j + 2) % ring.length;
        const [ax, az, bx, bz] = [ring[j] as number, ring[j + 1] as number, ring[k] as number, ring[k + 1] as number];
        if (skip?.(ax, az, bx, bz)) continue;
        if (forward) this.wall(ax, az, bx, bz, low, high, colour);
        else this.wall(bx, bz, ax, az, low, high, colour);
      }
    });
  }

  /** The inside of the rings at one height. `triangles` come from `fillRings`. */
  flat(rings: readonly number[][], triangles: readonly number[], y: number, colour: Colour, way: 1 | -1 = 1): void {
    const first = this.corners;
    for (const ring of rings) for (let i = 0; i < ring.length; i += 2) this.corner(ring[i] as number, y, ring[i + 1] as number, 0, way, 0, colour);
    for (let i = 0; i < triangles.length; i += 3) {
      this.level(first + (triangles[i] as number), first + (triangles[i + 1] as number), first + (triangles[i + 2] as number), way);
    }
  }

  done(): MeshData {
    return {
      positions: this.positions.slice(0, this.corners * 3),
      normals: this.normals.slice(0, this.corners * 3),
      colours: this.colours.slice(0, this.corners * 3),
      indexes: this.indexes.slice(0, this.indexCount),
    };
  }
}

function grown<T extends Float32Array | Uint8Array | Uint32Array>(from: T, to: T): T {
  to.set(from);
  return to;
}
