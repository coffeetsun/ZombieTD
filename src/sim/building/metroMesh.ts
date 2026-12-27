import { type InsideId, insideIndex } from '../../content/surfaces.ts';
import type { Colour } from '../../core/colour.ts';
import { EDGE, PLATFORM_UP } from '../city/platforms.ts';
import { type Brush, CUT, type MeshBuilder, type Point, SURFACE, TILE_METRES, TINTED } from '../city/mesh.ts';
import { type Metro, onMetro, pitsOf } from './metro.ts';

/**
 * What lies beside the platform of a station below ground: on both sides a pit with a track in it, the lip and the
 * yellow line along its edge, and at both ends of each pit the dark mouth of its tunnel. The rest of the floor is the
 * platform itself.
 */

/** Metres: how high a rail is and how wide, half of the gauge, and how far apart and how large the sleepers are. */
const [RAIL_HIGH, RAIL_WIDE, GAUGE, APART, SLEEPER] = [0.14, 0.08, 0.72, 1.2, [0.26, 2.3]] as const;
/** The bed lies this much under the top of the rails. */
const BED = RAIL_HIGH + 0.02;
/** The lip and the line along the edge, as on platforms in the open. */
const [LIP, LINE, WIDE] = [0.28, 0.62, 0.32];
/** The mouth of a tunnel: how wide it is and how high over the rails. */
const [MOUTH, MOUTH_HIGH] = [3.5, 3.95];
const HAIR = 0.012;

const PALE: Colour = [232, 230, 222];
const YELLOW: Colour = [236, 186, 74];
const BALLAST: Colour = [104, 99, 95];
const WOOD: Colour = [92, 82, 74];
const STEEL: Colour = [150, 154, 160];
const CONCRETE: Colour = [168, 166, 162];
const DARK: Colour = [58, 58, 62];
const BLACK: Colour = [12, 12, 15];

/** The shape of the platform's own floor, without its pits. */
export const platformRing = (m: Metro): number[] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).flatMap(([u, v]) => onMetro(m, (u * m.long) / 2, v * m.half));

export function drawPits(mesh: MeshBuilder, m: Metro, y: number): void {
  const brush = (tile: InsideId, tint: Colour = [255, 255, 255], cut: number = CUT.follow): Brush => ({ tint, door: 255, tiles: [insideIndex(tile), 0, 0, 0], more: [0, TINTED, SURFACE.plain, cut], facts: [y - PLATFORM_UP, 6, 0, 0], walls: [0, 0, 0, 0] });
  const at = (u: number, v: number, high: number): Point => {
    const [x, z] = onMetro(m, u, v);
    return [x, high, z];
  };
  const level = (u0: number, v0: number, u1: number, v1: number, high: number): void =>
    void mesh.face([at(u0, v0, high), at(u1, v0, high), at(u1, v1, high), at(u0, v1, high)], [0, 1, 0], (_, k) => [(k === 1 || k === 2 ? u1 : u0) / TILE_METRES, (k < 2 ? v0 : v1) / TILE_METRES]);
  /** An upright piece along the platform, seen from the side that `way` says. */
  const along = (u0: number, u1: number, v: number, low: number, high: number, way: 1 | -1): void =>
    void mesh.face([at(u0, v, low), at(u1, v, low), at(u1, v, high), at(u0, v, high)], [-m.dz * way, 0, m.dx * way], (_, k) => [(k === 1 || k === 2 ? u1 : u0) / TILE_METRES, (k < 2 ? low : high) / TILE_METRES]);
  /** And one across it. */
  const across = (u: number, v0: number, v1: number, low: number, high: number, way: 1 | -1): void =>
    void mesh.face([at(u, v0, low), at(u, v1, low), at(u, v1, high), at(u, v0, high)], [m.dx * way, 0, m.dz * way], (_, k) => [(k === 1 || k === 2 ? v1 : v0) / TILE_METRES, (k < 2 ? low : high) / TILE_METRES]);

  const rails = y - PLATFORM_UP;
  const bed = rails - BED;
  for (const { u0, u1, v0, v1, side } of pitsOf(m)) {
    const middle = side * (m.half + EDGE);
    mesh.brush = brush('floor-concrete', BALLAST);
    level(u0, v0, u1, v1, bed);
    // The face of the platform, and the foot of the wall across from it.
    mesh.brush = brush('floor-concrete', CONCRETE);
    along(u0, u1, side * m.half, bed, y, side);
    const far = side > 0 ? v1 : v0;
    along(u0, u1, far - side * 0.16, bed, y + 0.02, -side as 1 | -1);
    for (const u of [u0, u1]) across(u + (u === u0 ? 0.16 : -0.16), v0, v1, bed, y + 0.02, u === u0 ? 1 : -1);
    mesh.brush = brush('floor-boards-dark', WOOD);
    const n = Math.floor((u1 - u0 - 1) / APART);
    for (let k = 0; k <= n; k++) {
      const u = u0 + 0.5 + k * APART;
      level(u - SLEEPER[0] / 2, middle - SLEEPER[1] / 2, u + SLEEPER[0] / 2, middle + SLEEPER[1] / 2, bed + 0.02);
    }
    mesh.brush = brush('wall-steel', STEEL);
    for (const off of [-GAUGE, GAUGE]) {
      const v = middle + off;
      level(u0, v - RAIL_WIDE / 2, u1, v + RAIL_WIDE / 2, rails);
      for (const way of [1, -1] as const) along(u0, u1, v + (way * RAIL_WIDE) / 2, bed, rails, way);
    }
    // The mouths of the tunnels: a dark hole in the wall with a frame around it.
    for (const u of [u0, u1]) {
      const way = u === u0 ? 1 : -1;
      const wall = u + way * 0.17;
      const [a, b] = [Math.max(v0, middle - MOUTH / 2), Math.min(v1, middle + MOUTH / 2)];
      mesh.brush = brush('floor-concrete', DARK);
      across(wall, a, b, bed, rails + MOUTH_HIGH, way);
      mesh.brush = brush('floor-concrete', BLACK);
      across(wall + way * 0.006, a + 0.18, b - 0.18, bed, rails + MOUTH_HIGH - 0.18, way);
    }
    // Along the edge.
    const band = (from: number, to: number, tint: Colour): void => {
      mesh.brush = brush('floor-white', tint);
      const [a, b] = [side * (m.half - from), side * (m.half - to)];
      level(u0 + 0.16, Math.min(a, b), u1 - 0.16, Math.max(a, b), y + HAIR);
    };
    band(0, LIP, PALE);
    band(LINE, LINE + WIDE, YELLOW);
  }
}
