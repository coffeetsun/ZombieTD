import { AJAR, BARRED, FIXED, LATCHED, PANE } from '../../content/climbing.ts';
import type { Story } from '../../content/outbreak.ts';
import { SURFACES } from '../../content/surfaces.ts';
import { createRng } from '../../core/rng.ts';
import type { FacadePiece } from '../city/buildings.ts';
import { tileIn } from '../city/facades.ts';
import { FLOOR } from '../city/mesh.ts';
import type { Frame } from '../building/frame.ts';
import { homesOf } from '../building/home.ts';
import { hasHomes } from '../building/household.ts';
import type { FloorPlan, Wall } from '../building/plan.ts';
import type { HungDoor, Stories } from '../building/shutting.ts';
import { storeyAt } from '../building/storeys.ts';
import { type Line, lineOf, windowsOn } from '../building/windows.ts';

/**
 * Which panes of a floor are windows that somebody fits through, which of them open, and how each is found: latched,
 * ajar, or behind bars. Like the locks of doors it follows from the story of the home and the seed and is never kept; how
 * one stands that somebody touched is in `DoorStates` with the doors. A window is no door of the doors' rule. The rule
 * has a version, because games know windows by it.
 */
export const WINDOWS_RULE = 1;

/** A window as a wall has it, whether anybody planned the floor behind it or not. */
export interface Opening {
  /** The middle of the wing that opens, on the outline, and the way out. */
  x: number;
  z: number;
  nx: number;
  nz: number;
  width: number;
  /** Metres over the street: its sill and its head. */
  sill: number;
  head: number;
  /** The whole pane that it is part of, along the wall to both sides of the middle. */
  left: number;
  right: number;
  /** Its glass is in a frame that opens. */
  opens: boolean;
}

/** One that belongs to a room. As a door knows how it stands, a window does, by the same names. */
export interface PaneDoor extends HungDoor, Opening {
  kind: 'window';
  building: number;
  floor: number;
  room: number;
  barred: boolean;
}

/** All of one stretch of outer wall between two heights. `out` is 1 where the street is left of the way from a to b. */
export function openingsOn(pieces: readonly FacadePiece[], w: Pick<Wall, 'ax' | 'az' | 'bx' | 'bz'>, line: Line, out: 1 | -1, base: number, top: number): Opening[] {
  const found: Opening[] = [];
  for (const o of windowsOn(pieces, w, base, top)) {
    const [wide, high] = [o.to - o.from, o.high - o.low];
    if (wide < PANE.wide || high < PANE.high) continue;
    // The wing that opens is one of the panes that its bars make of it, the one in the middle or left of it.
    const width = Math.min(wide, PANE.wing);
    const wings = Math.max(1, Math.round(wide / PANE.wing));
    const at = o.from + (wide / wings) * (Math.floor((wings - 1) / 2) + 0.5);
    const [x, z] = [w.ax + line.dx * at, w.az + line.dz * at];
    const name = surfaceAt(pieces, o.seen);
    found.push({ x, z, nx: line.lx * out, nz: line.lz * out, width: Math.min(width, wide / wings), sill: o.low, head: o.high, left: at - o.from, right: o.to - at, opens: name !== null && !FIXED.some((f) => name.startsWith(f)) });
  }
  return found;
}

/** The picture that a pane is part of. */
function surfaceAt(pieces: readonly FacadePiece[], seen: readonly [bay: number, storey: number, own: number] | undefined): string | null {
  const piece = pieces[0];
  if (!seen || !piece) return null;
  const own = pieces.find((p) => p.brush.walls[1] === seen[2]) ?? piece;
  return String(SURFACES[tileIn(own.brush, seen[0], seen[1])] ?? '');
}

/** The windows of a floor, before anybody asks how they stand. A balcony has none: it is open. */
export function windowsIn(plan: FloorPlan, frame: Frame): (Opening & { room: number })[] {
  const storey = storeyAt(frame.storeys, plan.floor);
  if (!storey || plan.floor < 0) return [];
  const out: (Opening & { room: number })[] = [];
  for (const w of plan.walls) {
    if (!w.outer) continue;
    const room = Math.max(...w.rooms);
    if (room < 0 || plan.rooms[room]?.use === 'balcony' || plan.rooms[room]?.core != null) continue;
    const line = lineOf(w);
    for (const o of openingsOn(frame.pieces, w, line, w.rooms[0] < 0 ? 1 : -1, storey.base, storey.base + storey.height)) {
      // Not where a door is.
      if (plan.doors.some((d) => d.outer !== null && Math.abs((d.x - o.x) * o.nx + (d.z - o.z) * o.nz) < 0.3 && Math.hypot(d.x - o.x, d.z - o.z) < (d.width + o.width) / 2 + 0.05)) continue;
      out.push({ ...o, room });
    }
  }
  return out;
}

/** The same as somebody finds them. With `none` nothing is latched or ajar: a building that was visited before there were any. */
export function windowsFound(plan: FloorPlan, frame: Frame, seed: number, stories: Stories, none = false): PaneDoor[] {
  const homes = hasHomes(plan, frame) ? homesOf(plan, frame) : [];
  const isHouse = homes.length === 1 && homes[0]?.number === null;
  const luck = createRng(seed).fork('windows', frame.id);
  // Whoever has bars has them on all their windows, and so has everybody in a house.
  const barred = homes.length > 0 ? (BARRED.home[frame.region] ?? 0) : (BARRED.kind[frame.kind] ?? 0);
  const isBarred = plan.floor === 0 && luck.fork('bars').next() < barred;
  const base = storeyAt(frame.storeys, plan.floor)?.base ?? 0;
  return windowsIn(plan, frame).map((o): PaneDoor => {
    const name = `${frame.id}:${plan.floor}:w${Math.round(o.x * 100)},${Math.round(o.z * 100)}`;
    const own = luck.fork(plan.floor, Math.round(o.x * 100), Math.round(o.z * 100));
    const [ajar, latched] = [own.next(), own.next()];
    const home = isHouse ? 0 : homes.find((h) => h.rooms.includes(o.room))?.id;
    const story: Story = home === undefined ? stories.building : stories.home(home);
    const bars = isBarred && o.opens;
    // From the street nobody reaches an upper one, so more are open there.
    const low = o.sill - base < PANE.byHand && plan.floor === 0;
    const found = !none && o.opens && !bars && ajar < (low ? AJAR.ground : AJAR.above)[story];
    return { ...o, name, door: -1, outer: null, kind: 'window', building: frame.building, floor: plan.floor, barred: bars, found, lock: bars ? 'grille' : o.opens ? 'latch' : 'fixed', locked: !found && (bars || !o.opens || (!none && latched < LATCHED[story])), inside: -1 };
  });
}

/** Metres from the floor of its room to its sill. */
export const sillOver = (w: Opening, base: number): number => Math.max(0, w.sill - base - FLOOR);
