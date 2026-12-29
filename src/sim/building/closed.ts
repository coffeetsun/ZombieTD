import type { FloorPlan } from './plan.ts';

/** Whether somebody in a room is shut off from everybody else, and by which doors they are not. */
export interface Closed {
  closed: boolean;
  /** The nearest doors that stand open on the way out: places in the plan's doors. */
  open: number[];
}

/**
 * The rooms that hang together by open doors around somebody are theirs. It is closed when none of them opens onto the
 * street, a stair or a lift, or a corridor that others use. `isShut` says of a door, by its place in the plan, whether
 * a leaf stands in it and is shut, and `leaks` of a room whether somebody could come in by one of its panes.
 */
export function closedAround(plan: FloorPlan, room: number, isShut: (door: number) => boolean, isShared: (room: number) => boolean, leaks: (room: number) => boolean = () => false): Closed {
  const seen = new Set([room]);
  const open: number[] = [];
  let ways = plan.rooms[room]?.core != null || isShared(room);
  for (const id of seen) {
    ways ||= leaks(id);
    for (const [i, d] of plan.doors.entries()) {
      if ((d.a !== id && d.b !== id) || isShut(i)) continue;
      const to = d.a === id ? d.b : d.a;
      const out = d.outer !== null || to < 0 || plan.rooms[to]?.core != null || isShared(to);
      if (!out) {
        seen.add(to);
        continue;
      }
      ways = true;
      open.push(i);
    }
  }
  return { closed: !ways, open };
}
