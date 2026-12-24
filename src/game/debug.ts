import type { Orbit } from '../render/orbit.ts';
import type { Stage } from '../render/stage.ts';

export interface Debug {
  stats(): ReturnType<Stage['stats']>;
  orbit(): Orbit;
  setOrbit(orbit: Orbit): void;
  /** Where the person is. Null outside a game with a place. */
  person(): { x: number; z: number } | null;
  /** Sends the person straight there. */
  walkTo(x: number, z: number): void;
  /** Draws so many frames of play at once. The mean milliseconds of script in one, without the painting. */
  measure(frames: number): number;
}

declare global {
  interface Window {
    /** Only there with `?debug=1`, for tests and for looking around by hand. */
    __debug?: Debug;
  }
}

export function installDebug(search: string, debug: Debug): void {
  if (new URLSearchParams(search).get('debug') === '1') window.__debug = debug;
}
