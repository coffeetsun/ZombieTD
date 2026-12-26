import { type SurfaceId, tileIndex } from '../../content/surfaces.ts';
import type { Colour } from '../../core/colour.ts';
import { area, centroid, contains, distanceToRing } from '../../core/poly.ts';
import { createRng } from '../../core/rng.ts';
import type { Building } from '../place/shape.ts';
import { lieOf } from './courts.ts';
import { CUT, type MeshBuilder, plain, type Point, TILE_METRES } from './mesh.ts';
import { stairSpot } from './trim.ts';

/** A place to sit on the roof of a hotel: boards, a rail of glass, and on a large one a pool. */
export interface Terrace {
  x: number;
  z: number;
  /** The way of its long side. */
  turn: number;
  long: number;
  wide: number;
  pool: boolean;
}

/** Square metres of roof from which there is one, metres from the edge, and from where the stairs come out. */
const [ROOF, EDGE, STAIRS] = [240, 1.3, 2.6];
/** The share of hotels, and of tall blocks of flats and offices, that have one. */
const [HOTELS, OTHERS, TALL] = [0.75, 0.14, 30];

/** Where it is, for whoever draws it and for whoever puts things on roofs. Only in places made since step 10. */
export function terraceOf(b: Building, rings: readonly number[][], height: number, seed: number): Terrace | null {
  const ring = rings[0] ?? [];
  const share = b.kind === 'hotel' ? HOTELS : (b.kind === 'flats' || b.kind === 'office') && height > TALL ? OTHERS : 0;
  const luck = createRng(seed).fork('terrace', b.id);
  if (share === 0 || Math.abs(area(ring)) < ROOF || luck.next() > share) return null;
  const stairs = stairSpot(rings, createRng(seed).fork('dress', b.id).fork('stairs'));
  const lie = lieOf(ring as number[]);
  const { x: mx, z: mz } = centroid(ring);
  const turn = lie.turn;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  let best: Terrace | null = null;
  for (const [long, wide] of [[18, 9], [14, 8], [10, 7], [8, 5]] as const) {
    for (const k of [0, 1, -1, 2, -2, 3, -3]) for (const w of [0, 1, -1]) {
      const [u0, v0] = [k * 4, w * 3];
      const [x, z] = [mx + u0 * c - v0 * s, mz + u0 * s + v0 * c];
      const free = [-1, -0.5, 0, 0.5, 1].every((u) => [-1, 0, 1].every((v) => {
        const [px, pz] = [x + (u * long * c) / 2 - (v * wide * s) / 2, z + (u * long * s) / 2 + (v * wide * c) / 2];
        return contains(rings, px, pz) && rings.every((r) => distanceToRing(r, px, pz) > EDGE);
      }));
      if (!free) continue;
      if (stairs) {
        const [u, v] = [(stairs.x - x) * c + (stairs.z - z) * s, (stairs.z - z) * c - (stairs.x - x) * s];
        if (Math.abs(u) < long / 2 + STAIRS && Math.abs(v) < wide / 2 + STAIRS) continue;
      }
      best = { x, z, turn, long, wide, pool: b.kind === 'hotel' && long >= 14 };
      break;
    }
    if (best) break;
  }
  return best;
}

/** From metres along it and across it to a spot. */
export const onTerrace = ({ x, z, turn }: Terrace, u: number, v: number): [number, number] => [x + u * Math.cos(turn) - v * Math.sin(turn), z + u * Math.sin(turn) + v * Math.cos(turn)];
export const isOnTerrace = ({ x, z, turn, long, wide }: Terrace, px: number, pz: number, more = 0): boolean => Math.abs((px - x) * Math.cos(turn) + (pz - z) * Math.sin(turn)) < long / 2 + more && Math.abs((pz - z) * Math.cos(turn) - (px - x) * Math.sin(turn)) < wide / 2 + more;
/** Its pool, in metres along it and across it from its middle. */
export const poolOf = ({ long, wide }: Terrace): readonly [u0: number, v0: number, u1: number, v1: number] => [-long / 2 + 1, -wide / 2 + 0.9, long / 2 - 5.5, wide / 2 - 3.4];

export function drawTerrace(mesh: MeshBuilder, o: Terrace, roof: number): void {
  const paint = (tile: SurfaceId, tint: Colour): void => void (mesh.brush = plain(tileIndex(tile), tint, CUT.gone));
  const at = (u: number, v: number, y: number): Point => {
    const [x, z] = onTerrace(o, u, v);
    return [x, roof + y, z];
  };
  const level = (u0: number, v0: number, u1: number, v1: number, y: number): void => mesh.face([at(u0, v0, y), at(u1, v0, y), at(u1, v1, y), at(u0, v1, y)], [0, 1, 0], (_, i) => [(i === 1 || i === 2 ? u1 : u0) / TILE_METRES, (i < 2 ? v0 : v1) / TILE_METRES]);
  const [h, w] = [o.long / 2, o.wide / 2];
  const sides = [[-h, -w, h, -w], [h, -w, h, w], [h, w, -h, w], [-h, w, -h, -w]] as const;
  paint('floor', [214, 190, 160]);
  level(-h, -w, h, w, 0.16);
  for (const [u0, v0, u1, v1] of sides) {
    const out: Point = [...((): [number, number, number] => { const [x, z] = onTerrace({ ...o, x: 0, z: 0 }, (u0 + u1) / 2, (v0 + v1) / 2); return [x, 0, z]; })()];
    paint('render', [150, 144, 136]);
    mesh.face([at(u0, v0, 0.16), at(u1, v1, 0.16), at(u1, v1, 0), at(u0, v0, 0)], out, () => [0.5, 0.5]);
    paint('render', [170, 196, 206]);
    mesh.face([at(u0, v0, 1.2), at(u1, v1, 1.2), at(u1, v1, 0.24), at(u0, v0, 0.24)], out, () => [0.5, 0.5]);
    paint('render', [66, 68, 76]);
    mesh.face([at(u0, v0, 1.26), at(u1, v1, 1.26), at(u1, v1, 1.19), at(u0, v0, 1.19)], out, () => [0.5, 0.5]);
  }
  if (!o.pool) return;
  const [u0, v0, u1, v1] = poolOf(o);
  paint('render', [226, 224, 214]);
  level(u0 - 0.35, v0 - 0.35, u1 + 0.35, v1 + 0.35, 0.2);
  paint('water-a', [150, 214, 226]);
  level(u0, v0, u1, v1, 0.22);
}
