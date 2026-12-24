import type { Orbit } from '../render/orbit.ts';
import type { Stage } from '../render/stage.ts';

export interface Debug {
  stats(): ReturnType<Stage['stats']>;
  orbit(): Orbit;
  setOrbit(orbit: Orbit): void;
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
