import type { Rng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import type { Frame } from './frame.ts';
import type { Storey } from './storeys.ts';

/** The shape of one floor's inside. Metres, as in the place file. */
export interface Room {
  id: number;
  /** What it is for. `core` holds a stair and `lift` is a lift's shaft. Later rules bring their own names. */
  use: string;
  /** Its outline runs along the middle of its inner walls and the outside of outer ones, so rooms fill a floor. */
  ring: number[];
  holes: number[][];
  area: number;
  /** The core that a `core` or a `lift` belongs to. */
  core: number | null;
}

/** An opening between two rooms, or to the street. */
export interface InnerDoor {
  /** Ids of rooms. -1 is outside. */
  a: number;
  b: number;
  /** The middle of it, on the wall's line. */
  x: number;
  z: number;
  /** One metre from a into b. */
  nx: number;
  nz: number;
  width: number;
  /** For a door to the street its place in the frame's doors. */
  outer: number | null;
}

export interface Wall {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** Outer walls lie wholly inside the outline, inner ones half on either side of their line. */
  outer: boolean;
  /** The rooms left and right of somebody who walks from a to b, seen from above with south down. -1 is outside. */
  rooms: [number, number];
}

export interface FloorPlan {
  building: number;
  floor: number;
  /** The rule it was made by, and which one of its versions. */
  rule: string;
  version: number;
  rooms: Room[];
  walls: Wall[];
  doors: InnerDoor[];
  /** The stairs on this floor, and whether they go on up and down. */
  stairs: { core: number; up: boolean; down: boolean }[];
  /** The rule's own cut could not be walked, so this is one open room around the stairs. */
  fellBack: boolean;
}

/** Cuts one floor, in steps. It may use nothing but these: `rng` is the floor's own luck and `whole` that of its building, the same on every floor. */
export type FloorRule = (frame: Frame, storey: Storey, rng: Rng, whole: Rng) => Steps<FloorPlan>;

export const roomAt = (plan: FloorPlan, id: number): Room | undefined => plan.rooms[id];
