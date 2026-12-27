import { pieceOf } from '../../content/furniture.ts';
import { CAR_BODIES } from '../../content/props.ts';
import type { Placed } from '../building/fit.ts';
import type { Standing } from '../building/insideMesh.ts';
import type { At3 } from '../city/pick.ts';
import { searchable } from './contents.ts';
import type { Pile } from './stuff.ts';

/** A line from the eye through what somebody pointed at. */
export interface Line {
  from: At3;
  to: At3;
}
/** An upright box: its middle, how it is turned, half as deep (the way it looks) and half as wide, and from where to where it is high. */
export interface UprightBox {
  x: number;
  z: number;
  turn: number;
  halfDeep: number;
  halfWide: number;
  foot: number;
  top: number;
}

/** Where a line goes into a box, in lengths of the line, or null. */
export function intoBox({ from, to }: Line, b: UprightBox): number | null {
  const [c, s] = [Math.cos(b.turn), Math.sin(b.turn)];
  const [ox, oz] = [from.x - b.x, from.z - b.z];
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  let [near, far] = [0, Infinity];
  for (const [o, d, lo, hi] of [[ox * c + oz * s, dx * c + dz * s, -b.halfDeep, b.halfDeep], [oz * c - ox * s, dz * c - dx * s, -b.halfWide, b.halfWide], [from.y, to.y - from.y, b.foot, b.top]] as const) {
    if (Math.abs(d) < 1e-12) {
      if (o < lo || o > hi) return null;
      continue;
    }
    const [t0, t1] = [(lo - o) / d, (hi - o) / d];
    near = Math.max(near, Math.min(t0, t1));
    far = Math.min(far, Math.max(t0, t1));
    if (near > far) return null;
  }
  return near;
}

/** Metres that a finger may miss by. */
const MISS = 0.07;
/** What one looks past for the cupboard behind it. */
const PAST: ReadonlySet<string> = new Set(['seat', 'light', 'decor']);

/** How high the things and the walls of a floor are drawn now: some come down for the camera to see the person. `thing` is where one ends, or null for one that is not shown at all. */
export interface Shown {
  thing(at: number): number | null;
  wall(at: number): number;
  /** By the id of its core. */
  stair(core: number): number;
}
export const ALL_SHOWN: Shown = { thing: () => Infinity, wall: () => Infinity, stair: () => Infinity };

/**
 * Which of the things of a floor a line from the eye meets first, if somebody can search it, or whatever else is `wanted`. What stands before it hides it, as
 * walls do that are not cut down; small things and chairs do not.
 */
export function pointedAt(things: readonly Placed[], walls: readonly Standing[], base: number, line: Line, shown: Shown = ALL_SHOWN, wanted: (piece: string) => boolean = searchable): { at: number; t: number } | null {
  let best: { at: number; t: number; own: boolean } | null = null;
  for (let at = 0; at < things.length; at++) {
    const p = things[at] as Placed;
    const piece = pieceOf(p.piece);
    if (piece.flat || piece.drape) continue;
    const own = wanted(p.piece);
    if (!own && (piece.small || PAST.has(piece.is))) continue;
    const top = shown.thing(at);
    if (top === null) continue;
    const foot = base + p.y;
    const more = own ? MISS : 0;
    const t = intoBox(line, { x: p.x, z: p.z, turn: p.turn, halfDeep: piece.size[1] / 2 + more, halfWide: piece.size[0] / 2 + more, foot, top: Math.min(foot + piece.size[2], top) + more });
    if (t !== null && (best === null || t < best.t)) best = { at, t, own };
  }
  if (!best?.own) return null;
  const { t } = best;
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i] as Standing;
    const hit = throughWall(line, w, Math.min(w.top, shown.wall(i)));
    // What hangs on a wall or stands right before it is not behind it.
    if (hit !== null && hit < t - 0.35 / Math.hypot(line.to.x - line.from.x, line.to.y - line.from.y, line.to.z - line.from.z)) return null;
  }
  return best;
}

/** Where a line goes through a wall that is drawn so high, in lengths of the line, or null. */
export function throughWall({ from, to }: Line, w: Standing, top: number): number | null {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const [ex, ez] = [w.bx - w.ax, w.bz - w.az];
  const across = dx * ez - dz * ex;
  if (Math.abs(across) < 1e-12) return null;
  const t = ((w.ax - from.x) * ez - (w.az - from.z) * ex) / across;
  const u = ((w.ax - from.x) * dz - (w.az - from.z) * dx) / across;
  const y = from.y + (to.y - from.y) * t;
  return t > 0 && u >= 0 && u <= 1 && y >= w.base && y <= top ? t : null;
}

/** A parked car as somebody can point at it. */
export const boxOfCar = (car: { x: number; z: number; turn: number; variant: number }): UprightBox => {
  const { long, wide, high } = CAR_BODIES[car.variant % CAR_BODIES.length] ?? CAR_BODIES[0];
  return { x: car.x, z: car.z, turn: car.turn, halfDeep: long / 2, halfWide: wide / 2, foot: 0, top: high };
};

/** Metres that a finger may be beside a pile. */
const BESIDE = 0.3;
/** The pile that lies nearest to a spot of the floor, if one lies there. */
export function pileAt(piles: readonly Pile[], spot: { x: number; z: number }, within = BESIDE): Pile | null {
  let [best, off]: [Pile | null, number] = [null, within];
  for (const p of piles) {
    const far = Math.hypot(p.x - spot.x, p.z - spot.z);
    if (far < off) [best, off] = [p, far];
  }
  return best;
}
