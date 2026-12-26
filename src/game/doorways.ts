import type { NoiseKind } from '../content/zombies.ts';
import { besideDoor, inDoorway, isPushed } from '../sim/building/passing.ts';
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
}

/** The person at the doors: they push open what they walk through, and shut or open what they stand beside. */
export interface Doorways {
  /** One frame: where they are, which way they go and how fast, and whether they are on their way somewhere. */
  step(at: Spot, heading: { x: number; z: number }, speed: number, busy?: boolean): void;
  /** The door that they could open or shut from here. Null for none, and for one that is broken. */
  beside(at: Spot): Beside | null;
  /** Shuts what is open and opens what is shut. False when somebody is in the way. */
  toggle(door: HungDoor, at: Spot): boolean;
  /** They were sent to a door: it is opened or shut once they are there. */
  want(door: HungDoor | null): void;
}

export interface DoorwaysOf {
  floors(): readonly DoorFloor[];
  states: DoorStates;
  noise(kind: NoiseKind, at: Spot): void;
  /** Everybody else who may stand in a door. */
  others(): readonly { at: Spot }[];
}

export function createDoorways({ floors, states, noise, others }: DoorwaysOf): Doorways {
  let wanted: { door: HungDoor; open: boolean } | null = null;
  const NONE: readonly HungDoor[] = [];
  /** The doors that somebody there may come to. */
  const here = ({ inside, level }: Spot): readonly HungDoor[] => {
    if (inside) return inside.stair ? NONE : (floors().find((f) => f.building === inside.building && f.floor === inside.floor)?.doors ?? NONE);
    return level === 1 ? NONE : floors().flatMap((f) => (f.floor === 0 ? f.doors.filter((d) => d.outer !== null) : []));
  };
  const heard = (d: HungDoor, at: Spot): void => noise('door', { x: d.x, z: d.z, level: 0, ...(at.inside ? { inside: at.inside } : {}) });
  const isFree = (d: HungDoor, at: Spot): boolean => !inDoorway(d, at.x, at.z) && !others().some((o) => inDoorway(d, o.at.x, o.at.z) && (o.at.inside?.floor ?? 0) === (at.inside?.floor ?? 0));
  const beside = (at: Spot): Beside | null => {
    const door = besideDoor(here(at).filter((d) => !states.isBroken(d)), at);
    return door && { door, open: states.isOpen(door), free: !states.isOpen(door) || isFree(door, at) };
  };
  const toggle = (d: HungDoor, at: Spot): boolean => {
    const open = states.isOpen(d);
    if ((open && !isFree(d, at)) || !states.set(d, !open)) return false;
    heard(d, at);
    return true;
  };
  return {
    beside,
    toggle,
    want: (door) => void (wanted = door && { door, open: !states.isOpen(door) }),
    step(at, heading, speed, busy = false) {
      if (wanted && !busy) {
        const { door, open } = wanted;
        wanted = null;
        // It may have been opened by walking through it meanwhile.
        if (states.isOpen(door) !== open && besideDoor([door], at) && here(at).includes(door)) toggle(door, at);
      }
      const p = { x: at.x, z: at.z, hx: heading.x, hz: heading.z, speed };
      for (const d of here(at)) if (isPushed(d, p) && states.set(d, true)) heard(d, at);
    },
  };
}
