import { PANES } from '../content/utilities.ts';
import type { NoiseKind } from '../content/zombies.ts';
import type { Door } from '../sim/building/doors.ts';
import { opensByHand } from '../sim/building/locks.ts';
import { besideDoor, inDoorway, isPushed, runsInto } from '../sim/building/passing.ts';
import type { DoorStates, HungDoor } from '../sim/building/shutting.ts';
import type { Spot } from '../sim/city/levels.ts';

/** A floor as its doors need it. */
export interface DoorFloor {
  building: number;
  floor: number;
  doors: readonly HungDoor[];
}
export interface Beside {
  door: HungDoor;
  open: boolean;
  /** Nobody stands in it. */
  free: boolean;
  /** It is locked, and from here it takes a key or worse. */
  locked: boolean;
}

/** The person at the doors: they push open what they walk through, and shut or open what they stand beside. */
export interface Doorways {
  /** One frame: where they are, which way they go and how fast, and whether they are on their way somewhere. */
  step(at: Spot, heading: { x: number; z: number }, speed: number, busy?: boolean, dt?: number): void;
  /** The share of their pace that is left while they push panes apart that nothing moves any more. */
  slows(): number;
  /** The door that they could open or shut from here. Null for none, and for one that is broken. */
  beside(at: Spot): Beside | null;
  /** Shuts what is open and opens what is shut. False when somebody is in the way. */
  toggle(door: HungDoor, at: Spot): boolean;
  /** The locked door that a step from here to there runs into. Null for none. */
  stops(from: Spot, to: Spot): HungDoor | null;
  /** Whether nobody stands in it. */
  isFree(door: HungDoor, at: Spot): boolean;
  /** They were sent to a door: it is opened or shut once they are there. */
  want(door: HungDoor | null): void;
}

export interface DoorwaysOf {
  floors(): readonly DoorFloor[];
  states: DoorStates;
  noise(kind: NoiseKind, at: Spot): void;
  /** Everybody else who may stand in a door. */
  others(): readonly { at: Spot }[];
  /** The doors of trains that somebody on a platform out of doors may come to. */
  platform?(at: Spot): readonly HungDoor[];
  /** Whether panes slide by themselves. */
  power?(): boolean;
  /** They tried a door that is locked, and one that they opened. */
  locked?(door: HungDoor): void;
  opened?(door: HungDoor): void;
  /** Told when a door is opened or pushed shut, for sound. */
  onDoor?(door: HungDoor, open: boolean, at: Spot): void;
}

/** What `isUnhung` asks of the insides that are there. */
export interface Hangs {
  doorsNear(x: number, z: number, within: number): readonly Door[];
  house(building: number): { known(floor: number): unknown } | undefined;
  floors(): readonly { building: number; floor: number }[];
}
/**
 * Whether a step goes in by a door whose leaf is not hung yet: the floor behind it is not made. On a slow machine that
 * takes a while, and whoever does not wait goes through a locked door. The step before a door belongs to the floor
 * behind it as well, so they may be said to be inside already; and the plan that their way was found by may have been let
 * go of since, while they were far off.
 */
export function isUnhung(insides: Hangs, from: Spot, to: Spot): boolean {
  const { inside } = from;
  if (inside && (inside.floor !== 0 || inside.stair)) return false;
  return insides.doorsNear(to.x, to.z, 1).some((d) => d.kind !== 'open' && d.kind !== 'ramp' && (!inside || inside.building === d.building) && runsInto(d, from, to) && (to.inside?.building === d.building || insides.house(d.building)?.known(0) !== undefined) && !insides.floors().some((f) => f.building === d.building && f.floor === 0));
}

/** Metres in a frame from which on somebody has moved, and those that nobody walks in one. */
const [MOVED, PUT] = [1e-4, 0.6];

export function createDoorways({ floors, states, noise, others, platform, power = () => true, locked = () => undefined, opened = () => undefined, onDoor }: DoorwaysOf): Doorways {
  /** The panes that they are pushing apart, and for how many seconds. */
  let pushing: { name: string; seconds: number } | null = null;
  let wanted: { door: HungDoor; open: boolean } | null = null;
  /** Where they were a frame ago. */
  let was: Spot | null = null;
  /** The way that they went since then. Whoever turns round before a door faces it still while they walk off, and would push it open again. Those who did not move, or were put somewhere, go where they look. */
  const goes = (at: Spot, heading: { x: number; z: number }): { x: number; z: number } => {
    const [dx, dz] = was && (was.inside?.floor ?? null) === (at.inside?.floor ?? null) ? [at.x - was.x, at.z - was.z] : [0, 0];
    const far = Math.hypot(dx, dz);
    return far > MOVED && far < PUT ? { x: dx / far, z: dz / far } : heading;
  };
  const NONE: readonly HungDoor[] = [];
  /** The doors that somebody there may come to. */
  const here = (at: Spot): readonly HungDoor[] => {
    const { inside, level } = at;
    // Nobody opens a door from a wall.
    if (at.air) return NONE;
    if (inside) return inside.stair ? NONE : (floors().find((f) => f.building === inside.building && f.floor === inside.floor)?.doors ?? NONE);
    return level === 1 ? (platform?.(at) ?? NONE) : floors().flatMap((f) => (f.floor === 0 ? f.doors.filter((d) => d.outer !== null) : []));
  };
  const heard = (d: HungDoor, open: boolean, at: Spot): void => {
    noise('door', { x: d.x, z: d.z, level: at.inside ? 0 : at.level, ...(at.inside ? { inside: at.inside } : {}) });
    onDoor?.(d, open, at);
  };
  const isFree = (d: HungDoor, at: Spot): boolean => !inDoorway(d, at.x, at.z) && !others().some((o) => inDoorway(d, o.at.x, o.at.z) && (o.at.inside?.floor ?? 0) === (at.inside?.floor ?? 0));
  /** Whether it takes a key from there. A knob or a bolt on this side is turned by hand. */
  const isBarred = (d: HungDoor, at: Spot): boolean => states.isLocked(d) && !opensByHand(d, at);
  const beside = (at: Spot): Beside | null => {
    const door = besideDoor(here(at).filter((d) => !states.isBroken(d)), at);
    return door && { door, open: states.isOpen(door), free: isFree(door, at), locked: isBarred(door, at) };
  };
  const toggle = (d: HungDoor, at: Spot): boolean => {
    const open = states.isOpen(d);
    if (isBarred(d, at)) {
      locked(d);
      return false;
    }
    if (!open) states.unlock(d);
    if ((open && !isFree(d, at)) || !states.set(d, !open)) return false;
    heard(d, !open, at);
    if (!open) opened(d);
    return true;
  };
  return {
    beside,
    toggle,
    isFree,
    stops: (from, to) => here(from).find((d) => isBarred(d, from) && runsInto(d, from, to)) ?? null,
    want: (door) => void (wanted = door && { door, open: !states.isOpen(door) }),
    slows: () => (pushing ? PANES.pace : 1),
    step(at, heading, speed, busy = false, dt = 0) {
      if (wanted && !busy) {
        const { door, open } = wanted;
        wanted = null;
        // It may have been opened by walking through it meanwhile.
        if (states.isOpen(door) !== open && besideDoor([door], at) && here(at).includes(door)) toggle(door, at);
      }
      const way = goes(at, heading);
      was = at;
      const p = { x: at.x, z: at.z, hx: way.x, hz: way.z, speed };
      let stuck = false;
      for (const d of here(at)) {
        if (!isPushed(d, p) || states.isOpen(d) || isBarred(d, at)) continue;
        if (d.kind === 'carriage' || (d.kind === 'slide' && !power())) {
          // By hand it takes a while, and they stay where they are meanwhile.
          pushing = { name: d.name, seconds: (pushing?.name === d.name ? pushing.seconds : 0) + dt };
          stuck = pushing.seconds < PANES.seconds;
          if (stuck) continue;
        }
        states.unlock(d);
        if (states.set(d, true)) (heard(d, true, at), opened(d));
      }
      if (!stuck) pushing = null;
    },
  };
}
