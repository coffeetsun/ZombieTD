import { DROPS, LADDER, LOW, type LowKind, PANE, ROPE } from '../../content/climbing.ts';
import { contains } from '../../core/poly.ts';
import { freeIn } from '../building/floorWalk.ts';
import type { Frame } from '../building/frame.ts';
import type { House } from '../building/house.ts';
import type { FloorPlan } from '../building/plan.ts';
import { lineOf } from '../building/windows.ts';
import { storeyAt } from '../building/storeys.ts';
import type { Inside, Spot } from '../city/levels.ts';
import { FLOOR } from '../city/mesh.ts';
import type { Prop } from '../city/props.ts';
import { isFree, type WalkMap } from '../city/walk.ts';
import { type AirPoint, type Climb, onRoof, tidy } from './climb.ts';
import type { FlatRoof } from './roofs.ts';
import type { PaneDoor } from './windows.ts';

/** The climbs that there can be: through a pane, over a rail or a fence, up a ladder that is set and down a rope that hangs. */

const BODY = 0.3;

/** An opening in an outer wall that a ladder or a rope leads to: a pane, or the open side of a balcony. */
export interface Gap {
  name: string;
  building: number;
  floor: number;
  room: number;
  x: number;
  z: number;
  /** Out of the wall. */
  nx: number;
  nz: number;
  width: number;
  /** Metres over the street of what one climbs over: a sill or a rail. */
  sill: number;
  /** How far a balcony comes out of the wall. 0 for a pane. */
  out: number;
  balcony: boolean;
}
export const gapOf = ({ name, building, floor, room, x, z, nx, nz, width, sill }: PaneDoor): Gap => ({ name, building, floor, room, x, z, nx, nz, width, sill, out: 0, balcony: false });

/** Metres of a rail over its floor, and how far the ledges are drawn before the wall. */
const [RAIL, LEDGE] = [1, 1.15];
/** Whether the ledges of balconies come out of the wall there, one over the other from the first floor up. */
const hasLedges = ({ balconies }: Pick<Frame, 'balconies'>, { x, z }: { x: number; z: number }): boolean => balconies.some((b) => {
  const l = Math.hypot(b.bx - b.ax, b.bz - b.az) || 1;
  const [ux, uz] = [(b.bx - b.ax) / l, (b.bz - b.az) / l];
  const along = (x - b.ax) * ux + (z - b.az) * uz;
  return along > -0.2 && along < l + 0.2 && Math.abs((x - b.ax) * uz - (z - b.az) * ux) < 0.35;
});
/** The balconies of a floor. They are open to the air, and nobody shuts them. */
export function balconiesOn(plan: FloorPlan, frame: Frame): Gap[] {
  const storey = storeyAt(frame.storeys, plan.floor);
  if (!storey || plan.floor < 0) return [];
  return plan.walls.flatMap((w): Gap[] => {
    const room = Math.max(...w.rooms);
    const { long, dx, dz, lx, lz } = lineOf(w);
    if (!w.outer || plan.rooms[room]?.use !== 'balcony' || long < 0.9) return [];
    const out = w.rooms[0] < 0 ? 1 : -1;
    const [x, z] = [w.ax + (dx * long) / 2, w.az + (dz * long) / 2];
    const isLedge = plan.floor > 0 && hasLedges(frame, { x, z });
    return [{ name: `${frame.id}:${plan.floor}:b${Math.round(x * 100)},${Math.round(z * 100)}`, building: frame.building, floor: plan.floor, room, x, z, nx: lx * out, nz: lz * out, width: Math.min(long - 0.4, 1.2), sill: storey.base + FLOOR + RAIL, out: isLedge ? LEDGE : 0, balcony: true }];
  });
}

/** Metres from an opening within which there must be room to stand. */
const [WITHIN, BESIDE] = [2.4, 1.3];

/** Where somebody stands who came in by an opening. Null when its floor is not known or nobody has room there. */
export function innerSpot(house: House, g: Pick<Gap, 'building' | 'floor' | 'room' | 'x' | 'z' | 'nx' | 'nz'>): Spot | null {
  const inside: Inside = { building: g.building, floor: g.floor, stair: null };
  const [plan, map] = [house.known(g.floor), house.mapOf(inside)];
  const room = plan?.rooms[g.room];
  if (!plan || !map || !room) return null;
  const near = { x: g.x - g.nx * 0.65, z: g.z - g.nz * 0.65 };
  const at = freeIn(plan, map, near);
  return Math.hypot(at.x - near.x, at.z - near.z) <= WITHIN && contains([room.ring, ...room.holes], at.x, at.z) ? { x: at.x, z: at.z, level: 0, inside } : null;
}

/** The free ground nearest to a spot before a wall, never through it. */
export function groundBefore(outside: WalkMap, g: Pick<Gap, 'x' | 'z' | 'nx' | 'nz'>, off: number, most = BESIDE): Spot | null {
  let [best, least]: [Spot | null, number] = [null, Infinity];
  for (let out = off; out <= off + most + 1e-6; out += 0.1) for (const side of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) {
    const [x, z] = [g.x + g.nx * out - g.nz * side, g.z + g.nz * out + g.nx * side];
    const far = out - off + Math.abs(side);
    if (far < least && isFree(outside, x, z, BODY)) [best, least] = [{ x, z, level: 0 }, far];
  }
  return best;
}

const out = (g: Pick<Gap, 'x' | 'z' | 'nx' | 'nz'>, off: number, y: number, inside: Inside | null = null): AirPoint => ({ x: g.x + g.nx * off, y, z: g.z + g.nz * off, inside });
const at = (s: Spot, y: number, inside: Inside | null = null): AirPoint => ({ x: s.x, y, z: s.z, inside });

/** From over the sill to the floor of the room. A ledge is stepped over first. */
function inwards(g: Gap, within: Spot): AirPoint[] {
  const inside = within.inside ?? null;
  const floor = g.balcony ? g.sill - RAIL : null;
  return [out(g, g.out, g.sill, inside), ...(g.out > 0 && floor !== null ? [out(g, g.out - 0.35, floor, inside), out(g, 0.1, floor, inside)] : [])];
}

/** In by a pane or over the rail of a balcony from the street, by the hands alone. Null where it is too high or there is no room. */
export function sillClimb(g: Gap, house: House, outside: WalkMap): Climb | null {
  if (g.sill > PANE.byHand) return null;
  const [within, before] = [innerSpot(house, g), groundBefore(outside, g, 0.5)];
  const floor = (storeyAt(house.frame.storeys, g.floor)?.base ?? 0) + FLOOR;
  return within && before && tidy({ kind: 'sill', name: g.name, line: [at(before, 0), out(g, 0.3, Math.max(0, g.sill - 0.8)), out(g, 0, g.sill, within.inside ?? null), at(within, floor, within.inside ?? null)], ends: [before, within], nx: g.nx, nz: g.nz });
}

/** What a ladder can be set against: an opening, or the edge of a roof. */
export type Against = { gap: Gap; house: House } | { roof: FlatRoof; map: WalkMap; x: number; z: number; nx: number; nz: number };
type Point = readonly [x: number, y: number, z: number];
/** What stands or hangs there for whoever comes by: how it is drawn, and the way that it makes. */
export interface Rig {
  kind: 'ladder' | 'rope';
  climb: Climb;
  foot: Point;
  top: Point;
  /** What a rope is tied to, and how many are knotted together. */
  tied: Point | null;
  ropes: number;
}
export type Failed = 'too-high' | 'no-ground' | 'no-room' | 'no-hold';
const cm = (v: number): number => Math.round(v * 100) / 100;
const point = (x: number, y: number, z: number): Point => [cm(x), cm(y), cm(z)];

/** As high as a ladder leads somebody. */
export const LADDER_TOP = LADDER.long * LADDER.steep;
const highestOf = (a: Against): number => ('roof' in a ? a.roof.y : a.gap.sill);

export function setLadder(a: Against, outside: WalkMap): Rig | Failed {
  const wall = 'roof' in a ? a : a.gap;
  const ledge = 'roof' in a ? 0 : a.gap.out;
  const high = highestOf(a);
  if (high > LADDER_TOP + LADDER.over) return 'too-high';
  // It stands so steep, and is pulled out only as far as it must be.
  const top = Math.min(LADDER_TOP, high + 0.25);
  const lean = Math.max(0.45, (top * Math.sqrt(1 - LADDER.steep ** 2)) / LADDER.steep);
  const before = groundBefore(outside, wall, ledge + lean + 0.3, 0.6);
  if (!before || !isFree(outside, wall.x + wall.nx * (ledge + lean), wall.z + wall.nz * (ledge + lean), 0.05)) return 'no-ground';
  const upTo = (y: number): number => ledge + 0.04 + lean * (1 - y / top);
  const rungs = [out(wall, upTo(0.15) + 0.26, 0.15), out(wall, upTo(high - 0.6) + 0.26, Math.max(0.2, high - 0.6))];
  const foot = point(wall.x + wall.nx * (ledge + lean), 0, wall.z + wall.nz * (ledge + lean));
  const head = point(wall.x + wall.nx * (ledge + 0.04), top, wall.z + wall.nz * (ledge + 0.04));
  if ('roof' in a) {
    const up = roofSpot(a);
    if (!up) return 'no-room';
    return { kind: 'ladder', foot, top: head, tied: null, ropes: 0, climb: tidy({ kind: 'ladder', name: `ladder ${a.roof.building}:r${a.roof.solid} ${Math.round(a.x * 100)},${Math.round(a.z * 100)}`, line: [at(before, 0), ...rungs, out(wall, 0, high), at(up, high)], ends: [before, up], nx: wall.nx, nz: wall.nz }) };
  }
  const within = innerSpot(a.house, a.gap);
  if (!within) return 'no-room';
  const floor = (storeyAt(a.house.frame.storeys, a.gap.floor)?.base ?? 0) + FLOOR;
  return { kind: 'ladder', foot, top: head, tied: null, ropes: 0, climb: tidy({ kind: 'ladder', name: `ladder ${a.gap.name}`, line: [at(before, 0), ...rungs, ...inwards(a.gap, within), at(within, floor, within.inside ?? null)], ends: [before, within], nx: wall.nx, nz: wall.nz }) };
}

/** The free spot of a roof behind its edge. */
export function roofSpot({ roof, map, x, z, nx, nz }: Extract<Against, { roof: FlatRoof }>): Spot | null {
  for (let deep = 0.45; deep < 1.8; deep += 0.15) for (const side of [0, 0.3, -0.3, 0.7, -0.7]) {
    const [px, pz] = [x - nx * deep - nz * side, z - nz * deep + nx * side];
    if (isFree(map, px, pz, BODY)) return onRoof({ building: roof.building, solid: roof.solid, y: roof.y }, px, pz);
  }
  return null;
}

/** How far so many ropes in one reach below the sill, tied `away` metres from it. */
export const ropeLong = (ropes: number, away: number): number => ropes * ROPE.long - (ropes - 1) * ROPE.knot - ROPE.tied - away;

/** Lets a rope down from an opening. It may end in the air: then there is no lower end. */
export function hangRope(a: Against, tied: Point, ropes: number, outside: WalkMap): Rig | Failed {
  const wall = 'roof' in a ? a : a.gap;
  const ledge = 'roof' in a ? 0 : a.gap.out;
  const high = highestOf(a);
  const upper = 'roof' in a ? roofSpot(a) : innerSpot(a.house, a.gap);
  if (!upper) return 'no-room';
  const low = high - ropeLong(ropes, Math.hypot(tied[0] - wall.x, tied[2] - wall.z));
  // It hangs clear of the balconies that it passes on its way down.
  const passes = !('roof' in a) && a.gap.floor > 1 && hasLedges(a.house.frame, a.gap) ? LEDGE : 0;
  const off = Math.max(ledge, passes) + 0.35;
  const reaches = low <= DROPS;
  const before = groundBefore(outside, wall, off, 1.6);
  if (reaches && !before) return 'no-ground';
  const end = Math.max(0, low);
  const name = 'roof' in a ? `rope ${a.roof.building}:r${a.roof.solid} ${Math.round(a.x * 100)},${Math.round(a.z * 100)}` : `rope ${a.gap.name}`;
  const over = 'roof' in a ? [out(wall, 0, high), at(upper, high)] : [...inwards(a.gap, upper), at(upper, (storeyAt(a.house.frame.storeys, a.gap.floor)?.base ?? 0) + FLOOR, upper.inside ?? null)];
  return {
    kind: 'rope', foot: point(wall.x + wall.nx * off, end, wall.z + wall.nz * off), top: point(wall.x + wall.nx * ledge, high, wall.z + wall.nz * ledge), tied, ropes,
    climb: tidy({ kind: 'rope', name, line: [...(reaches && before ? [at(before, 0)] : []), out(wall, off + 0.15, reaches ? 0.1 : end), out(wall, off + 0.15, Math.max(end + 0.05, high - 0.5)), ...over], ends: [reaches ? before : null, upper], nx: wall.nx, nz: wall.nz }),
  };
}

export const isLow = (p: Prop): p is Prop & { kind: LowKind } => p.kind in LOW.height && !p.y && p.building === undefined && LOW.height[p.kind as LowKind] <= LOW.most;

/** Over a railing, a hedge or a garden wall, from the side of somebody to the other. Null when there is no room on one of them. */
export function overClimb(p: Prop & { kind: LowKind }, outside: WalkMap, from: { x: number; z: number }): Climb | null {
  const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
  const along = Math.max(-0.7, Math.min(0.7, (from.x - p.x) * c + (from.z - p.z) * s));
  const side = (from.z - p.z) * c - (from.x - p.x) * s < 0 ? -1 : 1;
  const wall = { x: p.x + c * along, z: p.z + s * along, nx: -s * side, nz: c * side };
  const [near, beyond] = [groundBefore(outside, wall, 0.5, 0.7), groundBefore(outside, { ...wall, nx: -wall.nx, nz: -wall.nz }, 0.5, 0.7)];
  if (!near || !beyond) return null;
  const high = LOW.height[p.kind];
  return tidy({ kind: 'over', name: `over ${Math.round(p.x * 100)},${Math.round(p.z * 100)} ${side} ${Math.round(along * 10)}`, line: [at(near, 0), out(wall, 0.2, high * 0.6), out(wall, 0, high), at(beyond, 0)], ends: [near, beyond], nx: wall.nx, nz: wall.nz });
}
