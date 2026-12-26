import type { NoiseKind } from '../content/zombies.ts';
import type { Orbit } from '../render/orbit.ts';
import type { State } from '../sim/zombie/body.ts';
import type { Spot } from '../sim/city/levels.ts';
import type { Path } from '../sim/city/path.ts';
import type { Stage } from '../render/stage.ts';

export interface Debug {
  stats(): ReturnType<Stage['stats']>;
  orbit(): Orbit;
  setOrbit(orbit: Orbit): void;
  /** Where the person is. Null outside a game with a place. */
  person(): Spot | null;
  /** Which drawing of the person is on the screen: the way they face as the camera sees it, and whether it is turned over. */
  view(): { row: string; flip: boolean } | null;
  /** Sends the person there, as a tap on the area map does; with 1, onto the deck of a bridge. */
  walkTo(x: number, z: number, level?: 0 | 1, run?: boolean): void;
  /** Puts the person into a building at once: its place in the list, or its id. False when there is no such floor. */
  enter(building: number | string, floor: number, near?: { x: number; z: number }): boolean;
  /** Sends them there by the way they would take: through a door, up the stairs. */
  walkInto(building: number | string, floor: number, x: number, z: number): void;
  /** A tap on the screen: from -1 to 1 across it, and from the bottom up. */
  tap(right: number, up: number, double?: boolean): void;
  /** Where on the screen a spot is, as `tap` takes it. */
  seenAt(x: number, y: number, z: number): [right: number, up: number];
  /** Rides the lift they stand in. Walk into one first. */
  ride(floor: number): void;
  /** The middle of the first lift of the building they are in, or null. */
  liftSpot(): { x: number; z: number } | null;
  /** Which floor is looked at, or null outside. */
  floor(): number | null;
  /** The building they are in, which floors of it are there, and its doors, lifts and rooms: null outside. */
  inside(): { building: number; floors: number[]; drawn: number } | null;
  /** The doors of the floor they are on that can be shut, and how each stands; outside, those of the ground floors that are there. */
  doors(): { name: string; kind: string; x: number; z: number; open: boolean; broken: boolean }[];
  /** Shuts or opens the door they stand beside, as its button does. */
  turnDoor(): void;
  /** The outbreak: the minutes from the first midnight at which it begins and that it is now, how many have turned in the whole place, who of them is near by what they are about, and who is drawn. Null where there is none. */
  outbreak(): { begins: number; now: number; turned: number; near: Partial<Record<State, number>>; reaching: number; drawn: number; figures: number } | null;
  /** Everybody of the turned who is near: where, on which floor (null outside), and what they are about. */
  bodies(): { x: number; z: number; floor: number | null; building: number | null; state: State }[];
  /** Begins it at another minute, as if it had always been so. */
  beginAt(minute: number): void;
  /** Makes a noise at a spot, as if the person had made it there. */
  noiseAt(kind: NoiseKind, x: number, z: number): void;
  crouch(on: boolean): void;
  /** What is left of their way, or null. */
  path(): Path | null;
  /** Plays so many seconds at once with nobody steering, and draws the last of them. */
  play(seconds: number): void;
  /** The same as it is played: insides are made a little in each frame, and whoever waits for them stands. How long the frames took to work out, in milliseconds, with nothing painted, and for how many seconds they stood though they had somewhere to go. */
  walkOn(seconds: number): { mean: number; worst: number; stood: number };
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
