import { pieceOf } from '../../content/furniture.ts';
import type { Role } from '../../content/patterns.ts';
import { RANKS } from '../../content/ranks.ts';
import type { Rng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import type { WalkMap } from '../city/walk.ts';
import { INNER } from './cores.ts';
import { coresOn } from './cut.ts';
import type { Placed } from './fit.ts';
import type { Frame } from './frame.ts';
import type { Household } from './household.ts';
import type { FloorPlan, Room } from './plan.ts';
import { ranksIn } from './ranks.ts';

/** What is laid out through a whole room at once, before it is furnished part by part: ranks, and what belongs to a wall between two rooms. */
export function* laidIn(plan: FloorPlan, frame: Frame, room: Room, role: Role, people: Household, map: WalkMap, rng: Rng, tall: number): Steps<Placed[]> {
  const out: Placed[] = [...panesBetween(plan, room)];
  const list = (RANKS[role] ?? []).filter((r) => (!r.size || (room.area >= r.size[0] && room.area <= r.size[1])) && (!r.tall || (tall >= r.tall[0] && tall < r.tall[1])));
  if (list.length === 0) return out;
  const finish = ({ is, finishes, wears }: ReturnType<typeof pieceOf>): number => {
    const n = finishes.length;
    if (is === 'engine') return rng.int(0, n - 1);
    return (wears === 'wood' || is === 'table' ? people.wood : wears === 'cloth' || is === 'seat' ? people.cloth : people.paint) % n;
  };
  out.push(...(yield* ranksIn(plan, room, map, coresOn(frame, plan.floor), rng.pick(list), rng.fork('ranks'), finish, tall)));
  return out;
}

/** Whoever works in one of these sees into the hall before it. */
const SEES: ReadonlySet<string> = new Set(['works-office', 'duty-room', 'control-room']);
/** A pane in the wall beside the door of such a room, on both of its sides. */
function panesBetween(plan: FloorPlan, room: Room): Placed[] {
  const { size, hangs = 1 } = pieceOf('glass-inner');
  return plan.doors.flatMap((d): Placed[] => {
    if (d.outer !== null || (d.a !== room.id && d.b !== room.id)) return [];
    const [a, b] = [plan.rooms[d.a], plan.rooms[d.b]];
    if (!a || !b || SEES.has(a.use) === SEES.has(b.use) || [a, b].some((r) => r.use === 'core' || r.use === 'corridor')) return [];
    const wall = plan.walls.find((w) => {
      const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
      return !w.outer && w.rooms.includes(d.a) && w.rooms.includes(d.b) && long > 1 && Math.abs((d.x - w.ax) * (w.bz - w.az) - (d.z - w.az) * (w.bx - w.ax)) / long < 0.05 && Math.abs((d.x - w.ax) * (w.bx - w.ax) + (d.z - w.az) * (w.bz - w.az)) <= long * long;
    });
    if (!wall) return [];
    const long = Math.hypot(wall.bx - wall.ax, wall.bz - wall.az);
    const [dx, dz] = [(wall.bx - wall.ax) / long, (wall.bz - wall.az) / long];
    const at = (d.x - wall.ax) * dx + (d.z - wall.az) * dz;
    // On the side of the door that has more wall.
    const [before, behind] = [at - d.width / 2, long - at - d.width / 2];
    const need = size[0] + 0.7;
    if (Math.max(before, behind) < need) return [];
    const t = before > behind ? at - d.width / 2 - 0.3 - size[0] / 2 : at + d.width / 2 + 0.3 + size[0] / 2;
    const way = d.a === room.id ? -1 : 1;
    const [nx, nz] = [d.nx * way, d.nz * way];
    const off = INNER / 2 + size[1] / 2 + 0.004;
    return [{ piece: 'glass-inner', x: wall.ax + dx * t + nx * off, z: wall.az + dz * t + nz * off, y: hangs, turn: Math.atan2(nz, nx), finish: 0, room: room.id }];
  });
}
