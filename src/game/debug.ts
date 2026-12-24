import type { Orbit } from '../render/orbit.ts';
import type { Path } from '../sim/city/path.ts';
import type { Stage } from '../render/stage.ts';

export interface Debug {
  stats(): ReturnType<Stage['stats']>;
  orbit(): Orbit;
  setOrbit(orbit: Orbit): void;
  /** Where the person is. Null outside a game with a place. */
  person(): { x: number; z: number; level: 0 | 1 } | null;
  /** Sends the person there, as a tap on the area map does; with 1, onto the deck of a bridge. */
  walkTo(x: number, z: number, level?: 0 | 1): void;
  /** What is left of their way, or null. */
  path(): Path | null;
  /** Plays so many seconds at once with nobody steering, and draws the last of them. */
  play(seconds: number): void;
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
