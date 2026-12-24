import type { Orbit } from './orbit.ts';

/** The camera covers nine tenths of the way to the person in this many seconds. */
const CATCH_UP = 0.25;

/** The same view, a little nearer to where the person is now. */
export function followStep(cam: Orbit, person: { x: number; z: number; y?: number }, dt: number): Orbit {
  const share = 1 - 0.1 ** (Math.max(0, dt) / CATCH_UP);
  const { x, z, y = 0 } = cam.target;
  const high = y + ((person.y ?? 0) - y) * share;
  return { ...cam, target: { x: x + (person.x - x) * share, z: z + (person.z - z) * share, ...(high > 1e-4 ? { y: high } : {}) } };
}

/** In rooms the camera is no further away than this, in metres, unless the player wants it so. */
export const INDOORS = 9.5;
/** It covers nine tenths of the way there in this many seconds. */
const ZOOM = 0.7;

/** The camera on its way to another distance. Null once it is there. */
export function zoomStep(distance: number, goal: number, dt: number): { distance: number; goal: number | null } {
  const next = distance + (goal - distance) * (1 - 0.1 ** (Math.max(0, dt) / ZOOM));
  return Math.abs(next - goal) < 0.05 ? { distance: goal, goal: null } : { distance: next, goal };
}
