import earcut, { deviation } from 'earcut';
import type { Colour } from '../../core/colour.ts';
import { area } from '../../core/poly.ts';

/**
 * A shape ready to draw: corners, which way each faces, and triangles as indexes into the corners. What a corner wears
 * is written beside it, and is the same at all corners of a triangle but for `uvs`.
 */
export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  /** Two for each corner. On plain surfaces they count tiles, `v` going down the picture. On walls `u` is metres. */
  uvs: Float32Array;
  /** Four layers of the stack of tiles. A plain surface uses the first; a wall is ground, upper, top and blank. */
  tiles: Uint8Array;
  /** On walls: the door's tile, the odd bay's tile. Then what the surface is (`SURFACE`) and what a cut does to it (`CUT`). */
  more: Uint8Array;
  /** Red, green and blue to multiply with, and on walls the bay that has the door (255: none). */
  tints: Uint8Array;
  /** Four numbers. On walls the storeys: where they begin, the first one's height, the others', and how many. */
  facts: Float32Array;
  /** Four numbers. On walls the number of bays, the building's own number, up to where a neighbour stands against it, and where its solid begins. */
  walls: Float32Array;
  indexes: Uint32Array;
}

export const SURFACE = { plain: 0, wall: 1, road: 2, field: 3, water: 4, land: 5, cutout: 6 } as const;
/** In `more.y` of what is inside a building: its picture takes the colour of `tint`. All else there keeps its own. */
export const TINTED = 1;
/** The same for the steps of an escalator: while there is power they go by `facts` in the time of one step, again and again, and never over the height in its fourth number. */
export const MOVES = 2;
/**
 * What becomes of a corner when its building is cut down: it comes down to the cut, a roof becomes the floor inside,
 * it is gone, it goes down to the ground, or it comes down and shows the dark inside of the wall. What is `over` people's
 * heads is gone too, and opens by itself where it hides the person.
 */
export const CUT = { follow: 0, floor: 1, gone: 2, sink: 3, cap: 4, over: 5 } as const;
/** How high the floor inside a cut building lies. */
export const FLOOR = 0.05;

/** What the next corners wear. */
export interface Brush {
  tint: Colour;
  door: number;
  tiles: readonly [number, number, number, number];
  more: readonly [number, number, number, number];
  facts: readonly [number, number, number, number];
  walls: readonly [number, number, number, number];
}

export type Point = readonly [x: number, y: number, z: number];

const NONE = [0, 0, 0, 0] as const;
/** Nothing special: one tile, as it is. */
export const plain = (tile: number, tint: Colour = [255, 255, 255], cut: number = CUT.follow): Brush => ({ tint, door: 255, tiles: [tile, 0, 0, 0], more: [0, 0, SURFACE.plain, cut], facts: NONE, walls: NONE });

/** Metres on one tile. */
export const TILE_METRES = 3;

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

/** Puts a mesh together, corner by corner. Every corner wears what `brush` says at that moment. */
export class MeshBuilder {
  brush: Brush = plain(0);
  private room = 1024;
  private positions = new Float32Array(3 * this.room);
  private normals = new Float32Array(3 * this.room);
  private uvs = new Float32Array(2 * this.room);
  private tiles = new Uint8Array(4 * this.room);
  private more = new Uint8Array(4 * this.room);
  private tints = new Uint8Array(4 * this.room);
  private facts = new Float32Array(4 * this.room);
  private wallFacts = new Float32Array(4 * this.room);
  private indexes = new Uint32Array(3 * 1024);
  corners = 0;
  indexCount = 0;

  corner(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = x / TILE_METRES, v = z / TILE_METRES): number {
    if (this.corners === this.room) this.grow();
    const n = this.corners;
    const { tint, door, tiles, more, facts, walls } = this.brush;
    const [three, four] = [n * 3, n * 4];
    this.positions[three] = x;
    this.positions[three + 1] = y;
    this.positions[three + 2] = z;
    this.normals[three] = nx;
    this.normals[three + 1] = ny;
    this.normals[three + 2] = nz;
    this.uvs[n * 2] = u;
    this.uvs[n * 2 + 1] = v;
    this.tints[four] = tint[0];
    this.tints[four + 1] = tint[1];
    this.tints[four + 2] = tint[2];
    this.tints[four + 3] = door;
    for (let i = 0; i < 4; i++) {
      this.tiles[four + i] = tiles[i] as number;
      this.more[four + i] = more[i] as number;
      this.facts[four + i] = facts[i] as number;
      this.wallFacts[four + i] = walls[i] as number;
    }
    return this.corners++;
  }

  /** Changes what happens to a corner when its building is cut. */
  repaint(corner: number, { more }: Brush): void {
    this.more[corner * 4 + 3] = more[3];
  }

  /** Changes the way the light sees a corner. */
  lean(corner: number, [x, y, z]: Point): void {
    const long = Math.hypot(x, y, z) || 1;
    this.normals.set([x / long, y / long, z / long], corner * 3);
  }

  private grow(): void {
    this.room *= 2;
    this.positions = grown(this.positions, new Float32Array(this.room * 3));
    this.normals = grown(this.normals, new Float32Array(this.room * 3));
    this.uvs = grown(this.uvs, new Float32Array(this.room * 2));
    this.tiles = grown(this.tiles, new Uint8Array(this.room * 4));
    this.more = grown(this.more, new Uint8Array(this.room * 4));
    this.tints = grown(this.tints, new Uint8Array(this.room * 4));
    this.facts = grown(this.facts, new Float32Array(this.room * 4));
    this.wallFacts = grown(this.wallFacts, new Float32Array(this.room * 4));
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

  /** A flat piece with three corners or more, in order around it. It faces the side `toward` lies on. */
  face(points: readonly Point[], toward: Point, uv: (p: Point, i: number) => readonly [number, number]): void {
    const [a, b, c] = points as [Point, Point, Point];
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] as const;
    const long = Math.hypot(...normal);
    if (long < 1e-9) return;
    const way = normal[0] * toward[0] + normal[1] * toward[1] + normal[2] * toward[2] < 0 ? -1 : 1;
    normal = [(normal[0] / long) * way, (normal[1] / long) * way, (normal[2] / long) * way];
    const first = this.corners;
    points.forEach((p, i) => this.corner(p[0], p[1], p[2], normal[0], normal[1], normal[2], ...uv(p, i)));
    for (let i = 1; i + 1 < points.length; i++) {
      // Where an edge is shorter than what stands on it is wide, its far corners change places and one triangle turns over.
      const [p, q] = [points[i] as Point, points[i + 1] as Point];
      const [px, py, pz, qx, qy, qz] = [p[0] - a[0], p[1] - a[1], p[2] - a[2], q[0] - a[0], q[1] - a[1], q[2] - a[2]];
      const turned = (py * qz - pz * qy) * normal[0] + (pz * qx - px * qz) * normal[1] + (px * qy - py * qx) * normal[2];
      if (turned > 0) this.triangle(first, first + i, first + i + 1);
      else this.triangle(first, first + i + 1, first + i);
    }
  }

  /**
   * An upright wall from a to b. It faces the left of someone walking from a to b, seen from above with south down.
   * `along` is where each end is across the picture, which grows to the right as seen from the side it faces.
   */
  wall(ax: number, az: number, bx: number, bz: number, low: number | readonly [number, number], high: number | readonly [number, number], along?: readonly [number, number]): void {
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-6) return;
    const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
    const [lowA, lowB] = typeof low === 'number' ? [low, low] : low;
    const [highA, highB] = typeof high === 'number' ? [high, high] : high;
    const [ua, ub] = along ?? [long / TILE_METRES, 0];
    const a0 = this.corner(ax, lowA, az, nx, 0, nz, ua, -lowA / TILE_METRES);
    const a1 = this.corner(ax, highA, az, nx, 0, nz, ua, -highA / TILE_METRES);
    const b1 = this.corner(bx, highB, bz, nx, 0, nz, ub, -highB / TILE_METRES);
    const b0 = this.corner(bx, lowB, bz, nx, 0, nz, ub, -lowB / TILE_METRES);
    this.triangle(a0, a1, b1);
    this.triangle(a0, b1, b0);
  }

  /** Walls along every ring. They face out of the shape, into its holes, or the other way round when `inward`. */
  walls(rings: readonly number[][], low: number, high: number, inward = false, skip?: (ax: number, az: number, bx: number, bz: number) => boolean): void {
    rings.forEach((ring, i) => {
      const forward = area(ring) > 0 !== (i > 0) !== inward;
      for (let j = 0; j < ring.length; j += 2) {
        const k = (j + 2) % ring.length;
        const [ax, az, bx, bz] = [ring[j] as number, ring[j + 1] as number, ring[k] as number, ring[k + 1] as number];
        if (skip?.(ax, az, bx, bz)) continue;
        if (forward) this.wall(ax, az, bx, bz, low, high);
        else this.wall(bx, bz, ax, az, low, high);
      }
    });
  }

  /** The inside of the rings at one height. `triangles` come from `fillRings`. The tiles lie along `turn`, in radians. */
  flat(rings: readonly number[][], triangles: readonly number[], y: number, way: 1 | -1 = 1, turn = 0): void {
    const first = this.corners;
    const [c, s] = [Math.cos(turn) / TILE_METRES, Math.sin(turn) / TILE_METRES];
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i += 2) {
        const [x, z] = [ring[i] as number, ring[i + 1] as number];
        this.corner(x, y, z, 0, way, 0, x * c + z * s, z * c - x * s);
      }
    }
    for (let i = 0; i < triangles.length; i += 3) {
      this.level(first + (triangles[i] as number), first + (triangles[i + 1] as number), first + (triangles[i + 2] as number), way);
    }
  }

  done(): MeshData {
    const n = this.corners;
    return {
      positions: this.positions.slice(0, n * 3),
      normals: this.normals.slice(0, n * 3),
      uvs: this.uvs.slice(0, n * 2),
      tiles: this.tiles.slice(0, n * 4),
      more: this.more.slice(0, n * 4),
      tints: this.tints.slice(0, n * 4),
      facts: this.facts.slice(0, n * 4),
      walls: this.wallFacts.slice(0, n * 4),
      indexes: this.indexes.slice(0, this.indexCount),
    };
  }
}

function grown<T extends Float32Array | Uint8Array | Uint32Array>(from: T, to: T): T {
  to.set(from);
  return to;
}
