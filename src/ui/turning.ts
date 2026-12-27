/**
 * Which way somebody faces who is looked at from all sides. There are eight ways, counted from toward the camera to
 * their right and all the way around.
 */
export const WAYS = 8;
const around = (way: number): number => ((Math.round(way) % WAYS) + WAYS) % WAYS;

/** Points of the screen that a finger goes for one of the eight. */
export const DRAG = 30;
/** The way they face when a finger has gone so far across since they faced another: they follow it like a thing on a table. */
export const dragged = (from: number, by: number): number => around(from + Math.round(by / DRAG));

/** One step from a way toward another on the shorter side, or the same when it is that one. */
export function toward(from: number, to: number): number {
  const off = around(to - from);
  return off === 0 ? around(from) : around(from + (off <= WAYS / 2 ? 1 : -1));
}

/** From these shares of what the best side shows on, something is seen, and is seen well. */
const [SEEN, WELL] = [0.35, 0.6];
/** Where to turn so that something is seen, by how much of it each way shows: nowhere when it is seen already, else to the nearest that shows it well. */
export function turnFor(shows: readonly number[], facing: number): number {
  const most = Math.max(...shows);
  if (most <= 0 || (shows[facing] ?? 0) >= most * SEEN) return facing;
  let [best, least] = [facing, Infinity];
  for (const [way, much] of shows.entries()) {
    const off = Math.min(around(way - facing), around(facing - way));
    if (much >= most * WELL && off < least) [best, least] = [way, off];
  }
  return best;
}
