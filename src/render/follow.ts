import type { Orbit } from './orbit.ts';

/** The camera covers nine tenths of the way to the person in this many seconds. */
const CATCH_UP = 0.25;

/** The same view, a little nearer to where the person is now. */
export function followStep(cam: Orbit, person: { x: number; z: number }, dt: number): Orbit {
  const share = 1 - 0.1 ** (Math.max(0, dt) / CATCH_UP);
  const { x, z } = cam.target;
  return { ...cam, target: { x: x + (person.x - x) * share, z: z + (person.z - z) * share } };
}
