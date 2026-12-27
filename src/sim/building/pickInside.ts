import { contains } from '../../core/poly.ts';
import type { At3 } from '../city/pick.ts';
import { FLOOR } from '../city/mesh.ts';
import { at, type Core, LIFT, INNER, isWell, offBox, liftBox, riseOf, serves, stepsBox, within } from './cores.ts';
import type { Door } from './doors.ts';
import { heightOnStair, turnHeight } from './floorWalk.ts';
import type { House } from './house.ts';

/** What somebody in a building pointed at. */
export type Meant =
  | { kind: 'floor'; x: number; z: number }
  | { kind: 'stair'; core: Core; up: boolean }
  | { kind: 'lift'; core: Core }
  | { kind: 'door'; door: Door }
  /** A leaf that hangs in the building, by its door's place in the plan. */
  | { kind: 'leaf'; door: number };

/** Where the leaf of a door stands just now, from its hinge to its edge, and from where to where it is drawn. */
export interface LeafLine {
  door: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  foot: number;
  top: number;
}
/** A finger hits a leaf this far beside it, in metres. */
const FINGER = 0.12;

const LOOK = 0.08;
const DOOR_HIGH = 2.1;

/** Where a line from the eye passes an upright opening, in lengths of the line, or null. */
function throughDoor({ from, to }: { from: At3; to: At3 }, d: Pick<Door, 'x' | 'z' | 'nx' | 'nz'> & { width: number }, foot: number): number | null {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const across = dx * d.nx + dz * d.nz;
  if (Math.abs(across) < 1e-9) return null;
  const t = ((d.x - from.x) * d.nx + (d.z - from.z) * d.nz) / across;
  const side = (from.x + dx * t - d.x) * -d.nz + (from.z + dz * t - d.z) * d.nx;
  const y = from.y + dy * t - foot;
  return t > 0 && Math.abs(side) <= d.width / 2 && y >= 0 && y <= DOOR_HIGH ? t : null;
}

/** The same for a leaf: the line comes within a finger of it. */
function ontoLeaf({ from, to }: { from: At3; to: At3 }, l: LeafLine): number | null {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  if (dy >= 0) return null;
  const [lx, lz] = [l.bx - l.ax, l.bz - l.az];
  const long = Math.hypot(lx, lz) || 1e-6;
  // Down along the line while it is between its top and its foot.
  const [first, last] = [Math.max(0, (l.top - from.y) / dy), (l.foot - from.y) / dy];
  const n = Math.max(1, Math.ceil(((last - first) * Math.hypot(dx, dy, dz)) / (FINGER / 2)));
  for (let k = 0; k <= n; k++) {
    const t = first + ((last - first) * k) / n;
    const [x, z] = [from.x + dx * t - l.ax, from.z + dz * t - l.az];
    const along = (x * lx + z * lz) / long;
    if (along >= -FINGER && along <= long + FINGER && Math.abs(x * lz - z * lx) / long <= FINGER) return t;
  }
  return null;
}

/**
 * What a line from the eye meets on one floor of a house: a stair, a lift, a door to the street, one of the leaves
 * that hang there, or the floor. Walls are looked through, because those in the way are cut down. Null when it goes
 * past the house.
 */
export const pickInside = (house: House, floor: number, line: { from: At3; to: At3 }, leaves: readonly LeafLine[] = []): Meant | null => pickAlong(house, floor, line, undefined, leaves)?.meant ?? null;

/** The same, and where along the line it is, in lengths of the line. `drawnTo` says how high a stair is drawn now: what is cut off it for the camera is looked through. */
export function pickAlong(house: House, floor: number, line: { from: At3; to: At3 }, drawnTo: (core: Core) => number = () => Infinity, leaves: readonly LeafLine[] = []): { meant: Meant; t: number } | null {
  const plan = house.known(floor);
  const storey = house.storey(floor);
  const { from, to } = line;
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  if (!plan || !storey || dy >= -1e-9) return null;
  const foot = storey.base + FLOOR;
  const ground = (foot - from.y) / dy;
  const cores = house.frame.cores.filter((c) => serves(c, floor));
  let best: { t: number; meant: Meant } | null = null;
  const take = (t: number | null, meant: Meant): void => {
    if (t !== null && t <= ground + 1e-6 && (best === null || t < best.t)) best = { t, meant };
  };
  const size = Math.hypot(dx, dy, dz);
  for (const core of cores) {
    const lift = liftBox(core);
    for (const d of plan.doors) {
      if (d.outer !== null || !lift || (plan.rooms[d.a]?.core !== core.id && plan.rooms[d.b]?.core !== core.id)) continue;
      if (plan.rooms[d.a]?.use === 'lift' || plan.rooms[d.b]?.use === 'lift') take(throughDoor(line, d, foot), { kind: 'lift', core });
    }
    if (core.to <= floor) continue;
    // Down along the line until it goes into the steps of a flight.
    const { tall } = turnHeight(core, storey.height);
    const top = drawnTo(core);
    for (let t = Math.max(0, (foot + riseOf(core, storey.height) - from.y) / dy); t < ground; t += LOOK / size) {
      const [x, y, z] = [from.x + dx * t, from.y + dy * t, from.z + dz * t];
      const [u, v] = within(core, x, z);
      if (y > top || u < core.land || u > stepsBox(core)[2] || Math.abs(v) > core.lane) continue;
      if (y > foot + heightOnStair(core, tall, x, z)) continue;
      take(t, { kind: 'stair', core, up: true });
      break;
    }
  }
  if (floor === 0) for (const door of house.frame.doors) take(throughDoor(line, door, 0), { kind: 'door', door });
  for (const l of leaves) take(ontoLeaf(line, l), { kind: 'leaf', door: l.door });
  const found = best as { t: number; meant: Meant } | null;
  if (found) return found;
  const [x, z] = [from.x + dx * ground, from.z + dz * ground];
  for (const core of cores) {
    const lift = liftBox(core);
    if (lift && offBox(core, lift, x, z) < INNER / 2) return { meant: { kind: 'lift', core }, t: ground };
    // Through the hole in the floor one sees the flight that comes up.
    if (offBox(core, stepsBox(core), x, z) === 0) return { meant: { kind: 'stair', core, up: core.from >= floor || isWell(core) }, t: ground };
  }
  return plan.rooms.some((r) => contains([r.ring, ...r.holes], x, z)) ? { meant: { kind: 'floor', x, z }, t: ground } : null;
}

/** The middle of a lift. */
export const inLift = (c: Core): [x: number, z: number] => at(c, LIFT / 2, c.lift * (c.lane + INNER + LIFT / 2));
