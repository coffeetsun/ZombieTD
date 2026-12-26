import { contains } from '../../core/poly.ts';
import type { At3 } from '../city/pick.ts';
import { FLOOR } from '../city/mesh.ts';
import { at, type Core, LIFT, INNER, longOf, offBox, liftBox, within } from './cores.ts';
import type { Door } from './doors.ts';
import { heightOnStair, turnHeight } from './floorWalk.ts';
import type { House } from './house.ts';

/** What somebody in a building pointed at. */
export type Meant =
  | { kind: 'floor'; x: number; z: number }
  | { kind: 'stair'; core: Core; up: boolean }
  | { kind: 'lift'; core: Core }
  | { kind: 'door'; door: Door };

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

/**
 * What a line from the eye meets on one floor of a house: a stair, a lift, a door to the street, or the floor. Walls
 * are looked through, because those in the way are cut down. Null when it goes past the house.
 */
export const pickInside = (house: House, floor: number, line: { from: At3; to: At3 }): Meant | null => pickAlong(house, floor, line)?.meant ?? null;

/** The same, and where along the line it is, in lengths of the line. `drawnTo` says how high a stair is drawn now: what is cut off it for the camera is looked through. */
export function pickAlong(house: House, floor: number, line: { from: At3; to: At3 }, drawnTo: (core: Core) => number = () => Infinity): { meant: Meant; t: number } | null {
  const plan = house.known(floor);
  const storey = house.storey(floor);
  const { from, to } = line;
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  if (!plan || !storey || dy >= -1e-9) return null;
  const foot = storey.base + FLOOR;
  const ground = (foot - from.y) / dy;
  const cores = house.frame.cores.filter((c) => c.from <= floor && c.to >= floor);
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
    for (let t = Math.max(0, (foot + storey.height - from.y) / dy); t < ground; t += LOOK / size) {
      const [x, y, z] = [from.x + dx * t, from.y + dy * t, from.z + dz * t];
      const [u, v] = within(core, x, z);
      if (y > top || u < core.land || u > longOf(core) || Math.abs(v) > core.lane) continue;
      if (y > foot + heightOnStair(core, tall, x, z)) continue;
      take(t, { kind: 'stair', core, up: true });
      break;
    }
  }
  if (floor === 0) for (const door of house.frame.doors) take(throughDoor(line, door, 0), { kind: 'door', door });
  const found = best as { t: number; meant: Meant } | null;
  if (found) return found;
  const [x, z] = [from.x + dx * ground, from.z + dz * ground];
  for (const core of cores) {
    const lift = liftBox(core);
    if (lift && offBox(core, lift, x, z) < INNER / 2) return { meant: { kind: 'lift', core }, t: ground };
    // Through the hole in the floor one sees the flight that comes up.
    if (offBox(core, [core.land, -core.lane, longOf(core), core.lane], x, z) === 0) return { meant: { kind: 'stair', core, up: core.from >= floor }, t: ground };
  }
  return plan.rooms.some((r) => contains([r.ring, ...r.holes], x, z)) ? { meant: { kind: 'floor', x, z }, t: ground } : null;
}

/** The middle of a lift. */
export const inLift = (c: Core): [x: number, z: number] => at(c, LIFT / 2, c.lift * (c.lane + INNER + LIFT / 2));
