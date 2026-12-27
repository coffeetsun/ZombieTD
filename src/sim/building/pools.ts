import type { Steps } from '../../core/steps.ts';
import type { FloorPlan, Room } from './plan.ts';
import { groundOf } from './room.ts';

/**
 * The light of large halls: lamps hang under the ceiling in rows along the hall's own walls, and what lies between them
 * is dim. It is written down for every quarter of a metre of the floor, for whoever draws it.
 */
export interface Pools {
  x0: number;
  z0: number;
  wide: number;
  high: number;
  /**
   * Two for each square: how much of the lamps' light there is, from 0 to 255, and when they are lit, from 1 to 255 as
   * a share of the city's windows. 0 there is a square of no hall.
   */
  data: Uint8Array<ArrayBuffer>;
}

/** Square metres of a room that is lit like a hall. */
const FROM = 240;
export const isHall = ({ core, area }: Pick<Room, 'core' | 'area'>): boolean => core === null && area > FROM;
/** Metres along the side of a square, between two lamps, and as far as one shines. */
export const POOL_CELL = 0.25;
export const APART = 6.6;
const SHINES = 4.4;
/** Squares that are written between two stops. */
const AT_ONCE = 40_000;

export function* poolsOf(plan: FloorPlan, lamps: readonly number[]): Steps<Pools | null> {
  const halls = plan.rooms.filter(isHall);
  if (halls.length === 0) return null;
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { ring } of halls) for (let i = 0; i < ring.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, ring[i] as number), Math.min(z0, ring[i + 1] as number), Math.max(x1, ring[i] as number), Math.max(z1, ring[i + 1] as number)];
  [x0, z0] = [x0 - 1, z0 - 1];
  const [wide, high] = [Math.ceil((x1 + 1 - x0) / POOL_CELL), Math.ceil((z1 + 1 - z0) / POOL_CELL)];
  const data = new Uint8Array(wide * high * 2);
  let count = 0;
  for (const { id, ring, holes } of halls) {
    const g = groundOf([ring, ...holes]);
    const [u0, v0, u1, v1] = g.box;
    // As many as fit, evenly, half as far from the walls as from each other.
    const [du, dv] = [(u1 - u0) / Math.max(1, Math.round((u1 - u0) / APART)), (v1 - v0) / Math.max(1, Math.round((v1 - v0) / APART))];
    const [c, s] = [Math.cos(g.turn), Math.sin(g.turn)];
    const lamp = 1 + Math.round(Math.max(0, Math.min(1, lamps[id] ?? 1)) * 254);
    const xs = ring.filter((_, i) => i % 2 === 0);
    const zs = ring.filter((_, i) => i % 2 === 1);
    const [c0, c1] = [Math.floor((Math.min(...xs) - x0) / POOL_CELL) - 1, Math.ceil((Math.max(...xs) - x0) / POOL_CELL) + 1];
    const [r0, r1] = [Math.floor((Math.min(...zs) - z0) / POOL_CELL) - 1, Math.ceil((Math.max(...zs) - z0) / POOL_CELL) + 1];
    for (let row = Math.max(0, r0); row < Math.min(high, r1); row++) {
      const z = z0 + (row + 0.5) * POOL_CELL;
      for (let col = Math.max(0, c0); col < Math.min(wide, c1); col++) {
        const x = x0 + (col + 0.5) * POOL_CELL;
        const u = x * c + z * s - u0;
        const v = z * c - x * s - v0;
        // To the nearest lamp.
        const a = u - (Math.floor(u / du) + 0.5) * du;
        const b = v - (Math.floor(v / dv) + 0.5) * dv;
        const near = Math.max(0, 1 - Math.sqrt(a * a + b * b) / SHINES);
        const i = (row * wide + col) * 2;
        // Around the hall as well, so that its edge is not blurred into what is beside it.
        if (data[i + 1] === 0) data[i] = Math.round(near * (2 - near) * 255);
        if (g.has(x, z)) {
          data[i] = Math.round(near * (2 - near) * 255);
          data[i + 1] = lamp;
        }
      }
      count += c1 - c0;
      if (count > AT_ONCE) {
        count = 0;
        yield { done: row, total: high };
      }
    }
  }
  return { x0, z0, wide, high, data };
}

/** What is written for a spot. Null where no hall is. The shader does the same. */
export function poolAt({ x0, z0, wide, high, data }: Pools, x: number, z: number): { level: number; lamp: number } | null {
  const [c, r] = [Math.floor((x - x0) / POOL_CELL), Math.floor((z - z0) / POOL_CELL)];
  if (c < 0 || r < 0 || c >= wide || r >= high) return null;
  const i = (r * wide + c) * 2;
  const lamp = data[i + 1] as number;
  return lamp === 0 ? null : { level: (data[i] as number) / 255, lamp: (lamp - 1) / 254 };
}
