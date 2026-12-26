import { SHARED } from '../../content/homes.ts';
import type { Frame } from './frame.ts';
import type { FloorPlan, InnerDoor } from './plan.ts';
import { lieOf } from './room.ts';

/** The rooms of one home on one floor. Worked out from the plan alone, so that floors from old saves have homes too. */
export interface Home {
  /** Its place among the homes of the floor. */
  id: number;
  /** Floor and place, as on its door. Null for a house. */
  number: string | null;
  rooms: number[];
  /** The door to it from what is shared, and the room behind that. */
  door: InnerDoor | null;
  entry: number;
}

const two = (n: number): string => String(n).padStart(2, '0');
/** The number of a flat: its floor, counted from one, and its place on it. */
export const numberOf = (floor: number, nth: number): string => two(floor + 1) + two(nth + 1);

/** Homes are the rooms that hang together by doors without going over a corridor. A house is one home. */
export function homesOf(plan: FloorPlan, frame: Pick<Frame, 'rule'>): Home[] {
  const own = plan.rooms.filter((r) => !SHARED.has(r.use)).map((r) => r.id);
  if (own.length === 0) return [];
  if (plan.rule === 'house' || (plan.rule === 'bare' && frame.rule === 'house')) return [{ id: 0, number: null, rooms: own, door: null, entry: own[0] as number }];
  const home = homeOfRooms(plan);
  const [c, s] = [Math.cos(turnOf(plan)), Math.sin(turnOf(plan))];
  const groups = Map.groupBy(own, (r) => home[r] as number);
  const found = [...groups.values()].map((rooms) => {
    const door = plan.doors.find((d) => d.outer === null && rooms.includes(d.a) !== rooms.includes(d.b)) ?? null;
    const [x, z] = door ? [door.x, door.z] : [plan.rooms[rooms[0] as number]?.ring[0] ?? 0, plan.rooms[rooms[0] as number]?.ring[1] ?? 0];
    return { rooms, door, entry: door ? (rooms.includes(door.a) ? door.a : door.b) : (rooms[0] as number), u: Math.round((x * c + z * s) * 10), v: Math.round((z * c - x * s) * 10) };
  });
  // Numbers go along the building, side by side across a corridor.
  found.sort((a, b) => a.u - b.u || a.v - b.v);
  return found.map(({ rooms, door, entry }, id) => ({ id, number: numberOf(plan.floor, id), rooms, door, entry }));
}

/** For each room a number that all rooms of its home share. -1 for what belongs to no home. */
export function homeOfRooms(plan: FloorPlan): number[] {
  const group = plan.rooms.map((r) => (SHARED.has(r.use) ? -1 : r.id));
  const find = (i: number): number => (group[i] === i ? i : find(group[i] as number));
  for (const d of plan.doors) {
    if (d.outer !== null || (group[d.a] ?? -1) < 0 || (group[d.b] ?? -1) < 0) continue;
    const [a, b] = [find(d.a), find(d.b)];
    group[Math.max(a, b)] = Math.min(a, b);
  }
  return group.map((g, i) => (g < 0 ? -1 : find(i)));
}

const turnOf = (plan: FloorPlan): number => lieOf([[...plan.walls.filter((w) => w.outer).flatMap((w) => [w.ax, w.az, w.bx, w.bz])]]);
