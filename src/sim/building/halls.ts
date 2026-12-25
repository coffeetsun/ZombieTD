import type { Quad } from './fit.ts';
import type { FloorPlan, Room } from './plan.ts';
import { groundOf } from './room.ts';

/**
 * Nothing in a large hall waits for all of it: it is furnished in parts, each by itself. Along every line between two
 * parts a lane stays free, so that all of them hang together whatever stands in them, and it is no matter which part
 * comes first.
 */
export interface HallPart {
  nth: number;
  /** The hall's own way of lying, and the part's box seen along it, with its half of every lane. */
  turn: number;
  box: readonly [u0: number, v0: number, u1: number, v1: number];
  /** On which of its sides, in the order of the box, there is a lane. */
  lanes: readonly [boolean, boolean, boolean, boolean];
  /** Where people come into the hall, looking into it. Null when nobody does. */
  lead: Lead | null;
  /** The part where that is. What a hall has once is here. */
  front: boolean;
}
export type Lead = Pick<Quad, 'x' | 'z' | 'c' | 's' | 'hd'>;

/** Square metres of a room from which on it is furnished in parts. */
export const HALL_FROM = 1000;
/** On a floor larger than this the rooms near the person are furnished first, and the others while they walk. */
export const FLOOR_FROM = 1000;
/** Metres along a side of a part, about. */
const SIDE = 15;
/** Half a lane, in metres. */
export const LANE = 0.9;

export const isLarge = (plan: FloorPlan): boolean => plan.rooms.reduce((s, r) => s + r.area, 0) > FLOOR_FROM;

export function partsOf(room: Room, plan: FloorPlan): HallPart[] {
  const g = groundOf([room.ring, ...room.holes]);
  const [u0, v0, u1, v1] = g.box;
  const [across, along] = [u1 - u0, v1 - v0].map((d) => Math.max(1, Math.round(d / SIDE))) as [number, number];
  const own = plan.doors.filter((d) => d.a === room.id || d.b === room.id);
  const door = own.filter((d) => d.outer !== null).sort((a, b) => b.width - a.width)[0] ?? own[0];
  const way = door && door.a === room.id ? -1 : 1;
  const lead: Lead | null = door ? { x: door.x, z: door.z, c: door.nx * way, s: door.nz * way, hd: 0 } : null;
  const at = door && g.toOwn(door.x + door.nx * way * 0.5, door.z + door.nz * way * 0.5);
  const [wide, deep] = [(u1 - u0) / across, (v1 - v0) / along];
  const [fu, fv] = at ? [Math.min(across - 1, Math.max(0, Math.floor((at[0] - u0) / wide))), Math.min(along - 1, Math.max(0, Math.floor((at[1] - v0) / deep)))] : [0, 0];
  const out: HallPart[] = [];
  // Of a hall that goes round corners some have no floor at all.
  const isThere = (i: number, j: number): boolean => {
    const n = 12;
    for (let k = 0; k < n * n; k++) if (g.has(...g.fromOwn(u0 + (i + ((k % n) + 0.5) / n) * wide, v0 + (j + (Math.floor(k / n) + 0.5) / n) * deep))) return true;
    return false;
  };
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) {
    const front = i === fu && j === fv;
    if (!front && !isThere(i, j)) continue;
    out.push({
      nth: j * across + i,
      turn: g.turn,
      box: [u0 + i * wide, v0 + j * deep, u0 + (i + 1) * wide, v0 + (j + 1) * deep],
      lanes: [i > 0, j > 0, i + 1 < across, j + 1 < along],
      lead,
      front,
    });
  }
  return out;
}

/** The lanes of a part as boxes on the floor. */
export function lanesOf({ turn, box: [u0, v0, u1, v1], lanes }: HallPart): Quad[] {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const quad = (a0: number, b0: number, a1: number, b1: number): Quad => {
    const [u, v] = [(a0 + a1) / 2, (b0 + b1) / 2];
    return { x: u * c - v * s, z: u * s + v * c, c, s, hd: (a1 - a0) / 2, hw: (b1 - b0) / 2, y0: 0, y1: 2.12 };
  };
  const all = [quad(u0, v0, u0 + LANE, v1), quad(u0, v0, u1, v0 + LANE), quad(u1 - LANE, v0, u1, v1), quad(u0, v1 - LANE, u1, v1)];
  return all.filter((_, i) => lanes[i]);
}

/** Whether a spot lies in a part. */
export function inPart({ turn, box: [u0, v0, u1, v1] }: HallPart, x: number, z: number): boolean {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const u = x * c + z * s;
  const v = z * c - x * s;
  return u >= u0 && u < u1 && v >= v0 && v < v1;
}

/** The corners of a part, in order around it. */
export function cornersOfPart({ turn, box: [u0, v0, u1, v1] }: HallPart): [x: number, z: number][] {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return ([[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as const).map(([u, v]) => [u * c - v * s, u * s + v * c]);
}
