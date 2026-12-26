import { HALL_GLASS, SURFACES } from '../../content/surfaces.ts';
import { WINDOWS } from '../../content/windows.ts';
import type { FacadePiece } from '../city/buildings.ts';
import { tileIn } from '../city/facades.ts';
import { FLOOR } from '../city/mesh.ts';
import type { Frame } from './frame.ts';
import type { FloorPlan, InnerDoor, Wall } from './plan.ts';
import { storeyAt } from './storeys.ts';

/** Where the outside shows windows, for whoever cuts rooms, furnishes them or draws them. */

const TEXELS = 32;
/** One that is cut to less than this by the end of its wall is left out. */
export const LEAST = 0.2;

export interface Opening {
  from: number;
  to: number;
  low: number;
  high: number;
  kind: 'door' | 'glass' | 'air';
  door?: InnerDoor;
  /** For glass: its bay, its storey and its building's own number, as the walls count. */
  seen?: readonly [bay: number, storey: number, own: number];
}

export interface Line {
  dx: number;
  dz: number;
  long: number;
  /** Left of the way from a to b. */
  lx: number;
  lz: number;
}
export const lineOf = (w: Pick<Wall, 'ax' | 'az' | 'bx' | 'bz'>): Line => {
  const long = Math.hypot(w.bx - w.ax, w.bz - w.az) || 1e-9;
  const [dx, dz] = [(w.bx - w.ax) / long, (w.bz - w.az) / long];
  return { dx, dz, long, lx: dz, lz: -dx };
};

/** The pieces of the outside that a stretch of outer wall shows, each with where it begins and ends along the wall. */
export function outsideOn(pieces: readonly FacadePiece[], w: Pick<Wall, 'ax' | 'az' | 'bx' | 'bz'>, base: number, top: number): { piece: FacadePiece; from: number; to: number; u: (along: number) => number }[] {
  const { dx, dz, long, lx, lz } = lineOf(w);
  const out: { piece: FacadePiece; from: number; to: number; u: (along: number) => number }[] = [];
  for (const piece of pieces) {
    if (piece.high <= base + 0.02 || piece.low >= top - 0.02) continue;
    const at = (x: number, z: number): [along: number, off: number] => [(x - w.ax) * dx + (z - w.az) * dz, (x - w.ax) * lx + (z - w.az) * lz];
    const [[a, offA], [b, offB]] = [at(piece.ax, piece.az), at(piece.bx, piece.bz)];
    // Both lie on one line, give or take what joining the parts moved.
    if (Math.abs(offA) > 0.2 || Math.abs(offB) > 0.2 || Math.abs(b - a) < 0.02) continue;
    const [from, to] = [Math.max(0, Math.min(a, b)), Math.min(long, Math.max(a, b))];
    if (to - from < 0.02) continue;
    const [ua, ub] = piece.along;
    out.push({ piece, from, to, u: (along) => ua + ((ub - ua) * (along - a)) / (b - a) });
  }
  return out;
}

/** The windows in a stretch of outer wall between two heights, right where the outside shows them. */
export function windowsOn(pieces: readonly FacadePiece[], w: Pick<Wall, 'ax' | 'az' | 'bx' | 'bz'>, base: number, top: number): Opening[] {
  const out: Opening[] = [];
  for (const { piece, from, to, u } of outsideOn(pieces, w, base, top)) {
    const { brush } = piece;
    const [low, first, each, count] = brush.facts;
    const above = first > 0 ? 1 : 0;
    const [u0, u1] = [Math.min(u(from), u(to)), Math.max(u(from), u(to))];
    const slope = (u(to) - u(from)) / (to - from);
    for (let storey = 0; storey < count + above; storey++) {
      const onGround = storey === 0 && above === 1;
      const foot = low + (onGround ? 0 : first + (storey - above) * each);
      const tall = onGround ? first : each;
      if (foot >= Math.min(top, piece.high) || foot + tall <= Math.max(base, piece.low)) continue;
      for (let bay = Math.floor(u0 / 3); bay * 3 < u1; bay++) {
        const tile = tileIn(brush, bay, storey);
        for (const [x, y, wide, high] of WINDOWS[SURFACES[tile] as (typeof SURFACES)[number]] ?? []) {
          const ends = [bay * 3 + x / TEXELS, bay * 3 + (x + wide) / TEXELS].map((v) => from + (v - u(from)) / slope);
          const [a, b] = [Math.max(from, Math.min(...ends)), Math.min(to, Math.max(...ends))];
          const [y0, y1] = [Math.max(base + FLOOR, foot + (96 - y - high) / TEXELS), Math.min(top - 0.05, foot + Math.min(tall, (96 - y) / TEXELS))];
          if (b - a >= LEAST && y1 - y0 >= LEAST) out.push({ from: a, to: b, low: y0, high: y1, kind: 'glass', seen: [bay, SURFACES[tile] === HALL_GLASS.id ? 1 : storey, brush.walls[1]] });
        }
      }
    }
  }
  return out.sort((a, b) => a.from - b.from || a.low - b.low);
}


/** The glass between a balcony and the room behind it: all of that wall but for the door, in metres along it and over the floor. */
export function balconyGlass(plan: FloorPlan, w: Wall): { from: number; to: number; low: number; high: number }[] {
  if (w.outer || w.rooms.filter((r) => plan.rooms[r]?.use === 'balcony').length !== 1) return [];
  const { dx, dz, long } = lineOf(w);
  let free = [{ from: 0.42, to: long - 0.42 }];
  for (const d of plan.doors) {
    const [px, pz] = [d.x - w.ax, d.z - w.az];
    if (d.outer !== null || Math.abs(px * dz - pz * dx) > 0.05 || Math.abs(d.nx * dx + d.nz * dz) > 0.5) continue;
    const at = px * dx + pz * dz;
    free = free.flatMap((f) => [{ from: f.from, to: Math.min(f.to, at - d.width / 2 - 0.12) }, { from: Math.max(f.from, at + d.width / 2 + 0.12), to: f.to }]);
  }
  return free.filter((f) => f.to - f.from > 0.5).map((f) => ({ ...f, low: 0.35, high: 2.1 }));
}

/** Glass as somebody in the room sees it. */
export interface Glass {
  room: number;
  /** The wall's place in the plan. */
  wall: number;
  /** Its two ends on the line of the outside. */
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** Metres over the floor. */
  low: number;
  high: number;
  /** Which pane of the outside it is, as the light behind it is chosen. */
  bay: number;
  storey: number;
  own: number;
}

const known = new WeakMap<FloorPlan, Glass[]>();

/** All the glass of a floor and the room behind it. */
export function windowsOf(frame: Frame, plan: FloorPlan): Glass[] {
  const had = known.get(plan);
  if (had) return had;
  const storey = storeyAt(frame.storeys, plan.floor);
  const out: Glass[] = [];
  if (storey && plan.floor >= 0) {
    plan.walls.forEach((w, wall) => {
      const { dx, dz } = lineOf(w);
      if (!w.outer) {
        for (const { from, to, low, high } of balconyGlass(plan, w)) {
          const room = w.rooms.find((r) => plan.rooms[r]?.use !== 'balcony') ?? 0;
          out.push({ room, wall, ax: w.ax + dx * from, az: w.az + dz * from, bx: w.ax + dx * to, bz: w.az + dz * to, low, high, bay: 0, storey: 0, own: -1 });
        }
        return;
      }
      for (const o of windowsOn(frame.pieces, w, storey.base, storey.base + storey.height)) {
        const p = (along: number): [number, number] => [w.ax + dx * along, w.az + dz * along];
        const [[ax, az], [bx, bz]] = [p(o.from), p(o.to)];
        out.push({ room: Math.max(...w.rooms), wall, ax, az, bx, bz, low: o.low - storey.base, high: o.high - storey.base, bay: o.seen?.[0] ?? 0, storey: o.seen?.[1] ?? 0, own: o.seen?.[2] ?? 0 });
      }
    });
  }
  known.set(plan, out);
  return out;
}

/** The same numbers as the shader's `luck`, by which each pane of the outside has a light behind it or not. */
export function paneLuck(x: number, y: number, z: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y + 911, 668265263) + Math.imul(z + 577, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h & 0xffff) / 65536;
}

/** As soon as any light of the city is on. */
const ALWAYS = 0.004;
/**
 * For each room the share of windows in the city that has to be lit for its own to be: the same rule as outside, so a
 * lit pane has a lamp behind it. A room with no glass goes by its home. Rooms in `always` are lit all night.
 */
export function lampsOf(plan: FloorPlan, glass: readonly Glass[], homes: readonly { rooms: readonly number[] }[], always: ReadonlySet<number> = new Set()): number[] {
  const out = plan.rooms.map(() => 1);
  // Behind a balcony there is no pane of the outside: that room goes by its home.
  for (const g of glass) if (g.own >= 0) out[g.room] = Math.min(out[g.room] as number, paneLuck(Math.round(g.own) + 7, g.bay, g.storey));
  for (const { rooms } of homes) {
    const least = Math.min(...rooms.map((r) => out[r] as number));
    for (const r of rooms) if (!glass.some((g) => g.room === r && g.own >= 0)) out[r] = least;
  }
  for (const r of always) out[r] = ALWAYS;
  return out;
}
