import { CHASE } from '../content/vehicles.ts';
import type { Orbit } from './orbit.ts';

/** The camera behind something that is ridden or driven: it comes round behind it, goes further back the faster it is, and leaves off for a while when a finger turned it. */
export interface Chase {
  /** One frame: the view as it should be now. `pace` is from 0 to 1, of the fastest there is. */
  step(cam: Orbit, heading: { x: number; z: number }, pace: number, dt: number): Orbit;
  /** They got off: the distance that the player had chosen. */
  over(cam: Orbit): Orbit;
}

/** The yaw from which one looks along a way. */
export const behind = ({ x, z }: { x: number; z: number }): number => Math.atan2(-x, -z);
const around = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export function createChase(): Chase {
  /** As it was left, to tell whether a finger moved it since. */
  let last: { yaw: number; distance: number } | null = null;
  /** The distance that the player chose, without what pace adds. */
  let own = 0;
  let added = 0;
  let still = 0;
  return {
    step(cam, heading, pace, dt) {
      if (!last) [own, added] = [cam.distance, 0];
      else {
        if (Math.abs(around(cam.yaw - last.yaw)) > 1e-4) still = CHASE.after;
        if (Math.abs(cam.distance - last.distance) > 1e-3) own = Math.max(2, cam.distance - added);
      }
      still = Math.max(0, still - dt);
      const [least, most] = CHASE.back;
      const wants = pace < 0.03 ? 0 : least + (most - least) * pace;
      added += (wants - added) * (1 - 0.2 ** dt);
      const off = around(behind(heading) - cam.yaw);
      // It comes round the sooner the faster it goes, and not at all while it stands.
      const share = still > 0 ? 0 : 1 - (1 - CHASE.turns) ** (dt * Math.min(1, pace * 5));
      const yaw = around(cam.yaw + off * share);
      last = { yaw, distance: own + added };
      return { ...cam, yaw, distance: own + added };
    },
    over(cam) {
      last = null;
      return own > 0 ? { ...cam, distance: Math.min(cam.distance, own) } : cam;
    },
  };
}
